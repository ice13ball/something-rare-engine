# SPDX-License-Identifier: AGPL-3.0-or-later
# Based on Abyssal Claims — © 2026 Michal Mazurowski — https://something-rare.com

"""Operator command: one BGC-Argo backfill run (stage 2a first fill), repeated until `pending` is 0.

Runs the BGC pass alone (no oxygen work) under advisory lock 4242001 for at most RUN_BUDGET_S (3.5 h), then stops
between floats; the next run resumes from argo_bgc_floats. ⛔ Always exits 0 (a transient unit that fails alarms
the owner): the result, including "busy" / "low-memory" / "disk", is one JSON line in the journal.
Exact command and schedule: docs/ops/2026-10-06-argo-doxy-worker.md, section "BGC-Argo (stage 2a)"."""
from __future__ import annotations

import asyncio
import json
import logging
import os
import sys

import asyncpg
from dotenv import load_dotenv

import db
import log_redaction
from argo_doxy_worker import LOCK_KEY, MAX_DISK_USED, MIN_AVAIL_KIB, _disk_used_fraction, _mem_available_kib
from ingestion.argo_bgc_run import backfill

log = logging.getLogger("argo_bgc_backfill")


async def main() -> dict:
    load_dotenv()
    if _mem_available_kib() < MIN_AVAIL_KIB:
        return {"outcome": "low-memory"}
    if _disk_used_fraction() > MAX_DISK_USED:
        return {"outcome": "disk"}
    pool = await asyncpg.create_pool(os.environ["DATABASE_URL"], min_size=1, max_size=3)
    db.pool = pool
    try:
        async with pool.acquire() as lock_conn:
            if not await lock_conn.fetchval("SELECT pg_try_advisory_lock($1)", LOCK_KEY):
                return {"outcome": "busy", "note": "another heavy import holds lock 4242001; run again later"}
            try:
                return await backfill()
            finally:
                await lock_conn.execute("SELECT pg_advisory_unlock($1)", LOCK_KEY)
    finally:
        await pool.close()


if __name__ == "__main__":
    logging.basicConfig(level=os.getenv("LOG_LEVEL", "INFO"),
                        format="%(asctime)s %(levelname)s %(name)s: %(message)s")
    log_redaction.install()
    try:
        out = asyncio.run(main())
    except Exception as e:                              # recorded, never a failed unit
        log.exception("argo-bgc backfill failed")
        out = {"outcome": "error", "error": f"{type(e).__name__}: {str(e)[:300]}"}
    print(json.dumps(out, default=str), flush=True)
    sys.exit(0)
