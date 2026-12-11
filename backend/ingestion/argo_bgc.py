# SPDX-License-Identifier: AGPL-3.0-or-later
# Based on Abyssal Claims — © 2026 Michal Mazurowski — https://something-rare.com

"""BGC-Argo import of the variables beside DOXY (stage 2a): Sprof -> argo_bgc_profiles, resumable.

Runs ONLY inside the argo-doxy worker's process (or the operator backfill, argo_bgc_backfill.py), under advisory
lock 4242001. ⛔ Never imported by the API process. ⛔ Writes only argo_bgc_* tables: an oxygen row, the oxygen
RULES_VERSION and the oxygen outcome never depend on this module (every BGC failure is caught and counted here).

Two ways a float is read:
1. Piggy-back: while the oxygen loader has a float's Sprof on disk, `on_sprof` reads the BGC variables from the
   same file (no second download) when the float is due for BGC.
2. Own pass (`run_pass`): after the oxygen import, or alone from the backfill command, the remaining due floats
   are downloaded one by one inside what is left of the run budget. A run that runs out of budget stops between
   floats; the next run resumes from argo_bgc_floats (never-read floats first).
Deletion follows the oxygen policy: a profile that left the index stays. Only a (profile, variable) row whose
profile is still in the Sprof and no longer carries the variable is deleted, and a float losing more than
max(DELETE_FLOAT_MIN, DELETE_FLOAT_FRAC) of its stored rows at once keeps them (held, counted in the cursor)."""
from __future__ import annotations

import asyncio
import collections
import contextlib
import gzip
import io
import logging
import pathlib
import time

import asyncpg

from ingestion import argo_bgc_ddl as ddl
from ingestion.argo_bgc_rules import BGC_RULES_VERSION, PROFILE_COLUMNS, SOURCE, FloatPlan, build_bgc_rows, \
    plan_bgc_floats
from ingestion.argo_bgc_sprof import open_bgc_sprof
from ingestion.argo_doxy_rules import ARGO_EPOCH, FLOAT_FAILURE_STREAK
from sync_log import log_sync, log_sync_skipped

log = logging.getLogger("argo_bgc")
DELETE_FLOAT_MIN = 5
DELETE_FLOAT_FRAC = 0.10
_CONNECTION_ERRORS = (asyncpg.PostgresConnectionError, asyncpg.InterfaceError)

_ACTIVE: "BgcRun | None" = None             # set only while a worker run is in progress (see active())


class BgcRun:
    """One worker run's BGC state: the cached index, the plan, counters."""

    def __init__(self, clock=time.monotonic):
        self.clock = clock
        self.started = clock()
        self.index_gz: bytes | None = None
        self.plan: dict[tuple[str, str], FloatPlan] | None = None
        self.stats: collections.Counter = collections.Counter()
        self.failed: dict[str, str] = {}

    def caching_fetch_index(self, fetch_index):
        """Wrap the oxygen loader's index download so the same bytes also feed the BGC plan (one download)."""
        def fetch() -> bytes:
            self.index_gz = fetch_index()
            return self.index_gz
        return fetch

    async def ensure_plan(self, conn) -> dict:
        if self.plan is None:
            if self.index_gz is None:
                raise RuntimeError("no index")
            done = {(r["dac"], r["wmo"]): (r["rules_version"], r["sprof_date_update"])
                    for r in await conn.fetch(ddl.CURSOR_SQL)}
            gz = self.index_gz
            plans = await asyncio.to_thread(_plan_from_gz, gz, done)
            self.plan = {(p.dac, p.wmo): p for p in plans}
            self.stats["floats_due"] = len(self.plan)
        return self.plan


def _plan_from_gz(gz: bytes, done: dict) -> list[FloatPlan]:
    with gzip.open(io.BytesIO(gz), "rt", encoding="utf-8", errors="replace") as f:
        return plan_bgc_floats((ln for ln in f if not ln.startswith("#")), done)


@contextlib.contextmanager
def active(run: BgcRun):
    """Make `run` the one the oxygen loader's on_sprof hook feeds; always cleared afterwards."""
    global _ACTIVE
    _ACTIVE = run
    try:
        yield run
    finally:
        _ACTIVE = None


def _parse(path: pathlib.Path, plan: FloatPlan):
    """-> (rows to upsert as tuples, {profile_key} read from the file, Sprof DATE_UPDATE). Reads one profile at a time."""
    built: dict[tuple[str, str], tuple] = {}
    seen: set[str] = set()
    with open_bgc_sprof(path, want=plan.rows) as (upd, units, profiles):
        for raw in profiles:
            row = plan.rows[(raw["cycle"], raw["descending"])]
            seen.add(row.key)
            for rec in build_bgc_rows(raw, row, upd, units):
                # a (cycle, direction) occurring twice in one file: the copy with more good levels wins
                k = (rec["profile_key"], rec["variable"])
                old = built.get(k)
                if old is None or rec["n_good"] > old[PROFILE_COLUMNS.index("n_good")]:
                    built[k] = tuple(rec[c] for c in PROFILE_COLUMNS)
    return list(built.values()), seen, upd


async def _write_float(conn, plan: FloatPlan, path: pathlib.Path) -> tuple[int, int, int]:
    """Parse one Sprof on disk and write its BGC rows + cursor in ONE transaction -> (written, deleted, held)."""
    rows, seen, upd = await asyncio.to_thread(_parse, path, plan)
    new = {(r[0], r[1]) for r in rows}
    stamp = plan.index_update if upd is not None and upd >= plan.index_update else (upd or ARGO_EPOCH)
    async with conn.transaction():
        stored = {(r["profile_key"], r["variable"])
                  for r in await conn.fetch(ddl.FLOAT_ROWS_SQL, plan.dac, plan.wmo)}
        # emptied = stored rows of profiles READ from this file that no longer carry the variable
        gone = [kv for kv in stored if kv[0] in seen and kv not in new]
        held = 0
        if gone and len(gone) > max(DELETE_FLOAT_MIN, DELETE_FLOAT_FRAC * len(stored)):
            held, gone = len(gone), []
        if gone:
            await conn.execute(ddl.DELETE_PAIRS_SQL, [k for k, _ in gone], [v for _, v in gone])
        if rows:
            await conn.executemany(ddl.UPSERT_SQL, rows)
        await conn.execute(ddl.UPSERT_CURSOR_SQL, plan.dac, plan.wmo, BGC_RULES_VERSION, stamp,
                           len(stored - set(gone)) + len(new - stored), held)
    return len(rows), len(gone), held


async def on_sprof(conn, path: pathlib.Path, dac: str, wmo: str) -> None:
    """Oxygen-loader hook: read the BGC variables from a Sprof the oxygen import already downloaded.
    No-op outside a worker run or for a float that is not due. ⛔ Never raises: oxygen must not fail because of BGC."""
    run = _ACTIVE
    if run is None:
        return
    try:
        plans = await run.ensure_plan(conn)
        plan = plans.get((dac, wmo))
        if plan is None:
            return
        w, d, h = await _write_float(conn, plan, path)
        plans.pop((dac, wmo), None)
        run.stats["floats_read_with_oxygen"] += 1
        run.stats["written"] += w
        run.stats["deleted"] += d
        run.stats["deletions_held"] += h
    except Exception as e:                                # the float stays due; the own pass or next run retries it
        run.failed[f"{dac}/{wmo}"] = f"{type(e).__name__}: {str(e)[:160]}"
        log.warning("argo-bgc: float %s/%s (with oxygen) failed: %s", dac, wmo, run.failed[f"{dac}/{wmo}"])


async def run_pass(run: BgcRun, *, fetch_sprof, scratch: pathlib.Path, budget_s: float, disk_used,
                   disk_stop: float, is_network_failure, fetch_index=None) -> dict:
    """Download and read the floats still due, until done or `budget_s` (counted from run.started) is spent.
    Records the outcome in sync_log under SOURCE. Never raises."""
    try:
        return await _run_pass(run, fetch_sprof, scratch, budget_s, disk_used, disk_stop, is_network_failure,
                               fetch_index)
    except Exception as e:
        log.exception("argo-bgc: pass failed")
        with contextlib.suppress(Exception):
            await log_sync_skipped(SOURCE, f"error: {type(e).__name__}: {str(e)[:200]}")
        return {"outcome": "error", "error": f"{type(e).__name__}: {e}", **run.stats}


async def _run_pass(run, fetch_sprof, scratch, budget_s, disk_used, disk_stop, is_network_failure, fetch_index):
    import db
    if run.index_gz is None:
        if fetch_index is None:
            await log_sync_skipped(SOURCE, "index failed: the oxygen import read no index, will retry next run")
            return {"outcome": "index failed", **run.stats}
        try:
            run.index_gz = await asyncio.to_thread(fetch_index)
        except Exception as e:
            await log_sync_skipped(SOURCE, f"index failed: {type(e).__name__}, will retry on the next run")
            return {"outcome": "index failed", **run.stats}
    stop, streak = None, 0
    async with db.pool.acquire() as conn:
        plan = await run.ensure_plan(conn)
        todo = list(plan.values())                        # the planner's order: never-read floats first
        for n, fp in enumerate(todo):
            if run.clock() - run.started > budget_s:
                stop = "partial"
                break
            if n % 50 == 0 and disk_used() > disk_stop:
                stop = "disk"
                break
            path = scratch / f"bgc_{fp.dac}_{fp.wmo}_Sprof.nc"
            try:
                await asyncio.to_thread(fetch_sprof, fp.dac, fp.wmo, path)
                w, d, h = await _write_float(conn, fp, path)
                run.stats["floats_read_own"] += 1
                run.stats["written"] += w
                run.stats["deleted"] += d
                run.stats["deletions_held"] += h
                plan.pop((fp.dac, fp.wmo), None)
                streak = 0
            except _CONNECTION_ERRORS:
                raise
            except Exception as e:                        # one float never sinks the pass; it stays due
                if conn.is_closed():
                    raise
                run.failed[f"{fp.dac}/{fp.wmo}"] = f"{type(e).__name__}: {str(e)[:160]}"
                log.warning("argo-bgc: float %s/%s failed: %s", fp.dac, fp.wmo, run.failed[f"{fp.dac}/{fp.wmo}"])
                streak = streak + 1 if is_network_failure(e) else 0
                if streak >= FLOAT_FAILURE_STREAK:
                    stop = "unreachable"
                    break
            finally:
                path.unlink(missing_ok=True)
        total = await conn.fetchval(ddl.COUNT_SQL)
    pending = len(plan)
    out = {"outcome": stop or ("updated" if not run.failed else "updated with failures"), "pending": pending,
           "stored": total, "failed_floats": dict(list(run.failed.items())[:20]), **run.stats}
    if stop in ("disk", "unreachable"):
        await log_sync_skipped(SOURCE, f"{stop}: {pending} floats pending, will resume on the next run")
    elif run.stats["written"] or run.stats["deleted"]:
        await log_sync(SOURCE, run.stats["written"], total)
    elif stop == "partial":
        await log_sync_skipped(SOURCE, f"budget spent before any write: {pending} floats pending")
    else:
        await log_sync_skipped(SOURCE, f"nothing due ({pending} pending, {len(run.failed)} failed)")
    return out

