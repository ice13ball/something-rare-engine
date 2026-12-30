# SPDX-License-Identifier: AGPL-3.0-or-later
# Based on Abyssal Claims — © 2026 Michal Mazurowski — https://something-rare.com

"""Every periodic sync as a job that runs once and ends, plus when it is due.

`scheduling.TASK_REGISTRY` holds the same work as endless loops for a resident
worker. Here each entry is one pass, so a container can exist only while it runs
(`run_job.py`). The two forms are alternatives: never run both against one database.

The queue is also the schedule. A run is a `sync_requests` row whose source is
`job:<name>`, so "when did it last start" survives restarts and deploys without a
table of its own. A forced sync keeps its plain source name.

⛔ Never import `main` or `fastapi` here (see worker.py).
"""

from __future__ import annotations

import asyncio
import logging
from dataclasses import dataclass
from datetime import datetime, time, timedelta
from typing import Any, Awaitable, Callable
from zoneinfo import ZoneInfo

import db
import scheduling as s
from ingestion.cadence import should_sync

log = logging.getLogger(__name__)

PREFIX = "job:"
HOUR, DAY, WEEK, MONTH = (timedelta(hours=1), timedelta(days=1), timedelta(days=7), timedelta(days=30))
# A run cut short (deploy, memory limit) is tried again after this, not after its whole
# interval; long enough that a job which always dies does not restart in a loop.
RETRY_AFTER_CUT = HOUR


@dataclass(frozen=True)
class Job:
    name: str
    every: timedelta
    run: Callable[[], Awaitable[Any]] | None    # None: the work lives in a container of its own
    # True: takes the one-sync-at-a-time lock itself (asyncio.Lock is not re-entrant, so
    # run_job must not take it again). False: run_job holds the lock around the whole run.
    locks_itself: bool = False
    at: time | None = None          # Europe/Warsaw clock time; `every` is then one day


# ── Bodies that were written inline in a loop ────────────────────────────────

def _paused_aware(action: str, fn, label: str | None = None):
    return lambda: s._run_unless_paused(action, fn, label or action)


async def _slow_sources() -> None:
    from domains.geochem import sync_memento
    from domains.land.density import _sync_ncei_icoads

    for source, fn in (("memento", sync_memento), ("ncei_icoads_files", _sync_ncei_icoads)):
        async with db.pool.acquire() as conn:
            row = await conn.fetchrow(
                "SELECT last_synced_at, skipped_at, now() AS now FROM "
                "(SELECT 1) one LEFT JOIN sync_log ON source = $1", source)
        last, skipped, now = row["last_synced_at"], row["skipped_at"], row["now"]
        backoff = s.SLOW_SOURCE_FAILURE_BACKOFF.get(source)
        if backoff and skipped and (last is None or skipped > last) and now - skipped < backoff:
            log.info("%s: last attempt skipped %s, backing off", source, skipped.isoformat())
            continue
        run, why = should_sync(source, last, now)
        log.info("%s", why)
        if run:
            await s._run_with_log(fn, source)


async def _onc_instruments() -> None:
    await s._run_with_log(lambda: s.onc.sync_onc_instruments(skip_guard_hours=20), "onc instruments WFS")
    await s._run_with_log(lambda: s.onc.enrich_onc_instruments(batch_limit=300), "onc instruments enrichment")


async def _pangaea_water() -> None:
    for action, fn in (("coastdom", s.pangaea_water.sync_coastdom),
                       ("greenland-pp", s.pangaea_water.sync_greenland_pp)):
        await s._run_with_log(_paused_aware(action, fn), action)


async def _offshore_activities() -> None:
    for fn, label in s.OFFSHORE_ACTIVITIES_SOURCES:
        await s._run_with_log(fn, label)
        await asyncio.sleep(30)     # politeness between registries


async def _woa_backfill() -> None:
    while await s._backfill_woa_anomalies():
        await asyncio.sleep(5)


async def _land_overlay_tiles() -> None:
    await s._schedule_offshore_tile_bake(db.pool)   # leaves a background task; run_job waits for it


# ── The jobs ─────────────────────────────────────────────────────────────────
# The bakes that ran once per process start are daily here: each has its own 30-day or
# skip-if-present guard, so a daily pass is a cheap check. Order = order of a first run,
# with coral-exposure after the two bakes it reads.

JOBS: list[Job] = [
    Job("usgs-earthquakes-sync", 6 * HOUR, lambda: s.onc.sync_usgs_earthquakes()),
    Job("onc-sparkline-refresh", 4 * HOUR, lambda: s.onc.sync_onc_sparklines()),
    Job("land-layers-sync", 6 * HOUR, lambda: s.sync_all_land_sources()),
    Job("air-quality-readings-drip", 6 * HOUR,
        _paused_aware("air-quality-readings", s._sync_air_quality_readings, "air_quality_readings_6h"), True),
    Job("argo-12h-sync", 12 * HOUR,
        _paused_aware("argo", lambda: s.sensors.sync_argo_profiles(), "argo_12h"), True),
    Job("aoc2025-poc-daily-sync", DAY,
        _paused_aware("aoc2025-poc", lambda: s.aoc2025_poc.sync_aoc2025_poc()), True),
    Job("svalbard-fjords-pp-daily-sync", DAY,
        _paused_aware("svalbard-fjords-pp", lambda: s.svalbard_fjords_pp.sync_svalbard_fjords_pp()), True),
    Job("onc-sensor-daily-sync", DAY, lambda: s.onc.sync_onc_sensors()),
    Job("oceansites-obs-daily-sync", DAY, lambda: s.sensors.sync_oceansites_obs()),
    Job("onc-instruments-daily", DAY, _onc_instruments, at=time(0, 15)),
    Job("onc-adcp-refresh", 12 * HOUR, lambda: s.onc.sync_onc_adcp_strips()),
    Job("onc-ctd-refresh", 12 * HOUR, lambda: s.onc.sync_onc_ctd_profiles()),
    Job("onc-ctd-series-archive", 12 * HOUR, lambda: s.onc.sync_onc_ctd_series()),
    Job("currents-daily-bake", DAY, lambda: s.fields.currents.bake_all_currents()),
    Job("ocean-nutrients-model-daily-bake", DAY, lambda: s.fields.bgc_model.sync_bgc_model()),
    Job("ocean-colour-satellite-daily-bake", DAY, lambda: s.fields.ocean_colour.sync_ocean_colour()),
    Job("currents-history-backfill", DAY, lambda: s._currents_backfill_task(force=True)),
    Job("seabed-startup-bake", DAY, lambda: s.fields.habitat.sync_seabed()),
    Job("cascade-startup-bake", DAY, lambda: s.arctic.sync_cascade()),
    Job("woa-startup-bake", DAY, lambda: s.fields.climatology.sync_woa()),
    Job("oxygen-startup-bake", DAY, lambda: s.fields.climatology.sync_oxygen_deox()),
    Job("carbon-startup-bake", DAY, lambda: s.fields.carbon.sync_glodap_carbon()),
    Job("acidification-startup-bake", DAY, lambda: s.fields.carbon.sync_acidification()),
    Job("socat-startup-bake", DAY, lambda: s.fields.carbon.sync_socat_co2()),
    Job("bathymetry-grid-startup-bake", DAY, lambda: asyncio.to_thread(s.bake_bathymetry_grid)),
    Job("coral-exposure-startup-bake", DAY, lambda: s.fields.carbon.sync_coral_exposure()),
    Job("chi-startup-bake", DAY, lambda: s.fields.habitat.sync_chi_impact()),
    Job("woa-anomaly-backfill", DAY, _woa_backfill),
    Job("monitoring-density-refresh", 12 * HOUR, lambda: s.refresh_monitoring_density()),
    Job("argo-history-floor", 6 * HOUR,
        _paused_aware("argo-recent-history", lambda: s.sensors.sync_argo_recent_history(), "argo_history_floor"), True),
    Job("argo-history-backfill", 4 * HOUR,
        _paused_aware("argo-backfill", s._run_argo_history_backfill, "argo_history_backfill"), True),
    Job("contractor-auto-discovery", DAY, lambda: s.auto_discover_contractors()),
    Job("slow-sources-daily-tick", DAY, _slow_sources),
    Job("noise-risk-count-startup-log", DAY, s._log_noise_risk_count_on_startup),
    Job("offshore-tile-prebake", DAY, _land_overlay_tiles),
    Job("worms-taxonomy-sync", WEEK,
        _paused_aware("worms", lambda: s.biodiversity.sync_worms_taxa(), "worms"), True),
    Job("sio-bic-catalogue-sync", WEEK, lambda: s.biodiversity.sync_sio_bic()),
    Job("oceansites-history-weekly-sync", WEEK, lambda: s.oceansites_history.sync_oceansites_history()),
    Job("acoustic-stations-weekly-sync", WEEK, lambda: s.acoustic.sync_acoustic_stations()),
    Job("acoustic-soundscape-weekly-sync", WEEK, lambda: s.acoustic.sync_acoustic_soundscape()),
    Job("offshore-activities-weekly-sync", WEEK, _offshore_activities),
    Job("offshore-pipelines-sync", WEEK,
        _paused_aware("offshore-pipelines", lambda: s.pipelines.sync_pipelines(), "pipelines"), True),
    Job("weekly-sync-chain", WEEK, lambda: s._sync_all_sources(), True),
    Job("pangaea-water-monthly-sync", MONTH, _pangaea_water, True),
]
BY_NAME: dict[str, Job] = {j.name: j for j in JOBS}

# Work that has to stay resident: it watches or cleans up every few minutes, so a container
# per run would be all start-up. The force-sync listener is absent: the manager replaces it.
HOUSEKEEPING = ("usage-rollup", "leak-detection", "log-retention", "query-watchdog", "running-syncs-reaper")
NOT_JOBS = {*HOUSEKEEPING, "sync-request-listener", "memory-peak-sampler", "startup-data-check"}


# ── When is a job due ────────────────────────────────────────────────────────

def is_due(job: Job, last_start: datetime | None, cut_short: bool, now: datetime) -> bool:
    """Pure decision. `last_start` is the newest request for this job, if any."""
    if last_start is None:
        return True
    if cut_short and now - last_start >= RETRY_AFTER_CUT:
        return True
    if job.at is None:
        return now - last_start >= job.every
    tz = ZoneInfo("Europe/Warsaw")
    slot = datetime.combine(now.astimezone(tz).date(), job.at, tzinfo=tz)
    if slot > now:
        slot = datetime.combine(slot.date() - timedelta(days=1), job.at, tzinfo=tz)
    return last_start < slot


async def enqueue_due(conn) -> list[str]:
    """Queue every due job that has no unfinished request. Returns the queued names."""
    rows = await conn.fetch(
        "SELECT DISTINCT ON (source) source, requested_at, finished_at, error, now() AS now "
        "FROM sync_requests WHERE source = ANY($1::text[]) ORDER BY source, requested_at DESC, id DESC",
        [PREFIX + j.name for j in JOBS])
    now = await conn.fetchval("SELECT now()")
    last = {r["source"]: r for r in rows}
    queued = []
    for job in JOBS:
        r = last.get(PREFIX + job.name)
        if r is not None and r["finished_at"] is None:
            continue
        if is_due(job, r["requested_at"] if r else None, bool(r) and r["error"] == "cancelled", now):
            await conn.execute("INSERT INTO sync_requests (source, requested_by) VALUES ($1, 'schedule')",
                               PREFIX + job.name)
            queued.append(job.name)
    return queued
