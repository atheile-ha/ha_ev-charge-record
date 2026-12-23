"""Tests for the charging sessions API: selection, change feed, access and settings."""

from __future__ import annotations

import asyncio
import os
from dataclasses import replace
from datetime import datetime, timedelta
from typing import Any
from unittest.mock import patch

import pytest
from custom_components.ev_charging import api, transfer
from custom_components.ev_charging.const import (
    DOMAIN,
    SUBENTRY_TYPE_VEHICLE,
    TITLE,
    store_key_sessions,
)
from custom_components.ev_charging.diagnostics import async_get_config_entry_diagnostics
from custom_components.ev_charging.models import HubSettings, Session, Vehicle
from custom_components.ev_charging.store import ApiIndexStore, SessionYearStore
from custom_components.ev_charging.transfer import parse_export
from homeassistant.config_entries import ConfigEntryState, ConfigSubentryData
from homeassistant.core import Context, HomeAssistant
from homeassistant.data_entry_flow import FlowResultType
from homeassistant.exceptions import ServiceValidationError, Unauthorized
from pytest_homeassistant_custom_component.common import MockConfigEntry, MockUser

NOW = "2026-03-01T12:00:00+01:00"
ADDRESS = "Teststrasse 1, 12345 Testort"


def _session(number: int = 1, **fields: Any) -> Session:
    values: dict[str, Any] = {
        "id": f"s{number}",
        "location": "external",
        "plug_start": f"2026-01-{number:02d}T10:00:00+01:00",
        "plug_end": f"2026-01-{number:02d}T11:00:00+01:00",
        "identification_source": "manual",
        "vehicle_id": "v001",
        "capacity_kwh": 60.0,
        "soc_start": 20.0,
        "soc_end": 70.0,
        "energy_raw_kwh": 30.0,
        "energy_billed_kwh": 31.0,
        "energy_kwh": 31.0,
        "cost": 18.6,
        "odometer_km": 12000.4,
        "charge_type": "dc",
        "address": ADDRESS,
    }
    values.update(fields)
    return Session(**values)


def _payloads(*sessions: Session, **options: Any) -> dict[str, Any]:
    return api.select_payloads(
        sessions,
        guest_ids=options.get("guests", ()),
        allowed_vehicles=options.get("allowed", ()),
        currency="EUR",
        include_address=options.get("address", False),
    )


def _reconcile(index: dict[str, Any], *sessions: Session, stored: set[str] | None = None) -> Any:
    ids = stored if stored is not None else {session.id for session in sessions}
    return api.reconcile(index, _payloads(*sessions), ids, NOW)


def _page(index: dict[str, Any], *sessions: Session, **options: Any) -> dict[str, Any]:
    return api.build_response(
        index,
        _payloads(*sessions),
        server_time=NOW,
        after_sequence=options.get("after", 0),
        vehicle_id=options.get("vehicle_id"),
        include_deleted=options.get("include_deleted", True),
        limit=options.get("limit", 200),
    )


# ------------------------------------------------------------- Pure functions


def test_payload_holds_the_contract_fields_with_their_precision() -> None:
    payload = _payloads(_session())["s1"]

    assert payload == {
        "vehicle_id": "v001",
        "started_at": "2026-01-01T10:00:00+01:00",
        "ended_at": "2026-01-01T11:00:00+01:00",
        "energy_kwh": 31.0,
        "energy_source": "billed",
        "energy_soc_kwh": 30.0,
        "energy_delta_kwh": 1.0,
        "soc_start": 20.0,
        "soc_end": 70.0,
        "battery_capacity_kwh": 60.0,
        "cost": 18.6,
        "currency": "EUR",
        "odometer_km": 12000,
        "charge_type": "dc",
        "location_type": "external",
        "location_address": None,
    }


@pytest.mark.parametrize(
    ("fields", "source", "delta"),
    [
        ({}, "billed", 1.0),
        ({"energy_billed_kwh": None, "energy_measured_kwh": 31.0}, "measured", 1.0),
        (
            {"energy_billed_kwh": None, "energy_vehicle_kwh": 31.0, "estimate_confirmed": True},
            "vehicle",
            1.0,
        ),
        (
            {"energy_billed_kwh": None, "energy_estimated_kwh": 31.0, "estimate_confirmed": True},
            "estimate_confirmed",
            None,
        ),
        ({"estimate_uncertain": True}, "billed", None),
        ({"energy_raw_kwh": None}, "billed", None),
    ],
)
def test_energy_source_and_delta(fields: dict, source: str, delta: float | None) -> None:
    payload = _payloads(_session(**fields))["s1"]

    assert payload["energy_source"] == source
    assert payload["energy_delta_kwh"] == delta


@pytest.mark.parametrize(
    "fields",
    [
        {"odometer_km": None},
        {"charge_type": "unknown"},
        {"cost": None},
        {"vehicle_id": None},
        {"status": "flagged"},
        {"location_conflict": True},
        {"energy_billed_kwh": None, "energy_estimated_kwh": 31.0},
        {"energy_billed_kwh": None, "energy_vehicle_kwh": 31.0},
    ],
)
def test_incomplete_or_conflicting_sessions_are_not_handed_out(fields: dict) -> None:
    assert _payloads(_session(**fields)) == {}


def test_cost_zero_guests_allow_list_locations_and_address() -> None:
    assert _payloads(_session(cost=0.0))["s1"]["cost"] == 0.0
    assert _payloads(_session(), guests={"v001"}) == {}
    assert _payloads(_session(), allowed={"v002"}) == {}
    assert _payloads(_session(), address=True)["s1"]["location_address"] == ADDRESS
    home = _payloads(_session(location="home"), address=True)["s1"]
    assert (home["location_type"], home["location_address"]) == ("home_wallbox", None)
    assert _payloads(_session(location="home_no_wallbox"))["s1"]["location_type"] == "home_other"


def test_first_numbering_follows_the_end_and_pages_deliver_each_once() -> None:
    sessions = [_session(number) for number in (3, 1, 2)]
    index = _reconcile(api.new_index(7), *sessions)

    first = _page(index, *sessions, limit=2)
    second = _page(index, *sessions, after=first["last_sequence"], limit=2)

    assert [s["session_id"] for s in first["sessions"]] == ["s1", "s2"]
    assert [s["session_id"] for s in second["sessions"]] == ["s3"]
    assert (first["has_more"], second["has_more"]) == (True, False)
    assert _reconcile(index, *sessions) == index


def test_change_withdraw_return_and_delete() -> None:
    session = _session()
    index = _reconcile(api.new_index(1), session)

    index = _reconcile(index, replace(session, cost=20.0))
    assert index["entries"]["s1"]["revision"] == 2

    index = _reconcile(index, replace(session, cost=None))
    (item,) = _page(index)["sessions"]
    assert (item["withdrawn"], item["deleted"], item["revision"]) == (True, False, 3)
    assert set(item) == {
        "session_id",
        "sequence",
        "revision",
        "created_at",
        "updated_at",
        "deleted",
        "withdrawn",
        "vehicle_id",
    }

    index = _reconcile(index, session)
    assert index["entries"]["s1"]["state"] == "delivered"
    assert index["entries"]["s1"]["revision"] == 4

    index = _reconcile(index, stored=set())
    (item,) = _page(index)["sessions"]
    assert (item["deleted"], item["withdrawn"], item["sequence"]) == (True, False, 5)
    assert _page(index, include_deleted=False)["sessions"] == []


def test_a_session_never_handed_out_leaves_no_trace() -> None:
    index = _reconcile(api.new_index(1), _session(cost=None))

    assert index["entries"] == {}
    assert index["next_sequence"] == 1


def test_resync_is_required_above_the_current_and_below_the_floor_only() -> None:
    sessions = [_session(1), _session(2), _session(3)]
    index = _reconcile(api.new_index(1), *sessions)
    index = _reconcile(index, sessions[0], sessions[1])
    index["entries"]["s3"]["updated_at"] = "2020-01-01T00:00:00+01:00"
    index = api.purge_tombstones(index, 30, datetime.fromisoformat(NOW))

    assert index["floor"] == 4
    assert _page(index, after=99)["full_resync_required"]
    assert _page(index, after=1)["full_resync_required"]
    # From 0 the page covers everything up to the floor, however small the limit.
    page = _page(index, *sessions[:2], limit=1)
    assert [s["session_id"] for s in page["sessions"]] == ["s1", "s2"]
    assert page["last_sequence"] == 4
    assert not page["full_resync_required"]
    assert not _page(index, after=page["last_sequence"])["full_resync_required"]


def test_reset_forces_every_older_state_to_resync() -> None:
    index = _reconcile(api.new_index(5), _session())
    seen = api.current_sequence(index)

    index = api.reset_index(index)

    assert index["generation"] == 6
    assert _page(index, after=seen)["full_resync_required"]
    assert not _page(index)["full_resync_required"]
    assert _reconcile(index, _session())["entries"]["s1"]["sequence"] > seen


# ------------------------------------------------------------- Home Assistant


@pytest.fixture
def hass_config_dir(hass_tmp_config_dir: str) -> str:
    """The years with data are read from disk."""
    return hass_tmp_config_dir


def _vehicle(vehicle_id: str, *, is_guest: bool = False) -> ConfigSubentryData:
    vehicle = Vehicle(id=vehicle_id, name=vehicle_id, is_guest=is_guest, capacity_kwh=60.0)
    return ConfigSubentryData(
        data=vehicle.to_dict(),
        subentry_type=SUBENTRY_TYPE_VEHICLE,
        title=vehicle_id,
        unique_id=None,
    )


async def _setup(hass: HomeAssistant, *vehicles: ConfigSubentryData, **data: Any) -> Any:
    entry = MockConfigEntry(
        domain=DOMAIN,
        title=TITLE,
        data={
            **HubSettings(geocoding_enabled=False).to_dict(),
            "wallbox_seq": 0,
            "vehicle_seq": 9,
            "api_enabled": True,
            **data,
        },
        subentries_data=list(vehicles) or [_vehicle("v001")],
        version=9,
    )
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    return entry


def _touch(storage_dir: str) -> None:
    os.makedirs(storage_dir, exist_ok=True)
    open(os.path.join(storage_dir, store_key_sessions(2026)), "w", encoding="utf-8").close()


async def _store(hass: HomeAssistant, *sessions: Session) -> None:
    await SessionYearStore(hass, 2026).async_save(list(sessions))
    await hass.async_add_executor_job(_touch, hass.config.path(".storage"))


async def _call(
    hass: HomeAssistant, action: str = "get_charging_sessions", user: str | None = None, **data: Any
) -> Any:
    return await hass.services.async_call(
        DOMAIN,
        action,
        data,
        blocking=True,
        return_response=True,
        context=Context(user_id=user),
    )


async def test_access_is_checked_before_anything_else(hass: HomeAssistant) -> None:
    plain = MockUser().add_to_hass(hass)
    allowed = MockUser().add_to_hass(hass)
    admin = MockUser(is_owner=True).add_to_hass(hass)
    await _setup(hass, api_allowed_users=[allowed.id])

    for action, data in (("get_charging_sessions", {"vehicle_id": "x"}), ("get_vehicles", {})):
        with pytest.raises(Unauthorized):
            await _call(hass, action, plain.id, **data)
    for user in (allowed.id, admin.id, None):
        assert (await _call(hass, user=user))["sessions"] == []


async def test_disabled_api_and_unknown_vehicle_are_refused(hass: HomeAssistant) -> None:
    plain = MockUser().add_to_hass(hass)
    entry = await _setup(hass, api_enabled=False)

    for action in ("get_charging_sessions", "get_vehicles"):
        with pytest.raises(ServiceValidationError) as err:
            await _call(hass, action)
        assert err.value.translation_key == "api_disabled"
        with pytest.raises(Unauthorized):
            await _call(hass, action, plain.id)

    hass.config_entries.async_update_entry(entry, data={**entry.data, "api_enabled": True})
    with pytest.raises(ServiceValidationError) as err:
        await _call(hass, vehicle_id="v999")
    assert err.value.translation_key == "unknown_vehicle"
    with pytest.raises(ServiceValidationError) as err:
        await _call(hass, config_entry_id="other")
    assert err.value.translation_key == "entry_not_found"


async def test_vehicles_are_listed_without_guests_and_unreleased(hass: HomeAssistant) -> None:
    await _setup(
        hass,
        _vehicle("v001"),
        _vehicle("v002"),
        _vehicle("v003", is_guest=True),
        api_vehicles=["v001", "v003"],
    )

    result = await _call(hass, "get_vehicles")

    assert result["vehicles"] == [
        {"vehicle_id": "v001", "name": "v001", "battery_capacity_kwh": 60.0}
    ]


async def test_feed_follows_the_stored_sessions_and_survives_a_reload(
    hass: HomeAssistant,
) -> None:
    entry = await _setup(hass)
    await _store(hass, _session(1, cost=None))
    assert (await _call(hass))["sessions"] == []

    await _store(hass, _session(1))
    first = await _call(hass)
    (item,) = first["sessions"]
    assert (item["revision"], item["cost"]) == (1, 18.6)

    assert await hass.config_entries.async_reload(entry.entry_id)
    await hass.async_block_till_done()
    assert (await _call(hass))["sessions"] == first["sessions"]

    await _store(hass, _session(1), _session(2))
    later = await _call(hass, after_sequence=first["last_sequence"])
    assert [s["session_id"] for s in later["sessions"]] == ["s2"]
    assert later["sessions"][0]["sequence"] > item["sequence"]


async def test_changed_settings_reach_the_feed_without_a_session_write(
    hass: HomeAssistant,
) -> None:
    entry = await _setup(hass, _vehicle("v001"), _vehicle("v002"), api_vehicles=["v001"])
    await _store(hass, _session(1), _session(2, vehicle_id="v002"))
    first = await _call(hass)
    assert [s["session_id"] for s in first["sessions"]] == ["s1"]

    hass.config_entries.async_update_entry(
        entry, data={**entry.data, "api_vehicles": ["v002"], "api_include_address": True}
    )
    second = await _call(hass, after_sequence=first["last_sequence"])

    by_id = {s["session_id"]: s for s in second["sessions"]}
    assert by_id["s1"]["withdrawn"]
    assert by_id["s2"]["location_address"] == ADDRESS
    assert second["api_generation"] == first["api_generation"]

    hass.config_entries.async_update_entry(entry, data={**entry.data, "api_include_address": False})
    (changed,) = (await _call(hass, after_sequence=second["last_sequence"]))["sessions"]
    assert (changed["location_address"], changed["revision"]) == (None, 2)


async def test_the_index_holds_no_address(hass: HomeAssistant, hass_storage: dict) -> None:
    await _setup(hass, api_include_address=True)
    await _store(hass, _session(1))
    await _call(hass)

    assert ADDRESS not in str(hass_storage["ev_charging.api"])


async def test_removed_vehicles_stay_delivered_unless_they_were_guests(
    hass: HomeAssistant,
) -> None:
    entry = await _setup(hass, _vehicle("v001"), _vehicle("v002", is_guest=True))
    await _store(hass, _session(1), _session(2, vehicle_id="v002"))
    first = await _call(hass)

    for subentry_id in list(entry.subentries):
        hass.config_entries.async_remove_subentry(entry, subentry_id)
    await _store(hass, _session(1), _session(2, vehicle_id="v002"))
    result = await _call(hass)

    assert result["sessions"] == first["sessions"]
    assert [s["session_id"] for s in result["sessions"]] == ["s1"]
    assert (await _call(hass, "get_vehicles"))["vehicles"] == []


async def test_concurrent_calls_give_each_number_once(hass: HomeAssistant) -> None:
    await _setup(hass)
    await _store(hass, *(_session(number) for number in range(1, 6)))

    results = await asyncio.gather(_call(hass), _call(hass), _call(hass))

    assert all(result["sessions"] == results[0]["sessions"] for result in results)
    assert [s["sequence"] for s in results[0]["sessions"]] == [1, 2, 3, 4, 5]


async def test_old_deletion_markers_are_purged(hass: HomeAssistant, freezer: Any) -> None:
    await _setup(hass, api_tombstone_retention_days=1)
    await _store(hass, _session(1), _session(2))
    await _call(hass)
    await _store(hass, _session(2))
    await _call(hass)

    freezer.tick(timedelta(days=2))
    result = await _call(hass, after_sequence=1)

    assert result["full_resync_required"]


async def test_delete_all_data_raises_the_generation(hass: HomeAssistant) -> None:
    admin = MockUser(is_owner=True).add_to_hass(hass)
    await _setup(hass)
    await _store(hass, _session(1))
    first = await _call(hass)

    await hass.services.async_call(
        DOMAIN,
        "delete_all_data",
        {"confirm": True},
        blocking=True,
        context=Context(user_id=admin.id),
    )
    after = await _call(hass, after_sequence=first["last_sequence"])

    assert after["api_generation"] == first["api_generation"] + 1
    assert after["full_resync_required"]
    assert (await _call(hass))["sessions"] == []


async def test_a_new_index_starts_a_new_generation_and_removal_keeps_it(
    hass: HomeAssistant, hass_storage: dict
) -> None:
    entry = await _setup(hass)
    await _store(hass, _session(1))
    first = await _call(hass)
    assert first["api_generation"] > 1_000_000_000

    assert await hass.config_entries.async_remove(entry.entry_id)
    await hass.async_block_till_done()
    assert "ev_charging.api" in hass_storage

    await _setup(hass)
    await _store(hass, _session(1), _session(2))
    result = await _call(hass)

    assert result["api_generation"] == first["api_generation"]
    assert [s["sequence"] for s in result["sessions"]] == [1, 2]


async def _admin_call(hass: HomeAssistant, service: str, **data: Any) -> None:
    admin = MockUser(is_owner=True).add_to_hass(hass)
    await hass.services.async_call(
        DOMAIN, service, data, blocking=True, context=Context(user_id=admin.id)
    )


def _estimate(number: int, **fields: Any) -> Session:
    return _session(
        number,
        energy_billed_kwh=None,
        energy_estimated_kwh=31.0,
        estimate_confirmed=True,
        **fields,
    )


async def test_changed_soc_withdraws_an_estimate_until_it_is_confirmed_again(
    hass: HomeAssistant,
) -> None:
    await _setup(hass)
    await _store(hass, _estimate(1))
    first = await _call(hass)

    await _admin_call(hass, "update_session", id="s1", soc_end=80)
    withdrawn = await _call(hass, after_sequence=first["last_sequence"])
    await _admin_call(hass, "update_session", id="s1", estimate_confirmed=True)
    back = await _call(hass, after_sequence=withdrawn["last_sequence"])

    assert withdrawn["sessions"][0]["withdrawn"]
    (item,) = back["sessions"]
    assert (item["withdrawn"], item["revision"]) == (False, 3)


async def test_merge_keeps_the_earliest_id_and_marks_the_others(hass: HomeAssistant) -> None:
    await _setup(hass)
    second = _session(
        2, plug_start="2026-01-01T12:00:00+01:00", plug_end="2026-01-01T13:00:00+01:00"
    )
    await _store(hass, _session(1), second)
    first = await _call(hass)

    await _admin_call(hass, "merge_sessions", session_ids=["s1", "s2"], confirm=True)
    result = await _call(hass, after_sequence=first["last_sequence"])

    by_id = {item["session_id"]: item for item in result["sessions"]}
    assert (by_id["s1"]["revision"], by_id["s1"]["energy_soc_kwh"]) == (2, 60.0)
    assert by_id["s2"]["deleted"]


async def test_vehicle_correction_and_deletion_reach_the_feed(hass: HomeAssistant) -> None:
    await _setup(hass, _vehicle("v001"), _vehicle("v002"))
    await _store(hass, _session(1))
    first = await _call(hass)

    await _admin_call(hass, "correct_vehicle", id="s1", vehicle_id="v002")
    corrected = await _call(hass, after_sequence=first["last_sequence"])
    # The correction takes new readings, so the session waits for them again.
    assert corrected["sessions"][0]["withdrawn"]
    await _admin_call(hass, "update_session", id="s1", odometer_km=12000, soc_start=20)
    returned = await _call(hass, after_sequence=corrected["last_sequence"])
    (item,) = returned["sessions"]
    assert (item["session_id"], item["vehicle_id"], item["revision"]) == ("s1", "v002", 3)

    await _admin_call(hass, "delete_session", id="s1")
    (gone,) = (await _call(hass, after_sequence=returned["last_sequence"]))["sessions"]
    assert gone["deleted"]


async def test_diagnostics_count_the_index_without_addresses(hass: HomeAssistant) -> None:
    entry = await _setup(hass, api_include_address=True)
    await _store(hass, _session(1))
    await _call(hass)

    diagnostics = await async_get_config_entry_diagnostics(hass, entry)

    assert diagnostics["api"]["entries"]["delivered"] == 1
    assert ADDRESS not in str(diagnostics)


async def test_an_unloaded_entry_is_not_found(hass: HomeAssistant) -> None:
    entry = await _setup(hass)
    assert await hass.config_entries.async_unload(entry.entry_id)

    with pytest.raises(ServiceValidationError) as err:
        await _call(hass)

    assert err.value.translation_key == "entry_not_found"


@pytest.mark.parametrize("method", ["async_load", "async_save"])
async def test_a_broken_index_stops_neither_setup_nor_deletion_nor_import(
    hass: HomeAssistant, method: str
) -> None:
    with patch.object(ApiIndexStore, method, side_effect=OSError):
        entry = await _setup(hass, _vehicle("v001"), _vehicle("v002", is_guest=True))
        assert entry.state is ConfigEntryState.LOADED

        await _store(hass, _session(1))
        parsed = parse_export(await transfer.async_build_export(hass, entry))
        plan = await transfer.async_plan_import(hass, parsed)
        await transfer.async_import(hass, entry, parsed, plan)
        assert len(await SessionYearStore(hass, 2026).async_load()) == 1

        await _admin_call(hass, "delete_all_data", confirm=True)
        assert await SessionYearStore(hass, 2026).async_load() == []


async def _reconfigure(hass: HomeAssistant, entry: Any, section: dict | None) -> None:
    result = await entry.start_reconfigure_flow(hass)
    data: dict[str, Any] = {
        "update_interval_s": 30,
        "solar_valuation": "feed_in_tariff",
        "geocoding_enabled": False,
        "geocoding_url": "https://nominatim.openstreetmap.org/reverse",
        "estimate_uncertain_threshold_pct": 5,
        "grid_power_inverted": False,
        "data_transfer_enabled": False,
        "notifications": {},
    }
    if section is not None:
        data["api"] = section
    result = await hass.config_entries.flow.async_configure(result["flow_id"], data)
    await hass.async_block_till_done()
    assert result["type"] is FlowResultType.ABORT, result


async def test_reconfigure_stores_the_api_settings(hass: HomeAssistant) -> None:
    user = MockUser().add_to_hass(hass)
    entry = await _setup(hass, _vehicle("v001"), _vehicle("v002"), api_enabled=False)
    section = {
        "api_enabled": True,
        "api_allowed_users": [user.id],
        "api_include_address": True,
        "api_vehicles": ["v002"],
        "api_tombstone_retention_days": 30,
    }

    await _reconfigure(hass, entry, section)
    assert {key: entry.data[key] for key in section} == section

    await _reconfigure(hass, entry, None)
    assert {key: entry.data[key] for key in section} == section

    # A removed vehicle stays selected and can be saved again.
    removed = next(key for key, sub in entry.subentries.items() if sub.data["id"] == "v002")
    hass.config_entries.async_remove_subentry(entry, removed)
    await _reconfigure(hass, entry, section)
    assert entry.data["api_vehicles"] == ["v002"]
