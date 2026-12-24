# SPDX-License-Identifier: AGPL-3.0-or-later
# Based on Abyssal Claims — © 2026 Michal Mazurowski — https://something-rare.com

"""Install a bed GeoTIFF: `python -m ingestion.ice_bed <greenland-bed|antarctica-bed> <tif> <sha256>`.

Refuses a file whose checksum or band list is not the expected one, copies it beside the
target, builds overviews in a sidecar (without them a zoom-0 tile of Antarctica takes 8 s),
swaps both in with os.replace, then writes the sync_log row the admin panel reads.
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
from services import antarctica_bed, greenland_bed
from sync_log import log_sync


BEDS = {b.slug: b for b in (greenland_bed.BED, antarctica_bed.BED)}


def build_overviews(path: pathlib.Path) -> pathlib.Path:
    """`<path>.ovr`; the GeoTIFF itself stays byte-identical, so its checksum can still be compared."""
    import rasterio
    from rasterio.enums import Resampling

    with rasterio.Env(TIFF_USE_OVR=True, COMPRESS_OVERVIEW="DEFLATE"), rasterio.open(path, "r+") as src:
        src.build_overviews([2, 4, 8, 16], Resampling.average)
    return path.with_name(path.name + ".ovr")


async def main(slug: str, path: str, sha256: str) -> None:
    bed = BEDS[slug]
    src = pathlib.Path(path)
    with src.open("rb") as f:
        got = hashlib.file_digest(f, "sha256").hexdigest()
    if got != sha256:
        raise SystemExit(f"refused: sha256 is {got}")
    with bed.open_source(src) as ds:
        n = int((ds.read(1) != -9999).sum())
    target = bed.tif_path
    target.parent.mkdir(parents=True, exist_ok=True)
    tmp = target.with_suffix(".tmp")
    shutil.copyfile(src, tmp)
    os.chmod(tmp, 0o644)
    ovr = build_overviews(tmp)
    os.chmod(ovr, 0o644)
    os.replace(ovr, target.with_name(target.name + ".ovr"))
    os.replace(tmp, target)
    db.pool = await asyncpg.create_pool(os.environ["DATABASE_URL"], min_size=1, max_size=1)  # sync_log reads db.pool
    try:
        await log_sync(bed.slug, n, n)
    finally:
        await db.pool.close()
    print(f"installed {target}: {n} cells")


if __name__ == "__main__":
    if len(sys.argv) != 4 or sys.argv[1] not in BEDS:
        raise SystemExit(__doc__)
    asyncio.run(main(*sys.argv[1:]))
