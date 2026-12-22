"""Tests for deliverability, estimate confirmation and overlapping manual entries."""

from __future__ import annotations

import json
import os
from dataclasses import replace
from typing import Any

import pytest
from custom_components.ev_charging import corrections
from custom_components.ev_charging.const import store_key_sessions
from custom_components.ev_charging.models import (
    Session,
    Vehicle,
    is_deliverable,
    migrate_session_data,
    needs_followup,
    overlapping_sessions,
)
from custom_components.ev_charging.store import SessionYearStore
from homeassistant.core import HomeAssistant
from homeassistant.util import dt as dt_util

from .test_session_correction import _add_vehicle, _store_year


@pytest.fixture
def hass_config_dir(hass_tmp_config_dir: str) -> str:
    """Use a private config dir, since these tests write real store files."""
    return hass_tmp_config_dir


def _complete(**overrides: Any) -> Session:
    fields: dict[str, Any] = {
        "id": "2026-06-01T10:00:00_v001",
        "location": "external",
        "plug_start": "2026-06-01T10:00:00+02:00",
        "plug_end": "2026-06-01T12:00:00+02:00",
        "identification_source": "manual",
        "vehicle_id": "v001",
        "capacity_kwh": 80.0,
        "soc_start": 20.0,
        "soc_end": 70.0,
        "odometer_km": 1000.0,
        "energy_billed_kwh": 40.0,
        "energy_kwh": 40.0,
        "cost": 0.0,
        "charge_type": "dc",
    }
    fields.update(overrides)
    return Session(**fields)


def _estimated(**overrides: Any) -> Session:
    fields: dict[str, Any] = {
        "energy_billed_kwh": None,
        "energy_estimated_kwh": 44.0,
        "energy_raw_kwh": 40.0,
        "energy_kwh": 44.0,
        "open_fields": ("energy_kwh",),
        "status": "followup_open",
    }
    fields.update(overrides)
    return _complete(**fields)


def test_a_session_with_every_value_is_deliverable() -> None:
    assert is_deliverable(_complete(), set())


@pytest.mark.parametrize(
    "changes",
    [
        {"vehicle_id": None},
        {"plug_end": None},
        {"energy_billed_kwh": None, "energy_estimated_kwh": 40.0},
        {"energy_billed_kwh": None, "energy_vehicle_kwh": 40.0},
        {"cost": None},
        {"open_fields": ("cost",)},
        {"odometer_km": None},
        {"charge_type": "unknown"},
        {"status": "followup_open"},
        {"identification_conflict": True},
        {"location_conflict": True},
        {"overlap_conflict": True},
    ],
)
def test_one_unmet_condition_is_enough(changes: dict[str, Any]) -> None:
    assert not is_deliverable(_complete(**changes), set())


def test_a_guest_vehicle_is_not_deliverable() -> None:
    assert not is_deliverable(_complete(), {"v001"})


def test_a_location_conflict_needs_a_follow_up_without_changing_the_status() -> None:
    session = _complete(location_conflict=True)
    assert session.status == "complete"
    assert needs_followup(session)


def test_touching_periods_do_not_overlap() -> None:
    first = _complete()
    second = _complete(
        id="b", plug_start="2026-06-01T12:00:00+02:00", plug_end="2026-06-01T13:00:00+02:00"
    )
    assert overlapping_sessions(second, [first]) == []
    assert overlapping_sessions(
        replace(second, plug_start="2026-06-01T11:59:00+02:00"), [first]
    ) == [first]
    assert overlapping_sessions(replace(second, vehicle_id="v002"), [first]) == []


async def test_confirming_an_estimate_completes_and_changing_the_charge_withdraws_it(
    hass: HomeAssistant,
) -> None:
    await _store_year(hass, 2026, [_estimated()])
    session_id = _complete().id

    confirmed = await corrections.async_update_session(
        hass, session_id, {"estimate_confirmed": True}
    )
    assert confirmed.status == "complete"
    assert is_deliverable(confirmed, set())

    changed = await corrections.async_update_session(hass, session_id, {"soc_end": 80.0})
    assert not changed.estimate_confirmed
    assert changed.open_fields == ("energy_kwh",)
    assert changed.status == "followup_open"


async def test_a_billed_entry_leaves_the_confirmed_estimate_unchanged(
    hass: HomeAssistant,
) -> None:
    await _store_year(
        hass, 2026, [_estimated(estimate_confirmed=True, open_fields=(), status="complete")]
    )

    updated = await corrections.async_update_session(
        hass, _complete().id, {"energy_billed_kwh": 41.0}
    )

    assert updated.energy_estimated_kwh == 44.0
    assert updated.energy_kwh == 41.0


async def test_there_is_nothing_to_confirm_without_an_estimate(hass: HomeAssistant) -> None:
    await _store_year(hass, 2026, [_complete()])
    with pytest.raises(corrections.SessionValidationError) as err:
        await corrections.async_update_session(hass, _complete().id, {"estimate_confirmed": True})
    assert err.value.translation_key == "estimate_not_available"


async def test_vehicle_correction_withdraws_the_confirmation(hass: HomeAssistant) -> None:
    _add_vehicle(hass, Vehicle(id="v002", name="Second", capacity_kwh=60.0))
    await _store_year(
        hass, 2026, [_estimated(estimate_confirmed=True, open_fields=(), status="complete")]
    )

    updated = await corrections.async_correct_vehicle(hass, _complete().id, "v002")

    assert not updated.estimate_confirmed
    assert "energy_kwh" in updated.open_fields


async def test_a_partial_cost_stays_open_until_cost_is_entered(hass: HomeAssistant) -> None:
    await _store_year(
        hass, 2026, [_complete(cost=1.5, open_fields=("cost",), status="followup_open")]
    )

    noted = await corrections.async_update_session(hass, _complete().id, {"note": "x"})
    assert noted.open_fields == ("cost",)

    entered = await corrections.async_update_session(hass, _complete().id, {"cost": 3.0})
    assert entered.open_fields == ()
    assert entered.status == "complete"


async def test_an_unknown_charge_type_can_be_set(hass: HomeAssistant) -> None:
    await _store_year(
        hass,
        2026,
        [_complete(charge_type="unknown", open_fields=("charge_type",), status="followup_open")],
    )

    updated = await corrections.async_update_session(hass, _complete().id, {"charge_type": "ac"})

    assert updated.charge_type_source == "manual"
    assert updated.open_fields == ()
    with pytest.raises(corrections.SessionValidationError):
        await corrections.async_update_session(hass, _complete().id, {"charge_type": "dc"})


def _manual_fields(start: str, end: str) -> dict[str, Any]:
    return {
        "location": "external",
        "plug_start": dt_util.parse_datetime(start),
        "plug_end": dt_util.parse_datetime(end),
        "vehicle_id": "v001",
    }


async def test_an_overlapping_entry_needs_confirmation_and_carries_the_mark(
    hass: HomeAssistant,
) -> None:
    _add_vehicle(hass, Vehicle(id="v001", name="First", capacity_kwh=80.0))
    await _store_year(hass, 2026, [_complete()])
    fields = _manual_fields("2026-06-01T11:00:00+02:00", "2026-06-01T13:00:00+02:00")

    with pytest.raises(corrections.SessionOverlapError):
        await corrections.async_create_session(hass, fields)
    assert len(await SessionYearStore(hass, 2026).async_load()) == 1

    created = await corrections.async_create_session(hass, fields, confirm_overlap=True)
    assert created.overlap_conflict
    original = (await SessionYearStore(hass, 2026).async_load())[0]
    assert not original.overlap_conflict

    # Removing the other session resolves the overlap.
    await corrections.async_delete_session(hass, original.id)
    (left,) = await SessionYearStore(hass, 2026).async_load()
    assert not left.overlap_conflict


async def test_resolve_flag_removes_an_overlap_mark(hass: HomeAssistant) -> None:
    await _store_year(hass, 2026, [_complete(overlap_conflict=True)])

    updated = await corrections.async_resolve_flag(hass, _complete().id)

    assert not updated.overlap_conflict
    assert updated.status == "complete"


async def test_overlap_is_found_across_the_turn_of_the_year(hass: HomeAssistant) -> None:
    _add_vehicle(hass, Vehicle(id="v001", name="First", capacity_kwh=80.0))
    await _store_year(
        hass,
        2025,
        [_complete(plug_start="2025-12-31T22:00:00+01:00", plug_end="2026-01-01T08:00:00+01:00")],
    )

    found = await corrections.async_check_overlap(
        hass,
        vehicle_id="v001",
        plug_start=dt_util.parse_datetime("2026-01-01T07:00:00+01:00"),
        plug_end=dt_util.parse_datetime("2026-01-01T09:00:00+01:00"),
    )

    assert len(found) == 1


def _old(**overrides: Any) -> dict[str, Any]:
    data = _estimated(status="complete", open_fields=()).to_dict()
    del data["estimate_confirmed"]
    del data["overlap_conflict"]
    data.update(overrides)
    return data


def test_migration_accepts_completed_estimates_and_opens_unfinished_ones() -> None:
    accepted = migrate_session_data(_old())
    assert accepted["estimate_confirmed"] is True
    assert accepted["open_fields"] == []

    unfinished = migrate_session_data(
        _old(status="followup_open", open_fields=["cost"], charge_type="unknown")
    )
    assert unfinished["estimate_confirmed"] is False
    assert unfinished["open_fields"] == ["cost", "energy_kwh", "charge_type"]


async def test_the_store_migrates_once_and_keeps_a_copy(
    hass: HomeAssistant, hass_storage: dict[str, Any]
) -> None:
    path = hass.config.path(".storage", store_key_sessions(2026))
    content = {
        "version": 1,
        "minor_version": 1,
        "key": store_key_sessions(2026),
        "data": {"sessions": [_old()]},
    }

    def _write() -> None:
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, "w", encoding="utf-8") as file:
            json.dump(content, file)

    await hass.async_add_executor_job(_write)
    hass_storage[store_key_sessions(2026)] = content

    (loaded,) = await SessionYearStore(hass, 2026).async_load()

    assert loaded.estimate_confirmed
    assert hass_storage[store_key_sessions(2026)]["minor_version"] == 2
    assert await hass.async_add_executor_job(os.path.exists, f"{path}.v1.1.bak")
