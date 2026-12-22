"""Repair issues for source entity problems and missing notification targets.

Creating an issue that already stands and deleting one that does not are
harmless and leave no journal entry; only an actual change is journaled.
"""

from __future__ import annotations

from collections.abc import Collection

from homeassistant.core import HomeAssistant
from homeassistant.helpers import issue_registry as ir

from . import journal, resolver
from .const import (
    DOMAIN,
    ISSUE_COUNTER_SWITCHED,
    ISSUE_DIRECT_READ_INVALID_VALUE,
    ISSUE_DIRECT_READ_UNREACHABLE,
    ISSUE_MAPPING_SOURCE_BELOW_MIN_VERSION,
    ISSUE_NOTIFY_TARGET_MISSING,
    ISSUE_ROLE_ENTITY_REMOVED,
    ISSUE_ROLE_UNIT_CHANGED,
    ISSUE_UNKNOWN_CARD,
    ISSUE_UNKNOWN_MAPPING_VALUE,
    JOURNAL_REPAIR_ISSUE_CREATED,
    JOURNAL_REPAIR_ISSUE_DELETED,
    JOURNAL_SOURCE_REMOVED,
    JOURNAL_SOURCE_UNIT_CHANGED,
    MAX_NOTIFY_TARGETS,
    READ_FAILURE_INVALID_VALUE,
    READ_FAILURE_UNREACHABLE,
)
from .models import EntityRole


def _issue_active(hass: HomeAssistant, issue_id: str) -> bool:
    """Whether the issue currently stands."""
    issue = ir.async_get(hass).async_get_issue(DOMAIN, issue_id)
    return issue is not None and issue.active


def _create_issue(
    hass: HomeAssistant,
    issue_id: str,
    *,
    translation_key: str,
    translation_placeholders: dict[str, str],
) -> bool:
    """Create or refresh a warning issue. Returns whether it did not stand before."""
    created = not _issue_active(hass, issue_id)
    ir.async_create_issue(
        hass,
        DOMAIN,
        issue_id,
        is_fixable=False,
        severity=ir.IssueSeverity.WARNING,
        translation_key=translation_key,
        translation_placeholders=translation_placeholders,
    )
    if created:
        journal.add(hass, JOURNAL_REPAIR_ISSUE_CREATED, issue_id=issue_id)
    return created


def _delete_issue(hass: HomeAssistant, issue_id: str) -> None:
    """Delete an issue; journaled only if it stood."""
    active = _issue_active(hass, issue_id)
    ir.async_delete_issue(hass, DOMAIN, issue_id)
    if active:
        journal.add(hass, JOURNAL_REPAIR_ISSUE_DELETED, issue_id=issue_id)


def role_removed_issue_id(subentry_id: str, role_name: str) -> str:
    """Return the stable issue id for a role whose entity was removed."""
    return f"{ISSUE_ROLE_ENTITY_REMOVED}_{subentry_id}_{role_name}"


def role_unit_changed_issue_id(subentry_id: str, role_name: str) -> str:
    """Return the stable issue id for a role whose unit changed."""
    return f"{ISSUE_ROLE_UNIT_CHANGED}_{subentry_id}_{role_name}"


def unknown_mapping_value_issue_id(subentry_id: str, role_name: str) -> str:
    """Return the stable issue id for a role whose raw value is missing from its mapping."""
    return f"{ISSUE_UNKNOWN_MAPPING_VALUE}_{subentry_id}_{role_name}"


def mapping_source_below_min_version_issue_id(subentry_id: str) -> str:
    """Return the stable issue id for a subentry whose mapping source is too old or missing."""
    return f"{ISSUE_MAPPING_SOURCE_BELOW_MIN_VERSION}_{subentry_id}"


def async_create_role_removed_issue(
    hass: HomeAssistant, *, subentry_id: str, role_name: str, subentry_title: str
) -> None:
    """Create the repair issue for a role whose entity was removed."""
    if _create_issue(
        hass,
        role_removed_issue_id(subentry_id, role_name),
        translation_key="role_entity_removed",
        translation_placeholders={"role": role_name, "subentry_title": subentry_title},
    ):
        journal.add(hass, JOURNAL_SOURCE_REMOVED, subentry_id=subentry_id, role=role_name)


def async_clear_issues_of_entries(hass: HomeAssistant, entry_ids: Collection[str]) -> None:
    """Clear every issue of the integration that names one of the given entry or subentry ids."""
    registry = ir.async_get(hass)
    for domain, issue_id in list(registry.issues):
        if domain == DOMAIN and any(entry_id in issue_id for entry_id in entry_ids):
            _delete_issue(hass, issue_id)


def async_clear_role_removed_issue(
    hass: HomeAssistant, *, subentry_id: str, role_name: str
) -> None:
    """Clear the repair issue for a role whose entity was removed."""
    _delete_issue(hass, role_removed_issue_id(subentry_id, role_name))


def check_role_unit(
    hass: HomeAssistant,
    role: EntityRole | None,
    *,
    subentry_id: str,
    role_name: str,
    subentry_title: str,
) -> None:
    """Create or clear the unit-changed repair issue for a numeric role."""
    issue_id = role_unit_changed_issue_id(subentry_id, role_name)
    if role is not None and role.unit is not None:
        current_unit = resolver.resolve_current_unit(hass, role)
        if current_unit is not None and resolver.unit_changed(role, current_unit):
            if _create_issue(
                hass,
                issue_id,
                translation_key=ISSUE_ROLE_UNIT_CHANGED,
                translation_placeholders={"role": role_name, "subentry_title": subentry_title},
            ):
                journal.add(
                    hass,
                    JOURNAL_SOURCE_UNIT_CHANGED,
                    subentry_id=subentry_id,
                    role=role_name,
                    unit=current_unit,
                    expected_unit=role.unit,
                )
            return
    _delete_issue(hass, issue_id)


def check_unknown_mapping_value(
    hass: HomeAssistant,
    *,
    found: bool,
    subentry_id: str,
    subentry_title: str,
    role_name: str,
    raw_value: str,
) -> None:
    """Create or clear the repair issue for a raw value missing from its mapping.

    Offers no way to assign the value by hand: the mapping comes from
    the integration, not from the user.
    """
    issue_id = unknown_mapping_value_issue_id(subentry_id, role_name)
    if not found:
        _create_issue(
            hass,
            issue_id,
            translation_key="unknown_mapping_value",
            translation_placeholders={
                "role": role_name,
                "subentry_title": subentry_title,
                "raw_value": raw_value,
            },
        )
        return
    _delete_issue(hass, issue_id)


def check_mapping_source_below_min_version(
    hass: HomeAssistant,
    *,
    below_min_version: bool,
    subentry_id: str,
    subentry_title: str,
    device_label: str,
    integration_name: str,
    min_version: str,
) -> None:
    """Create or clear the repair issue for a mapping source below min_version."""
    issue_id = mapping_source_below_min_version_issue_id(subentry_id)
    if below_min_version:
        _create_issue(
            hass,
            issue_id,
            translation_key="mapping_source_below_min_version",
            translation_placeholders={
                "subentry_title": subentry_title,
                "device": device_label,
                "integration_name": integration_name,
                "min_version": min_version,
            },
        )
        return
    _delete_issue(hass, issue_id)


def unknown_card_issue_id(wallbox_id: str) -> str:
    """Return the stable issue id for a card the wallbox reported but no vehicle holds."""
    return f"{ISSUE_UNKNOWN_CARD}_{wallbox_id}"


def async_create_unknown_card_issue(
    hass: HomeAssistant, *, wallbox_id: str, wallbox_title: str
) -> None:
    """Create the repair issue for a card that no vehicle holds.

    The card itself is deliberately not named in the issue.
    """
    _create_issue(
        hass,
        unknown_card_issue_id(wallbox_id),
        translation_key=ISSUE_UNKNOWN_CARD,
        translation_placeholders={"wallbox_title": wallbox_title},
    )


def async_clear_unknown_card_issue(hass: HomeAssistant, *, wallbox_id: str) -> None:
    """Clear the repair issue for an unknown card."""
    _delete_issue(hass, unknown_card_issue_id(wallbox_id))


def counter_switched_issue_id(wallbox_id: str) -> str:
    """Return the stable issue id for a wallbox whose authoritative counter changed."""
    return f"{ISSUE_COUNTER_SWITCHED}_{wallbox_id}"


def async_create_counter_switched_issue(
    hass: HomeAssistant, *, wallbox_id: str, wallbox_title: str, counter: str
) -> None:
    """Create the repair issue for an automatic change of the authoritative energy counter."""
    _create_issue(
        hass,
        counter_switched_issue_id(wallbox_id),
        translation_key=ISSUE_COUNTER_SWITCHED,
        translation_placeholders={"wallbox_title": wallbox_title, "counter": counter},
    )


def direct_read_issue_id(issue: str, wallbox_id: str) -> str:
    """Return the stable issue id of a direct read problem of a wallbox."""
    return f"{issue}_{wallbox_id}"


def async_clear_direct_read_issues(hass: HomeAssistant, *, wallbox_id: str) -> None:
    """Clear both repair issues about reading the wallbox directly."""
    for issue in (ISSUE_DIRECT_READ_UNREACHABLE, ISSUE_DIRECT_READ_INVALID_VALUE):
        _delete_issue(hass, direct_read_issue_id(issue, wallbox_id))


def check_direct_read(
    hass: HomeAssistant, *, failure: str | None, wallbox_id: str, wallbox_title: str
) -> None:
    """Create or clear the repair issues about reading the wallbox directly.

    failure says how the last completed read of the identification failed:
    the device gave no valid answer, or it answered with a value that is no
    identification. At most one of the two issues stands at a time.
    """
    issue = {
        READ_FAILURE_UNREACHABLE: ISSUE_DIRECT_READ_UNREACHABLE,
        READ_FAILURE_INVALID_VALUE: ISSUE_DIRECT_READ_INVALID_VALUE,
    }.get(failure or "")
    for other in (ISSUE_DIRECT_READ_UNREACHABLE, ISSUE_DIRECT_READ_INVALID_VALUE):
        if other != issue:
            _delete_issue(hass, direct_read_issue_id(other, wallbox_id))
    if issue is None:
        return
    _create_issue(
        hass,
        direct_read_issue_id(issue, wallbox_id),
        translation_key=issue,
        translation_placeholders={"wallbox_title": wallbox_title},
    )


def notify_target_missing_issue_id(number: int) -> str:
    """Return the stable issue id for a notification target, counted from 1."""
    return f"{ISSUE_NOTIFY_TARGET_MISSING}_{number}"


def check_notify_target(hass: HomeAssistant, *, number: int, target: str, present: bool) -> None:
    """Create or clear the repair issue for a notification target that no longer exists."""
    issue_id = notify_target_missing_issue_id(number)
    if present:
        _delete_issue(hass, issue_id)
        return
    _create_issue(
        hass,
        issue_id,
        translation_key=ISSUE_NOTIFY_TARGET_MISSING,
        translation_placeholders={"target": target},
    )


def async_clear_notify_target_issues(hass: HomeAssistant, *, numbers: list[int]) -> None:
    """Clear the repair issues of the given notification target numbers, counted from 1."""
    for number in numbers:
        if 1 <= number <= MAX_NOTIFY_TARGETS:
            _delete_issue(hass, notify_target_missing_issue_id(number))
