"""Corrections and follow-up entry of stored sessions, by hand.

Both the services and the WebSocket commands of the panel call these
functions, so there is exactly one place that changes a stored session
by hand.
"""

from __future__ import annotations

import logging
from collections.abc import Sequence
from dataclasses import replace
from datetime import datetime
from typing import Any

import voluptuous as vol
from homeassistant.config_entries import ConfigEntryState
from homeassistant.core import HomeAssistant
from homeassistant.util import dt as dt_util

from . import efficiency
from .const import (
    CHARGE_TYPE_SOURCE_HEURISTIC,
    CHARGE_TYPE_SOURCE_MANUAL,
    CHARGE_TYPE_SOURCE_WALLBOX_CONFIG,
    CHARGE_TYPE_UNKNOWN,
    DEFAULT_ESTIMATE_UNCERTAIN_THRESHOLD_PCT,
    DISTANCE_UNIT_FACTORS_TO_KM,
    DOMAIN,
    IDENTIFICATION_SOURCE_MANUAL,
    IDENTIFICATION_SOURCE_UNRESOLVED,
    LOCATION_HOME,
    SESSION_STATUS_COMPLETE,
    SESSION_STATUS_FLAGGED,
    SESSION_STATUS_FOLLOWUP_OPEN,
    SUBENTRY_TYPE_VEHICLE,
    SUBENTRY_TYPE_WALLBOX,
)
from .models import (
    HubSettings,
    MergeCheck,
    MergeRejectedError,
    Phase,
    Session,
    Vehicle,
    Wallbox,
    derive_energy_kwh,
    field_is_filled,
    merge_sessions,
    overlapping_sessions,
    with_unique_id,
)
from .session_manager import _iso, _round, async_role_history_number, energy_raw_kwh
from .store import (
    MissingSessionsError,
    SessionYearStore,
    async_list_session_years,
    replace_by_merged,
)

_LOGGER = logging.getLogger(__name__)


class SessionOperationError(Exception):
    """Base class for a rejected session correction.

    translation_key and translation_placeholders name the message shown to
    the user; the exception text is meant for the log.
    """

    translation_key = "session_operation_failed"

    def __init__(
        self,
        message: str,
        *,
        translation_key: str | None = None,
        translation_placeholders: dict[str, str] | None = None,
    ) -> None:
        """Keep the message and the translation of the error."""
        super().__init__(message)
        if translation_key is not None:
            self.translation_key = translation_key
        self.translation_placeholders = translation_placeholders or {}


class SessionNotFoundError(SessionOperationError):
    """No stored session has the given id."""

    def __init__(self, session_id: str) -> None:
        """Keep the id that was not found."""
        super().__init__(
            f"No session with id {session_id}",
            translation_key="session_not_found",
            translation_placeholders={"session_id": session_id},
        )
        self.session_id = session_id


class SessionValidationError(SessionOperationError):
    """The requested change is not valid for this session."""


class SessionMergeError(SessionValidationError):
    """The selected sessions do not meet the conditions for merging."""

    def __init__(self, check: MergeCheck) -> None:
        """Keep the failed check, so the caller can name every unmet condition."""
        super().__init__(
            f"Sessions cannot be merged: {', '.join(check.violations)}",
            translation_key=f"merge_{check.violations[0]}" if check.violations else None,
            translation_placeholders={"sessions": ", ".join(check.missing_odometer)},
        )
        self.check = check


class SessionOverlapError(SessionValidationError):
    """A manual save would overlap another session and was not confirmed."""

    def __init__(self) -> None:
        """Name the message asking for the confirmation."""
        super().__init__(
            "The session overlaps another session of the vehicle",
            translation_key="session_overlap",
        )


def _unreadable_plug_start(session_id: str) -> SessionValidationError:
    """Return the error for a stored session whose plug_start cannot be read."""
    return SessionValidationError(
        f"Session {session_id} has an unreadable plug_start",
        translation_key="plug_start_unreadable",
        translation_placeholders={"session_id": session_id},
    )


def _unknown_vehicle(vehicle_id: str) -> SessionValidationError:
    """Return the error for a vehicle id that no configured vehicle has."""
    return SessionValidationError(
        f"Unknown vehicle {vehicle_id}",
        translation_key="vehicle_unknown",
        translation_placeholders={"vehicle_id": vehicle_id},
    )


def parse_offset_datetime(value: str) -> datetime:
    """Parse an ISO 8601 timestamp that carries a UTC offset.

    Raises ValueError if value is not a timestamp or carries no offset.
    """
    parsed = dt_util.parse_datetime(value)
    if parsed is None or parsed.tzinfo is None:
        raise ValueError("expected an ISO 8601 timestamp with a UTC offset")
    return parsed


def cv_offset_datetime(value: Any) -> datetime:
    """Validate an ISO 8601 timestamp with a UTC offset, for a service or command schema."""
    if not isinstance(value, str):
        raise vol.Invalid("expected a string")
    try:
        return parse_offset_datetime(value)
    except ValueError as err:
        raise vol.Invalid(str(err)) from err


PERCENT = vol.All(vol.Coerce(float), vol.Range(min=0, max=100))
NON_NEGATIVE = vol.All(vol.Coerce(float), vol.Range(min=0))


def hub_settings(hass: HomeAssistant) -> HubSettings | None:
    """Return the global settings of the loaded hub entry, if there is one."""
    for entry in hass.config_entries.async_entries(DOMAIN):
        if entry.state is ConfigEntryState.LOADED:
            return HubSettings.from_dict(entry.data)
    return None


def _estimate_uncertain_threshold(hass: HomeAssistant) -> float:
    """Return the configured threshold, or the default if no hub entry is loaded."""
    settings = hub_settings(hass)
    return (
        settings.estimate_uncertain_threshold_pct
        if settings is not None
        else DEFAULT_ESTIMATE_UNCERTAIN_THRESHOLD_PCT
    )


def _vehicle_by_id(hass: HomeAssistant, vehicle_id: str) -> Vehicle | None:
    """Return the configured vehicle with the given id, if any."""
    for entry in hass.config_entries.async_entries(DOMAIN):
        for subentry in entry.subentries.values():
            if subentry.subentry_type == SUBENTRY_TYPE_VEHICLE:
                vehicle = Vehicle.from_dict(subentry.data)
                if vehicle.id == vehicle_id:
                    return vehicle
    return None


def _first_wallbox(hass: HomeAssistant) -> Wallbox | None:
    """Return the configured wallbox, if any. At most one is allowed."""
    for entry in hass.config_entries.async_entries(DOMAIN):
        for subentry in entry.subentries.values():
            if subentry.subentry_type == SUBENTRY_TYPE_WALLBOX:
                return Wallbox.from_dict(subentry.data)
    return None


async def async_find_stored_session(hass: HomeAssistant, session_id: str) -> tuple[int, Session]:
    """Return the year and the stored session for a session id.

    Raises SessionNotFoundError if no year holds a session with that id.
    """
    for year in await async_list_session_years(hass):
        for session in await SessionYearStore(hass, year).async_load():
            if session.id == session_id:
                return year, session
    raise SessionNotFoundError(session_id)


async def _async_all_sessions(hass: HomeAssistant) -> list[Session]:
    """Return the stored sessions of every year."""
    return [
        session
        for year in await async_list_session_years(hass)
        for session in await SessionYearStore(hass, year).async_load()
    ]


async def _async_mark_overlap(hass: HomeAssistant, session: Session, *, confirmed: bool) -> Session:
    """Mark a session about to be saved if it overlaps, or reject it unconfirmed."""
    overlaps = overlapping_sessions(session, await _async_all_sessions(hass))
    if overlaps and not confirmed:
        raise SessionOverlapError
    return replace(session, overlap_conflict=bool(overlaps))


async def _async_clear_resolved_overlaps(hass: HomeAssistant) -> None:
    """Remove the mark from sessions that no longer overlap any other one."""
    everything = await _async_all_sessions(hass)
    resolved = {
        session.id
        for session in everything
        if session.overlap_conflict and not overlapping_sessions(session, everything)
    }
    if not resolved:
        return

    def _apply(sessions: list[Session]) -> list[Session]:
        return [
            replace(session, overlap_conflict=False) if session.id in resolved else session
            for session in sessions
        ]

    for year in await async_list_session_years(hass):
        store = SessionYearStore(hass, year)
        if any(session.id in resolved for session in await store.async_load()):
            await store.async_update(_apply)


async def async_check_overlap(
    hass: HomeAssistant,
    *,
    session_id: str | None = None,
    vehicle_id: str | None = None,
    plug_start: datetime | None = None,
    plug_end: datetime | None = None,
) -> list[Session]:
    """Return the sessions a manual entry or change would overlap.

    With session_id, the values not given are taken from that stored session.
    """
    if session_id is not None:
        _, candidate = await async_find_stored_session(hass, session_id)
    else:
        candidate = Session(id="", location="", plug_start="", identification_source="")
    if vehicle_id is not None:
        candidate = replace(candidate, vehicle_id=vehicle_id)
    if plug_start is not None:
        candidate = replace(candidate, plug_start=_iso(plug_start))
    if plug_end is not None:
        candidate = replace(candidate, plug_end=_iso(plug_end))
    return overlapping_sessions(candidate, await _async_all_sessions(hass))


async def _async_replace_session(hass: HomeAssistant, year: int, updated: Session) -> None:
    """Overwrite one stored session of a year by id."""

    def _apply(sessions: list[Session]) -> list[Session]:
        return [updated if session.id == updated.id else session for session in sessions]

    await SessionYearStore(hass, year).async_update(_apply)


async def _async_refresh_followups(hass: HomeAssistant) -> None:
    """Tell every loaded manager to recount open follow-ups after a stored session changed."""
    for entry in hass.config_entries.async_entries(DOMAIN):
        if entry.state is ConfigEntryState.LOADED and entry.runtime_data.manager is not None:
            await entry.runtime_data.manager.async_refresh_followups()


_OPEN_FIELD_ORDER = (
    "vehicle_id",
    "soc_start",
    "soc_end",
    "odometer_km",
    "energy_kwh",
    "charge_type",
    "cost",
)


def _sync_open_fields(session: Session, candidates: tuple[str, ...]) -> Session:
    """Add or remove open_fields entries among candidates, from their current values.

    Only the given candidates are touched: each is present exactly while its
    value is not filled. A field a correction never writes, such as cost on
    a home session with no configured grid price, is never turned into an
    open field just because it happens to be null; every other existing
    entry is left exactly as it was.
    """
    fields = set(session.open_fields)
    for name in candidates:
        if not field_is_filled(session, name):
            fields.add(name)
        else:
            fields.discard(name)
    ordered = tuple(name for name in _OPEN_FIELD_ORDER if name in fields)
    extra = tuple(name for name in fields if name not in _OPEN_FIELD_ORDER)
    return replace(session, open_fields=(*ordered, *extra))


def _drop_filled_open_fields(session: Session) -> Session:
    """Remove every open_fields entry whose field is now filled.

    cost is left alone: it may hold a partial amount, so only entering it
    removes the entry.
    """
    remaining = tuple(
        name for name in session.open_fields if name == "cost" or not field_is_filled(session, name)
    )
    if remaining == session.open_fields:
        return session
    return replace(session, open_fields=remaining)


def _recompute_status(session: Session) -> Session:
    """Promote followup_open to complete once nothing is missing; flagged always persists."""
    if session.status == SESSION_STATUS_FLAGGED:
        return session
    status = SESSION_STATUS_FOLLOWUP_OPEN if session.open_fields else SESSION_STATUS_COMPLETE
    return replace(session, status=status)


def _recompute_energy(
    session: Session, *, threshold_pct: float, factor: float, frozen: bool = False
) -> Session:
    """Recompute the fields derived from soc_start, soc_end, capacity_kwh and energy_billed_kwh.

    The estimate is the raw value times the efficiency factor of the
    vehicle and charge type. An estimate is formed for a session without
    measured energy, and an existing one is always updated; a session with
    measured energy never gains one. energy_kwh follows the ranking billed,
    measured, vehicle, estimated. A frozen estimate is left as it is.
    """
    raw = _round(energy_raw_kwh(session.soc_start, session.soc_end, session.capacity_kwh), 3)
    keeps_estimate = session.energy_measured_kwh is None or session.energy_estimated_kwh is not None
    estimated = _round(raw * factor, 3) if keeps_estimate and raw is not None else None
    if frozen:
        estimated = session.energy_estimated_kwh
    energy_kwh = derive_energy_kwh(
        session.energy_billed_kwh,
        session.energy_measured_kwh,
        session.energy_vehicle_kwh,
        estimated,
    )
    power_avg = (
        round(energy_kwh / (session.charge_duration_min / 60), 2)
        if energy_kwh is not None and session.charge_duration_min
        else None
    )
    uncertain = (
        session.soc_start is not None
        and session.soc_end is not None
        and abs(session.soc_end - session.soc_start) < threshold_pct
    )
    return replace(
        session,
        energy_raw_kwh=raw,
        energy_estimated_kwh=estimated,
        energy_kwh=_round(energy_kwh, 3),
        power_avg_kw=power_avg,
        estimate_uncertain=uncertain,
    )


def _add_modified(session: Session, *names: str) -> Session:
    """Append field names to modified_fields, without duplicates."""
    modified = list(session.modified_fields)
    for name in names:
        if name not in modified:
            modified.append(name)
    return replace(session, modified_fields=tuple(modified))


# Fields of a stored session that close_followup and correct_vehicle change.
CLOSE_FOLLOWUP_FIELDS = ("open_fields", "status")
CORRECT_VEHICLE_FIELDS = ("vehicle_id", "vehicle_name", "capacity_kwh", "soc_start", "odometer_km")
RESOLVE_FLAG_FIELDS = ("status", "identification_conflict", "overlap_conflict")


async def async_update_session(
    hass: HomeAssistant,
    session_id: str,
    values: dict[str, Any],
    *,
    confirm_overlap: bool = False,
) -> Session:
    """Apply a nacherfassung or correction to one stored session.

    values may hold any of UPDATE_SESSION_FIELDS from const.py; the caller's
    schema rejects anything else before this runs. charge_type is only
    accepted for a session whose charge type is unknown or heuristic,
    plug_end only while it is still unset, and location_conflict only as
    false for a session that carries the mark. A changed state of charge
    withdraws an earlier confirmation of the estimate.
    """
    year, session = await async_find_stored_session(hass, session_id)

    changes: dict[str, Any] = {}
    for name, value in values.items():
        if name == "location_conflict" and (value is not False or not session.location_conflict):
            raise SessionValidationError(
                "location_conflict can only be removed from a session that carries it",
                translation_key="location_conflict_not_set",
            )
        if name == "charge_type":
            if session.charge_type_source not in (None, CHARGE_TYPE_SOURCE_HEURISTIC):
                raise SessionValidationError(
                    "charge_type can only be set while it is unknown or heuristic",
                    translation_key="charge_type_not_correctable",
                )
            changes["charge_type_source"] = CHARGE_TYPE_SOURCE_MANUAL
        if name == "plug_end":
            if session.plug_end is not None:
                raise SessionValidationError(
                    "plug_end is already set", translation_key="plug_end_already_set"
                )
            try:
                plug_start = parse_offset_datetime(session.plug_start)
            except ValueError as err:
                raise _unreadable_plug_start(session_id) from err
            changes["plug_end"] = _iso(value)
            changes["plug_duration_min"] = round((value - plug_start).total_seconds() / 60, 1)
            continue
        changes[name] = value

    soc_changed = any(
        name in changes and changes[name] != getattr(session, name)
        for name in ("soc_start", "soc_end")
    )
    if soc_changed and session.estimate_confirmed and "estimate_confirmed" not in changes:
        changes["estimate_confirmed"] = False

    updated = replace(session, **changes, modified_at=_now_iso())
    updated = _add_modified(updated, *changes.keys())
    open_candidates = {name for name in changes if name in _OPEN_FIELD_ORDER}
    if {"soc_start", "soc_end", "energy_billed_kwh"} & changes.keys():
        updated = _recompute_energy(
            updated,
            threshold_pct=_estimate_uncertain_threshold(hass),
            factor=efficiency.estimate_factor(hass, updated.vehicle_id, updated.charge_type),
            frozen=session.estimate_confirmed and not soc_changed,
        )
        open_candidates.add("energy_kwh")
    if "estimate_confirmed" in changes:
        if (
            changes["estimate_confirmed"]
            and updated.energy_vehicle_kwh is None
            and updated.energy_estimated_kwh is None
        ):
            raise SessionValidationError(
                "There is no estimated or vehicle-reported energy to confirm",
                translation_key="estimate_not_available",
            )
        open_candidates.add("energy_kwh")
    if "plug_end" in changes:
        updated = await _async_mark_overlap(hass, updated, confirmed=confirm_overlap)
    updated = _sync_open_fields(updated, tuple(open_candidates))
    updated = _drop_filled_open_fields(updated)
    updated = _recompute_status(updated)

    await _async_replace_session(hass, year, updated)
    if "plug_end" in changes:
        await _async_clear_resolved_overlaps(hass)
    await _async_refresh_followups(hass)
    return updated


async def async_delete_session(hass: HomeAssistant, session_id: str) -> None:
    """Remove one stored session."""
    year, _ = await async_find_stored_session(hass, session_id)

    def _remove(sessions: list[Session]) -> list[Session]:
        return [session for session in sessions if session.id != session_id]

    await SessionYearStore(hass, year).async_update(_remove)
    await _async_clear_resolved_overlaps(hass)
    await _async_refresh_followups(hass)


async def async_close_followup(hass: HomeAssistant, session_id: str) -> Session:
    """Accept a session's remaining missing values as final.

    open_fields is cleared; a status of followup_open is promoted to
    complete. A session that is flagged for another reason stays flagged.
    """
    year, session = await async_find_stored_session(hass, session_id)
    updated = replace(session, open_fields=(), modified_at=_now_iso())
    updated = _recompute_status(updated)
    await _async_replace_session(hass, year, updated)
    await _async_refresh_followups(hass)
    return updated


async def async_resolve_flag(hass: HomeAssistant, session_id: str) -> Session:
    """Mark a flagged session as checked.

    The flag, an identification conflict and an overlap mark are removed. Missing values stay
    open: the status becomes followup_open while there are any, else complete.
    """
    year, session = await async_find_stored_session(hass, session_id)
    if (
        session.status != SESSION_STATUS_FLAGGED
        and not session.identification_conflict
        and not session.overlap_conflict
    ):
        raise SessionValidationError(
            f"Session {session_id} is not flagged", translation_key="session_not_flagged"
        )

    status = SESSION_STATUS_FOLLOWUP_OPEN if session.open_fields else SESSION_STATUS_COMPLETE
    updated = replace(
        session,
        status=status,
        identification_conflict=False,
        overlap_conflict=False,
        modified_at=_now_iso(),
    )
    updated = _add_modified(updated, *RESOLVE_FLAG_FIELDS)
    await _async_replace_session(hass, year, updated)
    await _async_refresh_followups(hass)
    return updated


async def async_correct_vehicle(
    hass: HomeAssistant, session_id: str, vehicle_id: str, *, confirm_overlap: bool = False
) -> Session:
    """Reassign a stored session to a different vehicle, or resolve an unresolved one.

    energy, cost and phases are kept and now belong to the corrected
    vehicle. capacity_kwh is taken from the new vehicle. soc_start and
    odometer_km are re-read from the new vehicle's recorder history at
    plug_start; a value the recorder cannot supply goes to open_fields.
    soc_end is not re-determined; only soc_start and odometer_km are
    read again. card_uid and card_label are kept
    as the identification actually read, marked identification_corrected.
    """
    year, session = await async_find_stored_session(hass, session_id)
    vehicle = _vehicle_by_id(hass, vehicle_id)
    if vehicle is None:
        raise _unknown_vehicle(vehicle_id)

    try:
        plug_start = parse_offset_datetime(session.plug_start)
    except ValueError as err:
        raise _unreadable_plug_start(session_id) from err

    soc_start = await async_role_history_number(hass, vehicle.soc, plug_start, None)
    odometer_km = await async_role_history_number(
        hass, vehicle.odometer, plug_start, DISTANCE_UNIT_FACTORS_TO_KM
    )

    updated = replace(
        session,
        vehicle_id=vehicle.id,
        vehicle_name=vehicle.name,
        capacity_kwh=vehicle.capacity_kwh,
        soc_start=soc_start,
        odometer_km=odometer_km,
        identification_corrected=True,
        estimate_confirmed=False,
        modified_at=_now_iso(),
    )
    updated = _add_modified(updated, "vehicle_id", "capacity_kwh", "soc_start", "odometer_km")
    updated = _recompute_energy(
        updated,
        threshold_pct=_estimate_uncertain_threshold(hass),
        factor=efficiency.estimate_factor(hass, updated.vehicle_id, updated.charge_type),
    )
    updated = await _async_mark_overlap(hass, updated, confirmed=confirm_overlap)
    updated = _sync_open_fields(updated, ("vehicle_id", "soc_start", "odometer_km", "energy_kwh"))
    updated = _drop_filled_open_fields(updated)
    updated = _recompute_status(updated)

    await _async_replace_session(hass, year, updated)
    await _async_clear_resolved_overlaps(hass)
    await _async_refresh_followups(hass)
    return updated


def _now_iso() -> str:
    """Format the current moment as local ISO 8601 with offset, to the second."""
    return _iso(dt_util.utcnow())


def _local_year(session: Session) -> int:
    """Return the year a stored session belongs to: that of plug_start in local time."""
    try:
        return dt_util.as_local(parse_offset_datetime(session.plug_start)).year
    except ValueError as err:
        raise _unreadable_plug_start(session.id) from err


async def async_merge_sessions(
    hass: HomeAssistant,
    session_ids: Sequence[str],
    odometer_inputs: dict[str, float],
    *,
    dry_run: bool = False,
) -> Session:
    """Replace the given stored sessions by one merged session.

    Only ever runs on an explicit request. odometer_inputs holds entered
    readings for sessions without odometer_km. Raises SessionNotFoundError
    for an unknown id and SessionMergeError if a condition is not met. With
    dry_run, the merged session is returned without writing anything.
    """
    ids = list(dict.fromkeys(session_ids))
    located = [await async_find_stored_session(hass, session_id) for session_id in ids]
    threshold = _estimate_uncertain_threshold(hass)
    modified_at = _now_iso()

    def _build(sources: list[Session]) -> Session:
        try:
            return merge_sessions(
                sources,
                odometer_inputs,
                local_year=_local_year,
                estimate_uncertain_threshold_pct=threshold,
                modified_at=modified_at,
            )
        except MergeRejectedError as err:
            raise SessionMergeError(err.check) from err

    preview = _build([session for _, session in located])
    if dry_run:
        return preview

    built: list[Session] = []

    def _apply(current: list[Session]) -> list[Session]:
        def _build_and_keep(sources: list[Session]) -> Session:
            built.append(_build(sources))
            return built[-1]

        try:
            return replace_by_merged(current, ids, _build_and_keep)
        except MissingSessionsError as err:
            raise SessionNotFoundError(str(err)) from err

    await SessionYearStore(hass, located[0][0]).async_update(_apply)
    await _async_clear_resolved_overlaps(hass)
    await _async_refresh_followups(hass)
    _LOGGER.info("Merged %s sessions into %s", len(ids), built[-1].id)
    _, merged = await async_find_stored_session(hass, built[-1].id)
    return merged


async def async_create_session(
    hass: HomeAssistant, fields: dict[str, Any], *, confirm_overlap: bool = False
) -> Session:
    """Fully reconstruct a past charging session by hand.

    Modeled on the legacy-data import: a single synthetic phase spans
    the whole plugged-in time, phases_recorded is false, and power_avg_kw is
    derived from energy and duration. An energy estimate from the state of
    charge is multiplied by the efficiency factor of the vehicle and charge type.
    """
    location = fields["location"]
    plug_start: datetime = fields["plug_start"]
    plug_end: datetime = fields["plug_end"]
    if plug_end <= plug_start:
        raise SessionValidationError(
            "plug_end must be after plug_start", translation_key="plug_end_before_start"
        )

    vehicle_id = fields.get("vehicle_id")
    vehicle = _vehicle_by_id(hass, vehicle_id) if vehicle_id else None
    if vehicle_id and vehicle is None:
        raise _unknown_vehicle(vehicle_id)

    plug_duration = (plug_end - plug_start).total_seconds() / 60
    soc_start = fields.get("soc_start")
    soc_end = fields.get("soc_end")
    capacity = vehicle.capacity_kwh if vehicle is not None else None
    raw = energy_raw_kwh(soc_start, soc_end, capacity)
    charge_type = fields.get("charge_type")
    wallbox = _first_wallbox(hass) if location == LOCATION_HOME else None
    if charge_type is not None:
        charge_type_source: str | None = CHARGE_TYPE_SOURCE_HEURISTIC
    elif wallbox is not None:
        charge_type = wallbox.current_type
        charge_type_source = CHARGE_TYPE_SOURCE_WALLBOX_CONFIG
    else:
        charge_type = CHARGE_TYPE_UNKNOWN
        charge_type_source = None
    estimated = (
        _round(raw * efficiency.estimate_factor(hass, vehicle_id, charge_type), 3)
        if raw is not None
        else None
    )
    energy_kwh = derive_energy_kwh(fields.get("energy_billed_kwh"), None, None, estimated)
    power_avg = (
        round(energy_kwh / (plug_duration / 60), 2)
        if energy_kwh is not None and plug_duration > 0
        else None
    )
    threshold = _estimate_uncertain_threshold(hass)
    estimate_uncertain = (
        soc_start is not None and soc_end is not None and abs(soc_end - soc_start) < threshold
    )

    open_fields = tuple(
        name
        for name, missing in (
            ("vehicle_id", vehicle_id is None),
            ("soc_start", soc_start is None),
            ("soc_end", soc_end is None),
            ("odometer_km", fields.get("odometer_km") is None),
            ("energy_kwh", fields.get("energy_billed_kwh") is None),
            ("charge_type", charge_type == CHARGE_TYPE_UNKNOWN),
            ("cost", fields.get("cost") is None),
        )
        if missing
    )
    status = SESSION_STATUS_FOLLOWUP_OPEN if open_fields else SESSION_STATUS_COMPLETE

    now_iso = _now_iso()
    local_start = dt_util.as_local(plug_start)
    suffix = vehicle_id or IDENTIFICATION_SOURCE_UNRESOLVED
    base_id = f"{local_start.strftime('%Y-%m-%dT%H:%M:%S')}_{suffix}"
    phase = Phase(start=_iso(plug_start), end=_iso(plug_end), duration_min=round(plug_duration, 1))

    session = Session(
        id=base_id,
        location=location,
        plug_start=_iso(plug_start),
        identification_source=(
            IDENTIFICATION_SOURCE_MANUAL if vehicle_id else IDENTIFICATION_SOURCE_UNRESOLVED
        ),
        vehicle_id=vehicle_id,
        vehicle_name=vehicle.name if vehicle is not None else None,
        capacity_kwh=capacity,
        wallbox_id=wallbox.id if wallbox is not None else None,
        plug_end=_iso(plug_end),
        plug_duration_min=round(plug_duration, 1),
        charge_duration_min=round(plug_duration, 1),
        pause_duration_min=0.0,
        phase_count=1,
        phases_recorded=False,
        soc_start=soc_start,
        soc_end=soc_end,
        odometer_km=fields.get("odometer_km"),
        energy_billed_kwh=fields.get("energy_billed_kwh"),
        energy_raw_kwh=_round(raw, 3),
        energy_estimated_kwh=estimated,
        energy_kwh=_round(energy_kwh, 3),
        estimate_uncertain=estimate_uncertain,
        cost=fields.get("cost"),
        charge_type=charge_type,
        charge_type_source=charge_type_source,
        power_avg_kw=power_avg,
        address=fields.get("address"),
        provider=fields.get("provider"),
        note=fields.get("note"),
        status=status,
        open_fields=open_fields,
        created_at=now_iso,
        modified_at=now_iso,
        phases=(phase,),
    )
    session = await _async_mark_overlap(hass, session, confirmed=confirm_overlap)

    stored: list[Session] = []

    def _add(sessions: list[Session]) -> list[Session]:
        stored.append(with_unique_id(session, {existing.id for existing in sessions}))
        return [*sessions, stored[-1]]

    await SessionYearStore(hass, local_start.year).async_update(_add)
    await _async_refresh_followups(hass)
    efficiency.schedule_recompute(hass)
    return stored[-1]
