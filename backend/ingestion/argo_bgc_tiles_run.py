# SPDX-License-Identifier: AGPL-3.0-or-later
# Based on Abyssal Claims — © 2026 Michal Mazurowski — https://something-rare.com
"""BGC-Argo tile rebuild as the worker and the operator command call it (stage 2b). Leaf: imports only
ingestion.argo_bgc_tiles, ingestion.argo_bgc_rules, sync_log. ⛔ Never raises and never touches the oxygen outcome or
the oxygen tiles: the oxygen path has already finished when this runs. A failure keeps the previous BGC tiles and is
recorded under its own sync_log source."""
from __future__ import annotations

import json
import logging
import time

import asyncpg

from ingestion import argo_bgc_tiles as T
from sync_log import log_sync, log_sync_skipped

log = logging.getLogger(__name__)
BGC_TILES_SOURCE = "argo-bgc-tiles"
NO_DRAWABLE = "skipped: no drawable BGC profile"


async def is_due(conn) -> bool:
    """True when the live profiles differ from what the served tiles were built from (a pass wrote or deleted rows)
    or nothing is built yet while something is drawable. Compared by the stamp stored with the tiles."""
    live = await conn.fetchval(T.STAMP_SQL)
    try:
        stats = await conn.fetchval("SELECT stats FROM argo_bgc_tile_source WHERE id = 1")
    except (asyncpg.UndefinedTableError, asyncpg.UndefinedColumnError):
        log.warning("argo-bgc-tiles: tile tables missing (API not restarted on the new schema)")
        return False
    if isinstance(stats, str):
        stats = json.loads(stats)
    built = (stats or {}).get(T.STAMP_KEY)
    if built == live:
        return False
    return not live.startswith("0:")           # nothing drawable and nothing built is not work


async def build_if_due(conn, *, force: bool = False) -> dict:
    """-> {"outcome": "built"|"unchanged"|"skipped"|"error", ...}. Never raises."""
    started = time.monotonic()
    try:
        if not force and not await is_due(conn):
            return {"outcome": "unchanged"}
        built = await T.rebuild_tiles(conn)
    except T.NothingToDraw:
        await _safe(log_sync_skipped(BGC_TILES_SOURCE, NO_DRAWABLE))
        return {"outcome": "skipped", "reason": NO_DRAWABLE}
    except Exception as e:                       # fixed vocabulary in sync_log, never exception text
        log.exception("argo-bgc-tiles: build failed, the previous tiles stay")
        await _safe(log_sync_skipped(BGC_TILES_SOURCE, f"error: {type(e).__name__}"))
        return {"outcome": "error", "error": type(e).__name__}
    log.info("argo-bgc-tiles: version %s, %d points, in %d s", built["version"], built["n_points"],
             time.monotonic() - started)
    await _safe(log_sync(BGC_TILES_SOURCE, built["n_points"], built["n_points"]))
    return {"outcome": "built", **built}


async def _safe(coro) -> None:
    try:
        await coro
    except Exception:
        log.exception("argo-bgc-tiles: sync_log write failed")
