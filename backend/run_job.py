# SPDX-License-Identifier: AGPL-3.0-or-later
# Based on Abyssal Claims — © 2026 Michal Mazurowski — https://something-rare.com

"""Run ONE sync and exit: the command of a sync container.

    python run_job.py              claim the oldest request from the queue and run it
    python run_job.py --list       print the jobs and their intervals
    python run_job.py --job NAME   run a job without touching the queue (operator use)

The container takes no argument from whoever starts it: what to run is read from
`sync_requests`. That is what lets the manager be allowed to start containers and
nothing else.

Exit codes: 0 done, 1 the sync failed, 2 bad arguments, 3 the queue was empty,
143 stopped (the request is closed as `cancelled`).
"""

from __future__ import annotations

import argparse
import asyncio
import logging
import os
import signal
import sys
import time

import asyncpg
from dotenv import load_dotenv

load_dotenv()

import db  # noqa: E402
import jobs  # noqa: E402
import log_redaction  # noqa: E402
import scheduling  # noqa: E402
import sync_queue  # noqa: E402

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log_redaction.install()
logging.getLogger("httpx").setLevel(logging.WARNING)
log = logging.getLogger("run_job")

# Several syncs start follow-up work and return (offshore tiles, IUCN categories, IndexNow).
# In a resident worker it simply continued; here the process would end under it.
FOLLOW_UP_LIMIT_S = 3600.0


async def _wait_for_follow_ups() -> None:
    deadline = time.monotonic() + FOLLOW_UP_LIMIT_S
    while others := asyncio.all_tasks() - {asyncio.current_task(), *_own_tasks}:
        left = deadline - time.monotonic()
        if left <= 0:
            log.error("follow-up work still running after %.0f s, abandoned: %s",
                      FOLLOW_UP_LIMIT_S, ", ".join(t.get_name() for t in others))
            return
        done, _ = await asyncio.wait(others, timeout=left)
        for t in done:
            if not t.cancelled() and t.exception() is not None:
                log.error("follow-up work failed", exc_info=t.exception())


_own_tasks: set[asyncio.Task] = set()


def _resolve(source: str):
    """(coroutine function, takes the lock itself) for a queued source, or None."""
    if source.startswith(jobs.PREFIX):
        job = jobs.BY_NAME.get(source[len(jobs.PREFIX):])
        return (job.run, job.locks_itself) if job else None
    from sync_sources import SYNC_SOURCES
    fn = SYNC_SOURCES.get(source)
    return (fn, False) if fn else None


async def _execute(source: str, fn, locks_itself: bool) -> str | None:
    """Run it. Returns the error text, or None."""
    started = time.monotonic()
    error = None
    try:
        if locks_itself:
            await fn()
        else:
            async with scheduling._held_sync_lock(source):
                await fn()
    except Exception as exc:
        error = log_redaction.redact(f"{type(exc).__name__}: {exc}")
        log.error("%s failed", source, exc_info=True)
    await _wait_for_follow_ups()
    log.info("%s: %s in %.0f s, peak memory %d MB", source, "FAILED" if error else "done",
             time.monotonic() - started, scheduling._current_rss_kb() // 1024)
    return error


async def _claim_and_run() -> int:
    conn = await asyncpg.connect(db.dsn)
    try:
        row = await sync_queue.claim_next(conn, sync_queue.process_identity("job"))
    finally:
        await conn.close()      # a sync can take hours; do not hold an idle connection for it
    if row is None:
        log.info("nothing queued")
        return 3
    source, target = row["source"], _resolve(row["source"])
    log.info("request %s: %s (by %s)", row["id"], source, row["requested_by"])
    error = f"unknown source {source!r}" if target is None else "cancelled"
    try:
        if target is not None:
            error = await _execute(source, *target)
    finally:                    # also on cancellation: an unfinished row blocks its job
        async with db.pool.acquire() as conn:
            await sync_queue.mark_finished(conn, row["id"], error)
    return 1 if error else 0


async def _main(job_name: str | None) -> int:
    dsn = os.environ["DATABASE_URL"]
    async with asyncpg.create_pool(dsn, min_size=1, max_size=4, max_inactive_connection_lifetime=300.0) as pool:
        db.pool, db.dsn = pool, dsn
        if job_name:
            job = jobs.BY_NAME[job_name]
            work = asyncio.create_task(_execute(jobs.PREFIX + job.name, job.run, job.locks_itself))
        else:
            work = asyncio.create_task(_claim_and_run())
        _own_tasks.update({asyncio.current_task(), work})
        for sig in (signal.SIGINT, signal.SIGTERM):
            asyncio.get_running_loop().add_signal_handler(sig, work.cancel)
        try:
            result = await work
        except asyncio.CancelledError:
            log.warning("stopped before the end")
            return 143
        return result if isinstance(result, int) else (1 if result else 0)


if __name__ == "__main__":
    p = argparse.ArgumentParser(description="Run one sync and exit")
    p.add_argument("--job", choices=sorted(jobs.BY_NAME), metavar="NAME")
    p.add_argument("--list", action="store_true")
    a = p.parse_args()
    if a.list:
        for j in jobs.JOBS:
            print(f"{j.name:40} every {j.every}" + (f" at {j.at:%H:%M} Europe/Warsaw" if j.at else ""))
        sys.exit(0)
    sys.exit(asyncio.run(_main(a.job)))
