# SPDX-License-Identifier: AGPL-3.0-or-later
# Based on Abyssal Claims — © 2026 Michal Mazurowski — https://something-rare.com

"""Starts sync containers when there is work, and does nothing else.

Every few seconds it queues the jobs that are due, starts the `sync` container if the
queue is not empty, and starts the heavy imports by their own schedule. It cannot pass
arguments: `run_job.py` reads what to do from the queue.

It also closes requests whose container died without a word (memory limit, reboot),
because an unfinished request would block its job forever.

`ALIVE_FILE` is touched after each complete pass and read by the container health check;
the alarm for a dead manager is raised outside Docker (`containers-refresh.sh`).
"""

from __future__ import annotations

import asyncio
import http.client
import json
import logging
import os
import pathlib
import signal
import socket
from datetime import datetime, time, timedelta

import asyncpg
from dotenv import load_dotenv

load_dotenv()

import jobs  # noqa: E402
import log_redaction  # noqa: E402
from api_access.notify import notify_telegram  # noqa: E402

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log_redaction.install()
log = logging.getLogger("manager")

GATE = os.environ.get("GATE_SOCKET", "/run/gate/gate.sock")
PREFIX = os.environ.get("CONTAINER_PREFIX", "sr-")
ALIVE_FILE = pathlib.Path("/tmp/alive")
TICK_S = 5.0
SCHEDULE_EVERY_S = 60.0
HEAVY = "heavy:"
TRY_LATER, TRY_LATER_TEXT = 75, "put off"      # exit code of a worker that found the host busy

# Name of the container (after the prefix) and when it is due. Each worker decides for
# itself whether there is anything to import, so most runs end within seconds.
HEAVY_JOBS = [
    jobs.Job("obis", timedelta(days=7), None),
    jobs.Job("glodap", timedelta(days=1), None, at=time(5, 10)),
    jobs.Job("socat", timedelta(days=1), None, at=time(5, 25)),
    jobs.Job("argo-doxy", timedelta(days=1), None, at=time(5, 40)),
    jobs.Job("wod", timedelta(days=1), None, at=time(5, 55)),
    jobs.Job("plankton", timedelta(hours=6), None),
    jobs.Job("vme", timedelta(days=1), None),       # or at once when the panel asks for a bake
]


class _GateConnection(http.client.HTTPConnection):
    def connect(self) -> None:
        self.sock = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
        self.sock.settimeout(30)
        self.sock.connect(GATE)


def _gate(method: str, path: str) -> dict:
    conn = _GateConnection("gate")
    try:
        conn.request(method, path)
        r = conn.getresponse()
        body = json.loads(r.read())
        if r.status != 200:
            raise RuntimeError(f"gate {method} {path}: {r.status} {body}")
        return body
    finally:
        conn.close()


async def state(name: str) -> dict:
    return await asyncio.to_thread(_gate, "GET", f"/{PREFIX}{name}")


async def start(name: str) -> None:
    await asyncio.to_thread(_gate, "POST", f"/{PREFIX}{name}/start")
    log.info("started %s%s", PREFIX, name)


# ── The light queue ──────────────────────────────────────────────────────────

async def close_orphans(conn, exit_state: dict) -> None:
    """The sync container is not running: every request it claimed and left open is dead.
    A scheduled job comes back through the schedule; a forced one is queued again, once."""
    rows = await conn.fetch(
        "UPDATE sync_requests SET finished_at = now(), error = 'cancelled' "
        "WHERE finished_at IS NULL AND claimed_by LIKE 'job:%' RETURNING id, source, requested_by")
    for r in rows:
        why = "memory limit" if exit_state.get("OOMKilled") else f"exit code {exit_state.get('ExitCode')}"
        log.error("request %s (%s) died with its container: %s", r["id"], r["source"], why)
        if not r["source"].startswith(jobs.PREFIX) and not r["requested_by"].endswith("+retry"):
            await conn.execute("INSERT INTO sync_requests (source, requested_by) VALUES ($1, $2)",
                               r["source"], r["requested_by"] + "+retry")
        await notify_telegram(f"Sync {r['source']} was killed ({why}).", "something-rare syncs")


async def light_tick(conn) -> None:
    if not await conn.fetchval("SELECT EXISTS (SELECT 1 FROM sync_requests WHERE finished_at IS NULL)"):
        return
    s = await state("sync")
    if s["Running"]:
        return
    await close_orphans(conn, s)
    if await conn.fetchval("SELECT EXISTS (SELECT 1 FROM sync_requests WHERE claimed_at IS NULL)"):
        await start("sync")


# ── The heavy imports ────────────────────────────────────────────────────────

async def heavy_tick(conn, now: datetime) -> None:
    """Runs are kept in `sync_requests` as rows born claimed, so no worker picks them up
    and the last start survives a rebuilt container."""
    for job in HEAVY_JOBS:
        source = HEAVY + job.name
        last = await conn.fetchrow(
            "SELECT id, requested_at, finished_at, error FROM sync_requests "
            "WHERE source = $1 ORDER BY requested_at DESC, id DESC LIMIT 1", source)
        try:
            s = await state(job.name)
            if s["Running"]:
                continue
            if last and last["finished_at"] is None:
                later = s["ExitCode"] == TRY_LATER and not s["OOMKilled"]
                failed = not later and (s["OOMKilled"] or s["ExitCode"] != 0)
                error = "memory limit" if s["OOMKilled"] else f"exit code {s['ExitCode']}" if failed else None
                await conn.execute(
                    "UPDATE sync_requests SET finished_at = now(), error = $2 WHERE id = $1",
                    last["id"], TRY_LATER_TEXT if later else error)
                last = {**last, "error": TRY_LATER_TEXT if later else error}
                if failed:
                    log.error("%s failed: %s", source, s)
                    await notify_telegram(f"Import {job.name} failed (exit code {s['ExitCode']}, "
                                          f"memory limit hit: {s['OOMKilled']}).", "something-rare syncs")
            due = jobs.is_due(job, last["requested_at"] if last else None,
                              bool(last) and last["error"] == TRY_LATER_TEXT, now)
            if job.name == "vme" and not due:
                due = await conn.fetchval("SELECT force_requested FROM vme_bake_control WHERE id") \
                    and now - last["requested_at"] > timedelta(minutes=5)
            if due:
                await conn.execute("INSERT INTO sync_requests (source, requested_by, claimed_at, claimed_by) "
                                   "VALUES ($1, 'schedule', now(), 'manager')", source)
                await start(job.name)
        except Exception:
            log.exception("%s: tick failed", source)    # one broken container must not stop the others


async def main() -> None:
    stop = asyncio.Event()
    for sig in (signal.SIGINT, signal.SIGTERM):
        asyncio.get_running_loop().add_signal_handler(sig, stop.set)
    loop, last_schedule, conn = asyncio.get_running_loop(), float("-inf"), None
    log.info("manager: %d light jobs, %d heavy imports", len(jobs.JOBS), len(HEAVY_JOBS))
    while not stop.is_set():
        try:
            if conn is None or conn.is_closed():
                conn = await asyncpg.connect(os.environ["DATABASE_URL"], timeout=15, command_timeout=30)
            if loop.time() - last_schedule >= SCHEDULE_EVERY_S:
                queued = await jobs.enqueue_due(conn)
                if queued:
                    log.info("due: %s", ", ".join(queued))
                await heavy_tick(conn, await conn.fetchval("SELECT now()"))
                last_schedule = loop.time()
            await light_tick(conn)
            ALIVE_FILE.touch()
        except Exception:
            log.exception("tick failed")
        try:
            await asyncio.wait_for(stop.wait(), TICK_S)
        except asyncio.TimeoutError:
            pass
    if conn is not None:
        await conn.close()


if __name__ == "__main__":
    asyncio.run(main())
