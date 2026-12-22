"""Tests for overlap handling and deliverability at the commands and services."""

from __future__ import annotations

from typing import Any

import pytest
from custom_components.ev_charging import services, websocket
from custom_components.ev_charging.const import DOMAIN, SERVICE_CREATE_SESSION
from custom_components.ev_charging.models import Session, Vehicle
from custom_components.ev_charging.store import SessionYearStore
from homeassistant.core import Context, HomeAssistant
from homeassistant.exceptions import ServiceValidationError
from pytest_homeassistant_custom_component.typing import WebSocketGenerator

from .test_deliverable import _complete, _estimated
from .test_services import _add_user
from .test_session_correction import _add_vehicle, _store_year
from .test_websocket import _call

_OVERLAPPING = {
    "location": "external",
    "plug_start": "2026-06-01T11:00:00+02:00",
    "plug_end": "2026-06-01T13:00:00+02:00",
    "vehicle_id": "v001",
}


@pytest.fixture
def hass_config_dir(hass_tmp_config_dir: str) -> str:
    """Use a private config dir, since these tests write real store files."""
    return hass_tmp_config_dir


async def _stored(hass: HomeAssistant) -> list[Session]:
    return await SessionYearStore(hass, 2026).async_load()


async def _prepare(hass: HomeAssistant, sessions: list[Session], **vehicle: Any) -> None:
    websocket.async_setup_websocket(hass)
    _add_vehicle(hass, Vehicle(id="v001", name="First", capacity_kwh=80.0, **vehicle))
    await _store_year(hass, 2026, sessions)


async def test_check_overlap_is_open_to_every_user_and_writes_nothing(
    hass: HomeAssistant, hass_ws_client: WebSocketGenerator, hass_read_only_access_token: str
) -> None:
    await _prepare(hass, [_complete()])
    client = await hass_ws_client(hass, hass_read_only_access_token)

    response = await _call(
        client,
        "sessions/check_overlap",
        vehicle_id="v001",
        plug_start=_OVERLAPPING["plug_start"],
        plug_end=_OVERLAPPING["plug_end"],
    )

    assert [s["id"] for s in response["result"]["sessions"]] == [_complete().id]
    assert await _stored(hass) == [_complete()]


async def test_create_names_the_overlap_until_it_is_confirmed(
    hass: HomeAssistant, hass_ws_client: WebSocketGenerator
) -> None:
    await _prepare(hass, [_complete()])
    client = await hass_ws_client(hass)

    rejected = await _call(client, "sessions/create", **_OVERLAPPING)
    assert rejected["error"]["code"] == "session_overlap"

    accepted = await _call(client, "sessions/create", **_OVERLAPPING, confirm_overlap=True)
    assert accepted["result"]["session"]["overlap_conflict"]


async def test_update_and_vehicle_correction_name_the_overlap(
    hass: HomeAssistant, hass_ws_client: WebSocketGenerator
) -> None:
    _add_vehicle(hass, Vehicle(id="v002", name="Second", capacity_kwh=60.0))
    open_end = _complete(
        id="open", plug_start="2026-06-01T09:00:00+02:00", plug_end=None, vehicle_id="v001"
    )
    other = _complete(id="other", vehicle_id="v002")
    await _prepare(hass, [_complete(), open_end, other])
    client = await hass_ws_client(hass)

    for command, params in (
        ("sessions/update", {"session_id": "open", "plug_end": "2026-06-01T11:00:00+02:00"}),
        ("sessions/correct_vehicle", {"session_id": "other", "vehicle_id": "v001"}),
    ):
        rejected = await _call(client, command, **params)
        assert rejected["error"]["code"] == "session_overlap"
        accepted = await _call(client, command, **params, confirm_overlap=True)
        assert accepted["result"]["session"]["overlap_conflict"]


async def test_the_service_needs_the_confirmation_too(hass: HomeAssistant) -> None:
    await _prepare(hass, [_complete()])
    services.async_setup_services(hass)
    context = Context(user_id=(await _add_user(hass, is_admin=True)).id)

    with pytest.raises(ServiceValidationError) as err:
        await hass.services.async_call(
            DOMAIN, SERVICE_CREATE_SESSION, _OVERLAPPING, blocking=True, context=context
        )
    assert err.value.translation_key == "session_overlap"

    await hass.services.async_call(
        DOMAIN,
        SERVICE_CREATE_SESSION,
        {**_OVERLAPPING, "confirm_overlap": True},
        blocking=True,
        context=context,
    )
    assert len(await _stored(hass)) == 2


async def test_open_sessions_include_a_location_conflict(
    hass: HomeAssistant, hass_ws_client: WebSocketGenerator
) -> None:
    await _prepare(hass, [_complete(location_conflict=True)])
    client = await hass_ws_client(hass)

    response = await _call(client, "sessions/open")

    assert [s["status"] for s in response["result"]["sessions"]] == ["complete"]


async def test_the_payload_tells_whether_a_session_is_deliverable(
    hass: HomeAssistant, hass_ws_client: WebSocketGenerator
) -> None:
    await _prepare(hass, [_estimated()])
    client = await hass_ws_client(hass)

    closed = await _call(client, "sessions/close_followup", session_id=_estimated().id)

    assert closed["result"]["session"]["status"] == "complete"
    assert closed["result"]["session"]["deliverable"] is False


async def test_a_guest_session_is_not_deliverable(
    hass: HomeAssistant, hass_ws_client: WebSocketGenerator
) -> None:
    await _prepare(hass, [_complete()], is_guest=True)
    client = await hass_ws_client(hass)

    response = await _call(client, "sessions/list", year=2026)

    assert [s["deliverable"] for s in response["result"]["sessions"]] == [False]
