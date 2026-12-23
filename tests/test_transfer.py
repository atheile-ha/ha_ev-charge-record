"""Tests for the export and import of the configuration and the sessions."""

from __future__ import annotations

import copy
import json
import logging
import os
from typing import Any
from unittest.mock import patch

import pytest
from custom_components.ev_charging import api, journal, transfer
from custom_components.ev_charging.const import (
    CONF_DATA_TRANSFER_ENABLED,
    DOMAIN,
    SUBENTRY_TYPE_VEHICLE,
    SUBENTRY_TYPE_WALLBOX,
    TRANSFER_ERROR_DISABLED,
    TRANSFER_ERROR_DUPLICATE_ID,
    TRANSFER_ERROR_INVALID_CONTENT,
    TRANSFER_ERROR_INVALID_FORMAT,
    TRANSFER_ERROR_NEWER_SCHEMA,
    TRANSFER_ERROR_SESSION_RUNNING,
    TRANSFER_ERROR_TOO_LARGE,
    TRANSFER_FORMAT,
    TRANSFER_MAX_BYTES,
    TRANSFER_SCHEMA_VERSION,
)
from custom_components.ev_charging.models import (
    Card,
    EntityRole,
    HubSettings,
    Session,
    Vehicle,
    Wallbox,
)
from custom_components.ev_charging.store import RuntimeStore, SessionYearStore
from custom_components.ev_charging.transfer import TransferError, build_export, parse_export
from freezegun.api import FrozenDateTimeFactory
from homeassistant.components import websocket_api
from homeassistant.config_entries import ConfigEntryState
from homeassistant.core import HomeAssistant
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers import issue_registry as ir
from pytest_homeassistant_custom_component.common import MockConfigEntry
from pytest_homeassistant_custom_component.typing import WebSocketGenerator

from tests.test_session_manager import (
    GLB_ODO,
    GLB_SOC,
    TIME_ZONE,
    _eqb,
    _glb,
    _hub,
    _setup,
    _start_charging,
    _touch_year_file,
)

# Synthetic identifiers; none of these belongs to a real vehicle or place.
VIN = "W1NSYNTHETIC000001"
CARD_UID = "AABBCCDD11223344"
ADDRESS = "Teststrasse 1, 12345 Testort"
SECRET_VALUES = (VIN, CARD_UID, "Card GLB", ADDRESS, "52.123456", "13.654321")


@pytest.fixture
def hass_config_dir(hass_tmp_config_dir: str) -> str:
    """Give the test a private config dir: the years with data are read from disk."""
    return hass_tmp_config_dir


@pytest.fixture(autouse=True)
async def _time_zone(hass: HomeAssistant) -> None:
    """Use a fixed time zone."""
    await hass.config.async_set_time_zone(TIME_ZONE)


def _role(entity_id: str, registry_entry_id: str | None = None, unit: str | None = None) -> Any:
    return EntityRole(entity_id=entity_id, registry_entry_id=registry_entry_id, unit=unit)


def _session(session_id: str, plug_start: str, **fields: Any) -> Session:
    return Session(
        id=session_id,
        location=fields.pop("location", "home"),
        plug_start=plug_start,
        identification_source=fields.pop("identification_source", "rfid"),
        **fields,
    )


def _sessions() -> dict[int, list[Session]]:
    return {
        2025: [
            _session("2025-12-30T10:00:00_v001", "2025-12-30T10:00:00+01:00", vehicle_id="v001")
        ],
        2026: [
            _session(
                "2026-05-03T08:00:00_v001",
                "2026-05-03T08:00:00+02:00",
                vehicle_id="v001",
                card_uid=CARD_UID,
                card_label="Card GLB",
                energy_kwh=12.5,
            ),
            _session(
                "2026-05-09T09:00:00_v002",
                "2026-05-09T09:00:00+02:00",
                location="external",
                vehicle_id="v002",
                identification_source="vehicle_api",
                address=ADDRESS,
                latitude=52.123456,
                longitude=13.654321,
            ),
        ],
    }


# ---------------------------------------------------------------- pure


def _pure_main() -> dict[str, Any]:
    settings = HubSettings(grid_power=_role("sensor.grid", "reg-grid", "W"))
    return {"wallbox_seq": 1, "vehicle_seq": 2, **settings.to_dict()}


def _pure_subentries() -> list[tuple[str, str, dict[str, Any]]]:
    wallbox = Wallbox(
        id="wb001",
        name="Carport",
        current_type="ac",
        max_power_kw=11.0,
        mapping_id="some_mapping",
        charge_power=_role("sensor.wb_power", "reg-power", "kW"),
        plug_state=_role("sensor.wb_plug", "reg-plug"),
    )
    first = Vehicle(
        id="v001",
        name="GLB",
        vin=VIN,
        capacity_kwh=85.0,
        cards=(Card(uid=CARD_UID, label="Card GLB"),),
        soc=_role("sensor.glb_soc", "reg-soc", "%"),
    )
    second = Vehicle(id="v002", name="EQB", capacity_kwh=70.5)
    return [
        (SUBENTRY_TYPE_VEHICLE, "EQB", second.to_dict()),
        (SUBENTRY_TYPE_WALLBOX, "Carport", wallbox.to_dict()),
        (SUBENTRY_TYPE_VEHICLE, "GLB", first.to_dict()),
    ]


def _pure_file(**overrides: Any) -> dict[str, Any]:
    data = build_export(
        main_data=_pure_main(),
        subentries=_pure_subentries(),
        sessions=_sessions(),
        integration_version="0.0.0",
        exported_at="2026-12-22T10:00:00+01:00",
    )
    data.update(overrides)
    return data


def test_the_file_carries_format_and_versions() -> None:
    data = _pure_file()

    assert data["format"] == TRANSFER_FORMAT
    assert data["schema_version"] == TRANSFER_SCHEMA_VERSION
    assert data["integration_version"] == "0.0.0"
    assert data["exported_at"] == "2026-12-22T10:00:00+01:00"


def test_the_file_holds_the_identifiers_in_the_clear() -> None:
    text = json.dumps(_pure_file())

    for value in SECRET_VALUES:
        assert value in text


def test_the_file_has_no_registry_entry_id_and_no_switch() -> None:
    data = _pure_file()
    text = json.dumps(data)

    assert "registry_entry_id" not in text
    assert "reg-" not in text
    assert CONF_DATA_TRANSFER_ENABLED not in data["config"]["main"]
    main_role = data["config"]["main"]["grid_power"]
    assert main_role == {"entity_id": "sensor.grid", "unit": "W"}


def test_the_file_orders_wallbox_vehicles_and_years() -> None:
    data = _pure_file()

    assert [(item["type"], item["data"]["id"]) for item in data["config"]["subentries"]] == [
        (SUBENTRY_TYPE_WALLBOX, "wb001"),
        (SUBENTRY_TYPE_VEHICLE, "v001"),
        (SUBENTRY_TYPE_VEHICLE, "v002"),
    ]
    assert list(data["sessions"]) == ["2025", "2026"]


def test_a_year_without_sessions_is_left_out() -> None:
    sessions = {**_sessions(), 2024: []}
    data = build_export(
        main_data=_pure_main(),
        subentries=_pure_subentries(),
        sessions=sessions,
        integration_version="0.0.0",
        exported_at="x",
    )

    assert "2024" not in data["sessions"]


def test_the_same_state_gives_the_same_file() -> None:
    first = _pure_file()
    second = build_export(
        main_data=_pure_main(),
        subentries=list(reversed(_pure_subentries())),
        sessions=dict(reversed(list(_sessions().items()))),
        integration_version="0.0.0",
        exported_at="x",
    )

    assert {**second, "exported_at": first["exported_at"]} == first


def test_a_built_file_is_accepted_and_gives_back_what_it_holds() -> None:
    data = _pure_file()

    parsed = parse_export(data)

    assert parsed.wallboxes == 1
    assert parsed.vehicles == 2
    assert parsed.session_total == 3
    assert transfer.summarize_parsed(parsed)["sessions_by_year"] == [
        {"year": 2025, "count": 1},
        {"year": 2026, "count": 2},
    ]
    rebuilt = build_export(
        main_data=parsed.main,
        subentries=[(sub.subentry_type, sub.title, sub.data) for sub in parsed.subentries],
        sessions={year: list(items) for year, items in parsed.sessions.items()},
        integration_version="0.0.0",
        exported_at="2026-12-22T10:00:00+01:00",
    )
    assert rebuilt == data


def test_a_registry_entry_id_in_the_file_is_ignored() -> None:
    data = _pure_file()
    data["config"]["main"]["grid_power"]["registry_entry_id"] = "reg-from-elsewhere"

    parsed = parse_export(data)

    assert "registry_entry_id" not in json.dumps(parsed.main["grid_power"])


def _mutate(path: list[Any], value: Any) -> dict[str, Any]:
    data = copy.deepcopy(_pure_file())
    target: Any = data
    for step in path[:-1]:
        target = target[step]
    target[path[-1]] = value
    return data


def _duplicate_session() -> dict[str, Any]:
    data = _pure_file()
    data["sessions"]["2026"].append(
        copy.deepcopy(data["sessions"]["2025"][0]) | {"plug_start": ("2026-06-01T10:00:00+02:00")}
    )
    return data


def _shared_card() -> dict[str, Any]:
    data = _pure_file()
    subentries = data["config"]["subentries"]
    subentries[2]["data"]["cards"] = copy.deepcopy(subentries[1]["data"]["cards"])
    return data


def _two_prices() -> dict[str, Any]:
    data = _pure_file()
    data["config"]["main"]["price_grid"] = {"entity_id": "sensor.price", "unit": "EUR/kWh"}
    data["config"]["main"]["price_grid_fixed"] = 0.3
    return data


def _repeated_card() -> dict[str, Any]:
    data = _pure_file()
    cards = data["config"]["subentries"][1]["data"]["cards"]
    cards.append(copy.deepcopy(cards[0]))
    return data


def _two_wallboxes() -> dict[str, Any]:
    data = _pure_file()
    second = copy.deepcopy(data["config"]["subentries"][0])
    second["data"]["id"] = "wb002"
    data["config"]["main"]["wallbox_seq"] = 2
    data["config"]["subentries"].append(second)
    return data


def _duplicate_vehicle() -> dict[str, Any]:
    data = _pure_file()
    data["config"]["subentries"].append(copy.deepcopy(data["config"]["subentries"][1]))
    return data


INVALID_FILES = [
    pytest.param("not a file", TRANSFER_ERROR_INVALID_FORMAT, id="not_an_object"),
    pytest.param({}, TRANSFER_ERROR_INVALID_FORMAT, id="empty"),
    pytest.param(_mutate(["format"], "other"), TRANSFER_ERROR_INVALID_FORMAT, id="format"),
    pytest.param(
        _mutate(["schema_version"], "1"), TRANSFER_ERROR_INVALID_FORMAT, id="version_type"
    ),
    pytest.param(_mutate(["schema_version"], 0), TRANSFER_ERROR_INVALID_FORMAT, id="version_zero"),
    pytest.param(
        _mutate(["schema_version"], TRANSFER_SCHEMA_VERSION + 1),
        TRANSFER_ERROR_NEWER_SCHEMA,
        id="newer_schema",
    ),
    pytest.param(_mutate(["config"], []), TRANSFER_ERROR_INVALID_CONTENT, id="config_type"),
    pytest.param(_mutate(["sessions"], []), TRANSFER_ERROR_INVALID_CONTENT, id="sessions_type"),
    pytest.param(
        _mutate(["config", "main", "wallbox_seq"], None), TRANSFER_ERROR_INVALID_CONTENT, id="seq"
    ),
    pytest.param(
        _mutate(["config", "main", "update_interval_s"], 5),
        TRANSFER_ERROR_INVALID_CONTENT,
        id="interval_range",
    ),
    pytest.param(
        _mutate(["config", "main", "solar_valuation"], "free"),
        TRANSFER_ERROR_INVALID_CONTENT,
        id="solar_valuation",
    ),
    pytest.param(
        _mutate(["config", "main", "grid_power"], "sensor.grid"),
        TRANSFER_ERROR_INVALID_CONTENT,
        id="role_not_a_mapping",
    ),
    pytest.param(
        _mutate(["config", "main", "notify_target_1"], {"kind": "pigeon", "target": "x"}),
        TRANSFER_ERROR_INVALID_CONTENT,
        id="notify_target",
    ),
    pytest.param(
        _mutate(["config", "subentries", 0, "type"], "charger"),
        TRANSFER_ERROR_INVALID_CONTENT,
        id="subentry_type",
    ),
    pytest.param(
        _mutate(["config", "subentries", 0, "data", "current_type"], "nuclear"),
        TRANSFER_ERROR_INVALID_CONTENT,
        id="current_type",
    ),
    pytest.param(
        _mutate(["config", "subentries", 0, "data", "id"], "box1"),
        TRANSFER_ERROR_INVALID_CONTENT,
        id="wallbox_id_form",
    ),
    pytest.param(
        _mutate(["config", "subentries", 1, "data", "id"], "v003"),
        TRANSFER_ERROR_INVALID_CONTENT,
        id="id_beyond_sequence",
    ),
    pytest.param(
        _mutate(["config", "subentries", 1, "data", "cards", 0, "type"], "paper"),
        TRANSFER_ERROR_INVALID_CONTENT,
        id="card_type",
    ),
    pytest.param(
        _mutate(["config", "subentries", 1, "data", "cost_mode"], "free"),
        TRANSFER_ERROR_INVALID_CONTENT,
        id="cost_mode",
    ),
    pytest.param(_two_wallboxes(), TRANSFER_ERROR_INVALID_CONTENT, id="two_wallboxes"),
    pytest.param(_duplicate_vehicle(), TRANSFER_ERROR_DUPLICATE_ID, id="duplicate_vehicle"),
    pytest.param(_duplicate_session(), TRANSFER_ERROR_DUPLICATE_ID, id="duplicate_session"),
    pytest.param(_mutate(["sessions", "20x6"], []), TRANSFER_ERROR_INVALID_CONTENT, id="year_key"),
    pytest.param(
        _mutate(["sessions", "2025", 0, "plug_start"], "2026-05-03T08:00:00+02:00"),
        TRANSFER_ERROR_INVALID_CONTENT,
        id="session_in_the_wrong_year",
    ),
    pytest.param(
        _mutate(["sessions", "2025", 0, "plug_start"], "yesterday"),
        TRANSFER_ERROR_INVALID_CONTENT,
        id="plug_start",
    ),
    pytest.param(
        _mutate(["sessions", "2025", 0, "location"], "moon"),
        TRANSFER_ERROR_INVALID_CONTENT,
        id="session_location",
    ),
    pytest.param(
        _mutate(["sessions", "2025", 0], "text"), TRANSFER_ERROR_INVALID_CONTENT, id="session_type"
    ),
    pytest.param(
        _mutate(["sessions", "2025", 0, "id"], None), TRANSFER_ERROR_INVALID_CONTENT, id="no_id"
    ),
    pytest.param(
        _mutate(["sessions", "2025", 0, "energy_kwh"], "lots"),
        TRANSFER_ERROR_INVALID_CONTENT,
        id="session_number",
    ),
    pytest.param(
        _mutate(["sessions", "2025", 0, "note"], 7),
        TRANSFER_ERROR_INVALID_CONTENT,
        id="session_text",
    ),
    pytest.param(
        _mutate(["sessions", "2025", 0, "charge_error"], "yes"),
        TRANSFER_ERROR_INVALID_CONTENT,
        id="session_flag",
    ),
    pytest.param(
        _mutate(["sessions", "2025", 0, "charge_type"], "magic"),
        TRANSFER_ERROR_INVALID_CONTENT,
        id="session_charge_type",
    ),
    pytest.param(
        _mutate(["sessions", "2025", 0, "open_fields"], "energy"),
        TRANSFER_ERROR_INVALID_CONTENT,
        id="session_open_fields",
    ),
    pytest.param(
        _mutate(["sessions", "2025", 0, "phases"], [{"start": 5}]),
        TRANSFER_ERROR_INVALID_CONTENT,
        id="session_phase",
    ),
    pytest.param(
        _mutate(["sessions", "2025", 0, "phases"], "none"),
        TRANSFER_ERROR_INVALID_CONTENT,
        id="session_phases_type",
    ),
    pytest.param(
        _mutate(["config", "subentries", 1, "data", "cards", 0, "uid"], "aa bb"),
        TRANSFER_ERROR_INVALID_CONTENT,
        id="card_uid_not_normalized",
    ),
    pytest.param(
        _mutate(["config", "subentries", 1, "data", "cards", 0, "uid"], ""),
        TRANSFER_ERROR_INVALID_CONTENT,
        id="card_uid_empty",
    ),
    pytest.param(_repeated_card(), TRANSFER_ERROR_INVALID_CONTENT, id="card_twice_on_a_vehicle"),
    pytest.param(_shared_card(), TRANSFER_ERROR_INVALID_CONTENT, id="card_on_two_active_vehicles"),
    pytest.param(
        _mutate(["config", "main", "grid_import"], {"entity_id": "sensor.imp", "unit": "kWh"}),
        TRANSFER_ERROR_INVALID_CONTENT,
        id="grid_power_and_grid_import",
    ),
    pytest.param(
        _two_prices(),
        TRANSFER_ERROR_INVALID_CONTENT,
        id="price_grid_and_fixed",
    ),
]


@pytest.mark.parametrize(("data", "code"), INVALID_FILES)
def test_an_invalid_file_is_refused_with_its_reason(data: Any, code: str) -> None:
    with pytest.raises(TransferError) as raised:
        parse_export(data)

    assert raised.value.code == code


def test_a_refusal_names_the_place_and_never_a_value() -> None:
    data = _mutate(["config", "subentries", 1, "data", "vin"], 12345)
    data["config"]["subentries"][1]["data"]["name"] = ""

    with pytest.raises(TransferError) as raised:
        parse_export(data)

    for value in SECRET_VALUES:
        assert value not in str(raised.value)


def test_a_file_above_the_limit_is_refused() -> None:
    data = _pure_file()
    with patch.object(transfer, "TRANSFER_MAX_BYTES", 500), pytest.raises(TransferError) as raised:
        transfer.check_size(data)

    assert raised.value.code == TRANSFER_ERROR_TOO_LARGE
    transfer.check_size(data)


def test_the_limit_leaves_room_below_the_message_size_of_the_server() -> None:
    assert TRANSFER_MAX_BYTES < 4 * 1024 * 1024


# ------------------------------------------------------- Home Assistant


async def _setup_enabled(hass: HomeAssistant, enabled: bool = True) -> MockConfigEntry:
    entry, _manager = await _setup(
        hass,
        vehicles=(_glb(), _eqb()),
        hub={**_hub(), CONF_DATA_TRANSFER_ENABLED: enabled},
    )
    assert entry.data[CONF_DATA_TRANSFER_ENABLED] is enabled
    return entry


async def _seed(hass: HomeAssistant, sessions: dict[int, list[Session]] | None = None) -> None:
    for year, items in (sessions or _sessions()).items():
        await SessionYearStore(hass, year).async_save(items)
        await _touch_year_file(hass, year)


async def _call(client: Any, command: str, **params: Any) -> dict[str, Any]:
    await client.send_json_auto_id({"type": f"ev_charging/{command}", **params})
    return await client.receive_json()


async def _export(client: Any) -> dict[str, Any]:
    response = await _call(client, "transfer/export")
    assert response["success"], response
    return response["result"]["file"]


def _same_but_for_the_time(first: dict[str, Any], second: dict[str, Any]) -> bool:
    return {**first, "exported_at": None} == {**second, "exported_at": None}


def _backups(hass: HomeAssistant) -> list[str]:
    storage = hass.config.path(".storage")
    if not os.path.isdir(storage):
        return []
    return sorted(name for name in os.listdir(storage) if ".import-" in name)


def _subentry_ids(entry: MockConfigEntry) -> dict[str, str]:
    return {sub.data["id"]: sub.subentry_id for sub in entry.subentries.values()}


async def _stored_ids(hass: HomeAssistant) -> dict[int, list[str]]:
    return {
        year: [session.id for session in await SessionYearStore(hass, year).async_load()]
        for year in (2024, 2025, 2026)
    }


async def test_the_status_tells_only_whether_the_switch_is_on(
    hass: HomeAssistant, hass_ws_client: WebSocketGenerator, hass_read_only_access_token: str
) -> None:
    await _setup_enabled(hass, enabled=False)
    admin = await hass_ws_client(hass)
    reader = await hass_ws_client(hass, hass_read_only_access_token)

    assert (await _call(admin, "transfer/status"))["result"] == {"enabled": False}
    assert (await _call(reader, "transfer/status"))["result"] == {"enabled": False}


async def test_the_status_follows_the_switch(
    hass: HomeAssistant, hass_ws_client: WebSocketGenerator, hass_read_only_access_token: str
) -> None:
    await _setup_enabled(hass)
    reader = await hass_ws_client(hass, hass_read_only_access_token)

    assert (await _call(reader, "transfer/status"))["result"] == {"enabled": True}


@pytest.mark.parametrize(
    ("command", "params"),
    [
        ("transfer/export", {}),
        ("transfer/import", {"file": {}}),
        ("transfer/import", {"file": {}, "confirm": True}),
    ],
)
async def test_export_and_import_reject_a_non_administrator(
    hass: HomeAssistant,
    hass_ws_client: WebSocketGenerator,
    hass_read_only_access_token: str,
    command: str,
    params: dict[str, Any],
) -> None:
    """Both commands need administrator rights even with the switch on."""
    await _setup_enabled(hass)
    await _seed(hass)
    client = await hass_ws_client(hass, hass_read_only_access_token)

    response = await _call(client, command, **params)

    assert not response["success"]
    assert response["error"]["code"] == websocket_api.ERR_UNAUTHORIZED
    assert _backups(hass) == []


@pytest.mark.parametrize(
    ("command", "params"),
    [
        ("transfer/export", {}),
        ("transfer/import", {"file": {}}),
        ("transfer/import", {"file": {}, "confirm": True}),
    ],
)
async def test_export_and_import_refuse_while_the_switch_is_off(
    hass: HomeAssistant,
    hass_ws_client: WebSocketGenerator,
    command: str,
    params: dict[str, Any],
) -> None:
    entry = await _setup_enabled(hass, enabled=False)
    await _seed(hass)
    before = _subentry_ids(entry)
    client = await hass_ws_client(hass)
    exported = build_export(
        main_data=_pure_main(),
        subentries=_pure_subentries(),
        sessions={},
        integration_version="0.0.0",
        exported_at="x",
    )
    if "file" in params:
        params = {**params, "file": exported}

    response = await _call(client, command, **params)

    assert not response["success"]
    assert response["error"]["code"] == TRANSFER_ERROR_DISABLED
    assert _subentry_ids(entry) == before
    assert _backups(hass) == []


async def test_the_export_holds_the_whole_setup_and_all_sessions(
    hass: HomeAssistant, hass_ws_client: WebSocketGenerator
) -> None:
    entry = await _setup_enabled(hass)
    await _seed(hass)
    client = await hass_ws_client(hass)

    data = await _export(client)

    assert data["format"] == TRANSFER_FORMAT
    assert data["config"]["main"]["wallbox_seq"] == 1
    assert data["config"]["main"]["vehicle_seq"] == 2
    assert CONF_DATA_TRANSFER_ENABLED not in data["config"]["main"]
    assert [sub["data"]["id"] for sub in data["config"]["subentries"]] == ["wb001", "v001", "v002"]
    glb = data["config"]["subentries"][1]["data"]
    assert glb["vin"] == VIN
    assert glb["cards"][0]["uid"] == CARD_UID
    assert glb["soc"] == {"entity_id": GLB_SOC, "unit": "%"}
    assert list(data["sessions"]) == ["2025", "2026"]
    assert [item["id"] for item in data["sessions"]["2026"]] == [
        "2026-05-03T08:00:00_v001",
        "2026-05-09T09:00:00_v002",
    ]
    assert "registry_entry_id" not in json.dumps(data)
    assert entry.data[CONF_DATA_TRANSFER_ENABLED] is True


async def test_an_export_too_large_for_one_message_is_refused(
    hass: HomeAssistant, hass_ws_client: WebSocketGenerator
) -> None:
    await _setup_enabled(hass)
    await _seed(hass)
    client = await hass_ws_client(hass)

    with patch.object(transfer, "TRANSFER_MAX_BYTES", 1000):
        response = await _call(client, "transfer/export")

    assert not response["success"]
    assert response["error"]["code"] == TRANSFER_ERROR_TOO_LARGE


async def test_export_then_import_then_export_gives_the_same_file(
    hass: HomeAssistant, hass_ws_client: WebSocketGenerator
) -> None:
    """The import restores the exported state, replacing what differs from it."""
    entry = await _setup_enabled(hass)
    await _seed(hass)
    client = await hass_ws_client(hass)
    exported = await _export(client)

    # Change everything the file covers, then restore it from the file.
    await _seed(hass, {2024: [_session("old", "2024-03-01T10:00:00+01:00")], 2026: []})
    ids = _subentry_ids(entry)
    hass.config_entries.async_remove_subentry(entry, ids["v002"])
    hass.config_entries.async_update_entry(entry, data={**entry.data, "update_interval_s": 99})
    assert (await _stored_ids(hass))[2026] == []

    response = await _call(client, "transfer/import", file=exported, confirm=True)

    assert response["success"], response
    assert response["result"]["imported"] is True
    assert entry.state is ConfigEntryState.LOADED
    assert entry.data["update_interval_s"] == exported["config"]["main"]["update_interval_s"]
    assert await _stored_ids(hass) == {
        2024: [],
        2025: ["2025-12-30T10:00:00_v001"],
        2026: ["2026-05-03T08:00:00_v001", "2026-05-09T09:00:00_v002"],
    }
    again = await _export(client)
    assert _same_but_for_the_time(again, exported)
    assert len(hass.config_entries.async_entries(DOMAIN)) == 1


async def test_the_summary_comes_without_confirm_and_nothing_is_written(
    hass: HomeAssistant, hass_ws_client: WebSocketGenerator
) -> None:
    entry = await _setup_enabled(hass)
    await _seed(hass)
    client = await hass_ws_client(hass)
    exported = await _export(client)
    await _seed(hass, {2026: [_session("other", "2026-02-02T10:00:00+01:00")], 2025: []})
    ids = _subentry_ids(entry)
    stored = await _stored_ids(hass)

    response = await _call(client, "transfer/import", file=exported)

    assert response["success"], response
    assert response["result"]["imported"] is False
    assert response["result"]["summary"] == {
        "vehicles": 2,
        "wallboxes": 1,
        "sessions": 3,
        "sessions_by_year": [{"year": 2025, "count": 1}, {"year": 2026, "count": 2}],
        "unresolved_roles": 0,
        "replaced_sessions": 1,
    }
    assert _subentry_ids(entry) == ids
    assert await _stored_ids(hass) == stored
    assert _backups(hass) == []


@pytest.mark.parametrize(("data", "code"), INVALID_FILES[1:])
async def test_an_invalid_file_changes_nothing(
    hass: HomeAssistant, hass_ws_client: WebSocketGenerator, data: Any, code: str
) -> None:
    entry = await _setup_enabled(hass)
    await _seed(hass)
    client = await hass_ws_client(hass)
    ids = _subentry_ids(entry)
    stored = await _stored_ids(hass)
    settings = dict(entry.data)

    for confirm in (False, True):
        response = await _call(client, "transfer/import", file=data, confirm=confirm)
        assert not response["success"]
        assert response["error"]["code"] == code

    assert _subentry_ids(entry) == ids
    assert await _stored_ids(hass) == stored
    assert dict(entry.data) == settings
    assert _backups(hass) == []


async def test_a_file_above_the_limit_is_not_imported(
    hass: HomeAssistant, hass_ws_client: WebSocketGenerator
) -> None:
    await _setup_enabled(hass)
    await _seed(hass)
    client = await hass_ws_client(hass)
    exported = await _export(client)
    stored = await _stored_ids(hass)

    with patch.object(transfer, "TRANSFER_MAX_BYTES", 1000):
        response = await _call(client, "transfer/import", file=exported, confirm=True)

    assert not response["success"]
    assert response["error"]["code"] == TRANSFER_ERROR_TOO_LARGE
    assert await _stored_ids(hass) == stored


async def test_the_session_files_are_copied_aside_before_the_first_write(
    hass: HomeAssistant, hass_ws_client: WebSocketGenerator
) -> None:
    await _setup_enabled(hass)
    await _seed(hass)
    client = await hass_ws_client(hass)
    exported = await _export(client)
    seen: list[list[str]] = []
    original = SessionYearStore.async_save

    async def spy(self: SessionYearStore, sessions: list[Session]) -> None:
        seen.append(_backups(hass))
        await original(self, sessions)

    with patch.object(SessionYearStore, "async_save", spy):
        response = await _call(client, "transfer/import", file=exported, confirm=True)

    assert response["success"], response
    assert seen, "the import wrote no session file"
    assert all(len(names) == 2 for names in seen)
    assert {name.split(".import-")[0] for name in seen[0]} == {
        "ev_charging.sessions_2025",
        "ev_charging.sessions_2026",
    }
    assert all(name.endswith(".bak") for name in seen[0])


async def test_a_year_only_on_this_instance_is_emptied(
    hass: HomeAssistant, hass_ws_client: WebSocketGenerator
) -> None:
    await _setup_enabled(hass)
    await _seed(hass)
    client = await hass_ws_client(hass)
    exported = await _export(client)
    await _seed(hass, {2024: [_session("old", "2024-03-01T10:00:00+01:00")]})

    response = await _call(client, "transfer/import", file=exported, confirm=True)

    assert response["success"], response
    assert response["result"]["summary"]["replaced_sessions"] == 4
    assert (await _stored_ids(hass))[2024] == []
    assert len(_backups(hass)) == 3


async def test_a_running_session_stops_the_import_but_not_the_summary(
    hass: HomeAssistant, hass_ws_client: WebSocketGenerator, freezer: FrozenDateTimeFactory
) -> None:
    entry = await _setup_enabled(hass)
    await _seed(hass)
    client = await hass_ws_client(hass)
    exported = await _export(client)
    await _start_charging(hass, freezer)
    assert entry.runtime_data.manager.has_running_session
    ids = _subentry_ids(entry)
    stored = await _stored_ids(hass)

    summary = await _call(client, "transfer/import", file=exported)
    refused = await _call(client, "transfer/import", file=exported, confirm=True)

    assert summary["success"], summary
    assert not refused["success"]
    assert refused["error"]["code"] == TRANSFER_ERROR_SESSION_RUNNING
    assert _subentry_ids(entry) == ids
    assert await _stored_ids(hass) == stored
    assert _backups(hass) == []


async def test_the_switch_stays_as_it_is_on_this_instance(
    hass: HomeAssistant, hass_ws_client: WebSocketGenerator
) -> None:
    """A file that carries the switch cannot change it."""
    entry = await _setup_enabled(hass)
    await _seed(hass)
    client = await hass_ws_client(hass)
    exported = await _export(client)
    exported["config"]["main"][CONF_DATA_TRANSFER_ENABLED] = False

    response = await _call(client, "transfer/import", file=exported, confirm=True)

    assert response["success"], response
    assert entry.data[CONF_DATA_TRANSFER_ENABLED] is True
    assert CONF_DATA_TRANSFER_ENABLED not in (await _export(client))["config"]["main"]


async def test_a_role_is_resolved_by_its_entity_id_on_this_instance(
    hass: HomeAssistant, hass_ws_client: WebSocketGenerator
) -> None:
    entry = await _setup_enabled(hass)
    await _seed(hass)
    registry = er.async_get(hass)
    hass.states.async_remove(GLB_SOC)
    registered = registry.async_get_or_create(
        "sensor", "test", "glb_soc_unique", suggested_object_id="glb_soc"
    )
    assert registered.entity_id == GLB_SOC
    client = await hass_ws_client(hass)
    exported = await _export(client)

    response = await _call(client, "transfer/import", file=exported, confirm=True)

    assert response["success"], response
    assert response["result"]["summary"]["unresolved_roles"] == 0
    vehicle = next(sub.data for sub in entry.subentries.values() if sub.data.get("id") == "v001")
    assert vehicle["soc"]["registry_entry_id"] == registered.id
    assert vehicle["soc"]["entity_id"] == GLB_SOC
    # An entity without a registry entry that has a state is found by its entity_id.
    assert vehicle["odometer"]["registry_entry_id"] is None
    assert vehicle["odometer"]["entity_id"] == GLB_ODO


async def test_a_role_without_an_entity_here_is_kept_and_reported(
    hass: HomeAssistant, hass_ws_client: WebSocketGenerator
) -> None:
    entry = await _setup_enabled(hass)
    await _seed(hass)
    client = await hass_ws_client(hass)
    exported = await _export(client)
    hass.states.async_remove(GLB_ODO)

    preview = await _call(client, "transfer/import", file=exported)
    response = await _call(client, "transfer/import", file=exported, confirm=True)
    await hass.async_block_till_done()

    assert preview["result"]["summary"]["unresolved_roles"] == 1
    assert response["success"], response
    vehicle = next(sub for sub in entry.subentries.values() if sub.data.get("id") == "v001")
    assert vehicle.data["odometer"]["entity_id"] == GLB_ODO
    issue = ir.async_get(hass).async_get_issue(
        DOMAIN, f"role_entity_removed_{vehicle.subentry_id}_odometer"
    )
    assert issue is not None
    assert issue.active


async def test_issues_of_the_replaced_subentries_are_cleared(
    hass: HomeAssistant, hass_ws_client: WebSocketGenerator
) -> None:
    entry = await _setup_enabled(hass)
    await _seed(hass)
    old_id = _subentry_ids(entry)["v001"]
    issue_id = f"role_entity_removed_{old_id}_soc"
    ir.async_create_issue(
        hass,
        DOMAIN,
        issue_id,
        is_fixable=False,
        severity=ir.IssueSeverity.WARNING,
        translation_key="role_entity_removed",
        translation_placeholders={"role": "soc", "subentry_title": "GLB"},
    )
    client = await hass_ws_client(hass)
    exported = await _export(client)

    response = await _call(client, "transfer/import", file=exported, confirm=True)

    assert response["success"], response
    assert ir.async_get(hass).async_get_issue(DOMAIN, issue_id) is None
    assert _subentry_ids(entry)["v001"] != old_id


async def test_the_running_state_is_discarded(
    hass: HomeAssistant, hass_ws_client: WebSocketGenerator
) -> None:
    await _setup_enabled(hass)
    await _seed(hass)
    await RuntimeStore(hass).async_save({"notification_slot": 3})
    client = await hass_ws_client(hass)
    exported = await _export(client)

    response = await _call(client, "transfer/import", file=exported, confirm=True)

    assert response["success"], response
    assert await RuntimeStore(hass).async_load() == {}


async def test_a_session_begun_while_the_copies_are_made_stops_the_import(
    hass: HomeAssistant, hass_ws_client: WebSocketGenerator, freezer: FrozenDateTimeFactory
) -> None:
    entry = await _setup_enabled(hass)
    await _seed(hass)
    client = await hass_ws_client(hass)
    exported = await _export(client)
    ids = _subentry_ids(entry)
    stored = await _stored_ids(hass)
    real_backup = transfer.async_backup_session_files

    async def backup_then_start(hass_: HomeAssistant) -> int:
        count = await real_backup(hass_)
        await _start_charging(hass, freezer)
        return count

    with patch.object(transfer, "async_backup_session_files", backup_then_start):
        refused = await _call(client, "transfer/import", file=exported, confirm=True)

    assert not refused["success"]
    assert refused["error"]["code"] == TRANSFER_ERROR_SESSION_RUNNING
    assert _subentry_ids(entry) == ids
    assert await _stored_ids(hass) == stored


async def test_a_failure_after_the_copies_reports_it_and_keeps_them(
    hass: HomeAssistant, hass_ws_client: WebSocketGenerator
) -> None:
    await _setup_enabled(hass)
    await _seed(hass)
    client = await hass_ws_client(hass)
    exported = await _export(client)

    with patch.object(SessionYearStore, "async_save", side_effect=OSError("disk full")):
        response = await _call(client, "transfer/import", file=exported, confirm=True)

    assert not response["success"]
    assert response["error"]["code"] == "transfer_failed"
    assert len(_backups(hass)) == 2


async def test_no_identifier_reaches_the_journal_or_the_log(
    hass: HomeAssistant, hass_ws_client: WebSocketGenerator, caplog: pytest.LogCaptureFixture
) -> None:
    await _setup_enabled(hass)
    await _seed(hass)
    client = await hass_ws_client(hass)
    caplog.set_level(logging.INFO)

    exported = await _export(client)
    response = await _call(client, "transfer/import", file=exported, confirm=True)
    await hass.async_block_till_done()

    assert response["success"], response
    entries = journal.entries(hass)
    actions = [
        entry["data"]
        for entry in entries
        if entry["event"] == "admin_action"
        and entry["data"]["action"]
        in ("ev_charging/transfer/export", "ev_charging/transfer/import")
    ]
    assert [action["action"] for action in actions] == [
        "ev_charging/transfer/export",
        "ev_charging/transfer/import",
    ]
    assert actions[1]["sessions"] == 3
    assert actions[1]["vehicles"] == 2
    # What the integration logged at INFO or above; the test harness logs stored data at DEBUG.
    logged = "\n".join(
        record.getMessage()
        for record in caplog.records
        if record.levelno >= logging.INFO
        and record.name.startswith("custom_components.ev_charging")
    )
    assert "Copied" in logged
    written = json.dumps(entries) + logged
    for value in SECRET_VALUES:
        assert value not in written


def test_a_file_of_the_previous_schema_is_lifted() -> None:
    """Sessions of an older file get the fields the current rules require."""
    old = {
        "format": TRANSFER_FORMAT,
        "schema_version": 1,
        "config": {"main": {"wallbox_seq": 0, "vehicle_seq": 0}, "subentries": []},
        "sessions": {
            "2026": [
                {
                    "id": "2026-06-01T10:00:00_v001",
                    "location": "external",
                    "plug_start": "2026-06-01T10:00:00+02:00",
                    "identification_source": "manual",
                    "energy_estimated_kwh": 10.0,
                    "energy_kwh": 10.0,
                    "status": "complete",
                }
            ]
        },
    }

    (session,) = parse_export(old).sessions[2026]

    assert session.estimate_confirmed


async def test_import_keeps_the_api_settings_and_makes_consumers_resync(
    hass: HomeAssistant,
) -> None:
    """The API settings belong to the instance; the replaced data raises the generation."""
    entry, _manager = await _setup(hass, hub=_hub(), vehicles=(_glb(),))
    hass.config_entries.async_update_entry(entry, data={**entry.data, "api_enabled": True})
    parsed = parse_export(await transfer.async_build_export(hass, entry))
    assert "api_enabled" not in parsed.main
    api_object = api.get_api(hass)
    async with api_object.lock:
        before = (await api_object.async_index())["generation"]

    await transfer.async_import(hass, entry, parsed, await transfer.async_plan_import(hass, parsed))

    assert entry.data["api_enabled"] is True
    async with api.get_api(hass).lock:
        assert (await api.get_api(hass).async_index())["generation"] == before + 1
