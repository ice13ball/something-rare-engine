# SPDX-License-Identifier: AGPL-3.0-or-later
# Based on Abyssal Claims — © 2026 Michal Mazurowski — https://something-rare.com

"""Endpoints of the layer `greenland-bed`. The data is a file installed by hand
(`python -m ingestion.greenland_bed <tif>`), so there is no sync and nothing to purge."""

from __future__ import annotations

import asyncio

from auth import get_api_key
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import JSONResponse, Response
from services import greenland_bed

router = APIRouter()
_CACHE = {"Cache-Control": "public, max-age=86400"}
_NOT_INSTALLED = "Greenland bed file is not installed on this server"


@router.get("/v1/greenland-bed/meta", tags=["Ocean fields"], dependencies=[Depends(get_api_key)])
async def greenland_bed_meta():
    """Colour scale, required notice, accuracy and sources."""
    return JSONResponse(greenland_bed.build_meta(), headers=_CACHE)


@router.get("/v1/greenland-bed/raster/{z}/{x}/{y}.png", tags=["Ocean fields"], dependencies=[Depends(get_api_key)])
async def greenland_bed_raster(z: int, x: int, y: int):
    """Web-mercator PNG tile of the modelled bed elevation. 204 = no grounded ice in the tile."""
    if not (0 <= z <= 8 and 0 <= x < 2 ** z and 0 <= y < 2 ** z):
        raise HTTPException(400, "tile out of range (z 0-8)")
    try:
        png = await asyncio.to_thread(greenland_bed.render_tile, z, x, y)
    except FileNotFoundError:
        raise HTTPException(503, _NOT_INSTALLED)
    if png is None:
        return Response(status_code=204, headers=_CACHE)
    return Response(png, media_type="image/png", headers=_CACHE)


@router.get("/v1/greenland-bed/point", tags=["Ocean fields"], dependencies=[Depends(get_api_key)])
async def greenland_bed_point(lat: float, lon: float):
    """Values of the 750 m cell at a point. `covered: false` = no grounded ice here, not zero."""
    if not (-90 <= lat <= 90 and -180 <= lon <= 180):
        raise HTTPException(400, "lat/lon out of range")
    try:
        cell = await asyncio.to_thread(greenland_bed.sample, lat, lon)
    except FileNotFoundError:
        raise HTTPException(503, _NOT_INSTALLED)
    return JSONResponse({"lat": lat, "lon": lon, "covered": cell is not None, "cell": cell}, headers=_CACHE)
