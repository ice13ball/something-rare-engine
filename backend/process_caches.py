# SPDX-License-Identifier: AGPL-3.0-or-later
# Based on Abyssal Claims — © 2026 Michal Mazurowski — https://something-rare.com

"""Carries "this data changed" from the process that syncs to the one that serves.

A sync resets module globals such as `_fires_cache = None`. That works only while
syncs and HTTP share a process. With the web/worker split the reset lands in the
worker's memory and the web process keeps serving the old payload.

Postgres is what both sides share, so the web process polls `sync_log` (about 150
rows). `last_synced_at` moves whenever a sync completes; `skipped_at` is ignored on
purpose, because a skipped run changed no data. The three rebuilds that reset a cache
but had no `sync_log` row (overlap views, monitoring density, hotspot grid) write one
through `record_rebuild()`.

A changed source with an entry in `TARGETED` clears only what that sync itself
clears; any other source gets the broad sweep. The unknown case is therefore the
safe one: a new layer is refreshed without anyone registering it here.

Every clear is repeated on the next poll. A sync may stamp `sync_log` just before
its last write, and a request in that gap would re-cache the old rows.

⛔ Memory only. Disk tile caches are shared and the worker already emptied them;
clearing them again would force a second full re-render.
⛔ Importable without `main` (scheduling.py imports it). Serving-side imports
stay inside the functions, which only the web process calls.
"""

from __future__ import annotations

import asyncio
import logging
from typing import Any, Awaitable, Callable

import db

log = logging.getLogger(__name__)

POLL_SECONDS = 60.0

Snapshot = dict[str, Any]


# ── Writer side (worker process) ─────────────────────────────────────────────

async def record_rebuild(source: str, total: int, pool: Any = None) -> None:
    """Stamp `sync_log` for a finished rebuild. Never raises: the rebuild itself
    succeeded, and a stale cache is not a reason to report it as failed.

    Not `sync_log.log_sync`, because obis-sync passes its own pool."""
    try:
        async with (pool or db.pool).acquire() as conn:
            await conn.execute(
                "INSERT INTO sync_log (source, last_synced_at, records_added, total_records) "
                "VALUES ($1, now(), 0, $2) ON CONFLICT (source) DO UPDATE "
                "SET last_synced_at = now(), records_added = 0, total_records = $2", source, total)
    except Exception:
        log.warning("rebuild of %s not recorded; web may serve old data", source, exc_info=True)


# ── Reader side (web process) ────────────────────────────────────────────────

def _domain(path: str) -> Callable[[], None]:
    def clear() -> None:
        import importlib
        importlib.import_module(path).clear_caches()
    return clear


def _clear_overlaps() -> None:
    import land_overlaps
    land_overlaps.clear_caches()


async def _reload_argo() -> None:
    """Reload rather than clear: the first visitor after a clear would wait for the
    whole 90-day query. An empty cache stays empty until someone asks for it."""
    from domains import sensors
    if sensors._argo_float_cache:
        async with db.pool.acquire() as conn:
            await sensors.populate_argo_cache(conn)


_HAZARDS = _domain("domains.land.hazards")
_ONC = _domain("domains.onc")

# Sources that change several times a day. Without an entry each would empty every
# cache on the site, including responses that take seconds to rebuild.
TARGETED: dict[str, Callable[[], None] | Callable[[], Awaitable[None]]] = {
    "active_fires": _HAZARDS,
    "air_quality": _HAZARDS,
    "air_quality_readings": _HAZARDS,
    "tailings_enrich": _domain("domains.land.extractive"),
    "monitoring-density-grid": _domain("domains.land.density"),
    "land-overlaps": _clear_overlaps,
    "hotspot-grid": _domain("domains.biodiversity"),
    "argo_profiles": _reload_argo,
    "usgs-earthquakes": _ONC,
    "onc": _ONC,
    "onc_instruments": _ONC,
    "onc-sensors": _ONC,
    "onc-sparklines": _ONC,
    "onc-adcp": _ONC,
    "onc-ctd": _ONC,
    "onc-ctd-series": _ONC,
}

# Left out of the broad sweep:
#  sensors                 the Argo part reloads above; its OceanSITES payload is cleared in clear_all()
#  seafloor                holds depths fetched from a rate-limited external API
#  pipelines               its hook deletes tiles on DISK, which the worker has done
#  blog                    changed only through the web process
#  wod_casts, socat_points, argo_oxygen_points, glodap_points, plankton
#                          imported by separate processes since they were built, so
#                          each already tracks its live version by itself
_NOT_SWEPT = {
    "domains.sensors", "domains.seafloor", "domains.pipelines", "domains.blog",
    "domains.wod_casts", "domains.socat_points", "domains.argo_oxygen_points",
    "domains.glodap_points", "domains.plankton",
}


def clear_all() -> None:
    import response_cache
    import vessel_events
    from domains import CACHE_CLEARING_DOMAINS, sensors
    from routers import spatial_v2
    from services import cascade_grid

    response_cache.clear()
    spatial_v2.clear_tile_mem_cache()
    sensors.clear_oceansites_map_cache()
    vessel_events.clear_caches()
    cascade_grid.reset_cache()
    _clear_overlaps()
    for domain in CACHE_CLEARING_DOMAINS:
        if domain.__name__ not in _NOT_SWEPT:
            domain.clear_caches()


async def refresh(sources: set[str]) -> None:
    """Refresh what `sources` feed. One failing hook must not stop the others."""
    hooks: list[Any] = list(dict.fromkeys(TARGETED[s] for s in sources if s in TARGETED))
    if any(s not in TARGETED for s in sources):
        hooks.append(clear_all)
    for hook in hooks:
        try:
            result = hook()
            if asyncio.iscoroutine(result):
                await result
        except Exception:
            log.error("cache refresh hook failed for %s", sorted(sources), exc_info=True)


async def read_snapshot() -> Snapshot:
    async with db.pool.acquire() as conn:
        rows = await conn.fetch("SELECT source, last_synced_at FROM sync_log")
    return {r["source"]: r["last_synced_at"] for r in rows}


def changed_sources(prev: Snapshot, cur: Snapshot) -> set[str]:
    return {k for k, t in cur.items() if t is not None and prev.get(k) != t}


async def poll_task() -> None:
    prev: Snapshot | None = None
    settle: set[str] = set()
    while True:
        try:
            cur = await read_snapshot()
            changed = changed_sources(prev, cur) if prev is not None else set()
            if changed:
                log.info("cache refresh: %s", ", ".join(sorted(changed)))
            if changed | settle:
                await refresh(changed | settle)
            prev, settle = cur, changed
        except asyncio.CancelledError:
            raise
        except Exception:
            # prev is kept, so a change during the outage is still seen afterwards.
            log.warning("cache refresh: poll failed, will retry", exc_info=True)
        await asyncio.sleep(POLL_SECONDS)
