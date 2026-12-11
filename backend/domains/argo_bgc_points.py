# SPDX-License-Identifier: AGPL-3.0-or-later
# Based on Abyssal Claims — © 2026 Michal Mazurowski — https://something-rare.com
"""BGC-Argo variables (CHLA, BBP700, NITRATE, pH, PAR, irradiance): the API half, stage 2b. Reads argo_bgc_profiles and
the tile tables built by ingestion/argo_bgc_tiles. Routes under /v1/argo-bgc/: tiles/{variable}/{z}/{x}/{y}.pbf,
profile/{key}, meta. Separate from domains/argo_bgc_values.py (the older ArgoVis route) and from the oxygen routes.
⛔ Units come from the files via the DB column, never typed here; no value is converted. Raw and non-drawable values
are never in a tile. ⛔ Missing and broken never share a path: unknown variable / key / tile -> 404; tiles not built or
database down -> 503 + Retry-After, never a 200 with an empty shell."""
from __future__ import annotations

import json
import logging
import math

import asyncpg
from fastapi import APIRouter, Depends, HTTPException, Response

import db
from auth import get_api_key
from domains.wod_casts import IMMUTABLE, NOT_BUILT, RENDER_SEM, SHORT, TOO_SLOW, parse_years, tile_response
from ingestion.argo_bgc_rules import SOURCE, VARIABLES
from ingestion.argo_doxy_rules import CITATIONS, DISPLAY_DEPTHS, KEY_RE, POINT_MIN_ZOOM, TILE_MAX_ZOOM, gdac_file_url
from services import argo_bgc_tiles as tiles

log = logging.getLogger(__name__)
router = APIRouter()
_RETRY_AFTER = {"Retry-After": "60"}


def _unavailable(what: str) -> HTTPException:
    return HTTPException(503, f"{what} temporarily unavailable", headers=_RETRY_AFTER)


def _num(x, nd: int = 7):
    """real[] -> a clean JSON number: float32 noise trimmed (7 significant digits), NaN/inf -> None."""
    if x is None:
        return None
    x = float(x)
    return float(f"{x:.{nd}g}") if math.isfinite(x) else None


def _iso(v):
    return v.isoformat() if v else None


def _check_variable(variable: str) -> None:
    if variable not in VARIABLES:
        raise HTTPException(404, "unknown BGC variable")


@router.get("/v1/argo-bgc/tiles/{variable}/{z}/{x}/{y}.pbf", dependencies=[Depends(get_api_key)])
async def argo_bgc_tile(variable: str, z: int, x: int, y: int, v: str | None = None,
                        y0: str | None = None, y1: str | None = None) -> Response:
    """BGC-Argo map tile of ONE variable (MVT layer `argo_bgc`), same pyramid as the oxygen tiles. Below zoom 5 one dot
    per grid cell (`n` profiles, `k` one real profile key, `a`/`b` first and last year, `d0`..`d7` the mean adjusted
    value at 0, 50, 100, 200, 500, 1000, 1500, 2000 m); from zoom 5 one dot per profile (`k`, `a`, `d0`..`d7`). Only
    delayed-mode / adjusted values with good QC are drawn; a depth without one has no property (light variables
    reach ~300 m only). Units: /v1/argo-bgc/meta. Immutable when `v` is the live `tile_version`.
    404 unknown variable or outside the pyramid, 400 bad years, 204 empty area, 503 + Retry-After otherwise.
    Example: GET /v1/argo-bgc/tiles/CHLA/2/1/1.pbf?v=20261211101500-ab12cd&y0=2015&y1=2019."""
    _check_variable(variable)
    years = parse_years(y0, y1)
    if not tiles.valid_tile(z, x, y):
        raise HTTPException(404, "tile outside the pyramid")
    if db.pool is None:
        raise HTTPException(503, "Database pool unavailable", headers=TOO_SLOW)
    try:
        async with RENDER_SEM:
            async with db.pool.acquire() as conn:
                version, data = await tiles.render(conn, variable, z, x, y, years)
    except asyncpg.QueryCanceledError:
        raise HTTPException(503, "argo bgc tile took too long, try again", headers=TOO_SLOW) from None
    except asyncpg.UndefinedTableError:
        raise HTTPException(503, "Argo BGC tiles are not built yet", headers=NOT_BUILT) from None
    except (OSError, asyncpg.PostgresError, asyncpg.InterfaceError):
        log.exception("argo-bgc tile")
        raise HTTPException(503, "database unavailable", headers=TOO_SLOW) from None
    if version is None:
        raise HTTPException(503, "Argo BGC tiles are not built yet", headers=NOT_BUILT)
    return tile_response(data, IMMUTABLE if v == version else SHORT)


@router.get("/v1/argo-bgc/profile/{profile_key}", dependencies=[Depends(get_api_key)])
async def argo_bgc_profile(profile_key: str) -> Response:
    """All stored BGC variables of one profile (`profile_key` as in the tile property `k`, e.g. aoml_5900001_012).
    Per variable: units (from the file), data mode, `drawable`, and the level arrays `pres_dbar`, `depth_m`, `adj`
    (adjusted value), `adj_qc`, `raw`, `raw_qc` (raw is shown here with its flag, never drawn on the map), plus
    `at_depth` (value at the display depths, null = no good value). Example shape:
    {"profile_key": ..., "lat": ..., "lon": ..., "variables": {"CHLA": {"units": "mg/m3", "mode": "D", "levels": {...}}}}."""
    if not KEY_RE.fullmatch(profile_key):
        raise HTTPException(404, "unknown profile")
    try:
        async with db.pool.acquire() as conn:
            rows = await conn.fetch("SELECT * FROM argo_bgc_profiles WHERE profile_key = $1", profile_key)
    except Exception:
        log.exception("argo-bgc profile")
        raise _unavailable("Argo BGC profile")
    if not rows:
        raise HTTPException(404, "unknown profile")
    r0 = rows[0]
    variables = {}
    for r in sorted(rows, key=lambda r: VARIABLES.index(r["variable"]) if r["variable"] in VARIABLES else 99):
        variables[r["variable"]] = {
            "units": r["units"], "mode": r["mode"], "drawable": r["drawable"], "n_good": r["n_good"],
            "n_levels": r["n_levels"], "n_levels_source": r["n_levels_source"], "pres_source": r["pres_source"],
            "levels": {"pres_dbar": [_num(x) for x in r["pres_dbar"]], "depth_m": [_num(x) for x in r["depth_m"]],
                       "adj": [_num(x) for x in r["adj"]], "adj_qc": list(r["adj_qc"]),
                       "raw": [_num(x) for x in r["raw"]], "raw_qc": list(r["raw_qc"])},
            "at_depth": {"depths_m": list(DISPLAY_DEPTHS), "values": [_num(x) for x in r["at_depth"]],
                         "actual_depth_m": [_num(x) for x in r["at_depth_m"]]},
        }
    body = json.dumps({
        "profile_key": profile_key, "dac": r0["dac"], "platform_number": r0["platform_number"],
        "cycle_number": r0["cycle_number"], "direction": r0["direction"], "lat": _num(r0["lat"]),
        "lon": _num(r0["lon"]), "position_qc": r0["position_qc"], "profile_time": _iso(r0["profile_time"]),
        "juld_qc": r0["juld_qc"], "year": r0["year"], "gdac_file": r0["gdac_file"],
        "gdac_file_url": gdac_file_url(r0["gdac_file"]) if r0["gdac_file"] else None,
        "variables": variables, "citations": list(CITATIONS), "licence": "CC BY 4.0",
    }, allow_nan=False)
    return Response(content=body, media_type="application/json", headers={"Cache-Control": "public, max-age=3600"})


@router.get("/v1/argo-bgc/meta", dependencies=[Depends(get_api_key)])
async def argo_bgc_meta() -> Response:
    """What is built: per variable the units (from the files), drawn / stored counts, years, counts per display depth
    and p1 / p50 / p99 per depth (colour-range hints measured on the drawn values), plus `tile_version` for the `v`
    parameter of the tile route. 503 + Retry-After while the tiles are not built."""
    try:
        async with db.pool.acquire() as conn:
            s = await tiles.source_row(conn)
    except Exception:
        log.exception("argo-bgc meta")
        raise _unavailable("Argo BGC meta")
    if s is None or not s["tile_version"]:
        raise HTTPException(503, "Argo BGC tiles are not built yet", headers=NOT_BUILT)
    stats = s["stats"]
    stats = json.loads(stats) if isinstance(stats, str) else (stats or {})
    body = json.dumps({
        "source": SOURCE, "licence": "CC BY 4.0", "citations": list(CITATIONS),
        "variables": [{"variable": v, **stats.get(v, {})} for v in VARIABLES if v in stats],
        "display_depths_m": list(DISPLAY_DEPTHS), "tile_version": s["tile_version"],
        "tile_built_at": _iso(s["tile_built_at"]), "n_points": s["n_points"],
        "point_min_zoom": POINT_MIN_ZOOM, "tile_max_zoom": TILE_MAX_ZOOM,
    }, allow_nan=False)
    return Response(content=body, media_type="application/json", headers={"Cache-Control": SHORT})
