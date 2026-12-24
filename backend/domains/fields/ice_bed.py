# SPDX-License-Identifier: AGPL-3.0-or-later
# Based on Abyssal Claims — © 2026 Michal Mazurowski — https://something-rare.com

"""Endpoints of the layers `greenland-bed` and `antarctica-bed`. The data are files installed by hand
(`python -m ingestion.ice_bed <layer> <tif> <sha256>`), so there is no sync and nothing to purge."""

from __future__ import annotations

import asyncio

from auth import get_api_key
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import JSONResponse, Response
from services import antarctica_bed, greenland_bed
from services.ice_bed import IceBed

router = APIRouter(tags=["Ocean fields"], dependencies=[Depends(get_api_key)])
_CACHE = {"Cache-Control": "public, max-age=86400"}


def _add_routes(bed: IceBed) -> None:
    name = bed.slug.replace("-", "_")          # route names give the OpenAPI summary and operationId
    not_installed = f"{bed.title} file is not installed on this server"
    cell_size = "750 m" if bed.grid_m == 750 else f"{bed.grid_m // 1000} km"

    @router.get(f"/v1/{bed.slug}/meta", name=f"{name}_meta",
                description="Colour scale, required notice, accuracy and sources.")
    async def meta():
        return JSONResponse(bed.build_meta(), headers=_CACHE)

    @router.get(f"/v1/{bed.slug}/raster/{{z}}/{{x}}/{{y}}.png", name=f"{name}_raster",
                description="Web-mercator PNG tile of the modelled bed elevation. 204 = no grounded ice in the tile.")
    async def raster(z: int, x: int, y: int):
        if not (0 <= z <= 8 and 0 <= x < 2 ** z and 0 <= y < 2 ** z):
            raise HTTPException(400, "tile out of range (z 0-8)")
        try:
            png = await asyncio.to_thread(bed.render_tile, z, x, y)
        except FileNotFoundError:
            raise HTTPException(503, not_installed)
        if png is None:
            return Response(status_code=204, headers=_CACHE)
        return Response(png, media_type="image/png", headers=_CACHE)

    @router.get(f"/v1/{bed.slug}/point", name=f"{name}_point",
                description=f"Values of the {cell_size} cell at a point. `covered: false` = no grounded ice here, not zero.")
    async def point(lat: float, lon: float):
        if not (-90 <= lat <= 90 and -180 <= lon <= 180):
            raise HTTPException(400, "lat/lon out of range")
        try:
            cell = await asyncio.to_thread(bed.sample, lat, lon)
        except FileNotFoundError:
            raise HTTPException(503, not_installed)
        return JSONResponse({"lat": lat, "lon": lon, "covered": cell is not None, "cell": cell}, headers=_CACHE)


for _bed in (greenland_bed.BED, antarctica_bed.BED):
    _add_routes(_bed)
