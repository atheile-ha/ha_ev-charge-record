"""Export and import of the configuration and the stored sessions.

The export file holds the hub settings, the wallbox and vehicle subentries
and the sessions of every year. It contains vehicle identifiers, VINs, card
ids and addresses in the clear and is meant to be kept private.

Building and checking a file are pure functions without Home Assistant. An
import changes nothing until the whole file has been checked and, with
confirmation, the backup copies of the session files exist.
"""

from __future__ import annotations

import json
import logging
import re
from collections.abc import Mapping
from dataclasses import dataclass, fields, replace
from types import MappingProxyType
from typing import Any

from homeassistant.config_entries import ConfigEntry, ConfigEntryState, ConfigSubentry
from homeassistant.core import HomeAssistant
from homeassistant.helpers import entity_registry as er
from homeassistant.loader import async_get_integration
from homeassistant.util import dt as dt_util

from . import api, efficiency, problems, resolver
from .const import (
    API_SETTING_DEFAULTS,
    CARD_TYPES,
    CHARGE_TYPE_SOURCES,
    CHARGE_TYPES,
    CONF_DATA_TRANSFER_ENABLED,
    CONF_VEHICLE_SEQUENCE,
    CONF_WALLBOX_SEQUENCE,
    COST_MODES,
    CURRENT_TYPES,
    DOMAIN,
    IDENTIFICATION_SOURCES,
    INVALID_CARD_UIDS,
    LOCATIONS,
    MAX_START_DEBOUNCE_S,
    MAX_UPDATE_INTERVAL_S,
    MIN_START_DEBOUNCE_S,
    MIN_UPDATE_INTERVAL_S,
    SESSION_STATUSES,
    SOLAR_VALUATIONS,
    SUBENTRY_TYPE_VEHICLE,
    SUBENTRY_TYPE_WALLBOX,
    TRANSFER_ERROR_DUPLICATE_ID,
    TRANSFER_ERROR_FAILED,
    TRANSFER_ERROR_INVALID_CONTENT,
    TRANSFER_ERROR_INVALID_FORMAT,
    TRANSFER_ERROR_NEWER_SCHEMA,
    TRANSFER_ERROR_NOT_LOADED,
    TRANSFER_ERROR_SESSION_RUNNING,
    TRANSFER_ERROR_TOO_LARGE,
    TRANSFER_FORMAT,
    TRANSFER_MAX_BYTES,
    TRANSFER_SCHEMA_VERSION,
    VEHICLE_ID_PREFIX,
    WALLBOX_ID_PREFIX,
)
from .models import (
    EntityRole,
    HubSettings,
    NotifyTarget,
    Phase,
    Session,
    Vehicle,
    Wallbox,
    migrate_session_data,
    normalize_card_uid,
)
from .store import (
    RuntimeStore,
    SessionYearStore,
    async_backup_session_files,
    async_list_session_years,
)

_LOGGER = logging.getLogger(__name__)

_YEAR_KEY = re.compile(r"^\d{4}$")
_ID_NUMBER = re.compile(r"^(\d+)$")


class TransferError(Exception):
    """An export or import is refused. code is the stable reason key."""

    def __init__(self, code: str, detail: str = "") -> None:
        """Keep the reason and a short, value-free detail for the log."""
        super().__init__(f"{code}: {detail}" if detail else code)
        self.code = code
        self.detail = detail


# ------------------------------------------------------------------ pure part


def _invalid(detail: str) -> TransferError:
    return TransferError(TRANSFER_ERROR_INVALID_CONTENT, detail)


def _is_number(value: Any) -> bool:
    return isinstance(value, int | float) and not isinstance(value, bool)


def _is_int(value: Any) -> bool:
    return isinstance(value, int) and not isinstance(value, bool)


def _optional_str(value: Any) -> bool:
    return value is None or isinstance(value, str)


def _require(condition: bool, detail: str) -> None:
    if not condition:
        raise _invalid(detail)


def _roles_of(model: Any) -> list[tuple[str, EntityRole]]:
    """Return the entity roles a model holds, by field name."""
    return [
        (field.name, getattr(model, field.name))
        for field in fields(model)
        if isinstance(getattr(model, field.name), EntityRole)
    ]


def _without_registry_ids(model: Any) -> Any:
    """Return the model with every entity role reduced to entity_id and unit."""
    return replace(
        model,
        **{
            name: EntityRole(entity_id=role.entity_id, registry_entry_id=None, unit=role.unit)
            for name, role in _roles_of(model)
        },
    )


def _export_form(data: dict[str, Any]) -> dict[str, Any]:
    """Return serialized model data with the registry entry id left out of every role."""
    return {
        key: (
            {name: item for name, item in value.items() if name != "registry_entry_id"}
            if isinstance(value, dict) and "entity_id" in value
            else value
        )
        for key, value in data.items()
    }


def _check_roles(model: Any, where: str) -> None:
    for name, role in _roles_of(model):
        _require(
            isinstance(role.entity_id, str) and bool(role.entity_id) and _optional_str(role.unit),
            f"{where}.{name}",
        )


def _id_number(value: str, prefix: str) -> int | None:
    """Return the number of an id such as wb001 or v002, None if it has another form."""
    if not value.startswith(prefix):
        return None
    match = _ID_NUMBER.match(value[len(prefix) :])
    return int(match.group(1)) if match else None


def _parse_settings(raw: Mapping[str, Any]) -> HubSettings:
    """Return the hub settings of the file, checked for type and range."""
    try:
        settings = HubSettings.from_dict(dict(raw))
    except (KeyError, TypeError, ValueError, AttributeError) as err:
        raise _invalid("config.main") from err
    where = "config.main"
    _require(
        _is_int(settings.update_interval_s)
        and MIN_UPDATE_INTERVAL_S <= settings.update_interval_s <= MAX_UPDATE_INTERVAL_S,
        f"{where}.update_interval_s",
    )
    _require(settings.solar_valuation in SOLAR_VALUATIONS, f"{where}.solar_valuation")
    _require(isinstance(settings.geocoding_enabled, bool), f"{where}.geocoding_enabled")
    _require(isinstance(settings.geocoding_url, str), f"{where}.geocoding_url")
    _require(_optional_str(settings.geocoding_contact), f"{where}.geocoding_contact")
    _require(
        _is_number(settings.estimate_uncertain_threshold_pct)
        and 0 < settings.estimate_uncertain_threshold_pct <= 100,
        f"{where}.estimate_uncertain_threshold_pct",
    )
    _require(isinstance(settings.grid_power_inverted, bool), f"{where}.grid_power_inverted")
    for name in ("price_grid_fixed", "price_feed_in_fixed"):
        value = getattr(settings, name)
        _require(value is None or _is_number(value), f"{where}.{name}")
    for field in fields(settings):
        value = getattr(settings, field.name)
        if field.name.startswith(("persistent_", "notify_on_")):
            _require(isinstance(value, bool), f"{where}.{field.name}")
    for name in ("notify_target_1", "notify_target_2"):
        _require(
            raw.get(name) is None or isinstance(getattr(settings, name), NotifyTarget),
            f"{where}.{name}",
        )
    _require(
        not (settings.grid_power and (settings.grid_import or settings.grid_export)),
        f"{where}.grid_power",
    )
    _require(
        not (settings.price_grid and settings.price_grid_fixed is not None), f"{where}.price_grid"
    )
    _require(
        not (settings.price_feed_in and settings.price_feed_in_fixed is not None),
        f"{where}.price_feed_in",
    )
    _check_roles(settings, where)
    return settings


def _parse_wallbox(raw: Mapping[str, Any], where: str) -> Wallbox:
    try:
        wallbox = Wallbox.from_dict(dict(raw))
    except (KeyError, TypeError, ValueError, AttributeError) as err:
        raise _invalid(where) from err
    _require(isinstance(wallbox.id, str) and bool(wallbox.id), f"{where}.id")
    _require(isinstance(wallbox.name, str) and bool(wallbox.name), f"{where}.name")
    _require(wallbox.current_type in CURRENT_TYPES, f"{where}.current_type")
    _require(_is_number(wallbox.max_power_kw) and wallbox.max_power_kw > 0, f"{where}.max_power_kw")
    _require(_optional_str(wallbox.manufacturer), f"{where}.manufacturer")
    _require(_optional_str(wallbox.model), f"{where}.model")
    _require(
        _is_number(wallbox.power_threshold_kw) and wallbox.power_threshold_kw >= 0,
        f"{where}.power_threshold_kw",
    )
    _require(
        _is_int(wallbox.start_debounce_s)
        and MIN_START_DEBOUNCE_S <= wallbox.start_debounce_s <= MAX_START_DEBOUNCE_S,
        f"{where}.start_debounce_s",
    )
    _require(
        _is_int(wallbox.identification_window_s) and wallbox.identification_window_s >= 0,
        f"{where}.identification_window_s",
    )
    _require(_optional_str(wallbox.host), f"{where}.host")
    _require(_is_int(wallbox.port) and 1 <= wallbox.port <= 65535, f"{where}.port")
    _require(_is_int(wallbox.unit_id) and 0 <= wallbox.unit_id <= 255, f"{where}.unit_id")
    _require(
        isinstance(wallbox.identification_from_register, bool),
        f"{where}.identification_from_register",
    )
    _require(_optional_str(wallbox.mapping_id), f"{where}.mapping_id")
    _check_roles(wallbox, where)
    return wallbox


def _parse_vehicle(raw: Mapping[str, Any], where: str) -> Vehicle:
    try:
        vehicle = Vehicle.from_dict(dict(raw))
    except (KeyError, TypeError, ValueError, AttributeError) as err:
        raise _invalid(where) from err
    _require(isinstance(vehicle.id, str) and bool(vehicle.id), f"{where}.id")
    _require(isinstance(vehicle.name, str) and bool(vehicle.name), f"{where}.name")
    _require(isinstance(vehicle.active, bool), f"{where}.active")
    _require(isinstance(vehicle.is_guest, bool), f"{where}.is_guest")
    for name in ("vin", "manufacturer", "model", "mapping_id"):
        _require(_optional_str(getattr(vehicle, name)), f"{where}.{name}")
    _require(
        vehicle.capacity_kwh is None
        or (_is_number(vehicle.capacity_kwh) and vehicle.capacity_kwh > 0),
        f"{where}.capacity_kwh",
    )
    _require(vehicle.cost_mode in COST_MODES, f"{where}.cost_mode")
    _require(isinstance(vehicle.identify_by_vehicle_api, bool), f"{where}.identify_by_vehicle_api")
    uids: set[str] = set()
    for index, card in enumerate(vehicle.cards):
        place = f"{where}.cards[{index}]"
        _require(
            isinstance(card.uid, str)
            and isinstance(card.label, str)
            and card.type in CARD_TYPES
            and isinstance(card.active, bool),
            place,
        )
        # A card id is stored in its normalized form and never twice on a vehicle.
        _require(
            bool(card.uid)
            and card.uid == normalize_card_uid(card.uid)
            and card.uid not in INVALID_CARD_UIDS
            and card.uid not in uids,
            f"{place}.uid",
        )
        uids.add(card.uid)
    _check_roles(vehicle, where)
    return vehicle


def _year_matches(plug_start: str, year: int) -> bool:
    """Whether plug_start falls in the year, as written or in this instance's time zone."""
    parsed = dt_util.parse_datetime(plug_start)
    if parsed is None:
        return False
    return year in (parsed.year, dt_util.as_local(parsed).year)


_SESSION_TEXT_FIELDS = (
    "vehicle_id",
    "vehicle_name",
    "wallbox_id",
    "card_uid",
    "card_label",
    "plug_end",
    "location_reported_at",
    "address",
    "provider",
    "note",
    "created_at",
    "modified_at",
)
_SESSION_NUMBER_FIELDS = (
    "capacity_kwh",
    "plug_duration_min",
    "charge_duration_min",
    "pause_duration_min",
    "soc_start",
    "soc_end",
    "odometer_km",
    "energy_measured_kwh",
    "energy_measured_session_kwh",
    "energy_vehicle_kwh",
    "energy_raw_kwh",
    "energy_estimated_kwh",
    "energy_billed_kwh",
    "energy_kwh",
    "energy_grid_kwh",
    "energy_solar_kwh",
    "cost",
    "power_avg_kw",
    "latitude",
    "longitude",
)
_SESSION_FLAG_FIELDS = (
    "identification_conflict",
    "identification_corrected",
    "phases_recorded",
    "estimate_uncertain",
    "estimate_confirmed",
    "location_conflict",
    "overlap_conflict",
    "address_retry_pending",
    "charge_error",
)
_PHASE_NUMBER_FIELDS = (
    "duration_min",
    "energy_kwh",
    "energy_grid_kwh",
    "energy_solar_kwh",
    "cost",
    "power_avg_kw",
    "power_max_kw",
)


def _check_phases(raw: Any, where: str) -> None:
    _require(isinstance(raw, list), where)
    for index, item in enumerate(raw):
        place = f"{where}[{index}]"
        try:
            phase = Phase.from_dict(item)
        except (KeyError, TypeError, ValueError, AttributeError) as err:
            raise _invalid(place) from err
        _require(isinstance(phase.start, str) and _optional_str(phase.end), place)
        for name in _PHASE_NUMBER_FIELDS:
            value = getattr(phase, name)
            _require(value is None or _is_number(value), f"{place}.{name}")


def _parse_session(raw: Any, year: int, where: str) -> Session:
    _require(isinstance(raw, dict), where)
    try:
        session = Session.from_dict(raw)
    except (KeyError, TypeError, ValueError, AttributeError) as err:
        raise _invalid(where) from err
    _require(isinstance(session.id, str) and bool(session.id), f"{where}.id")
    _require(session.location in LOCATIONS, f"{where}.location")
    _require(session.identification_source in IDENTIFICATION_SOURCES, f"{where}.identification")
    _require(session.status in SESSION_STATUSES, f"{where}.status")
    _require(session.charge_type in CHARGE_TYPES, f"{where}.charge_type")
    _require(
        session.charge_type_source is None or session.charge_type_source in CHARGE_TYPE_SOURCES,
        f"{where}.charge_type_source",
    )
    _require(
        isinstance(session.plug_start, str) and _year_matches(session.plug_start, year),
        f"{where}.plug_start",
    )
    for name in _SESSION_TEXT_FIELDS:
        _require(_optional_str(getattr(session, name)), f"{where}.{name}")
    for name in _SESSION_NUMBER_FIELDS:
        value = getattr(session, name)
        _require(value is None or _is_number(value), f"{where}.{name}")
    _require(_is_number(session.energy_unallocated_kwh), f"{where}.energy_unallocated_kwh")
    _require(_is_int(session.phase_count), f"{where}.phase_count")
    for name in _SESSION_FLAG_FIELDS:
        _require(isinstance(getattr(session, name), bool), f"{where}.{name}")
    for name in ("open_fields", "modified_fields"):
        items = raw.get(name, [])
        _require(
            isinstance(items, list) and all(isinstance(item, str) for item in items),
            f"{where}.{name}",
        )
    _check_phases(raw.get("phases", []), f"{where}.phases")
    return session


@dataclass(frozen=True, slots=True)
class ParsedSubentry:
    """A checked subentry of the file, its data in the form of the export."""

    subentry_type: str
    title: str
    data: dict[str, Any]


@dataclass(frozen=True, slots=True)
class ParsedExport:
    """A checked export file. Nothing in it has been written anywhere."""

    main: dict[str, Any]
    subentries: tuple[ParsedSubentry, ...]
    sessions: dict[int, tuple[Session, ...]]

    @property
    def wallboxes(self) -> int:
        """Number of wallboxes."""
        return sum(1 for sub in self.subentries if sub.subentry_type == SUBENTRY_TYPE_WALLBOX)

    @property
    def vehicles(self) -> int:
        """Number of vehicles."""
        return sum(1 for sub in self.subentries if sub.subentry_type == SUBENTRY_TYPE_VEHICLE)

    @property
    def session_total(self) -> int:
        """Number of sessions over all years."""
        return sum(len(items) for items in self.sessions.values())


def check_size(data: Any) -> None:
    """Refuse a file that would not fit into one WebSocket message."""
    encoded = json.dumps(data, separators=(",", ":"), ensure_ascii=False)
    if len(encoded.encode("utf-8")) > TRANSFER_MAX_BYTES:
        raise TransferError(TRANSFER_ERROR_TOO_LARGE)


def parse_export(data: Any) -> ParsedExport:
    """Check an export file completely and return its normalized content.

    Raises TransferError if anything is wrong. Writes nothing and needs no
    Home Assistant instance.
    """
    if not isinstance(data, dict) or data.get("format") != TRANSFER_FORMAT:
        raise TransferError(TRANSFER_ERROR_INVALID_FORMAT)
    version = data.get("schema_version")
    if not _is_int(version) or version < 1:
        raise TransferError(TRANSFER_ERROR_INVALID_FORMAT)
    if version > TRANSFER_SCHEMA_VERSION:
        raise TransferError(TRANSFER_ERROR_NEWER_SCHEMA)

    config = data.get("config")
    _require(isinstance(config, dict), "config")
    raw_main = config.get("main")
    _require(isinstance(raw_main, dict), "config.main")
    wallbox_seq = raw_main.get(CONF_WALLBOX_SEQUENCE)
    vehicle_seq = raw_main.get(CONF_VEHICLE_SEQUENCE)
    _require(_is_int(wallbox_seq) and wallbox_seq >= 0, f"config.main.{CONF_WALLBOX_SEQUENCE}")
    _require(_is_int(vehicle_seq) and vehicle_seq >= 0, f"config.main.{CONF_VEHICLE_SEQUENCE}")
    settings = _without_registry_ids(_parse_settings(raw_main))
    main = {
        CONF_WALLBOX_SEQUENCE: wallbox_seq,
        CONF_VEHICLE_SEQUENCE: vehicle_seq,
        **_export_form(settings.to_dict()),
    }

    raw_subentries = config.get("subentries")
    _require(isinstance(raw_subentries, list), "config.subentries")
    subentries: list[ParsedSubentry] = []
    ids: set[str] = set()
    active_card_uids: set[str] = set()
    for index, item in enumerate(raw_subentries):
        where = f"config.subentries[{index}]"
        _require(isinstance(item, dict), where)
        title = item.get("title")
        raw_data = item.get("data")
        _require(isinstance(title, str) and bool(title), f"{where}.title")
        _require(isinstance(raw_data, dict), f"{where}.data")
        subentry_type = item.get("type")
        if subentry_type == SUBENTRY_TYPE_WALLBOX:
            wallbox = _parse_wallbox(raw_data, f"{where}.data")
            number = _id_number(wallbox.id, WALLBOX_ID_PREFIX)
            _require(number is not None and number <= wallbox_seq, f"{where}.data.id")
            model: Wallbox | Vehicle = _without_registry_ids(wallbox)
            identifier = wallbox.id
        elif subentry_type == SUBENTRY_TYPE_VEHICLE:
            vehicle = _parse_vehicle(raw_data, f"{where}.data")
            number = _id_number(vehicle.id, VEHICLE_ID_PREFIX)
            _require(number is not None and number <= vehicle_seq, f"{where}.data.id")
            model = _without_registry_ids(vehicle)
            identifier = vehicle.id
        else:
            raise _invalid(f"{where}.type")
        if identifier in ids:
            raise TransferError(TRANSFER_ERROR_DUPLICATE_ID, where)
        ids.add(identifier)
        if isinstance(model, Vehicle) and model.active:
            for card in model.cards:
                _require(card.uid not in active_card_uids, f"{where}.data.cards")
                active_card_uids.add(card.uid)
        subentries.append(ParsedSubentry(subentry_type, title, _export_form(model.to_dict())))
    _require(
        sum(1 for sub in subentries if sub.subentry_type == SUBENTRY_TYPE_WALLBOX) <= 1,
        "config.subentries",
    )

    raw_sessions = data.get("sessions")
    _require(isinstance(raw_sessions, dict), "sessions")
    sessions: dict[int, tuple[Session, ...]] = {}
    session_ids: set[str] = set()
    for key, items in raw_sessions.items():
        _require(isinstance(key, str) and bool(_YEAR_KEY.match(key)), "sessions")
        year = int(key)
        _require(isinstance(items, list), f"sessions.{key}")
        parsed: list[Session] = []
        for index, item in enumerate(items):
            if (
                version < 2
                and isinstance(item, dict)
                and isinstance(item.get("open_fields", []), list)
            ):
                item = migrate_session_data(item)
            session = _parse_session(item, year, f"sessions.{key}[{index}]")
            if session.id in session_ids:
                raise TransferError(TRANSFER_ERROR_DUPLICATE_ID, f"sessions.{key}[{index}]")
            session_ids.add(session.id)
            parsed.append(session)
        sessions[year] = tuple(parsed)

    return ParsedExport(main=main, subentries=tuple(subentries), sessions=sessions)


def _subentry_sort_key(subentry_type: str, identifier: str) -> tuple[int, str]:
    return (0 if subentry_type == SUBENTRY_TYPE_WALLBOX else 1, identifier)


def build_export(
    *,
    main_data: Mapping[str, Any],
    subentries: list[tuple[str, str, Mapping[str, Any]]],
    sessions: Mapping[int, list[Session]],
    integration_version: str,
    exported_at: str,
) -> dict[str, Any]:
    """Return the export file for the given hub data, subentries and sessions.

    subentries holds (type, title, data). Every model is normalized through
    its class, the registry entry ids are left out of the entity roles, and
    wallbox, vehicles and years come in a fixed order, so exporting the same
    state twice yields the same file apart from exported_at.
    """
    settings = _without_registry_ids(HubSettings.from_dict(dict(main_data)))
    main = {
        CONF_WALLBOX_SEQUENCE: main_data.get(CONF_WALLBOX_SEQUENCE, 0),
        CONF_VEHICLE_SEQUENCE: main_data.get(CONF_VEHICLE_SEQUENCE, 0),
        **_export_form(settings.to_dict()),
    }
    exported: list[dict[str, Any]] = []
    for subentry_type, title, data in subentries:
        if subentry_type == SUBENTRY_TYPE_WALLBOX:
            model: Wallbox | Vehicle = _without_registry_ids(Wallbox.from_dict(dict(data)))
        else:
            model = _without_registry_ids(Vehicle.from_dict(dict(data)))
        exported.append(
            {"type": subentry_type, "title": title, "data": _export_form(model.to_dict())}
        )
    exported.sort(key=lambda item: _subentry_sort_key(item["type"], item["data"]["id"]))
    return {
        "format": TRANSFER_FORMAT,
        "schema_version": TRANSFER_SCHEMA_VERSION,
        "integration_version": integration_version,
        "exported_at": exported_at,
        "config": {"main": main, "subentries": exported},
        "sessions": {
            str(year): [session.to_dict() for session in items]
            for year, items in sorted(sessions.items())
            if items
        },
    }


def summarize_parsed(parsed: ParsedExport) -> dict[str, Any]:
    """Return what a file holds, for the summary shown before an import."""
    return {
        "vehicles": parsed.vehicles,
        "wallboxes": parsed.wallboxes,
        "sessions": parsed.session_total,
        "sessions_by_year": [
            {"year": year, "count": len(items)}
            for year, items in sorted(parsed.sessions.items())
            if items
        ],
    }


# ------------------------------------------------------------- Home Assistant


def get_entry(hass: HomeAssistant) -> ConfigEntry | None:
    """Return the config entry of the integration, if there is one."""
    entries = hass.config_entries.async_entries(DOMAIN)
    return entries[0] if entries else None


def is_enabled(entry: ConfigEntry | None) -> bool:
    """Whether the backup tab is switched on."""
    return entry is not None and entry.data.get(CONF_DATA_TRANSFER_ENABLED, False) is True


def has_running_session(entry: ConfigEntry) -> bool:
    """Whether a session is being captured right now, of the wallbox or of a vehicle."""
    manager = entry.runtime_data.manager if entry.state is ConfigEntryState.LOADED else None
    return manager is not None and manager.has_running_session


async def async_build_export(hass: HomeAssistant, entry: ConfigEntry) -> dict[str, Any]:
    """Build the export file from the current state and check that it fits one message."""
    integration = await async_get_integration(hass, DOMAIN)
    sessions: dict[int, list[Session]] = {}
    for year in await async_list_session_years(hass):
        sessions[year] = await SessionYearStore(hass, year).async_load()
    data = build_export(
        main_data=entry.data,
        subentries=[
            (subentry.subentry_type, subentry.title, subentry.data)
            for subentry in entry.subentries.values()
        ],
        sessions=sessions,
        integration_version=str(integration.version),
        exported_at=dt_util.now().isoformat(timespec="seconds"),
    )
    await hass.async_add_executor_job(check_size, data)
    return data


def _resolve_role(hass: HomeAssistant, role: dict[str, Any]) -> tuple[dict[str, Any], bool]:
    """Resolve a role by its entity_id. Returns the role and whether its entity exists here.

    An entity in the registry contributes its registry entry id. An entity
    outside the registry counts as found if it has a state. Anything else
    stays as it is and is reported as missing by the check at setup.
    """
    entity_id = role["entity_id"]
    entry = er.async_get(hass).async_get(entity_id)
    if entry is not None:
        return {**role, "registry_entry_id": entry.id}, True
    return {**role, "registry_entry_id": None}, resolver.entity_exists(hass, entity_id)


def _resolve_roles(hass: HomeAssistant, data: dict[str, Any]) -> tuple[dict[str, Any], int]:
    """Resolve every role of serialized model data. Returns the data and the unresolved count."""
    resolved: dict[str, Any] = {}
    unresolved = 0
    for key, value in data.items():
        if isinstance(value, dict) and "entity_id" in value:
            resolved[key], found = _resolve_role(hass, value)
            unresolved += 0 if found else 1
        else:
            resolved[key] = value
    return resolved, unresolved


@dataclass(frozen=True, slots=True)
class ImportPlan:
    """What an import would write on this instance."""

    main: dict[str, Any]
    subentries: tuple[ParsedSubentry, ...]
    unresolved_roles: int
    replaced_sessions: int


async def async_plan_import(hass: HomeAssistant, parsed: ParsedExport) -> ImportPlan:
    """Resolve the roles of a checked file and count what the import would replace."""
    main, unresolved = _resolve_roles(hass, parsed.main)
    subentries = []
    for sub in parsed.subentries:
        data, count = _resolve_roles(hass, sub.data)
        unresolved += count
        subentries.append(replace(sub, data=data))
    replaced = 0
    for year in await async_list_session_years(hass):
        replaced += len(await SessionYearStore(hass, year).async_load())
    return ImportPlan(main, tuple(subentries), unresolved, replaced)


def summarize_plan(parsed: ParsedExport, plan: ImportPlan) -> dict[str, Any]:
    """Return the summary of an import: the file's content and what it changes here."""
    return {
        **summarize_parsed(parsed),
        "unresolved_roles": plan.unresolved_roles,
        "replaced_sessions": plan.replaced_sessions,
    }


async def async_import(
    hass: HomeAssistant, entry: ConfigEntry, parsed: ParsedExport, plan: ImportPlan
) -> None:
    """Replace the sessions, the hub settings and the subentries by the content of the file.

    The caller has checked the file and the switch. A running session refuses
    the import. The session files are copied aside before the first write; a
    failure after that stops the import and leaves the copies in place.
    """
    if has_running_session(entry):
        raise TransferError(TRANSFER_ERROR_SESSION_RUNNING)
    if entry.state is not ConfigEntryState.LOADED:
        raise TransferError(TRANSFER_ERROR_NOT_LOADED)

    backups = await async_backup_session_files(hass)
    _LOGGER.info("Copied %d session files aside before the import", backups)
    # A session may have begun while the copies were made.
    if has_running_session(entry):
        raise TransferError(TRANSFER_ERROR_SESSION_RUNNING)

    try:
        async with api.async_replacing_data(hass):
            for year in sorted({*await async_list_session_years(hass), *parsed.sessions}):
                await SessionYearStore(hass, year).async_save(list(parsed.sessions.get(year, ())))

        old_ids = [entry.entry_id, *entry.subentries]
        hass.config_entries.async_update_entry(
            entry,
            data={
                **plan.main,
                CONF_DATA_TRANSFER_ENABLED: entry.data.get(CONF_DATA_TRANSFER_ENABLED, False),
                **{
                    key: entry.data.get(key, default)
                    for key, default in API_SETTING_DEFAULTS.items()
                },
            },
        )
        for subentry_id in list(entry.subentries):
            hass.config_entries.async_remove_subentry(entry, subentry_id)
        for sub in plan.subentries:
            hass.config_entries.async_add_subentry(
                entry,
                ConfigSubentry(
                    data=MappingProxyType(sub.data),
                    subentry_type=sub.subentry_type,
                    title=sub.title,
                    unique_id=None,
                ),
            )
        problems.async_clear_issues_of_entries(hass, old_ids)

        await RuntimeStore(hass).async_save({})
        await hass.config_entries.async_reload(entry.entry_id)
        await efficiency.async_recompute(hass)
    except Exception as err:
        _LOGGER.exception("The import stopped; the copies of the session files remain")
        raise TransferError(TRANSFER_ERROR_FAILED, str(type(err).__name__)) from err
