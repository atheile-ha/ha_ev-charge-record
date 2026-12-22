"""WebSocket commands that feed the panel and the dashboard cards."""

from __future__ import annotations

from collections import defaultdict
from collections.abc import Iterable
from datetime import datetime
from typing import Any

import voluptuous as vol
from homeassistant.components import websocket_api
from homeassistant.config_entries import ConfigEntry, ConfigEntryState
from homeassistant.core import HomeAssistant, callback
from homeassistant.util import dt as dt_util

from . import corrections, journal, transfer
from .const import (
    ATTR_CONFIRM_OVERLAP,
    CURRENT_TYPES,
    DEFAULT_RECENT_LIMIT,
    DOMAIN,
    LOCATION_EXTERNAL,
    LOCATIONS,
    MAX_LIST_LIMIT,
    SUBENTRY_TYPE_VEHICLE,
    TRANSFER_ERROR_DISABLED,
    TRANSFER_ERROR_NOT_LOADED,
    WS_LIVE_SUBSCRIBE,
    WS_TRANSFER_EXPORT,
    WS_TRANSFER_IMPORT,
    WS_TRANSFER_STATUS,
)
from .corrections import NON_NEGATIVE, PERCENT, cv_offset_datetime
from .models import Session, Vehicle, is_deliverable, needs_followup
from .session_manager import SessionManager
from .store import SessionYearStore, async_list_session_years

_YEAR = vol.All(int, vol.Range(min=1000, max=9999))
_MONTH = vol.All(int, vol.Range(min=1, max=12))


def local_plug_start(session: Session) -> datetime:
    """Return the session's plug_start in local time.

    A session belongs to the year and month of its plug_start in local
    time, never to the month in which it ends or the UTC month.
    """
    parsed = dt_util.parse_datetime(session.plug_start)
    if parsed is None:
        raise ValueError(f"Session {session.id} has an unreadable plug_start")
    return dt_util.as_local(parsed)


def _newest_first(sessions: list[Session]) -> list[Session]:
    """Return the sessions ordered by plug_start, newest first."""
    return sorted(sessions, key=local_plug_start, reverse=True)


def _guest_vehicle_ids(hass: HomeAssistant) -> set[str]:
    """Return the ids of the configured guest vehicles."""
    return {
        vehicle.id
        for entry in hass.config_entries.async_entries(DOMAIN)
        for subentry in entry.subentries.values()
        if subentry.subentry_type == SUBENTRY_TYPE_VEHICLE
        and (vehicle := Vehicle.from_dict(subentry.data)).is_guest
    }


def _payloads(hass: HomeAssistant, sessions: Iterable[Session]) -> list[dict[str, Any]]:
    """Serialize sessions for the frontend, with the derived flags."""
    guests = _guest_vehicle_ids(hass)
    return [
        {
            **session.to_dict(),
            "energy_is_estimate": session.energy_is_estimate,
            "deliverable": is_deliverable(session, guests),
        }
        for session in sessions
    ]


def _payload(hass: HomeAssistant, session: Session) -> dict[str, Any]:
    """Serialize one session for the frontend."""
    return _payloads(hass, (session,))[0]


def _sum(values: list[float | None]) -> float:
    """Sum the present values; a session without a value adds nothing."""
    return round(sum(value for value in values if value is not None), 4)


def summarize(sessions: list[Session]) -> dict[str, Any]:
    """Return the sums shown in the overview, counting every session."""
    return {
        "count": len(sessions),
        "energy_kwh": _sum([session.energy_kwh for session in sessions]),
        "energy_is_estimate": any(session.energy_is_estimate for session in sessions),
        "cost": _sum([session.cost for session in sessions]),
        "charge_duration_min": _sum([session.charge_duration_min for session in sessions]),
        "open_followups": sum(1 for session in sessions if needs_followup(session)),
    }


def summarize_year(sessions: list[Session]) -> dict[str, Any]:
    """Return the sums of a year, in total and split into internal and external charging.

    Internal is every session at home, with or without the wallbox.
    """
    external = [s for s in sessions if s.location == LOCATION_EXTERNAL]
    internal = [s for s in sessions if s.location != LOCATION_EXTERNAL]
    return {
        "all": summarize(sessions),
        "internal": summarize(internal),
        "external": summarize(external),
    }


@callback
def async_setup_websocket(hass: HomeAssistant) -> None:
    """Register the commands. Registering twice is harmless."""
    websocket_api.async_register_command(hass, ws_sessions_list)
    websocket_api.async_register_command(hass, ws_sessions_stats)
    websocket_api.async_register_command(hass, ws_sessions_open)
    websocket_api.async_register_command(hass, ws_sessions_check_overlap)
    websocket_api.async_register_command(hass, ws_vehicles_list)
    websocket_api.async_register_command(hass, ws_live_subscribe)
    websocket_api.async_register_command(hass, ws_sessions_update)
    websocket_api.async_register_command(hass, ws_sessions_delete)
    websocket_api.async_register_command(hass, ws_sessions_close_followup)
    websocket_api.async_register_command(hass, ws_sessions_resolve_flag)
    websocket_api.async_register_command(hass, ws_sessions_correct_vehicle)
    websocket_api.async_register_command(hass, ws_sessions_create)
    websocket_api.async_register_command(hass, ws_sessions_merge)
    websocket_api.async_register_command(hass, ws_transfer_status)
    websocket_api.async_register_command(hass, ws_transfer_export)
    websocket_api.async_register_command(hass, ws_transfer_import)


@websocket_api.websocket_command(
    {
        vol.Required("type"): "ev_charging/sessions/list",
        vol.Optional("year"): _YEAR,
        vol.Optional("month"): _MONTH,
        vol.Optional("limit"): vol.All(int, vol.Range(min=1, max=MAX_LIST_LIMIT)),
    }
)
@websocket_api.async_response
async def ws_sessions_list(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """Return sessions, newest first, and the years that hold data.

    With a year, all sessions of that year, narrowed to one month if given.
    Without a year, the newest sessions across all years.
    """
    year = msg.get("year")
    month = msg.get("month")
    limit = msg.get("limit")

    if month is not None and year is None:
        connection.send_error(msg["id"], websocket_api.ERR_INVALID_FORMAT, "month requires year")
        return

    years = await async_list_session_years(hass)
    if year is not None:
        sessions = await SessionYearStore(hass, year).async_load()
        if month is not None:
            sessions = [s for s in sessions if local_plug_start(s).month == month]
        sessions = _newest_first(sessions)
        if limit is not None:
            sessions = sessions[:limit]
    else:
        limit = limit or DEFAULT_RECENT_LIMIT
        sessions = []
        for available_year in reversed(years):
            sessions.extend(
                _newest_first(await SessionYearStore(hass, available_year).async_load())
            )
            if len(sessions) >= limit:
                break
        sessions = sessions[:limit]

    connection.send_result(msg["id"], {"sessions": _payloads(hass, sessions), "years": years})


@websocket_api.websocket_command(
    {vol.Required("type"): "ev_charging/sessions/stats", vol.Required("year"): _YEAR}
)
@websocket_api.async_response
async def ws_sessions_stats(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """Return the sums of a year, per month and as a whole, and the years that hold data."""
    year = msg["year"]
    sessions = await SessionYearStore(hass, year).async_load()
    by_month: defaultdict[int, list[Session]] = defaultdict(list)
    for session in sessions:
        by_month[local_plug_start(session).month].append(session)

    connection.send_result(
        msg["id"],
        {
            "year": year,
            "years": await async_list_session_years(hass),
            "year_summary": summarize_year(sessions),
            "months": [
                {"month": month, **summarize(by_month.get(month, []))} for month in range(1, 13)
            ],
        },
    )


@websocket_api.websocket_command({vol.Required("type"): "ev_charging/sessions/open"})
@websocket_api.async_response
async def ws_sessions_open(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """Return the sessions that still wait for values, across all years."""
    open_sessions: list[Session] = []
    for year in await async_list_session_years(hass):
        open_sessions.extend(
            session
            for session in await SessionYearStore(hass, year).async_load()
            if needs_followup(session)
        )

    connection.send_result(msg["id"], {"sessions": _payloads(hass, _newest_first(open_sessions))})


@websocket_api.websocket_command(
    {
        vol.Required("type"): "ev_charging/sessions/check_overlap",
        vol.Optional("session_id"): str,
        vol.Optional("vehicle_id"): str,
        vol.Optional("plug_start"): cv_offset_datetime,
        vol.Optional("plug_end"): cv_offset_datetime,
    }
)
@websocket_api.async_response
async def ws_sessions_check_overlap(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """Name the stored sessions a manual entry or change would overlap. Writes nothing."""
    try:
        overlaps = await corrections.async_check_overlap(
            hass,
            session_id=msg.get("session_id"),
            vehicle_id=msg.get("vehicle_id"),
            plug_start=msg.get("plug_start"),
            plug_end=msg.get("plug_end"),
        )
    except corrections.SessionOperationError as err:
        _send_operation_error(connection, msg["id"], err)
        return
    connection.send_result(msg["id"], {"sessions": _payloads(hass, overlaps)})


@websocket_api.websocket_command({vol.Required("type"): "ev_charging/vehicles/list"})
@callback
def ws_vehicles_list(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """Return the configured vehicles and their cards, without the VIN."""
    vehicles = [
        Vehicle.from_dict(subentry.data)
        for entry in hass.config_entries.async_entries(DOMAIN)
        for subentry in entry.subentries.values()
        if subentry.subentry_type == SUBENTRY_TYPE_VEHICLE
    ]
    connection.send_result(
        msg["id"],
        {
            "vehicles": [
                {
                    "id": vehicle.id,
                    "name": vehicle.name,
                    "active": vehicle.active,
                    "is_guest": vehicle.is_guest,
                    "manufacturer": vehicle.manufacturer,
                    "model": vehicle.model,
                    "cards": [
                        {
                            "uid": card.uid,
                            "label": card.label,
                            "type": card.type,
                            "active": card.active,
                        }
                        for card in vehicle.cards
                    ],
                }
                for vehicle in sorted(vehicles, key=lambda vehicle: vehicle.id)
            ]
        },
    )


def _manager(hass: HomeAssistant) -> SessionManager | None:
    """Return the session manager of the loaded entry, if a wallbox is configured."""
    for entry in hass.config_entries.async_entries(DOMAIN):
        if entry.state is ConfigEntryState.LOADED:
            return entry.runtime_data.manager
    return None


@websocket_api.websocket_command({vol.Required("type"): WS_LIVE_SUBSCRIBE})
@callback
def ws_live_subscribe(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """Send the live values of the running session now and after every change.

    Reading needs a signed-in user only. The values are resolved on the
    server from the mapped source entities, so the card is not tied to the
    publish interval of the entities.
    """
    manager = _manager(hass)
    if manager is None:
        connection.send_error(msg["id"], websocket_api.ERR_NOT_FOUND, "No wallbox is configured")
        return

    @callback
    def _push() -> None:
        connection.send_message(websocket_api.event_message(msg["id"], manager.live_blocks()))

    connection.subscriptions[msg["id"]] = manager.async_add_live_listener(_push)
    connection.send_result(msg["id"])
    _push()


# --------------------------------------------------------------------- write commands


def _journal_write(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
    *,
    session_ids: Iterable[str],
    fields: Iterable[str] = (),
    **data: Any,
) -> None:
    """Journal a write command that was carried out, naming the fields that changed."""
    journal.add_admin(
        hass,
        msg["type"],
        user_id=connection.user.id if connection.user else None,
        session_ids=session_ids,
        fields=fields,
        **data,
    )


def _send_operation_error(
    connection: websocket_api.ActiveConnection,
    msg_id: int,
    err: corrections.SessionOperationError,
) -> None:
    """Translate a rejected session correction into a WebSocket error response."""
    code = (
        websocket_api.ERR_NOT_FOUND
        if isinstance(err, corrections.SessionNotFoundError)
        else websocket_api.ERR_INVALID_FORMAT
    )
    if isinstance(err, corrections.SessionOverlapError):
        # A stable code, so the panel can ask for the confirmation.
        code = err.translation_key
    connection.send_error(msg_id, code, str(err))


@websocket_api.websocket_command(
    {
        vol.Required("type"): "ev_charging/sessions/update",
        vol.Required("session_id"): str,
        vol.Optional("soc_start"): PERCENT,
        vol.Optional("soc_end"): PERCENT,
        vol.Optional("odometer_km"): NON_NEGATIVE,
        vol.Optional("energy_billed_kwh"): NON_NEGATIVE,
        vol.Optional("cost"): NON_NEGATIVE,
        vol.Optional("charge_type"): vol.In(CURRENT_TYPES),
        vol.Optional("address"): str,
        vol.Optional("note"): str,
        vol.Optional("provider"): str,
        vol.Optional("plug_end"): cv_offset_datetime,
        vol.Optional("location_conflict"): vol.In([False]),
        vol.Optional("estimate_confirmed"): bool,
        vol.Optional(ATTR_CONFIRM_OVERLAP): bool,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_sessions_update(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """Apply a nacherfassung or correction to a stored session."""
    skipped = ("type", "id", "session_id", ATTR_CONFIRM_OVERLAP)
    values = {key: value for key, value in msg.items() if key not in skipped}
    try:
        updated = await corrections.async_update_session(
            hass, msg["session_id"], values, confirm_overlap=msg.get(ATTR_CONFIRM_OVERLAP, False)
        )
    except corrections.SessionOperationError as err:
        _send_operation_error(connection, msg["id"], err)
        return
    _journal_write(hass, connection, msg, session_ids=[msg["session_id"]], fields=values)
    connection.send_result(msg["id"], {"session": _payload(hass, updated)})


@websocket_api.websocket_command(
    {vol.Required("type"): "ev_charging/sessions/delete", vol.Required("session_id"): str}
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_sessions_delete(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """Remove one stored session."""
    try:
        await corrections.async_delete_session(hass, msg["session_id"])
    except corrections.SessionOperationError as err:
        _send_operation_error(connection, msg["id"], err)
        return
    _journal_write(hass, connection, msg, session_ids=[msg["session_id"]])
    connection.send_result(msg["id"])


@websocket_api.websocket_command(
    {vol.Required("type"): "ev_charging/sessions/close_followup", vol.Required("session_id"): str}
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_sessions_close_followup(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """Accept a session's missing values as final."""
    try:
        updated = await corrections.async_close_followup(hass, msg["session_id"])
    except corrections.SessionOperationError as err:
        _send_operation_error(connection, msg["id"], err)
        return
    _journal_write(
        hass,
        connection,
        msg,
        session_ids=[msg["session_id"]],
        fields=corrections.CLOSE_FOLLOWUP_FIELDS,
    )
    connection.send_result(msg["id"], {"session": _payload(hass, updated)})


@websocket_api.websocket_command(
    {vol.Required("type"): "ev_charging/sessions/resolve_flag", vol.Required("session_id"): str}
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_sessions_resolve_flag(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """Mark a flagged session as checked."""
    try:
        updated = await corrections.async_resolve_flag(hass, msg["session_id"])
    except corrections.SessionOperationError as err:
        _send_operation_error(connection, msg["id"], err)
        return
    _journal_write(
        hass,
        connection,
        msg,
        session_ids=[msg["session_id"]],
        fields=corrections.RESOLVE_FLAG_FIELDS,
    )
    connection.send_result(msg["id"], {"session": _payload(hass, updated)})


@websocket_api.websocket_command(
    {
        vol.Required("type"): "ev_charging/sessions/correct_vehicle",
        vol.Required("session_id"): str,
        vol.Required("vehicle_id"): str,
        vol.Optional(ATTR_CONFIRM_OVERLAP): bool,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_sessions_correct_vehicle(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """Reassign a stored session to a different vehicle, or resolve an unresolved one."""
    try:
        updated = await corrections.async_correct_vehicle(
            hass,
            msg["session_id"],
            msg["vehicle_id"],
            confirm_overlap=msg.get(ATTR_CONFIRM_OVERLAP, False),
        )
    except corrections.SessionOperationError as err:
        _send_operation_error(connection, msg["id"], err)
        return
    _journal_write(
        hass,
        connection,
        msg,
        session_ids=[msg["session_id"]],
        fields=corrections.CORRECT_VEHICLE_FIELDS,
    )
    connection.send_result(msg["id"], {"session": _payload(hass, updated)})


@websocket_api.websocket_command(
    {
        vol.Required("type"): "ev_charging/sessions/create",
        vol.Required("location"): vol.In(LOCATIONS),
        vol.Required("plug_start"): cv_offset_datetime,
        vol.Required("plug_end"): cv_offset_datetime,
        vol.Optional("vehicle_id"): str,
        vol.Optional("soc_start"): PERCENT,
        vol.Optional("soc_end"): PERCENT,
        vol.Optional("odometer_km"): NON_NEGATIVE,
        vol.Optional("energy_billed_kwh"): NON_NEGATIVE,
        vol.Optional("charge_type"): vol.In(CURRENT_TYPES),
        vol.Optional("cost"): NON_NEGATIVE,
        vol.Optional("address"): str,
        vol.Optional("note"): str,
        vol.Optional("provider"): str,
        vol.Optional(ATTR_CONFIRM_OVERLAP): bool,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_sessions_create(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """Fully reconstruct a past charging session by hand."""
    skipped = ("type", "id", ATTR_CONFIRM_OVERLAP)
    fields = {key: value for key, value in msg.items() if key not in skipped}
    try:
        created = await corrections.async_create_session(
            hass, fields, confirm_overlap=msg.get(ATTR_CONFIRM_OVERLAP, False)
        )
    except corrections.SessionOperationError as err:
        _send_operation_error(connection, msg["id"], err)
        return
    _journal_write(hass, connection, msg, session_ids=[created.id], fields=fields)
    connection.send_result(msg["id"], {"session": _payload(hass, created)})


@websocket_api.websocket_command(
    {
        vol.Required("type"): "ev_charging/sessions/merge",
        vol.Required("session_ids"): vol.All([str], vol.Length(min=1)),
        vol.Optional("odometer_km", default=dict): {str: NON_NEGATIVE},
        vol.Optional("dry_run", default=False): bool,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_sessions_merge(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """Replace the selected sessions by one merged session.

    With dry_run, nothing is written: the result holds either the merged
    session as a preview, or the unmet conditions and the sessions that
    still need an odometer reading. Without dry_run, an unmet condition is
    an error and the store stays unchanged.
    """
    try:
        merged = await corrections.async_merge_sessions(
            hass, msg["session_ids"], dict(msg["odometer_km"]), dry_run=msg["dry_run"]
        )
    except corrections.SessionMergeError as err:
        if msg["dry_run"]:
            connection.send_result(
                msg["id"],
                {
                    "session": None,
                    "violations": list(err.check.violations),
                    "missing_odometer": list(err.check.missing_odometer),
                },
            )
            return
        _send_operation_error(connection, msg["id"], err)
        return
    except corrections.SessionOperationError as err:
        _send_operation_error(connection, msg["id"], err)
        return
    if not msg["dry_run"]:
        _journal_write(
            hass,
            connection,
            msg,
            session_ids=msg["session_ids"],
            fields=["odometer_km"] if msg["odometer_km"] else [],
            merged_session_id=merged.id,
        )
    connection.send_result(
        msg["id"], {"session": _payload(hass, merged), "violations": [], "missing_odometer": []}
    )


# ------------------------------------------------------------ export and import


def _send_transfer_error(
    connection: websocket_api.ActiveConnection, msg_id: int, err: transfer.TransferError
) -> None:
    """Answer a refused export or import with the stable reason key as the error code."""
    connection.send_error(msg_id, err.code, err.detail or err.code)


def _transfer_entry(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> ConfigEntry | None:
    """Return the loaded entry if the backup tab is switched on, else answer with the reason."""
    entry = transfer.get_entry(hass)
    if not transfer.is_enabled(entry):
        connection.send_error(msg["id"], TRANSFER_ERROR_DISABLED, TRANSFER_ERROR_DISABLED)
        return None
    if entry is None or entry.state is not ConfigEntryState.LOADED:
        connection.send_error(msg["id"], TRANSFER_ERROR_NOT_LOADED, TRANSFER_ERROR_NOT_LOADED)
        return None
    return entry


@websocket_api.websocket_command({vol.Required("type"): WS_TRANSFER_STATUS})
@callback
def ws_transfer_status(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """Tell whether the backup tab is switched on. Nothing else is revealed."""
    connection.send_result(msg["id"], {"enabled": transfer.is_enabled(transfer.get_entry(hass))})


@websocket_api.websocket_command({vol.Required("type"): WS_TRANSFER_EXPORT})
@websocket_api.require_admin
@websocket_api.async_response
async def ws_transfer_export(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """Return the export file: settings, wallbox, vehicles and all sessions."""
    entry = _transfer_entry(hass, connection, msg)
    if entry is None:
        return
    try:
        data = await transfer.async_build_export(hass, entry)
    except transfer.TransferError as err:
        _send_transfer_error(connection, msg["id"], err)
        return
    _journal_write(
        hass,
        connection,
        msg,
        session_ids=[],
        vehicles=sum(
            1 for item in data["config"]["subentries"] if item["type"] == SUBENTRY_TYPE_VEHICLE
        ),
        sessions=sum(len(items) for items in data["sessions"].values()),
    )
    connection.send_result(msg["id"], {"file": data})


@websocket_api.websocket_command(
    {
        vol.Required("type"): WS_TRANSFER_IMPORT,
        vol.Required("file"): dict,
        vol.Optional("confirm", default=False): bool,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_transfer_import(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """Check an export file and, with confirm, replace the stored data by its content.

    Without confirm nothing is written and the result is the summary of what
    the file holds and what an import would change.
    """
    entry = _transfer_entry(hass, connection, msg)
    if entry is None:
        return
    try:
        parsed = await hass.async_add_executor_job(_check_file, msg["file"])
        plan = await transfer.async_plan_import(hass, parsed)
        summary = transfer.summarize_plan(parsed, plan)
        if not msg["confirm"]:
            connection.send_result(msg["id"], {"summary": summary, "imported": False})
            return
        await transfer.async_import(hass, entry, parsed, plan)
    except transfer.TransferError as err:
        _send_transfer_error(connection, msg["id"], err)
        return
    _journal_write(
        hass,
        connection,
        msg,
        session_ids=[],
        vehicles=summary["vehicles"],
        wallboxes=summary["wallboxes"],
        sessions=summary["sessions"],
        unresolved_roles=summary["unresolved_roles"],
        replaced_sessions=summary["replaced_sessions"],
    )
    connection.send_result(msg["id"], {"summary": summary, "imported": True})


def _check_file(data: dict[str, Any]) -> transfer.ParsedExport:
    """Check the size and the content of an export file. Runs in the executor."""
    transfer.check_size(data)
    return transfer.parse_export(data)
