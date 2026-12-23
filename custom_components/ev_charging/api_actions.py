"""Actions of the charging sessions API with their own permission check."""

from __future__ import annotations

from typing import Any

import voluptuous as vol
from homeassistant.config_entries import ConfigEntry, ConfigEntryState
from homeassistant.core import (
    HomeAssistant,
    ServiceCall,
    ServiceResponse,
    SupportsResponse,
    callback,
)
from homeassistant.exceptions import ServiceValidationError, Unauthorized
from homeassistant.helpers import config_validation as cv

from .api import api_setting, configured_vehicles, get_api
from .const import (
    API_DEFAULT_LIMIT,
    API_MAX_LIMIT,
    API_VERSION,
    CONF_API_ALLOWED_USERS,
    CONF_API_ENABLED,
    CONF_API_VEHICLES,
    DOMAIN,
    SERVICE_GET_CHARGING_SESSIONS,
    SERVICE_GET_VEHICLES,
)

ATTR_CONFIG_ENTRY_ID = "config_entry_id"

_GET_SESSIONS_SCHEMA = vol.Schema(
    {
        vol.Optional(ATTR_CONFIG_ENTRY_ID): cv.string,
        vol.Optional("after_sequence", default=0): vol.All(vol.Coerce(int), vol.Range(min=0)),
        vol.Optional("vehicle_id"): vol.All(cv.string, vol.Length(max=100)),
        vol.Optional("include_deleted", default=True): cv.boolean,
        vol.Optional("limit", default=API_DEFAULT_LIMIT): vol.All(
            vol.Coerce(int), vol.Range(min=1, max=API_MAX_LIMIT)
        ),
    }
)
_GET_VEHICLES_SCHEMA = vol.Schema({vol.Optional(ATTR_CONFIG_ENTRY_ID): cv.string})


async def _async_check_access(hass: HomeAssistant, call: ServiceCall) -> None:
    """Allow internal calls, administrators and the users named in the settings."""
    user_id = call.context.user_id
    if user_id is None:
        return
    user = await hass.auth.async_get_user(user_id)
    if user is not None and user.is_active:
        if user.is_admin:
            return
        for entry in hass.config_entries.async_entries(DOMAIN):
            if user_id in api_setting(entry, CONF_API_ALLOWED_USERS):
                return
    raise Unauthorized(context=call.context)


def _error(key: str) -> ServiceValidationError:
    return ServiceValidationError(translation_domain=DOMAIN, translation_key=key)


def _enabled_entry(hass: HomeAssistant, entry_id: str | None) -> ConfigEntry:
    """Return the addressed loaded entry with the API switched on."""
    loaded = [
        entry
        for entry in hass.config_entries.async_entries(DOMAIN)
        if entry.state is ConfigEntryState.LOADED
    ]
    if entry_id is not None:
        loaded = [entry for entry in loaded if entry.entry_id == entry_id]
    if not loaded:
        raise _error("entry_not_found")
    if len(loaded) > 1:
        raise _error("entry_required")
    if not api_setting(loaded[0], CONF_API_ENABLED):
        raise _error("api_disabled")
    return loaded[0]


def _released_vehicles(entry: ConfigEntry) -> list[dict[str, Any]]:
    """Return the configured vehicles whose sessions the API provides."""
    allowed = api_setting(entry, CONF_API_VEHICLES)
    result = []
    for vehicle in sorted(configured_vehicles(entry), key=lambda item: item.id):
        if vehicle.is_guest or (allowed and vehicle.id not in allowed):
            continue
        data: dict[str, Any] = {"vehicle_id": vehicle.id, "name": vehicle.name}
        optional = {
            "manufacturer": vehicle.manufacturer,
            "model": vehicle.model,
            "battery_capacity_kwh": vehicle.capacity_kwh,
        }
        data.update({key: value for key, value in optional.items() if value is not None})
        result.append(data)
    return result


@callback
def async_setup_actions(hass: HomeAssistant) -> None:
    """Register the two reading actions of the API."""

    async def _get_sessions(call: ServiceCall) -> ServiceResponse:
        await _async_check_access(hass, call)
        entry = _enabled_entry(hass, call.data.get(ATTR_CONFIG_ENTRY_ID))
        vehicle_id = call.data.get("vehicle_id")
        if vehicle_id is not None and vehicle_id not in {
            vehicle["vehicle_id"] for vehicle in _released_vehicles(entry)
        }:
            raise _error("unknown_vehicle")
        return await get_api(hass).async_get_sessions(
            entry,
            after_sequence=call.data["after_sequence"],
            vehicle_id=vehicle_id,
            include_deleted=call.data["include_deleted"],
            limit=call.data["limit"],
        )

    async def _get_vehicles(call: ServiceCall) -> ServiceResponse:
        await _async_check_access(hass, call)
        entry = _enabled_entry(hass, call.data.get(ATTR_CONFIG_ENTRY_ID))
        api = get_api(hass)
        async with api.lock:
            index = await api.async_index()
        return {
            "api_version": API_VERSION,
            "api_generation": index["generation"],
            "vehicles": _released_vehicles(entry),
        }

    hass.services.async_register(
        DOMAIN,
        SERVICE_GET_CHARGING_SESSIONS,
        _get_sessions,
        schema=_GET_SESSIONS_SCHEMA,
        supports_response=SupportsResponse.ONLY,
    )
    hass.services.async_register(
        DOMAIN,
        SERVICE_GET_VEHICLES,
        _get_vehicles,
        schema=_GET_VEHICLES_SCHEMA,
        supports_response=SupportsResponse.ONLY,
    )
