"""Charging sessions API: what is handed out, its index and the change feed."""

from __future__ import annotations

import hashlib
import json
import logging
from asyncio import Lock
from collections.abc import AsyncIterator, Collection, Mapping
from contextlib import asynccontextmanager
from datetime import datetime, timedelta
from typing import Any

from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.util import dt as dt_util

from .const import (
    API_SETTING_DEFAULTS,
    API_STATE_DELETED,
    API_STATE_DELIVERED,
    API_STATE_WITHDRAWN,
    API_VERSION,
    CONF_API_ALLOWED_USERS,
    CONF_API_ENABLED,
    CONF_API_INCLUDE_ADDRESS,
    CONF_API_RETENTION_DAYS,
    CONF_API_VEHICLES,
    DOMAIN,
    LOCATION_EXTERNAL,
    LOCATION_HOME,
    LOCATION_HOME_NO_WALLBOX,
    SUBENTRY_TYPE_VEHICLE,
)
from .models import Session, Vehicle, is_deliverable
from .store import (
    DATA_API,
    ApiIndexStore,
    SessionYearStore,
    async_list_session_years,
    session_write_count,
)

_LOGGER = logging.getLogger(__name__)

_LOCATION_TYPES = {
    LOCATION_HOME: "home_wallbox",
    LOCATION_HOME_NO_WALLBOX: "home_other",
    LOCATION_EXTERNAL: "external",
}


def api_setting(entry: ConfigEntry, key: str) -> Any:
    """Return one API setting of the entry, its default if it was never set."""
    return entry.data.get(key, API_SETTING_DEFAULTS[key])


def configured_vehicles(entry: ConfigEntry) -> list[Vehicle]:
    """Return the vehicles of the entry."""
    return [
        Vehicle.from_dict(subentry.data)
        for subentry in entry.subentries.values()
        if subentry.subentry_type == SUBENTRY_TYPE_VEHICLE
    ]


# ------------------------------------------------------------- Pure functions


def _timestamp(value: str) -> str:
    return datetime.fromisoformat(value).replace(microsecond=0).isoformat()


def _rounded(value: float | None, digits: int) -> float | None:
    return None if value is None else round(float(value), digits)


def session_payload(session: Session, *, currency: str, include_address: bool) -> dict[str, Any]:
    """Return the fields handed out for a deliverable session."""
    if session.energy_billed_kwh is not None:
        source = "billed"
    elif session.energy_measured_kwh is not None:
        source = "measured"
    elif session.energy_vehicle_kwh is not None:
        source = "vehicle"
    else:
        source = "estimate_confirmed"
    delta = None
    if (
        source != "estimate_confirmed"
        and not session.estimate_uncertain
        and session.energy_raw_kwh is not None
    ):
        delta = round(round(session.energy_kwh, 3) - round(session.energy_raw_kwh, 3), 3)
    address = None
    if include_address and session.location == LOCATION_EXTERNAL:
        address = session.address
    return {
        "vehicle_id": session.vehicle_id,
        "started_at": _timestamp(session.plug_start),
        "ended_at": _timestamp(session.plug_end),
        "energy_kwh": _rounded(session.energy_kwh, 3),
        "energy_source": source,
        "energy_soc_kwh": _rounded(session.energy_raw_kwh, 3),
        "energy_delta_kwh": delta,
        "soc_start": _rounded(session.soc_start, 1),
        "soc_end": _rounded(session.soc_end, 1),
        "battery_capacity_kwh": _rounded(session.capacity_kwh, 3),
        "cost": _rounded(session.cost, 2),
        "currency": currency,
        "odometer_km": round(session.odometer_km),
        "charge_type": session.charge_type,
        "location_type": _LOCATION_TYPES[session.location],
        "location_address": address,
    }


def select_payloads(
    sessions: Collection[Session],
    *,
    guest_ids: Collection[str],
    allowed_vehicles: Collection[str],
    currency: str,
    include_address: bool,
) -> dict[str, dict[str, Any]]:
    """Return the payload of every session to be handed out, by session id.

    An empty allowed_vehicles allows every vehicle. A session whose values
    cannot be formed is left out.
    """
    payloads: dict[str, dict[str, Any]] = {}
    for session in sessions:
        if not is_deliverable(session, guest_ids) or session.energy_kwh is None:
            continue
        if allowed_vehicles and session.vehicle_id not in allowed_vehicles:
            continue
        try:
            payloads[session.id] = session_payload(
                session, currency=currency, include_address=include_address
            )
        except KeyError, ValueError:
            _LOGGER.warning("A stored session holds unreadable values and is not handed out")
    return payloads


def _checksum(payload: Mapping[str, Any]) -> str:
    return hashlib.sha256(json.dumps(payload, sort_keys=True).encode()).hexdigest()


def new_index(generation: int) -> dict[str, Any]:
    """Return an empty index."""
    return {
        "generation": generation,
        "next_sequence": 1,
        "floor": 0,
        "guest_ids": [],
        "entries": {},
    }


def current_sequence(index: Mapping[str, Any]) -> int:
    """Return the highest sequence number handed out so far."""
    return index["next_sequence"] - 1


def reconcile(
    index: Mapping[str, Any],
    payloads: Mapping[str, Mapping[str, Any]],
    stored_ids: Collection[str],
    now: str,
) -> dict[str, Any]:
    """Return the index brought up to date with the sessions.

    Every observed change gets the next sequence number and raises the
    revision by one. A session that is still stored but no longer handed out
    is withdrawn, one that is gone is deleted. Changes are numbered in the
    order in which the sessions ended.
    """
    entries = dict(index["entries"])
    changes: list[tuple[str, str, str, str, str | None]] = []
    for session_id, payload in payloads.items():
        checksum = _checksum(payload)
        entry = entries.get(session_id)
        if entry is None or entry["state"] != API_STATE_DELIVERED or entry["checksum"] != checksum:
            changes.append(
                (
                    payload["ended_at"],
                    session_id,
                    API_STATE_DELIVERED,
                    payload["vehicle_id"],
                    checksum,
                )
            )
    for session_id, entry in entries.items():
        if session_id in payloads:
            continue
        state = API_STATE_WITHDRAWN if session_id in stored_ids else API_STATE_DELETED
        if entry["state"] != state:
            changes.append((entry["ended_at"], session_id, state, entry["vehicle_id"], None))

    sequence = index["next_sequence"]
    changes.sort(key=lambda change: (datetime.fromisoformat(change[0]), change[1]))
    for ended_at, session_id, state, vehicle_id, checksum in changes:
        previous = entries.get(session_id)
        if state == API_STATE_DELIVERED:
            ended_at = payloads[session_id]["ended_at"]
        entries[session_id] = {
            "sequence": sequence,
            "revision": previous["revision"] + 1 if previous else 1,
            "state": state,
            "vehicle_id": vehicle_id,
            "checksum": checksum,
            "ended_at": ended_at,
            "created_at": previous["created_at"] if previous else now,
            "updated_at": now,
        }
        sequence += 1
    return {**index, "next_sequence": sequence, "entries": entries}


def purge_tombstones(
    index: Mapping[str, Any], retention_days: int, now: datetime
) -> dict[str, Any]:
    """Return the index without deletion markers older than the retention, 0 keeps all."""
    if retention_days <= 0:
        return dict(index)
    limit = now - timedelta(days=retention_days)
    floor = index["floor"]
    entries = {}
    for session_id, entry in index["entries"].items():
        if (
            entry["state"] == API_STATE_DELETED
            and datetime.fromisoformat(entry["updated_at"]) < limit
        ):
            floor = max(floor, entry["sequence"])
        else:
            entries[session_id] = entry
    return {**index, "floor": floor, "entries": entries}


def reset_index(index: Mapping[str, Any]) -> dict[str, Any]:
    """Return the index after all data was replaced: every consumer has to resync.

    One sequence number is used up, so a consumer that was up to date is
    below the new floor as well.
    """
    sequence = index["next_sequence"]
    return {
        **index,
        "generation": index["generation"] + 1,
        "next_sequence": sequence + 1,
        "floor": sequence,
        "entries": {},
    }


def build_response(
    index: Mapping[str, Any],
    payloads: Mapping[str, Mapping[str, Any]],
    *,
    server_time: str,
    after_sequence: int,
    vehicle_id: str | None,
    include_deleted: bool,
    limit: int,
) -> dict[str, Any]:
    """Return one page of the change feed.

    A request from 0 covers at least everything up to the floor, so that the
    next page of a resync is never below it.
    """
    current = current_sequence(index)
    floor = index["floor"]
    response: dict[str, Any] = {
        "api_version": API_VERSION,
        "api_generation": index["generation"],
        "server_time": server_time,
        "current_sequence": current,
        "last_sequence": after_sequence,
        "has_more": False,
        "full_resync_required": after_sequence > current or 0 < after_sequence < floor,
        "sessions": [],
    }
    if response["full_resync_required"]:
        return response

    matching = sorted(
        (
            (session_id, entry)
            for session_id, entry in index["entries"].items()
            if entry["sequence"] > after_sequence
            and (vehicle_id is None or entry["vehicle_id"] == vehicle_id)
            and (include_deleted or entry["state"] != API_STATE_DELETED)
        ),
        key=lambda item: item[1]["sequence"],
    )
    size = limit
    if after_sequence == 0:
        size = max(limit, sum(1 for _, entry in matching if entry["sequence"] <= floor))
    page = matching[:size]
    for session_id, entry in page:
        item = {
            "session_id": session_id,
            "sequence": entry["sequence"],
            "revision": entry["revision"],
            "created_at": entry["created_at"],
            "updated_at": entry["updated_at"],
            "deleted": entry["state"] == API_STATE_DELETED,
            "withdrawn": entry["state"] == API_STATE_WITHDRAWN,
            "vehicle_id": entry["vehicle_id"],
        }
        if entry["state"] == API_STATE_DELIVERED:
            item.update(payloads[session_id])
        response["sessions"].append(item)
    if page:
        response["last_sequence"] = page[-1][1]["sequence"]
    if after_sequence == 0:
        response["last_sequence"] = max(response["last_sequence"], floor)
    response["has_more"] = len(matching) > len(page)
    return response


# ------------------------------------------------------------- Home Assistant


class SessionsApi:
    """The index of the API and the snapshot it was last brought up to date with.

    lock serializes every access to the index.
    """

    def __init__(self, hass: HomeAssistant) -> None:
        """Start without a loaded index."""
        self.hass = hass
        self.lock = Lock()
        self._store = ApiIndexStore(hass)
        self._index: dict[str, Any] | None = None
        self._payloads: dict[str, dict[str, Any]] = {}
        self._synced: tuple[Any, ...] | None = None

    async def async_index(self) -> dict[str, Any]:
        """Return the index, creating it if there is none. The lock must be held.

        A new index starts its generation at the current time, so it differs
        from the generation of a lost one.
        """
        if self._index is None:
            index = await self._store.async_load()
            if index is None:
                index = new_index(int(dt_util.utcnow().timestamp()))
                await self._store.async_save(index)
            self._index = index
        return self._index

    async def _async_save(self, index: dict[str, Any]) -> None:
        """Write the index; numbers are only used once they are stored."""
        if index == self._index:
            return
        try:
            await self._store.async_save(index)
        except BaseException:
            self._index = None
            self._synced = None
            raise
        self._index = index

    async def async_remember_guests(self, entry: ConfigEntry) -> None:
        """Note the guest vehicles, so that they stay excluded once removed.

        The lock must be held. A vehicle that is configured and no longer a
        guest is forgotten again.
        """
        vehicles = configured_vehicles(entry)
        guests = {vehicle.id for vehicle in vehicles if vehicle.is_guest}
        regular = {vehicle.id for vehicle in vehicles if not vehicle.is_guest}
        if not guests and self._index is None and await self._store.async_load() is None:
            return
        index = await self.async_index()
        known = sorted((set(index["guest_ids"]) - regular) | guests)
        await self._async_save({**index, "guest_ids": known})

    async def async_get_sessions(
        self,
        entry: ConfigEntry,
        *,
        after_sequence: int,
        vehicle_id: str | None,
        include_deleted: bool,
        limit: int,
    ) -> dict[str, Any]:
        """Bring the index up to date if anything changed and return one page."""
        async with self.lock:
            await self.async_remember_guests(entry)
            index = await self.async_index()
            guests = frozenset(index["guest_ids"])
            include_address = api_setting(entry, CONF_API_INCLUDE_ADDRESS)
            allowed = frozenset(api_setting(entry, CONF_API_VEHICLES))
            currency = self.hass.config.currency
            fingerprint = (
                session_write_count(self.hass),
                allowed,
                include_address,
                guests,
                currency,
            )
            now = dt_util.now().replace(microsecond=0)
            if fingerprint != self._synced:
                sessions: list[Session] = []
                for year in await async_list_session_years(self.hass):
                    sessions.extend(await SessionYearStore(self.hass, year).async_load())
                payloads = select_payloads(
                    sessions,
                    guest_ids=guests,
                    allowed_vehicles=allowed,
                    currency=currency,
                    include_address=include_address,
                )
                await self._async_save(
                    reconcile(
                        index, payloads, {session.id for session in sessions}, now.isoformat()
                    )
                )
                self._payloads = payloads
                self._synced = fingerprint
            await self._async_save(
                purge_tombstones(self._index, api_setting(entry, CONF_API_RETENTION_DAYS), now)
            )
            return build_response(
                self._index,
                self._payloads,
                server_time=now.isoformat(),
                after_sequence=after_sequence,
                vehicle_id=vehicle_id,
                include_deleted=include_deleted,
                limit=limit,
            )

    async def async_reset(self) -> None:
        """Make every consumer resync. The lock must be held."""
        self._synced = None
        if self._index is None and await self._store.async_load() is None:
            return
        await self._async_save(reset_index(await self.async_index()))


def get_api(hass: HomeAssistant) -> SessionsApi:
    """Return the shared API object, creating it on first use."""
    domain_data = hass.data.setdefault(DOMAIN, {})
    if DATA_API not in domain_data:
        domain_data[DATA_API] = SessionsApi(hass)
    return domain_data[DATA_API]


async def async_remember_guests(hass: HomeAssistant, entry: ConfigEntry) -> None:
    """Note the guest vehicles at setup. A failure never stops the setup."""
    api = get_api(hass)
    try:
        async with api.lock:
            await api.async_remember_guests(entry)
    except Exception:
        _LOGGER.warning("The index of the sessions API could not be updated", exc_info=True)


@asynccontextmanager
async def async_replacing_data(hass: HomeAssistant) -> AsyncIterator[None]:
    """Hold back the API while all sessions are replaced, then make consumers resync.

    A failure of the API never stops the replacement.
    """
    api = get_api(hass)
    async with api.lock:
        try:
            yield
        finally:
            try:
                await api.async_reset()
            except Exception:
                _LOGGER.warning("The index of the sessions API could not be reset", exc_info=True)


async def async_diagnostics(hass: HomeAssistant, entry: ConfigEntry) -> dict[str, Any]:
    """Return the state of the API as counts, without any session data."""
    index = await ApiIndexStore(hass).async_load()
    result: dict[str, Any] = {
        "enabled": api_setting(entry, CONF_API_ENABLED),
        "allowed_users": len(api_setting(entry, CONF_API_ALLOWED_USERS)),
    }
    if index is not None:
        states = [item["state"] for item in index["entries"].values()]
        result.update(
            api_generation=index["generation"],
            current_sequence=current_sequence(index),
            tombstone_floor_sequence=index["floor"],
            entries={
                state: states.count(state)
                for state in (API_STATE_DELIVERED, API_STATE_WITHDRAWN, API_STATE_DELETED)
            },
        )
    return result
