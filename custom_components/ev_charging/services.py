"""Service handlers with permission checks."""

from __future__ import annotations

import logging
from dataclasses import replace

import voluptuous as vol
from homeassistant.config_entries import ConfigEntryState
from homeassistant.core import HomeAssistant, ServiceCall, callback
from homeassistant.exceptions import ServiceValidationError, Unauthorized
from homeassistant.helpers import config_validation as cv
from homeassistant.util import dt as dt_util

from . import api, corrections, efficiency, geocoding, journal
from .const import (
    ATTR_CONFIRM,
    ATTR_CONFIRM_OVERLAP,
    ATTR_ODOMETER_KM,
    ATTR_SESSION_ID,
    ATTR_SESSION_IDS,
    ATTR_VEHICLE_ID,
    CURRENT_TYPES,
    DOMAIN,
    LOCATIONS,
    SERVICE_CLOSE_FOLLOWUP,
    SERVICE_CORRECT_VEHICLE,
    SERVICE_CREATE_SESSION,
    SERVICE_DELETE_ALL_DATA,
    SERVICE_DELETE_SESSION,
    SERVICE_MERGE_SESSIONS,
    SERVICE_RESOLVE_FLAG,
    SERVICE_RETRY_ADDRESS,
    SERVICE_UPDATE_SESSION,
    UPDATE_SESSION_FIELDS,
)
from .corrections import NON_NEGATIVE, PERCENT, cv_offset_datetime
from .models import Session
from .store import SessionYearStore, async_list_session_years

_LOGGER = logging.getLogger(__name__)

_DELETE_ALL_DATA_SCHEMA = vol.Schema({vol.Required(ATTR_CONFIRM): cv.boolean})
_RETRY_ADDRESS_SCHEMA = vol.Schema({vol.Required(ATTR_SESSION_ID): cv.string})


_UPDATE_SESSION_SCHEMA = vol.Schema(
    {
        vol.Required(ATTR_SESSION_ID): cv.string,
        vol.Optional("soc_start"): PERCENT,
        vol.Optional("soc_end"): PERCENT,
        vol.Optional("odometer_km"): NON_NEGATIVE,
        vol.Optional("energy_billed_kwh"): NON_NEGATIVE,
        vol.Optional("cost"): NON_NEGATIVE,
        vol.Optional("charge_type"): vol.In(CURRENT_TYPES),
        vol.Optional("address"): cv.string,
        vol.Optional("note"): cv.string,
        vol.Optional("provider"): cv.string,
        vol.Optional("plug_end"): cv_offset_datetime,
        vol.Optional("location_conflict"): vol.All(cv.boolean, vol.In([False])),
        vol.Optional("estimate_confirmed"): cv.boolean,
        vol.Optional(ATTR_CONFIRM_OVERLAP): cv.boolean,
    }
)
_DELETE_SESSION_SCHEMA = vol.Schema({vol.Required(ATTR_SESSION_ID): cv.string})
_CLOSE_FOLLOWUP_SCHEMA = vol.Schema({vol.Required(ATTR_SESSION_ID): cv.string})
_RESOLVE_FLAG_SCHEMA = vol.Schema({vol.Required(ATTR_SESSION_ID): cv.string})
_CORRECT_VEHICLE_SCHEMA = vol.Schema(
    {
        vol.Required(ATTR_SESSION_ID): cv.string,
        vol.Required(ATTR_VEHICLE_ID): cv.string,
        vol.Optional(ATTR_CONFIRM_OVERLAP): cv.boolean,
    }
)
_MERGE_SESSIONS_SCHEMA = vol.Schema(
    {
        vol.Required(ATTR_SESSION_IDS): vol.All(cv.ensure_list, [cv.string], vol.Length(min=1)),
        vol.Required(ATTR_CONFIRM): cv.boolean,
        vol.Optional(ATTR_ODOMETER_KM, default=dict): {cv.string: NON_NEGATIVE},
    }
)
_CREATE_SESSION_SCHEMA = vol.Schema(
    {
        vol.Required("location"): vol.In(LOCATIONS),
        vol.Required("plug_start"): cv_offset_datetime,
        vol.Required("plug_end"): cv_offset_datetime,
        vol.Optional(ATTR_VEHICLE_ID): cv.string,
        vol.Optional("soc_start"): PERCENT,
        vol.Optional("soc_end"): PERCENT,
        vol.Optional("odometer_km"): NON_NEGATIVE,
        vol.Optional("energy_billed_kwh"): NON_NEGATIVE,
        vol.Optional("charge_type"): vol.In(CURRENT_TYPES),
        vol.Optional("cost"): NON_NEGATIVE,
        vol.Optional("address"): cv.string,
        vol.Optional("note"): cv.string,
        vol.Optional("provider"): cv.string,
        vol.Optional(ATTR_CONFIRM_OVERLAP): cv.boolean,
    }
)


def _now_iso() -> str:
    """Format the current moment as local ISO 8601 with offset, to the second."""
    return dt_util.now().replace(microsecond=0).isoformat()


async def _async_require_admin(hass: HomeAssistant, call: ServiceCall, *, permission: str) -> None:
    """Reject a service call unless it comes from an administrator."""
    user_id = call.context.user_id
    user = await hass.auth.async_get_user(user_id) if user_id else None
    if user is None or not user.is_admin:
        raise Unauthorized(context=call.context, permission=permission)


async def _async_handle_delete_all_data(hass: HomeAssistant, call: ServiceCall) -> None:
    """Delete every session of every year, after confirmation and admin check."""
    await _async_require_admin(hass, call, permission=SERVICE_DELETE_ALL_DATA)
    if not call.data.get(ATTR_CONFIRM):
        raise ServiceValidationError(
            translation_domain=DOMAIN, translation_key="delete_all_confirm_required"
        )

    years = await async_list_session_years(hass)
    async with api.async_replacing_data(hass):
        for year in years:
            await SessionYearStore(hass, year).async_save([])
    for entry in hass.config_entries.async_entries(DOMAIN):
        if entry.state is ConfigEntryState.LOADED and entry.runtime_data.manager is not None:
            await entry.runtime_data.manager.async_refresh_followups()
    await efficiency.async_recompute(hass)
    await journal.async_clear(hass)
    journal.add_admin(hass, SERVICE_DELETE_ALL_DATA, user_id=call.context.user_id, years=years)
    _LOGGER.info("Deleted all ev_charging session data for years: %s", years)


def _validation_error(err: corrections.SessionOperationError) -> ServiceValidationError:
    """Turn a rejected session correction into the error shown to the caller."""
    return ServiceValidationError(
        translation_domain=DOMAIN,
        translation_key=err.translation_key,
        translation_placeholders=err.translation_placeholders,
    )


async def _async_handle_retry_address(hass: HomeAssistant, call: ServiceCall) -> None:
    """Look up the address of one stored session again, after admin check."""
    await _async_require_admin(hass, call, permission=SERVICE_RETRY_ADDRESS)
    session_id = call.data[ATTR_SESSION_ID]

    settings = corrections.hub_settings(hass)
    if settings is None or not settings.geocoding_enabled or not settings.geocoding_contact:
        raise ServiceValidationError(
            translation_domain=DOMAIN, translation_key="geocoding_disabled"
        )

    for year in await async_list_session_years(hass):
        store = SessionYearStore(hass, year)
        sessions = await store.async_load()
        target = next((session for session in sessions if session.id == session_id), None)
        if target is None:
            continue
        if target.latitude is None or target.longitude is None:
            raise ServiceValidationError(
                translation_domain=DOMAIN,
                translation_key="session_no_coordinates",
                translation_placeholders={"session_id": session_id},
            )

        address = await geocoding.async_get_queue(hass).async_lookup(
            hass,
            url=settings.geocoding_url,
            contact=settings.geocoding_contact,
            latitude=target.latitude,
            longitude=target.longitude,
        )
        if address is None:
            return

        def _apply(current: list[Session], address: str = address) -> list[Session]:
            return [
                replace(
                    session, address=address, address_retry_pending=False, modified_at=_now_iso()
                )
                if session.id == session_id
                else session
                for session in current
            ]

        await store.async_update(_apply)
        journal.add_admin(
            hass,
            SERVICE_RETRY_ADDRESS,
            user_id=call.context.user_id,
            session_ids=[session_id],
            fields=["address"],
        )
        return

    raise ServiceValidationError(
        translation_domain=DOMAIN,
        translation_key="session_not_found",
        translation_placeholders={"session_id": session_id},
    )


async def _async_handle_update_session(hass: HomeAssistant, call: ServiceCall) -> None:
    """Apply a nacherfassung or correction to a stored session, after admin check."""
    await _async_require_admin(hass, call, permission=SERVICE_UPDATE_SESSION)
    session_id = call.data[ATTR_SESSION_ID]
    values = {name: call.data[name] for name in UPDATE_SESSION_FIELDS if name in call.data}
    try:
        await corrections.async_update_session(
            hass, session_id, values, confirm_overlap=call.data.get(ATTR_CONFIRM_OVERLAP, False)
        )
    except corrections.SessionOperationError as err:
        raise _validation_error(err) from err
    journal.add_admin(
        hass,
        SERVICE_UPDATE_SESSION,
        user_id=call.context.user_id,
        session_ids=[session_id],
        fields=values,
    )


async def _async_handle_delete_session(hass: HomeAssistant, call: ServiceCall) -> None:
    """Remove one stored session, after admin check."""
    await _async_require_admin(hass, call, permission=SERVICE_DELETE_SESSION)
    session_id = call.data[ATTR_SESSION_ID]
    try:
        await corrections.async_delete_session(hass, session_id)
    except corrections.SessionOperationError as err:
        raise _validation_error(err) from err
    journal.add_admin(
        hass, SERVICE_DELETE_SESSION, user_id=call.context.user_id, session_ids=[session_id]
    )


async def _async_handle_close_followup(hass: HomeAssistant, call: ServiceCall) -> None:
    """Accept a session's missing values as final, after admin check."""
    await _async_require_admin(hass, call, permission=SERVICE_CLOSE_FOLLOWUP)
    session_id = call.data[ATTR_SESSION_ID]
    try:
        await corrections.async_close_followup(hass, session_id)
    except corrections.SessionOperationError as err:
        raise _validation_error(err) from err
    journal.add_admin(
        hass,
        SERVICE_CLOSE_FOLLOWUP,
        user_id=call.context.user_id,
        session_ids=[session_id],
        fields=corrections.CLOSE_FOLLOWUP_FIELDS,
    )


async def _async_handle_resolve_flag(hass: HomeAssistant, call: ServiceCall) -> None:
    """Mark a flagged session as checked, after admin check."""
    await _async_require_admin(hass, call, permission=SERVICE_RESOLVE_FLAG)
    session_id = call.data[ATTR_SESSION_ID]
    try:
        await corrections.async_resolve_flag(hass, session_id)
    except corrections.SessionOperationError as err:
        raise _validation_error(err) from err
    journal.add_admin(
        hass,
        SERVICE_RESOLVE_FLAG,
        user_id=call.context.user_id,
        session_ids=[session_id],
        fields=corrections.RESOLVE_FLAG_FIELDS,
    )


async def _async_handle_correct_vehicle(hass: HomeAssistant, call: ServiceCall) -> None:
    """Reassign a stored session to a different vehicle, after admin check."""
    await _async_require_admin(hass, call, permission=SERVICE_CORRECT_VEHICLE)
    session_id = call.data[ATTR_SESSION_ID]
    try:
        await corrections.async_correct_vehicle(
            hass,
            session_id,
            call.data[ATTR_VEHICLE_ID],
            confirm_overlap=call.data.get(ATTR_CONFIRM_OVERLAP, False),
        )
    except corrections.SessionOperationError as err:
        raise _validation_error(err) from err
    journal.add_admin(
        hass,
        SERVICE_CORRECT_VEHICLE,
        user_id=call.context.user_id,
        session_ids=[session_id],
        fields=corrections.CORRECT_VEHICLE_FIELDS,
    )


async def _async_handle_create_session(hass: HomeAssistant, call: ServiceCall) -> None:
    """Fully reconstruct a past charging session by hand, after admin check."""
    await _async_require_admin(hass, call, permission=SERVICE_CREATE_SESSION)
    fields = dict(call.data)
    confirm_overlap = fields.pop(ATTR_CONFIRM_OVERLAP, False)
    try:
        created = await corrections.async_create_session(
            hass, fields, confirm_overlap=confirm_overlap
        )
    except corrections.SessionOperationError as err:
        raise _validation_error(err) from err
    journal.add_admin(
        hass,
        SERVICE_CREATE_SESSION,
        user_id=call.context.user_id,
        session_ids=[created.id],
        fields=fields,
    )


async def _async_handle_merge_sessions(hass: HomeAssistant, call: ServiceCall) -> None:
    """Replace the selected sessions by one merged session, after admin check and confirmation."""
    await _async_require_admin(hass, call, permission=SERVICE_MERGE_SESSIONS)
    if not call.data.get(ATTR_CONFIRM):
        raise ServiceValidationError(
            translation_domain=DOMAIN, translation_key="merge_confirm_required"
        )
    odometer_inputs = dict(call.data[ATTR_ODOMETER_KM])
    try:
        merged = await corrections.async_merge_sessions(
            hass, call.data[ATTR_SESSION_IDS], odometer_inputs
        )
    except corrections.SessionMergeError as err:
        first = err.check.violations[0]
        raise ServiceValidationError(
            translation_domain=DOMAIN,
            translation_key=f"merge_{first}",
            translation_placeholders={"sessions": ", ".join(err.check.missing_odometer)},
        ) from err
    except corrections.SessionNotFoundError as err:
        raise ServiceValidationError(
            translation_domain=DOMAIN,
            translation_key="merge_session_not_found",
            translation_placeholders={"session_id": err.session_id},
        ) from err
    except corrections.SessionOperationError as err:
        raise _validation_error(err) from err
    journal.add_admin(
        hass,
        SERVICE_MERGE_SESSIONS,
        user_id=call.context.user_id,
        session_ids=call.data[ATTR_SESSION_IDS],
        fields=[ATTR_ODOMETER_KM] if odometer_inputs else [],
        merged_session_id=merged.id,
    )


@callback
def async_setup_services(hass: HomeAssistant) -> None:
    """Register the domain's services, once per Home Assistant run."""
    if hass.services.has_service(DOMAIN, SERVICE_DELETE_ALL_DATA):
        return

    async def _delete_all_data(call: ServiceCall) -> None:
        await _async_handle_delete_all_data(hass, call)

    async def _retry_address(call: ServiceCall) -> None:
        await _async_handle_retry_address(hass, call)

    async def _update_session(call: ServiceCall) -> None:
        await _async_handle_update_session(hass, call)

    async def _delete_session(call: ServiceCall) -> None:
        await _async_handle_delete_session(hass, call)

    async def _close_followup(call: ServiceCall) -> None:
        await _async_handle_close_followup(hass, call)

    async def _resolve_flag(call: ServiceCall) -> None:
        await _async_handle_resolve_flag(hass, call)

    async def _correct_vehicle(call: ServiceCall) -> None:
        await _async_handle_correct_vehicle(hass, call)

    async def _create_session(call: ServiceCall) -> None:
        await _async_handle_create_session(hass, call)

    async def _merge_sessions(call: ServiceCall) -> None:
        await _async_handle_merge_sessions(hass, call)

    hass.services.async_register(
        DOMAIN, SERVICE_DELETE_ALL_DATA, _delete_all_data, schema=_DELETE_ALL_DATA_SCHEMA
    )
    hass.services.async_register(
        DOMAIN, SERVICE_RETRY_ADDRESS, _retry_address, schema=_RETRY_ADDRESS_SCHEMA
    )
    hass.services.async_register(
        DOMAIN, SERVICE_UPDATE_SESSION, _update_session, schema=_UPDATE_SESSION_SCHEMA
    )
    hass.services.async_register(
        DOMAIN, SERVICE_DELETE_SESSION, _delete_session, schema=_DELETE_SESSION_SCHEMA
    )
    hass.services.async_register(
        DOMAIN, SERVICE_CLOSE_FOLLOWUP, _close_followup, schema=_CLOSE_FOLLOWUP_SCHEMA
    )
    hass.services.async_register(
        DOMAIN, SERVICE_RESOLVE_FLAG, _resolve_flag, schema=_RESOLVE_FLAG_SCHEMA
    )
    hass.services.async_register(
        DOMAIN, SERVICE_CORRECT_VEHICLE, _correct_vehicle, schema=_CORRECT_VEHICLE_SCHEMA
    )
    hass.services.async_register(
        DOMAIN, SERVICE_CREATE_SESSION, _create_session, schema=_CREATE_SESSION_SCHEMA
    )
    hass.services.async_register(
        DOMAIN, SERVICE_MERGE_SESSIONS, _merge_sessions, schema=_MERGE_SESSIONS_SCHEMA
    )


@callback
def async_unload_services(hass: HomeAssistant) -> None:
    """Remove the domain's services."""
    hass.services.async_remove(DOMAIN, SERVICE_DELETE_ALL_DATA)
    hass.services.async_remove(DOMAIN, SERVICE_RETRY_ADDRESS)
    hass.services.async_remove(DOMAIN, SERVICE_UPDATE_SESSION)
    hass.services.async_remove(DOMAIN, SERVICE_DELETE_SESSION)
    hass.services.async_remove(DOMAIN, SERVICE_CLOSE_FOLLOWUP)
    hass.services.async_remove(DOMAIN, SERVICE_RESOLVE_FLAG)
    hass.services.async_remove(DOMAIN, SERVICE_CORRECT_VEHICLE)
    hass.services.async_remove(DOMAIN, SERVICE_CREATE_SESSION)
    hass.services.async_remove(DOMAIN, SERVICE_MERGE_SESSIONS)
