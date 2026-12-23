"""Config flow for the ev_charging integration."""

from __future__ import annotations

from typing import Any
from urllib.parse import urlparse

import voluptuous as vol
from homeassistant.config_entries import (
    ConfigEntry,
    ConfigFlow,
    ConfigFlowResult,
    ConfigSubentry,
    ConfigSubentryFlow,
    SubentryFlowResult,
)
from homeassistant.core import HomeAssistant
from homeassistant.data_entry_flow import SectionConfig, section
from homeassistant.helpers.selector import (
    BooleanSelector,
    ConstantSelector,
    ConstantSelectorConfig,
    EntitySelector,
    ObjectSelector,
    ObjectSelectorConfig,
    SelectOptionDict,
    SelectSelector,
    SelectSelectorConfig,
    SelectSelectorMode,
    TextSelector,
)
from homeassistant.helpers.translation import async_get_translations

from . import mappings, resolver
from .const import (
    API_SETTING_DEFAULTS,
    CARD_TYPE_EMAID,
    CARD_TYPE_RFID,
    CONF_API_ALLOWED_USERS,
    CONF_API_ENABLED,
    CONF_API_INCLUDE_ADDRESS,
    CONF_API_RETENTION_DAYS,
    CONF_API_VEHICLES,
    CONF_DATA_TRANSFER_ENABLED,
    CONF_VEHICLE_SEQUENCE,
    CONF_WALLBOX_SEQUENCE,
    CONFIG_ENTRY_MINOR_VERSION,
    CONFIG_ENTRY_VERSION,
    COST_MODE_DYNAMIC,
    COST_MODES,
    CURRENT_TYPE_AC,
    CURRENT_TYPES,
    DEFAULT_DIRECT_READ_PORT,
    DEFAULT_DIRECT_READ_UNIT_ID,
    DEFAULT_IDENTIFICATION_WINDOW_S,
    DEFAULT_POWER_THRESHOLD_KW,
    DEFAULT_START_DEBOUNCE_S,
    DOMAIN,
    INVALID_CARD_UIDS,
    MAX_DIRECT_READ_PORT,
    MAX_DIRECT_READ_UNIT_ID,
    MAX_IDENTIFICATION_WINDOW_S,
    MAX_START_DEBOUNCE_S,
    MAX_UPDATE_INTERVAL_S,
    MIN_DIRECT_READ_PORT,
    MIN_DIRECT_READ_UNIT_ID,
    MIN_IDENTIFICATION_WINDOW_S,
    MIN_START_DEBOUNCE_S,
    MIN_UPDATE_INTERVAL_S,
    NO_VEHICLE_INTEGRATION,
    NOTIFY_DOMAIN,
    NOTIFY_SERVICES_EXCLUDED,
    NOTIFY_TARGET_ENTITY,
    NOTIFY_TARGET_KINDS,
    NOTIFY_TARGET_SERVICE,
    ROLE_IDENTIFICATION,
    SOLAR_VALUATIONS,
    SUBENTRY_TYPE_VEHICLE,
    SUBENTRY_TYPE_WALLBOX,
    TITLE,
    VEHICLE_ID_PREFIX,
    WALLBOX_ID_PREFIX,
)
from .models import (
    Card,
    EntityRole,
    HubSettings,
    NotifyTarget,
    Vehicle,
    Wallbox,
    normalize_card_uid,
)

# Shown in the vehicle dialog's identification hint when no value can be read.
NO_IDENTIFICATION_HINT = "-"


def _entity_id(role: EntityRole | None) -> str | None:
    """Return a role's stored entity_id, for use as a form default."""
    return role.entity_id if role is not None else None


async def _async_selector_translations(hass: HomeAssistant) -> dict[str, str]:
    """Return this integration's "selector" category translations for the active language."""
    return await async_get_translations(
        hass, hass.config.language, "selector", integrations=[DOMAIN]
    )


async def _async_device_choices(
    hass: HomeAssistant, *, kind: str, current_mapping_id: str | None
) -> tuple[list[SelectOptionDict], list[str]]:
    """Return selectable device options for kind, plus texts for excluded devices.

    A device is offered when its source integration is installed and at
    least min_version, or when it is the subentry's already-chosen device:
    reconfiguring never silently drops the current choice, even if its
    integration was since removed or downgraded.
    """
    all_mappings = await mappings.async_get_mappings(hass)
    candidates = mappings.mappings_for_kind(all_mappings, kind)
    translations = await _async_selector_translations(hass)
    not_installed = translations[
        f"component.{DOMAIN}.selector.mapping_status.options.not_installed"
    ]
    too_old = translations[f"component.{DOMAIN}.selector.mapping_status.options.too_old"]

    options: list[SelectOptionDict] = []
    excluded_texts: list[str] = []
    for candidate in candidates:
        meets = await resolver.async_integration_meets_min_version(
            hass, candidate.integration_domain, candidate.min_version
        )
        if meets or candidate.id == current_mapping_id:
            options.append(SelectOptionDict(value=candidate.id, label=candidate.device_label))
        else:
            template = not_installed if meets is None else too_old
            excluded_texts.append(
                template.format(device=candidate.device_label, min_version=candidate.min_version)
            )
    return options, excluded_texts


def _excluded_devices_section(excluded_texts: list[str]) -> dict[Any, Any]:
    """Return schema entries for a collapsed section listing excluded devices, if any.

    Each device gets its own read-only ConstantSelector field: HA does not
    support embedded line breaks in a single field's text, and the field's
    own name is never shown for a constant selector, so a dynamic key per
    device needs no matching translation.
    """
    if not excluded_texts:
        return {}
    fields = {
        vol.Optional(f"excluded_{index}", default=True): ConstantSelector(
            ConstantSelectorConfig(value=True, label=text)
        )
        for index, text in enumerate(excluded_texts)
    }
    return {vol.Required("excluded"): section(vol.Schema(fields), SectionConfig(collapsed=True))}


async def _async_no_vehicle_integration_label(hass: HomeAssistant) -> str:
    """Return the translated label for "no online integration" in the vehicle device step.

    Unlike device options, this text is not a proper noun from a mapping
    file and must come from translations/ like any other user-visible text.
    """
    translations = await _async_selector_translations(hass)
    return translations[f"component.{DOMAIN}.selector.vehicle_mapping_id.options.none"]


# Fields of the notifications section of the global settings, in dialog order.
_NOTIFICATION_SWITCHES = (
    "persistent_enabled",
    "persistent_on_session_end",
    "persistent_on_error",
)
_NOTIFICATION_OCCASIONS = (
    "notify_on_session_start",
    "notify_on_session_end",
    "notify_on_external_start",
    "notify_on_external_end",
    "notify_on_error",
    "notify_on_followup",
)
_NOTIFY_TARGET_FIELDS = ("notify_target_1", "notify_target_2")


def _notify_target_value(target: NotifyTarget) -> str:
    """Return the selector value of a notification target, which carries its kind."""
    return f"{target.kind}:{target.target}"


def _notify_target_from_value(value: str | None) -> NotifyTarget | None:
    """Return the notification target a selector value stands for."""
    if not value:
        return None
    kind, _, target = value.partition(":")
    if kind not in NOTIFY_TARGET_KINDS or not target:
        return None
    return NotifyTarget(kind=kind, target=target)


async def _async_notify_target_options(
    hass: HomeAssistant, current: tuple[NotifyTarget | None, ...]
) -> list[SelectOptionDict]:
    """Offer every notify entity and every classic notify service in one list.

    A target that is configured but no longer exists stays selectable, so
    saving the dialog never drops it silently.
    """
    translations = await _async_selector_translations(hass)
    kind_labels = {
        kind: translations.get(
            f"component.{DOMAIN}.selector.notify_target_kind.options.{kind}", kind
        )
        for kind in NOTIFY_TARGET_KINDS
    }
    options: list[SelectOptionDict] = []
    for state in sorted(hass.states.async_all(NOTIFY_DOMAIN), key=lambda item: item.entity_id):
        target = NotifyTarget(kind=NOTIFY_TARGET_ENTITY, target=state.entity_id)
        options.append(
            SelectOptionDict(
                value=_notify_target_value(target),
                label=f"{state.name} ({state.entity_id}, {kind_labels[NOTIFY_TARGET_ENTITY]})",
            )
        )
    for name in sorted(hass.services.async_services_for_domain(NOTIFY_DOMAIN)):
        if name in NOTIFY_SERVICES_EXCLUDED:
            continue
        target = NotifyTarget(kind=NOTIFY_TARGET_SERVICE, target=f"{NOTIFY_DOMAIN}.{name}")
        options.append(
            SelectOptionDict(
                value=_notify_target_value(target),
                label=f"{target.target} ({kind_labels[NOTIFY_TARGET_SERVICE]})",
            )
        )
    offered = {option["value"] for option in options}
    for target in current:
        if target is not None and _notify_target_value(target) not in offered:
            options.append(
                SelectOptionDict(
                    value=_notify_target_value(target),
                    label=f"{target.target} ({kind_labels[target.kind]})",
                )
            )
    return options


def _is_http_url(value: str) -> bool:
    """Whether value is an http or https URL with a host."""
    parsed = urlparse(value.strip())
    return parsed.scheme in ("http", "https") and bool(parsed.netloc)


class EvChargingConfigFlow(ConfigFlow, domain=DOMAIN):
    """Handle a config flow for ev_charging."""

    VERSION = CONFIG_ENTRY_VERSION
    MINOR_VERSION = CONFIG_ENTRY_MINOR_VERSION

    async def async_step_user(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """Confirm the setup. Global settings start at their defaults."""
        if user_input is None:
            return self.async_show_form(step_id="user")

        data = {
            CONF_WALLBOX_SEQUENCE: 0,
            CONF_VEHICLE_SEQUENCE: 0,
            CONF_DATA_TRANSFER_ENABLED: False,
            **API_SETTING_DEFAULTS,
            **HubSettings().to_dict(),
        }
        return self.async_create_entry(title=TITLE, data=data)

    async def async_step_reconfigure(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        """Edit the global settings of the hub entry."""
        entry = self._get_reconfigure_entry()
        defaults = HubSettings.from_dict(entry.data)
        errors: dict[str, str] = {}

        if user_input is not None:
            errors = self._validate_settings(user_input)
            notifications = user_input.get("notifications", {})
            targets = [
                _notify_target_from_value(notifications.get(name)) for name in _NOTIFY_TARGET_FIELDS
            ]
            if targets[0] is not None and targets[0] == targets[1]:
                errors["base"] = "notify_target_duplicate"
            if not errors:
                settings = HubSettings(
                    update_interval_s=user_input["update_interval_s"],
                    solar_valuation=user_input["solar_valuation"],
                    geocoding_enabled=user_input["geocoding_enabled"],
                    geocoding_url=user_input["geocoding_url"],
                    geocoding_contact=user_input.get("geocoding_contact") or None,
                    estimate_uncertain_threshold_pct=user_input["estimate_uncertain_threshold_pct"],
                    grid_power=resolver.build_role(self.hass, user_input.get("grid_power") or None),
                    grid_power_inverted=user_input["grid_power_inverted"],
                    grid_import=resolver.build_role(
                        self.hass, user_input.get("grid_import") or None
                    ),
                    grid_export=resolver.build_role(
                        self.hass, user_input.get("grid_export") or None
                    ),
                    price_grid=resolver.build_role(self.hass, user_input.get("price_grid") or None),
                    price_grid_fixed=user_input.get("price_grid_fixed"),
                    price_feed_in=resolver.build_role(
                        self.hass, user_input.get("price_feed_in") or None
                    ),
                    price_feed_in_fixed=user_input.get("price_feed_in_fixed"),
                    notify_target_1=targets[0],
                    notify_target_2=targets[1],
                    **{
                        name: bool(notifications.get(name, getattr(defaults, name)))
                        for name in (*_NOTIFICATION_SWITCHES, *_NOTIFICATION_OCCASIONS)
                    },
                )
                return self.async_update_reload_and_abort(
                    entry,
                    data={
                        **entry.data,
                        **settings.to_dict(),
                        CONF_DATA_TRANSFER_ENABLED: bool(user_input[CONF_DATA_TRANSFER_ENABLED]),
                        **_api_settings(user_input.get("api")),
                    },
                )

        target_options = await _async_notify_target_options(self.hass, defaults.notify_targets)
        return self.async_show_form(
            step_id="reconfigure",
            data_schema=self._settings_schema(
                defaults=defaults,
                target_options=target_options,
                data_transfer_enabled=entry.data.get(CONF_DATA_TRANSFER_ENABLED, False),
                api_section=await self._async_api_section(entry),
            ),
            errors=errors,
        )

    def _validate_settings(self, user_input: dict[str, Any]) -> dict[str, str]:
        errors: dict[str, str] = {}
        if not (MIN_UPDATE_INTERVAL_S <= user_input["update_interval_s"] <= MAX_UPDATE_INTERVAL_S):
            errors["update_interval_s"] = "update_interval_out_of_range"
        if user_input["geocoding_enabled"] and not user_input.get("geocoding_contact"):
            errors["geocoding_contact"] = "geocoding_contact_required"
        if user_input["geocoding_enabled"] and not _is_http_url(user_input["geocoding_url"]):
            errors["geocoding_url"] = "geocoding_url_invalid"
        if not (0 < user_input["estimate_uncertain_threshold_pct"] <= 100):
            errors["estimate_uncertain_threshold_pct"] = "estimate_uncertain_threshold_out_of_range"
        if user_input.get("grid_power") and (
            user_input.get("grid_import") or user_input.get("grid_export")
        ):
            errors["grid_power"] = "grid_source_conflict"
        if user_input.get("price_grid") and user_input.get("price_grid_fixed") is not None:
            errors["price_grid"] = "price_source_conflict"
        if user_input.get("price_feed_in") and user_input.get("price_feed_in_fixed") is not None:
            errors["price_feed_in"] = "price_source_conflict"
        return errors

    def _settings_schema(
        self,
        *,
        defaults: HubSettings,
        target_options: list[SelectOptionDict],
        data_transfer_enabled: bool,
        api_section: section,
    ) -> vol.Schema:
        d = defaults
        target_selector = SelectSelector(
            SelectSelectorConfig(options=target_options, mode=SelectSelectorMode.DROPDOWN)
        )
        notifications: dict[Any, Any] = {
            vol.Required(name, default=getattr(d, name)): bool for name in _NOTIFICATION_SWITCHES
        }
        for name, target in zip(_NOTIFY_TARGET_FIELDS, d.notify_targets, strict=True):
            suggested = _notify_target_value(target) if target is not None else None
            notifications[vol.Optional(name, description={"suggested_value": suggested})] = (
                target_selector
            )
        notifications.update(
            {vol.Required(name, default=getattr(d, name)): bool for name in _NOTIFICATION_OCCASIONS}
        )
        return vol.Schema(
            {
                vol.Required("update_interval_s", default=d.update_interval_s): vol.Coerce(int),
                vol.Required("solar_valuation", default=d.solar_valuation): SelectSelector(
                    SelectSelectorConfig(
                        options=list(SOLAR_VALUATIONS), translation_key="solar_valuation"
                    )
                ),
                vol.Required("geocoding_enabled", default=d.geocoding_enabled): bool,
                vol.Required("geocoding_url", default=d.geocoding_url): str,
                vol.Optional(
                    "geocoding_contact",
                    description={"suggested_value": d.geocoding_contact},
                ): str,
                vol.Required(
                    "estimate_uncertain_threshold_pct",
                    default=d.estimate_uncertain_threshold_pct,
                ): vol.Coerce(float),
                vol.Optional(
                    "grid_power", description={"suggested_value": _entity_id(d.grid_power)}
                ): vol.Any(None, EntitySelector()),
                vol.Required("grid_power_inverted", default=d.grid_power_inverted): bool,
                vol.Optional(
                    "grid_import", description={"suggested_value": _entity_id(d.grid_import)}
                ): vol.Any(None, EntitySelector()),
                vol.Optional(
                    "grid_export", description={"suggested_value": _entity_id(d.grid_export)}
                ): vol.Any(None, EntitySelector()),
                vol.Optional(
                    "price_grid", description={"suggested_value": _entity_id(d.price_grid)}
                ): vol.Any(None, EntitySelector()),
                vol.Optional("price_grid_fixed", default=d.price_grid_fixed): vol.Any(
                    None, vol.Coerce(float)
                ),
                vol.Optional(
                    "price_feed_in", description={"suggested_value": _entity_id(d.price_feed_in)}
                ): vol.Any(None, EntitySelector()),
                vol.Optional("price_feed_in_fixed", default=d.price_feed_in_fixed): vol.Any(
                    None, vol.Coerce(float)
                ),
                vol.Required(CONF_DATA_TRANSFER_ENABLED, default=data_transfer_enabled): bool,
                vol.Required("notifications"): section(
                    vol.Schema(notifications), SectionConfig(collapsed=True)
                ),
                vol.Optional("api"): api_section,
            }
        )

    async def _async_api_section(self, entry: ConfigEntry) -> section:
        """Return the section with the settings of the sessions API."""
        current = {key: entry.data.get(key, value) for key, value in API_SETTING_DEFAULTS.items()}
        users = {
            user.id: user.name or user.id
            for user in await self.hass.auth.async_get_users()
            if user.is_active and not user.system_generated
        }
        vehicles = {
            vehicle.id: vehicle.name
            for subentry in entry.subentries.values()
            if subentry.subentry_type == SUBENTRY_TYPE_VEHICLE
            and not (vehicle := Vehicle.from_dict(subentry.data)).is_guest
        }
        # A removed vehicle stays selectable, so saving does not withdraw its history.
        for vehicle_id in current[CONF_API_VEHICLES]:
            vehicles.setdefault(vehicle_id, vehicle_id)

        def _multi(options: dict[str, str]) -> SelectSelector:
            return SelectSelector(
                SelectSelectorConfig(
                    options=[SelectOptionDict(value=k, label=v) for k, v in options.items()],
                    multiple=True,
                    mode=SelectSelectorMode.DROPDOWN,
                )
            )

        return section(
            vol.Schema(
                {
                    vol.Required(CONF_API_ENABLED, default=current[CONF_API_ENABLED]): bool,
                    vol.Required(
                        CONF_API_ALLOWED_USERS,
                        default=[u for u in current[CONF_API_ALLOWED_USERS] if u in users],
                    ): _multi(users),
                    vol.Required(
                        CONF_API_INCLUDE_ADDRESS, default=current[CONF_API_INCLUDE_ADDRESS]
                    ): bool,
                    vol.Required(CONF_API_VEHICLES, default=current[CONF_API_VEHICLES]): _multi(
                        vehicles
                    ),
                    vol.Required(
                        CONF_API_RETENTION_DAYS, default=current[CONF_API_RETENTION_DAYS]
                    ): vol.All(vol.Coerce(int), vol.Range(min=0)),
                }
            ),
            SectionConfig(collapsed=True),
        )

    @classmethod
    def async_get_supported_subentry_types(
        cls, config_entry: ConfigEntry
    ) -> dict[str, type[ConfigSubentryFlow]]:
        """Return subentries supported by this handler."""
        return {
            SUBENTRY_TYPE_WALLBOX: WallboxSubentryFlow,
            SUBENTRY_TYPE_VEHICLE: VehicleSubentryFlow,
        }


def _api_settings(user_input: dict[str, Any] | None) -> dict[str, Any]:
    """Return the settings of the API section, nothing if it was not submitted."""
    if user_input is None:
        return {}
    return {key: user_input[key] for key in API_SETTING_DEFAULTS}


def _allocate_id(entry: ConfigEntry, hass: Any, *, sequence_key: str, prefix: str) -> str:
    """Return the next id for a sequence, persisting the new high-water mark.

    The sequence is stored on the hub entry so that a removed subentry never
    hands its id to a later one.
    """
    next_seq = entry.data.get(sequence_key, 0) + 1
    hass.config_entries.async_update_entry(entry, data={**entry.data, sequence_key: next_seq})
    return f"{prefix}{next_seq:03d}"


class WallboxSubentryFlow(ConfigSubentryFlow):
    """Handle creating and editing the wallbox subentry."""

    def __init__(self) -> None:
        """Initialize flow state carried between steps."""
        self._subentry: ConfigSubentry | None = None
        self._pending: dict[str, Any] = {}

    @property
    def _entry(self) -> ConfigEntry:
        return self.hass.config_entries.async_get_known_entry(self.handler[0])

    async def async_step_user(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        """Choose the wallbox's device. Only one wallbox instance is allowed."""
        if self._entry.get_subentries_of_type(SUBENTRY_TYPE_WALLBOX):
            return self.async_abort(reason="single_wallbox_allowed")
        return await self._async_device_step(user_input, subentry=None)

    async def async_step_reconfigure(
        self, user_input: dict[str, Any] | None = None
    ) -> SubentryFlowResult:
        """Change the wallbox's chosen device."""
        return await self._async_device_step(user_input, subentry=self._get_reconfigure_subentry())

    async def _async_device_step(
        self, user_input: dict[str, Any] | None, *, subentry: ConfigSubentry | None
    ) -> SubentryFlowResult:
        """Device choice: always the first step, mandatory for a wallbox.

        plug_state is always mandatory, so a wallbox always needs a
        mapping to classify it.
        """
        step_id = "reconfigure" if subentry else "user"
        self._subentry = subentry
        current_mapping_id = Wallbox.from_dict(subentry.data).mapping_id if subentry else None

        if user_input is not None:
            self._pending = {"mapping_id": user_input["mapping_id"]}
            if subentry is not None:
                return await self.async_step_details_reconfigure()
            return await self.async_step_details()

        options, excluded_texts = await _async_device_choices(
            self.hass, kind=SUBENTRY_TYPE_WALLBOX, current_mapping_id=current_mapping_id
        )
        schema = vol.Schema(
            {
                vol.Required("mapping_id", default=current_mapping_id): SelectSelector(
                    SelectSelectorConfig(options=options)
                ),
                **_excluded_devices_section(excluded_texts),
            }
        )
        return self.async_show_form(step_id=step_id, data_schema=schema)

    async def async_step_details(
        self, user_input: dict[str, Any] | None = None
    ) -> SubentryFlowResult:
        """Wallbox master data and entity roles, entered after the device is chosen."""
        return await self._async_details_step(user_input, step_id="details")

    async def async_step_details_reconfigure(
        self, user_input: dict[str, Any] | None = None
    ) -> SubentryFlowResult:
        """Wallbox master data and entity roles, entered after the device is chosen (edit)."""
        return await self._async_details_step(user_input, step_id="details_reconfigure")

    async def _async_details_step(
        self, user_input: dict[str, Any] | None, *, step_id: str
    ) -> SubentryFlowResult:
        defaults = Wallbox.from_dict(self._subentry.data) if self._subentry else None
        device_mapping = await resolver.async_get_mapping(self.hass, self._pending["mapping_id"])
        has_register = (
            device_mapping is not None and device_mapping.role_register(ROLE_IDENTIFICATION)
        ) is not None
        errors: dict[str, str] = {}

        if user_input is not None:
            roles = user_input.pop("roles")
            user_input.update(roles)
            expert = user_input.pop("expert")
            user_input.update(expert)
            user_input["manufacturer"] = user_input.get("manufacturer") or None
            user_input["model"] = user_input.get("model") or None
            user_input["host"] = (user_input.get("host") or "").strip() or None
            errors = self._validate(user_input)
            if not errors:
                self._pending.update(user_input)
                return self._finish()

        return self.async_show_form(
            step_id=step_id,
            data_schema=self._schema(defaults=defaults, has_register=has_register),
            errors=errors,
        )

    def _validate(self, user_input: dict[str, Any]) -> dict[str, str]:
        errors: dict[str, str] = {}
        if not (MIN_START_DEBOUNCE_S <= user_input["start_debounce_s"] <= MAX_START_DEBOUNCE_S):
            errors["start_debounce_s"] = "start_debounce_out_of_range"
        if not (
            MIN_IDENTIFICATION_WINDOW_S
            <= user_input["identification_window_s"]
            <= MAX_IDENTIFICATION_WINDOW_S
        ):
            errors["identification_window_s"] = "identification_window_out_of_range"
        if user_input["max_power_kw"] <= 0:
            errors["max_power_kw"] = "must_be_positive"
        if user_input.get("power_threshold_kw", 0) < 0:
            errors["power_threshold_kw"] = "must_not_be_negative"
        if not user_input.get("charge_power"):
            errors["charge_power"] = "charge_power_required"
        if not user_input.get("plug_state"):
            errors["plug_state"] = "plug_state_required"
        if not user_input.get("energy_total") and not user_input.get("energy_session"):
            errors["energy_total"] = "energy_counter_required"

        # Host, port and unit id are only looked at while the identification is
        # read from the register.
        if user_input.get("identification_from_register"):
            if not user_input["host"]:
                errors["host"] = "host_required"
            if not (MIN_DIRECT_READ_PORT <= user_input["port"] <= MAX_DIRECT_READ_PORT):
                errors["port"] = "port_out_of_range"
            if not (MIN_DIRECT_READ_UNIT_ID <= user_input["unit_id"] <= MAX_DIRECT_READ_UNIT_ID):
                errors["unit_id"] = "unit_id_out_of_range"
            if user_input.get("identification"):
                errors["identification"] = "identification_source_conflict"
        return errors

    def _subentry_wallbox(self) -> Wallbox:
        assert self._subentry is not None
        return Wallbox.from_dict(self._subentry.data)

    def _finish(self) -> SubentryFlowResult:
        data = self._pending
        wallbox_kwargs = dict(
            name=data["name"],
            manufacturer=data["manufacturer"],
            model=data["model"],
            current_type=data["current_type"],
            max_power_kw=data["max_power_kw"],
            power_threshold_kw=data["power_threshold_kw"],
            start_debounce_s=data["start_debounce_s"],
            identification_window_s=data["identification_window_s"],
            host=data["host"],
            port=data["port"],
            unit_id=data["unit_id"],
            identification_from_register=data.get("identification_from_register", False),
            mapping_id=data["mapping_id"],
            charge_power=resolver.build_role(self.hass, data.get("charge_power")),
            energy_total=resolver.build_role(self.hass, data.get("energy_total")),
            energy_session=resolver.build_role(self.hass, data.get("energy_session")),
            plug_state=resolver.build_role(self.hass, data.get("plug_state")),
            identification=resolver.build_role(self.hass, data.get("identification")),
            error=resolver.build_role(self.hass, data.get("error")),
        )

        if self._subentry:
            wallbox = Wallbox(id=self._subentry_wallbox().id, **wallbox_kwargs)
            return self.async_update_reload_and_abort(
                self._entry, self._subentry, title=wallbox.name, data=wallbox.to_dict()
            )

        wallbox_id = _allocate_id(
            self._entry, self.hass, sequence_key=CONF_WALLBOX_SEQUENCE, prefix=WALLBOX_ID_PREFIX
        )
        wallbox = Wallbox(id=wallbox_id, **wallbox_kwargs)
        result = self.async_create_entry(title=wallbox.name, data=wallbox.to_dict())
        self.hass.config_entries.async_schedule_reload(self._entry.entry_id)
        return result

    def _schema(self, *, defaults: Wallbox | None, has_register: bool) -> vol.Schema:
        d = defaults
        register_field: dict[Any, Any] = {}
        if has_register:
            register_field = {
                vol.Optional(
                    "identification_from_register",
                    default=d.identification_from_register if d else False,
                ): bool
            }
        return vol.Schema(
            {
                vol.Required("name", default=d.name if d else vol.UNDEFINED): str,
                vol.Optional(
                    "manufacturer",
                    description={"suggested_value": d.manufacturer if d else None},
                ): str,
                vol.Optional("model", description={"suggested_value": d.model if d else None}): str,
                vol.Required(
                    "current_type", default=d.current_type if d else CURRENT_TYPE_AC
                ): SelectSelector(
                    SelectSelectorConfig(
                        options=list(CURRENT_TYPES), translation_key="current_type"
                    )
                ),
                vol.Required(
                    "max_power_kw", default=d.max_power_kw if d else vol.UNDEFINED
                ): vol.Coerce(float),
                vol.Required("roles"): section(
                    vol.Schema(
                        {
                            vol.Optional(
                                "charge_power",
                                description={
                                    "suggested_value": _entity_id(d.charge_power) if d else None
                                },
                            ): vol.Any(None, EntitySelector()),
                            vol.Optional(
                                "energy_total",
                                description={
                                    "suggested_value": _entity_id(d.energy_total) if d else None
                                },
                            ): vol.Any(None, EntitySelector()),
                            vol.Optional(
                                "energy_session",
                                description={
                                    "suggested_value": _entity_id(d.energy_session) if d else None
                                },
                            ): vol.Any(None, EntitySelector()),
                            vol.Optional(
                                "plug_state",
                                description={
                                    "suggested_value": _entity_id(d.plug_state) if d else None
                                },
                            ): vol.Any(None, EntitySelector()),
                            vol.Optional(
                                "identification",
                                description={
                                    "suggested_value": _entity_id(d.identification) if d else None
                                },
                            ): vol.Any(None, EntitySelector()),
                            **register_field,
                            vol.Optional(
                                "error",
                                description={"suggested_value": _entity_id(d.error) if d else None},
                            ): vol.Any(None, EntitySelector()),
                        }
                    ),
                    SectionConfig(collapsed=False),
                ),
                vol.Required("expert"): section(
                    vol.Schema(
                        {
                            vol.Required(
                                "power_threshold_kw",
                                default=(d.power_threshold_kw if d else DEFAULT_POWER_THRESHOLD_KW),
                            ): vol.Coerce(float),
                            vol.Required(
                                "start_debounce_s",
                                default=(d.start_debounce_s if d else DEFAULT_START_DEBOUNCE_S),
                            ): vol.Coerce(int),
                            vol.Required(
                                "identification_window_s",
                                default=(
                                    d.identification_window_s
                                    if d
                                    else DEFAULT_IDENTIFICATION_WINDOW_S
                                ),
                            ): vol.Coerce(int),
                            vol.Optional(
                                "host", description={"suggested_value": d.host if d else None}
                            ): str,
                            vol.Required(
                                "port", default=d.port if d else DEFAULT_DIRECT_READ_PORT
                            ): vol.Coerce(int),
                            vol.Required(
                                "unit_id",
                                default=d.unit_id if d else DEFAULT_DIRECT_READ_UNIT_ID,
                            ): vol.Coerce(int),
                        }
                    ),
                    SectionConfig(collapsed=True),
                ),
            }
        )


class VehicleSubentryFlow(ConfigSubentryFlow):
    """Handle creating and editing a vehicle subentry, including its cards."""

    def __init__(self) -> None:
        """Initialize flow state carried between steps."""
        self._subentry: ConfigSubentry | None = None
        self._pending: dict[str, Any] = {}

    @property
    def _entry(self) -> ConfigEntry:
        return self.hass.config_entries.async_get_known_entry(self.handler[0])

    async def async_step_user(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        """Choose the vehicle's device, if any."""
        return await self._async_device_step(user_input, subentry=None)

    async def async_step_reconfigure(
        self, user_input: dict[str, Any] | None = None
    ) -> SubentryFlowResult:
        """Change the vehicle's chosen device."""
        return await self._async_device_step(user_input, subentry=self._get_reconfigure_subentry())

    async def _async_device_step(
        self, user_input: dict[str, Any] | None, *, subentry: ConfigSubentry | None
    ) -> SubentryFlowResult:
        """Device choice: always the first step, optional for a vehicle.

        charge_state and charge_type are optional roles; a guest
        vehicle or one tracked only via soc/odometer/location needs no
        device at all, selected explicitly as NO_VEHICLE_INTEGRATION rather
        than left blank. Becomes mandatory only once one of those roles is
        assigned, checked in the details step.
        """
        step_id = "reconfigure" if subentry else "user"
        self._subentry = subentry
        current_mapping_id = Vehicle.from_dict(subentry.data).mapping_id if subentry else None

        if user_input is not None:
            raw_mapping_id = user_input["mapping_id"]
            self._pending = {
                "mapping_id": None if raw_mapping_id == NO_VEHICLE_INTEGRATION else raw_mapping_id
            }
            if subentry is not None:
                return await self.async_step_details_reconfigure()
            return await self.async_step_details()

        options, excluded_texts = await _async_device_choices(
            self.hass, kind=SUBENTRY_TYPE_VEHICLE, current_mapping_id=current_mapping_id
        )
        no_integration_label = await _async_no_vehicle_integration_label(self.hass)
        all_options = [
            SelectOptionDict(value=NO_VEHICLE_INTEGRATION, label=no_integration_label),
            *options,
        ]
        schema = vol.Schema(
            {
                vol.Required(
                    "mapping_id", default=current_mapping_id or NO_VEHICLE_INTEGRATION
                ): SelectSelector(SelectSelectorConfig(options=all_options)),
                **_excluded_devices_section(excluded_texts),
            }
        )
        return self.async_show_form(step_id=step_id, data_schema=schema)

    async def async_step_details(
        self, user_input: dict[str, Any] | None = None
    ) -> SubentryFlowResult:
        """Vehicle master data and entity roles, entered after the device choice."""
        return await self._async_details_step(user_input, step_id="details")

    async def async_step_details_reconfigure(
        self, user_input: dict[str, Any] | None = None
    ) -> SubentryFlowResult:
        """Vehicle master data and entity roles, entered after the device choice (edit)."""
        return await self._async_details_step(user_input, step_id="details_reconfigure")

    async def _async_details_step(
        self, user_input: dict[str, Any] | None, *, step_id: str
    ) -> SubentryFlowResult:
        defaults = Vehicle.from_dict(self._subentry.data) if self._subentry else None
        errors: dict[str, str] = {}

        if user_input is not None:
            roles = user_input.pop("roles")
            user_input.update(roles)
            user_input["vin"] = user_input.get("vin") or None
            user_input["manufacturer"] = user_input.get("manufacturer") or None
            user_input["model"] = user_input.get("model") or None
            own_subentry_id = self._subentry.subentry_id if self._subentry else None
            cards, errors = self._validate(user_input, own_subentry_id=own_subentry_id)
            if not errors:
                self._pending.update(user_input)
                self._pending["cards"] = cards
                return self._finish()

        return self.async_show_form(
            step_id=step_id,
            data_schema=self._schema(defaults=defaults),
            errors=errors,
            description_placeholders={"identification_hint": self._identification_hint()},
        )

    def _identification_hint(self) -> str:
        """Return the wallbox's currently reported identification value, if any."""
        wallboxes = self._entry.get_subentries_of_type(SUBENTRY_TYPE_WALLBOX)
        if not wallboxes:
            return NO_IDENTIFICATION_HINT
        wallbox = Wallbox.from_dict(next(iter(wallboxes)).data)
        entity_id = resolver.resolve_entity_id(self.hass, wallbox.identification)
        if entity_id is None:
            return NO_IDENTIFICATION_HINT
        state = self.hass.states.get(entity_id)
        if state is None:
            return NO_IDENTIFICATION_HINT
        normalized = normalize_card_uid(state.state)
        if not normalized or normalized in INVALID_CARD_UIDS:
            return NO_IDENTIFICATION_HINT
        return normalized

    def _validate(
        self, user_input: dict[str, Any], *, own_subentry_id: str | None
    ) -> tuple[tuple[Card, ...], dict[str, str]]:
        errors: dict[str, str] = {}
        if not user_input.get("is_guest") and user_input.get("capacity_kwh") is None:
            errors["capacity_kwh"] = "capacity_required"

        if user_input.get("identify_by_vehicle_api") and (
            not user_input.get("charge_state") or not user_input.get("location")
        ):
            errors["identify_by_vehicle_api"] = "identify_by_vehicle_api_requires_roles"

        if (
            user_input.get("charge_state") or user_input.get("charge_type")
        ) and not self._pending.get("mapping_id"):
            errors["base"] = "charge_state_requires_mapping"

        raw_cards = user_input.pop("cards", [])

        # An inactive vehicle cannot be charged at the wallbox, so it keeps
        # no card. Any card it had is dropped when it is set inactive.
        if not user_input["active"]:
            return (), errors

        cards: list[Card] = []
        seen_uids: set[str] = set()
        for raw in raw_cards:
            uid = normalize_card_uid(raw["uid"])
            if not uid or uid in INVALID_CARD_UIDS:
                errors["cards"] = "invalid_card_uid"
                continue
            if uid in seen_uids or self._active_conflict(uid, own_subentry_id):
                errors["cards"] = "duplicate_card"
                continue
            seen_uids.add(uid)
            cards.append(
                Card(uid=uid, label=raw["label"], type=raw["type"], active=raw.get("active", True))
            )

        if not errors and not cards and not user_input.get("identify_by_vehicle_api"):
            errors["cards"] = "identification_required"

        return tuple(cards), errors

    def _active_conflict(self, uid: str, own_subentry_id: str | None) -> bool:
        """Return whether uid is already held by another active vehicle's card."""
        for subentry in self._entry.get_subentries_of_type(SUBENTRY_TYPE_VEHICLE):
            if subentry.subentry_id == own_subentry_id:
                continue
            vehicle = Vehicle.from_dict(subentry.data)
            if vehicle.active and any(card.uid == uid for card in vehicle.cards):
                return True
        return False

    def _subentry_vehicle(self) -> Vehicle:
        assert self._subentry is not None
        return Vehicle.from_dict(self._subentry.data)

    def _finish(self) -> SubentryFlowResult:
        data = self._pending
        vehicle_kwargs = dict(
            name=data["name"],
            active=data["active"],
            is_guest=data["is_guest"],
            vin=data["vin"],
            manufacturer=data["manufacturer"],
            model=data["model"],
            capacity_kwh=data.get("capacity_kwh"),
            cost_mode=data["cost_mode"],
            cards=data["cards"],
            identify_by_vehicle_api=data.get("identify_by_vehicle_api", False),
            mapping_id=data.get("mapping_id"),
            soc=resolver.build_role(self.hass, data.get("soc")),
            soc_target=resolver.build_role(self.hass, data.get("soc_target")),
            odometer=resolver.build_role(self.hass, data.get("odometer")),
            charge_state=resolver.build_role(self.hass, data.get("charge_state")),
            charge_type=resolver.build_role(self.hass, data.get("charge_type")),
            plug_state=resolver.build_role(self.hass, data.get("plug_state")),
            energy_session=resolver.build_role(self.hass, data.get("energy_session")),
            location=resolver.build_role(self.hass, data.get("location")),
            charge_end=resolver.build_role(self.hass, data.get("charge_end")),
            charge_power=resolver.build_role(self.hass, data.get("charge_power")),
            range=resolver.build_role(self.hass, data.get("range")),
        )

        if self._subentry:
            vehicle = Vehicle(id=self._subentry_vehicle().id, **vehicle_kwargs)
            return self.async_update_reload_and_abort(
                self._entry, self._subentry, title=vehicle.name, data=vehicle.to_dict()
            )

        vehicle_id = _allocate_id(
            self._entry, self.hass, sequence_key=CONF_VEHICLE_SEQUENCE, prefix=VEHICLE_ID_PREFIX
        )
        vehicle = Vehicle(id=vehicle_id, **vehicle_kwargs)
        result = self.async_create_entry(title=vehicle.name, data=vehicle.to_dict())
        self.hass.config_entries.async_schedule_reload(self._entry.entry_id)
        return result

    def _schema(self, *, defaults: Vehicle | None) -> vol.Schema:
        d = defaults
        return vol.Schema(
            {
                vol.Required("name", default=d.name if d else vol.UNDEFINED): str,
                vol.Required("active", default=d.active if d else True): bool,
                vol.Required("is_guest", default=d.is_guest if d else False): bool,
                vol.Optional("vin", description={"suggested_value": d.vin if d else None}): str,
                vol.Optional(
                    "manufacturer",
                    description={"suggested_value": d.manufacturer if d else None},
                ): str,
                vol.Optional("model", description={"suggested_value": d.model if d else None}): str,
                vol.Optional(
                    "capacity_kwh",
                    description={"suggested_value": d.capacity_kwh if d else None},
                ): vol.Any(None, vol.Coerce(float)),
                vol.Required(
                    "cost_mode",
                    default=d.cost_mode if d else COST_MODE_DYNAMIC,
                ): SelectSelector(
                    SelectSelectorConfig(
                        options=list(COST_MODES),
                        translation_key="cost_mode",
                        mode=SelectSelectorMode.DROPDOWN,
                    )
                ),
                vol.Optional(
                    "identify_by_vehicle_api", default=d.identify_by_vehicle_api if d else False
                ): bool,
                vol.Optional(
                    "cards", default=[card.to_dict() for card in d.cards] if d else []
                ): ObjectSelector(
                    ObjectSelectorConfig(
                        multiple=True,
                        label_field="label",
                        translation_key="cards",
                        fields={
                            "uid": {"selector": TextSelector(), "required": True},
                            "label": {"selector": TextSelector(), "required": True},
                            "type": {
                                "selector": SelectSelector(
                                    SelectSelectorConfig(
                                        options=[
                                            SelectOptionDict(value=CARD_TYPE_RFID, label="RFID"),
                                            SelectOptionDict(value=CARD_TYPE_EMAID, label="EMAID"),
                                        ]
                                    )
                                ),
                                "required": True,
                            },
                            "active": {"selector": BooleanSelector(), "required": False},
                        },
                    )
                ),
                vol.Required("roles"): section(
                    vol.Schema(
                        {
                            vol.Optional(
                                "soc",
                                description={"suggested_value": _entity_id(d.soc) if d else None},
                            ): vol.Any(None, EntitySelector()),
                            vol.Optional(
                                "soc_target",
                                description={
                                    "suggested_value": _entity_id(d.soc_target) if d else None
                                },
                            ): vol.Any(None, EntitySelector()),
                            vol.Optional(
                                "odometer",
                                description={
                                    "suggested_value": _entity_id(d.odometer) if d else None
                                },
                            ): vol.Any(None, EntitySelector()),
                            vol.Optional(
                                "charge_state",
                                description={
                                    "suggested_value": _entity_id(d.charge_state) if d else None
                                },
                            ): vol.Any(None, EntitySelector()),
                            vol.Optional(
                                "charge_type",
                                description={
                                    "suggested_value": _entity_id(d.charge_type) if d else None
                                },
                            ): vol.Any(None, EntitySelector()),
                            vol.Optional(
                                "plug_state",
                                description={
                                    "suggested_value": _entity_id(d.plug_state) if d else None
                                },
                            ): vol.Any(None, EntitySelector()),
                            vol.Optional(
                                "energy_session",
                                description={
                                    "suggested_value": _entity_id(d.energy_session) if d else None
                                },
                            ): vol.Any(None, EntitySelector()),
                            vol.Optional(
                                "location",
                                description={
                                    "suggested_value": _entity_id(d.location) if d else None
                                },
                            ): vol.Any(None, EntitySelector()),
                            vol.Optional(
                                "charge_end",
                                description={
                                    "suggested_value": _entity_id(d.charge_end) if d else None
                                },
                            ): vol.Any(None, EntitySelector()),
                            vol.Optional(
                                "charge_power",
                                description={
                                    "suggested_value": _entity_id(d.charge_power) if d else None
                                },
                            ): vol.Any(None, EntitySelector()),
                            vol.Optional(
                                "range",
                                description={"suggested_value": _entity_id(d.range) if d else None},
                            ): vol.Any(None, EntitySelector()),
                        }
                    ),
                    SectionConfig(collapsed=False),
                ),
            }
        )
