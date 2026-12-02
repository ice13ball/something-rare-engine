# SPDX-License-Identifier: AGPL-3.0-or-later
"""Offshore pipelines domain: weekly sync of four sources into `offshore_pipelines`.

Sources (one module each under ingestion/): NSTA (UK, NON-COMMERCIAL licence),
Sodir (Norway), BOEM/BSEE (US), EMODnet (rest of Europe; UK and NO dropped there).
Every source is its own sync_log row: `pipelines-<source>`.

Rules, each of them paid for elsewhere in this codebase:
- a walk that is not complete raises (the fetchers do that); nothing is written;
- a result that is more than 20 % smaller than the rows we hold is REFUSED and
  logged with log_sync_skipped — the old rows stay;
- delete-by-source + insert is one transaction, so a failure leaves the old rows;
- the 7-day guard returns early WITH a log line; force=True bypasses it.
"""
from __future__ import annotations

import logging
from datetime import datetime, timezone

import db
from sync_log import log_sync as _log_sync
from sync_log import log_sync_skipped as _log_sync_skipped

log = logging.getLogger(__name__)

SHRINK_LIMIT = 0.20
GUARD_DAYS = 7
SOURCES = ("nsta", "sodir", "boem", "emodnet")
COLUMNS = ("source", "source_id", "source_ref", "feature_type", "name", "operator",
           "medium", "country", "from_loc", "to_loc", "status_raw", "status_class",
           "diameter_raw", "diameter_unit", "length_m", "year_raw", "source_updated")
_INSERT = (
    f"INSERT INTO offshore_pipelines ({', '.join(COLUMNS)}, geom) VALUES "
    f"({', '.join(f'${i + 1}' for i in range(len(COLUMNS)))}, "
    f"ST_Multi(ST_Force2D(ST_SetSRID(ST_GeomFromGeoJSON(${len(COLUMNS) + 1}), 4326))))"
)


def clear_caches() -> None:
    """Drop this domain's cached responses: the raster tiles on disk (no in-memory cache)."""
    from domains.pipelines_serving import clear_raster_cache
    clear_raster_cache()


async def _fetch(source: str) -> tuple[list[dict], int]:
    """(rows, dropped) for one source. Imports stay local: sync code only."""
    if source == "nsta":
        from ingestion import pipelines_nsta as m
    elif source == "sodir":
        from ingestion import pipelines_sodir as m
    elif source == "boem":
        from ingestion import pipelines_boem as m
    else:
        from ingestion import pipelines_emodnet as m
        return await m.fetch()
    return await m.fetch(), 0


async def sync_pipelines_source(source: str, force: bool = False) -> int:
    """Sync one source. Returns the rows written (0 when guarded, refused or failed)."""
    name = f"pipelines-{source}"
    async with db.pool.acquire() as conn:
        last = await conn.fetchval("SELECT last_synced_at FROM sync_log WHERE source = $1", name)
        held = await conn.fetchval("SELECT count(*) FROM offshore_pipelines WHERE source = $1", source)
    if not force and last and (datetime.now(tz=timezone.utc) - last).days < GUARD_DAYS:
        log.info("%s: skipping — synced %s", name, last.date())
        return 0
    try:
        rows, dropped = await _fetch(source)
    except Exception as exc:  # incomplete walk, HTTP failure, bad shape: keep old rows
        log.error("%s: fetch failed — %s", name, exc)
        await _log_sync_skipped(name, f"fetch failed: {type(exc).__name__}: {str(exc)[:200]}")
        return 0
    if not rows:
        await _log_sync_skipped(name, "source returned no rows; stored rows kept")
        return 0
    if held and len(rows) < held * (1 - SHRINK_LIMIT):
        await _log_sync_skipped(
            name, f"refused: {len(rows)} rows against {held} stored (shrink over {int(SHRINK_LIMIT * 100)} %)")
        return 0
    args = [tuple(r[c] for c in COLUMNS) + (r["geom"],) for r in rows]
    async with db.pool.acquire() as conn:
        async with conn.transaction():
            await conn.execute("DELETE FROM offshore_pipelines WHERE source = $1", source)
            await conn.executemany(_INSERT, args)
    if dropped:
        log.info("%s: dropped %d rows that another source covers", name, dropped)
    await _log_sync(name, len(rows), len(rows))
    return len(rows)


async def sync_pipelines(force: bool = False) -> int:
    """Sync all four sources; one source failing never blocks the others."""
    total = 0
    for source in SOURCES:
        try:
            total += await sync_pipelines_source(source, force=force)
        except Exception as exc:  # DB error inside the transaction: old rows stay
            log.exception("pipelines-%s: sync crashed", source)
            await _log_sync_skipped(f"pipelines-{source}",
                                    f"sync crashed: {type(exc).__name__}: {str(exc)[:200]}")
    clear_caches()
    return total
