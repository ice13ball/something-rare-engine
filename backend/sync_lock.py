# SPDX-License-Identifier: AGPL-3.0-or-later
# Based on Abyssal Claims — © 2026 Michal Mazurowski — https://something-rare.com

"""The cross-process half of `scheduling._held_sync_lock`.

`asyncio.Lock` serializes syncs inside one process. This Postgres advisory lock
extends the same "one sync at a time" to every process on the database.

It polls `pg_try_advisory_lock` instead of blocking in `pg_advisory_lock`, because
the query watchdog terminates statements that run for long and a queued waiter
would look exactly like one.

It has its own connection: the lock lives as long as the session, and a pooled
connection would be one of only four.

If the lock connection cannot be opened, the sync runs under the in-process lock
alone, which is how it behaved before this module existed.
"""

from __future__ import annotations

import asyncio
import logging
from contextlib import asynccontextmanager

import asyncpg

import db

log = logging.getLogger(__name__)

# Not 4242001: that one serializes the heavy out-of-process imports, which hold it
# for hours. Sharing it would stop the light syncs for as long.
LOCK_KEY = 4242020
POLL_SECONDS = 5.0


@asynccontextmanager
async def cross_process_lock(name: str):
    conn = None
    if db.dsn:
        try:
            conn = await asyncpg.connect(db.dsn, timeout=15)
        except Exception:
            log.warning("sync lock: no connection for %s, in-process lock only", name, exc_info=True)
    try:
        if conn is not None:
            waited = False
            while not await conn.fetchval("SELECT pg_try_advisory_lock($1)", LOCK_KEY):
                if not waited:
                    log.info("sync lock: %s waits for a sync in another process", name)
                    waited = True
                await asyncio.sleep(POLL_SECONDS)
        yield
    finally:
        if conn is not None:
            try:
                await conn.close(timeout=10)  # ends the session, which releases the lock
            except Exception:
                conn.terminate()
