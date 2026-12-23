# SPDX-License-Identifier: AGPL-3.0-or-later
# Based on Abyssal Claims — © 2026 Michal Mazurowski — https://something-rare.com

"""Install a new Greenland bed GeoTIFF: `python -m ingestion.greenland_bed <tif> <sha256>`.

Refuses a file whose checksum or band list is not the expected one, copies it beside the
target and swaps it in with os.replace, then writes the sync_log row the admin panel reads.
"""
from __future__ import annotations

import asyncio
import hashlib
import os
import pathlib
import shutil
import sys

import asyncpg
import db
from services import greenland_bed
from sync_log import log_sync


async def main(path: str, sha256: str) -> None:
    src = pathlib.Path(path)
    with src.open("rb") as f:
        got = hashlib.file_digest(f, "sha256").hexdigest()
    if got != sha256:
        raise SystemExit(f"refused: sha256 is {got}")
    with greenland_bed.open_source(src) as ds:
        n = int((ds.read(1) != -9999).sum())
    target = greenland_bed.TIF_PATH
    target.parent.mkdir(parents=True, exist_ok=True)
    tmp = target.with_suffix(".tmp")
    shutil.copyfile(src, tmp)
    os.chmod(tmp, 0o644)
    os.replace(tmp, target)
    db.pool = await asyncpg.create_pool(os.environ["DATABASE_URL"], min_size=1, max_size=1)  # sync_log reads db.pool
    try:
        await log_sync(greenland_bed.SYNC_SOURCE, n, n)
    finally:
        await db.pool.close()
    print(f"installed {target}: {n} cells")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        raise SystemExit(__doc__)
    asyncio.run(main(sys.argv[1], sys.argv[2]))
