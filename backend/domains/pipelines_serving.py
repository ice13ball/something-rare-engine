# SPDX-License-Identifier: AGPL-3.0-or-later
"""Offshore pipelines serving: raster tiles and a by-point lookup. MAP-ONLY by design.

Pipelines are critical infrastructure (owner decision 2026-12-02): both routes are
internal-only (the BFF), hidden from the OpenAPI schema, and there is no export.
by-point returns attributes only, never the line geometry.
"""
from __future__ import annotations

import asyncio
import logging
import math
import os

import db
from api_access.internal_only import require_internal
from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import Response

from disk_cache import empty_dir

log = logging.getLogger(__name__)
router = APIRouter()

_RASTER_DIR = os.path.join(os.getenv("RASTER_TILE_CACHE_DIR", "/var/cache/abyssal-tiles-raster"),
                           "offshore-pipelines")
_HEADERS = {"Cache-Control": "public, max-age=86400"}
_TOL_PX = 6
_MAX_Z = 12

# source -> (licence, source_url); URLs from docs/ops/2026-12-02-pipelines-sources.md
SOURCE_INFO = {
    "nsta": ("NSTA User Agreement (non-commercial)", "https://www.nstauthority.co.uk/site-tools/terms-and-conditions/"),
    "sodir": ("NLOD", "https://factpages.sodir.no/"),
    "boem": ("US Government work", "https://www.data.boem.gov/Mapping/Files/ppl_arcs_meta.html"),
    "emodnet": ("CC BY 4.0", "https://emodnet.ec.europa.eu/en/human-activities"),
}

_BY_POINT_SQL = """
SELECT id, source, source_id, source_ref, feature_type, name, operator, medium, country,
       from_loc, to_loc, status_raw, status_class, diameter_raw, diameter_unit, length_m,
       year_raw, source_updated
  FROM offshore_pipelines
 WHERE geom && ST_MakeEnvelope($1::float8 - $4::float8, $2::float8 - $5::float8,
                       $1::float8 + $4::float8, $2::float8 + $5::float8, 4326)
   AND status_class <> 'removed' AND feature_type = 'PIPELINE'
   AND ST_DWithin(geom::geography, ST_SetSRID(ST_MakePoint($1::float8, $2::float8), 4326)::geography, $3::float8)
 ORDER BY ST_Distance(geom::geography, ST_SetSRID(ST_MakePoint($1::float8, $2::float8), 4326)::geography)
 LIMIT 1
"""


def raster_path(z: int, x: int, y: int) -> str:
    return f"{_RASTER_DIR}/{z}/{x}/{y}.png"


def clear_raster_cache() -> None:
    empty_dir(_RASTER_DIR)


def tolerance_m(lat: float, z: int) -> float:
    """~6 output pixels (512 px tiles) at zoom min(z, 12), in metres at this latitude."""
    zz = min(max(z, 0), _MAX_Z)
    return _TOL_PX * 40075016.686 * math.cos(math.radians(lat)) / (512 * 2 ** zz)


@router.get("/v1/map/offshore-pipelines/raster/{z}/{x}/{y}.png", dependencies=[Depends(require_internal)])
async def pipelines_raster(z: int, x: int, y: int):
    if not (0 <= z <= _MAX_Z) or not (0 <= x < 2 ** z) or not (0 <= y < 2 ** z):
        raise HTTPException(status_code=404, detail="Not Found")
    from raster_tiles import EMPTY_PNG
    path = raster_path(z, x, y)
    try:
        if os.path.exists(path) and os.path.getsize(path) > 0:
            with open(path, "rb") as f:
                return Response(content=f.read(), media_type="image/png", headers=_HEADERS)
    except Exception:
        pass
    import pipelines_raster as pr
    assert db.pool is not None
    ok = True
    try:
        async with db.pool.acquire() as conn:
            rows = await pr.fetch_rows(conn, z, x, y)
        png = await asyncio.to_thread(pr.draw_tile, z, x, y, rows) or EMPTY_PNG
    except Exception as e:
        log.warning("pipelines raster render failed %s/%s/%s: %s", z, x, y, e)
        png, ok = EMPTY_PNG, False
    if ok:  # a failed render must not poison the cache
        try:
            os.makedirs(os.path.dirname(path), exist_ok=True)
            tmp = f"{path}.{os.getpid()}.tmp"
            with open(tmp, "wb") as f:
                f.write(png)
            os.replace(tmp, path)
        except Exception as e:
            log.warning("pipelines raster cache write failed: %s", e)
    return Response(content=png, media_type="image/png", headers=_HEADERS)


@router.get("/v1/map/offshore-pipelines/by-point", dependencies=[Depends(require_internal)])
async def pipelines_by_point(lat: float = Query(..., ge=-90, le=90),
                             lon: float = Query(..., ge=-180, le=180),
                             z: int = Query(..., ge=0, le=24)):
    tol = tolerance_m(lat, z)
    dlat = tol / 111000.0
    dlon = min(tol / (111000.0 * max(math.cos(math.radians(lat)), 0.01)), 180.0)
    assert db.pool is not None
    async with db.pool.acquire() as conn:
        row = await conn.fetchrow(_BY_POINT_SQL, lon, lat, tol, dlon, dlat)
    if not row:
        raise HTTPException(status_code=404, detail="no pipeline at point")
    d = dict(row)
    if d["source_updated"] is not None:
        d["source_updated"] = d["source_updated"].isoformat()
    d["licence"], d["source_url"] = SOURCE_INFO.get(d["source"], (None, None))
    return d
