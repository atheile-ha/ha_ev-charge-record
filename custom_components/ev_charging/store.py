"""Session store: one Store per year, locked writes, schema migration."""

from __future__ import annotations

import logging
import os
import re
import shutil
from asyncio import Lock
from collections.abc import Callable, Sequence
from typing import Any

from homeassistant.core import HomeAssistant
from homeassistant.helpers.storage import Store
from homeassistant.util import dt as dt_util

from .const import (
    DOMAIN,
    STORAGE_MINOR_VERSION_API,
    STORAGE_MINOR_VERSION_EFFICIENCY,
    STORAGE_MINOR_VERSION_JOURNAL,
    STORAGE_MINOR_VERSION_RUNTIME,
    STORAGE_MINOR_VERSION_SESSIONS,
    STORAGE_VERSION_API,
    STORAGE_VERSION_EFFICIENCY,
    STORAGE_VERSION_JOURNAL,
    STORAGE_VERSION_RUNTIME,
    STORAGE_VERSION_SESSIONS,
    STORE_KEY_API,
    STORE_KEY_EFFICIENCY,
    STORE_KEY_JOURNAL,
    STORE_KEY_RUNTIME,
    store_key_sessions,
)
from .models import Session, migrate_session_data

_LOGGER = logging.getLogger(__name__)

_SESSIONS_FILENAME_RE = re.compile(r"^ev_charging\.sessions_(\d{4})$")
_DATA_YEAR_STORES = "session_year_stores"
_DATA_RUNTIME_STORE = "runtime_store"
_DATA_JOURNAL_STORE = "journal_store"
_DATA_EFFICIENCY_STORE = "efficiency_store"
_DATA_API_STORE = "api_store"
# The API object built on the index store.
DATA_API = "api"
_DATA_SESSION_WRITES = "session_writes"


def _backup_store_file(path: str, old_major_version: int, old_minor_version: int) -> None:
    """Copy a store file aside before it is overwritten by a migration.

    Does nothing if the file does not exist, which is the normal case for a
    store that has never been migrated before.
    """
    if not os.path.exists(path):
        return
    shutil.copy2(path, f"{path}.v{old_major_version}.{old_minor_version}.bak")


def _backup_session_files(storage_dir: str, suffix: str) -> int:
    """Copy every session file aside under the given suffix, returning how many there were."""
    if not os.path.isdir(storage_dir):
        return 0
    copied = 0
    for filename in sorted(os.listdir(storage_dir)):
        if _SESSIONS_FILENAME_RE.match(filename):
            path = os.path.join(storage_dir, filename)
            shutil.copy2(path, f"{path}.{suffix}.bak")
            copied += 1
    return copied


async def async_backup_session_files(hass: HomeAssistant) -> int:
    """Copy every existing session file aside before an import overwrites it.

    The copies are named after the time of the import, so earlier copies stay.
    Returns the number of files copied; raises if one cannot be copied.
    """
    suffix = f"import-{dt_util.now().strftime('%Y%m%dT%H%M%S')}"
    return await hass.async_add_executor_job(
        _backup_session_files, hass.config.path(".storage"), suffix
    )


class _MigratingStore(Store[dict[str, Any]]):
    """A Store that backs up its file before applying a schema migration."""

    async def _async_migrate_func(
        self, old_major_version: int, old_minor_version: int, old_data: dict[str, Any]
    ) -> dict[str, Any]:
        await self.hass.async_add_executor_job(
            _backup_store_file, self.path, old_major_version, old_minor_version
        )
        _LOGGER.info(
            "Migrating %s from schema %s.%s to %s.%s",
            self.key,
            old_major_version,
            old_minor_version,
            self.version,
            self.minor_version,
        )
        return old_data


class _SessionStore(_MigratingStore):
    """The store of one year's sessions."""

    async def _async_migrate_func(
        self, old_major_version: int, old_minor_version: int, old_data: dict[str, Any]
    ) -> dict[str, Any]:
        data = await super()._async_migrate_func(old_major_version, old_minor_version, old_data)
        sessions = [migrate_session_data(item) for item in data.get("sessions", [])]
        _LOGGER.info("Migrated %s sessions of %s", len(sessions), self.key)
        return {**data, "sessions": sessions}


class _YearSlot:
    """The shared store, lock and parsed sessions of one year."""

    def __init__(self, store: _MigratingStore) -> None:
        """Start without parsed sessions."""
        self.store = store
        self.lock = Lock()
        # The parsed sessions as last read or written, None until then.
        self.sessions: list[Session] | None = None
        # Raised by every write, so a read that started before it does not
        # put an older state into the cache.
        self.generation = 0


class SessionYearStore:
    """Access to one year's sessions. async_update is the only write path.

    Every call site for the same year shares one lock, one underlying Store
    and the parsed sessions, obtained through `SessionYearStore(hass, year)`;
    the lock created by one caller would otherwise not be seen by another.
    The sessions are read from disk once and afterwards kept in memory.
    """

    def __init__(self, hass: HomeAssistant, year: int) -> None:
        """Return the shared store for a given year, creating it on first use."""
        year_stores = hass.data.setdefault(DOMAIN, {}).setdefault(_DATA_YEAR_STORES, {})
        if year not in year_stores:
            year_stores[year] = _YearSlot(
                _SessionStore(
                    hass,
                    STORAGE_VERSION_SESSIONS,
                    store_key_sessions(year),
                    minor_version=STORAGE_MINOR_VERSION_SESSIONS,
                )
            )
        self._hass = hass
        self._slot: _YearSlot = year_stores[year]
        self._store = self._slot.store
        self._lock = self._slot.lock

    async def _async_read(self) -> list[Session]:
        """Return the sessions of this year, from memory once they were read."""
        slot = self._slot
        if slot.sessions is not None:
            return list(slot.sessions)
        generation = slot.generation
        data = await self._store.async_load()
        sessions = (
            [] if data is None else [Session.from_dict(item) for item in data.get("sessions", [])]
        )
        if slot.generation == generation:
            slot.sessions = sessions
        return list(sessions)

    async def async_load(self) -> list[Session]:
        """Return the sessions of this year, empty if none were ever saved."""
        return await self._async_read()

    async def async_update(self, update: Callable[[list[Session]], list[Session]]) -> None:
        """Replace the session list of this year by update(current list), under the lock.

        Reading, changing and writing happen in one step, so two writers
        cannot overwrite each other's change. update runs synchronously and
        must not wait for anything external. If writing fails, the sessions
        are read from disk again on the next access.
        """
        slot = self._slot
        async with self._lock:
            current = await self._async_read()
            updated = list(update(current))
            slot.generation += 1
            try:
                await self._store.async_save(
                    {"sessions": [session.to_dict() for session in updated]}
                )
            except BaseException:
                slot.sessions = None
                _count_session_write(self._hass)
                raise
            slot.sessions = updated
            _count_session_write(self._hass)

    async def async_save(self, sessions: list[Session]) -> None:
        """Replace the full session list of this year."""
        await self.async_update(lambda _current: list(sessions))


def session_write_count(hass: HomeAssistant) -> int:
    """Return how often session lists were written since Home Assistant started."""
    return hass.data.get(DOMAIN, {}).get(_DATA_SESSION_WRITES, 0)


def _count_session_write(hass: HomeAssistant) -> None:
    domain_data = hass.data.setdefault(DOMAIN, {})
    domain_data[_DATA_SESSION_WRITES] = domain_data.get(_DATA_SESSION_WRITES, 0) + 1


class MissingSessionsError(LookupError):
    """A session named for replacement is not in the year's list."""


def replace_by_merged(
    current: list[Session],
    source_ids: Sequence[str],
    build: Callable[[list[Session]], Session],
) -> list[Session]:
    """Return current with the source sessions replaced by the one build forms from them.

    Meant to run inside SessionYearStore.async_update, so the sources are
    read, removed and replaced in one locked step: afterwards either the
    merged session exists and none of the sources, or, if build raises or a
    source is missing, nothing was written at all. The merged session takes
    the list position of the first source.
    """
    wanted = set(source_ids)
    sources = [session for session in current if session.id in wanted]
    missing = wanted - {session.id for session in sources}
    if missing:
        raise MissingSessionsError(", ".join(sorted(missing)))
    merged = build(sources)

    result: list[Session] = []
    inserted = False
    for session in current:
        if session.id not in wanted:
            result.append(session)
        elif not inserted:
            result.append(merged)
            inserted = True
    return result


class RuntimeStore:
    """Access to the state of the running session, persisted across restarts.

    async_save is the only write path. An empty dict means nothing is running.
    """

    def __init__(self, hass: HomeAssistant) -> None:
        """Return the shared runtime store, creating it on first use."""
        domain_data = hass.data.setdefault(DOMAIN, {})
        if _DATA_RUNTIME_STORE not in domain_data:
            domain_data[_DATA_RUNTIME_STORE] = (
                _MigratingStore(
                    hass,
                    STORAGE_VERSION_RUNTIME,
                    STORE_KEY_RUNTIME,
                    minor_version=STORAGE_MINOR_VERSION_RUNTIME,
                ),
                Lock(),
            )
        self._store, self._lock = domain_data[_DATA_RUNTIME_STORE]

    async def async_load(self) -> dict[str, Any]:
        """Return the stored runtime state, empty if none was ever saved."""
        data = await self._store.async_load()
        return data if data is not None else {}

    async def async_save(self, data: dict[str, Any]) -> None:
        """Replace the stored runtime state."""
        async with self._lock:
            await self._store.async_save(data)


class JournalStore:
    """Access to the stored journal entries. async_save is the only write path."""

    def __init__(self, hass: HomeAssistant) -> None:
        """Return the shared journal store, creating it on first use."""
        domain_data = hass.data.setdefault(DOMAIN, {})
        if _DATA_JOURNAL_STORE not in domain_data:
            domain_data[_DATA_JOURNAL_STORE] = (
                _MigratingStore(
                    hass,
                    STORAGE_VERSION_JOURNAL,
                    STORE_KEY_JOURNAL,
                    minor_version=STORAGE_MINOR_VERSION_JOURNAL,
                ),
                Lock(),
            )
        self._store, self._lock = domain_data[_DATA_JOURNAL_STORE]

    async def async_load(self) -> list[dict[str, Any]]:
        """Return the stored entries in the order they were written, empty if none."""
        data = await self._store.async_load()
        if data is None:
            return []
        return list(data.get("entries", []))

    async def async_save(self, entries: list[dict[str, Any]]) -> None:
        """Replace the stored entries."""
        async with self._lock:
            await self._store.async_save({"entries": entries})


class EfficiencyStore:
    """Access to the cached efficiency factors. async_save is the only write path."""

    def __init__(self, hass: HomeAssistant) -> None:
        """Return the shared efficiency store, creating it on first use."""
        domain_data = hass.data.setdefault(DOMAIN, {})
        if _DATA_EFFICIENCY_STORE not in domain_data:
            domain_data[_DATA_EFFICIENCY_STORE] = (
                _MigratingStore(
                    hass,
                    STORAGE_VERSION_EFFICIENCY,
                    STORE_KEY_EFFICIENCY,
                    minor_version=STORAGE_MINOR_VERSION_EFFICIENCY,
                ),
                Lock(),
            )
        self._store, self._lock = domain_data[_DATA_EFFICIENCY_STORE]

    async def async_load(self) -> dict[str, Any] | None:
        """Return the cached factors, None if they were never computed."""
        return await self._store.async_load()

    async def async_save(self, data: dict[str, Any]) -> None:
        """Replace the cached factors."""
        async with self._lock:
            await self._store.async_save(data)


class ApiIndexStore:
    """Access to the index of the sessions API. async_save is the only write path.

    The index outlives the config entry, so a sequence number is never handed
    out twice. Its caller serializes all access.
    """

    def __init__(self, hass: HomeAssistant) -> None:
        """Return the shared index store, creating it on first use."""
        domain_data = hass.data.setdefault(DOMAIN, {})
        if _DATA_API_STORE not in domain_data:
            domain_data[_DATA_API_STORE] = _MigratingStore(
                hass,
                STORAGE_VERSION_API,
                STORE_KEY_API,
                minor_version=STORAGE_MINOR_VERSION_API,
                atomic_writes=True,
            )
        self._store = domain_data[_DATA_API_STORE]

    async def async_load(self) -> dict[str, Any] | None:
        """Return the stored index, None if there is none."""
        return await self._store.async_load()

    async def async_save(self, data: dict[str, Any]) -> None:
        """Replace the stored index."""
        await self._store.async_save(data)


async def async_remove_entry_stores(hass: HomeAssistant) -> None:
    """Discard the runtime state, the efficiency factors and the journal on removal.

    The stores of the sessions stay. Runs after the entry was unloaded, so
    nothing writes to these stores any more; each store's lock is held while
    its file is removed.
    """
    for store in (RuntimeStore(hass), EfficiencyStore(hass), JournalStore(hass)):
        async with store._lock:
            await store._store.async_remove()
    domain_data = hass.data.get(DOMAIN, {})
    domain_data.pop(_DATA_RUNTIME_STORE, None)
    domain_data.pop(_DATA_EFFICIENCY_STORE, None)
    domain_data.pop(_DATA_JOURNAL_STORE, None)
    # The file of the API index stays; only the objects in memory go.
    domain_data.pop(_DATA_API_STORE, None)
    domain_data.pop(DATA_API, None)
    if not domain_data:
        hass.data.pop(DOMAIN, None)
    _LOGGER.info("Discarded the runtime state, the efficiency factors and the journal")


async def async_list_session_years(hass: HomeAssistant) -> list[int]:
    """Return the years for which a session store file exists on disk."""

    def _scan() -> list[int]:
        storage_dir = hass.config.path(".storage")
        if not os.path.isdir(storage_dir):
            return []
        years = []
        for filename in os.listdir(storage_dir):
            match = _SESSIONS_FILENAME_RE.match(filename)
            if match:
                years.append(int(match.group(1)))
        return sorted(years)

    return await hass.async_add_executor_job(_scan)
