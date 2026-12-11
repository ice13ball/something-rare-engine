# SPDX-License-Identifier: AGPL-3.0-or-later
# Based on Abyssal Claims — © 2026 Michal Mazurowski — https://something-rare.com

"""BGC-Argo (non-oxygen) map tiles, API side (stage 2b): the tile SQL. The BGC twin of services/argo_tiles.py, one
variable per tile. No FastAPI here (the route is domains/argo_bgc_points.py).

Below POINT_MIN_ZOOM a tile is drawn from argo_bgc_cells (LOD level z // 2): one feature per cell, at the centroid of
its profiles — n (profiles), k (a real profile of the cell), a / b (first / last year), d0..d7 (MEAN value at the 8
display depths, in the units the files declared, not converted). From POINT_MIN_ZOOM one feature per profile from
argo_bgc_tile_points — k (profile key), a (year), d0..d7. A depth without a value has NO property (ST_AsMVT drops
NULLs): the client draws it grey, never as zero (light variables end near 300 m).
No disk cache: the tables are small (one variable, a few 100k rows at most), the route renders under the shared render
semaphore, and a tile requested with the live `v` is immutable for the browser and the CDN."""
from __future__ import annotations

import asyncpg

from ingestion import argo_doxy_rules as A
from ingestion import wod_casts_rules as W
from services import plankton_tiles as pt

VERSION_RE = pt.VERSION_RE
TILE_STATEMENT_TIMEOUT = pt.TILE_STATEMENT_TIMEOUT    # read at call time (a verification may override it)
ALL_YEARS = (0, 9999)
MVT_EXTENT, MVT_BUFFER = pt.MVT_EXTENT, pt.MVT_BUFFER
_N = len(A.DISPLAY_DEPTHS)


def valid_tile(z: int, x: int, y: int) -> bool:
    return 0 <= z <= A.TILE_MAX_ZOOM and 0 <= x < (1 << z) and 0 <= y < (1 << z)


_VERSION = "(SELECT tile_version FROM argo_bgc_tile_source WHERE id = 1) AS version"
_MEANS = ", ".join(f"(sum(r.s[{i + 1}]) / nullif(sum(r.c[{i + 1}]), 0))::real AS d{i}" for i in range(_N))
_CELL_D = ", ".join(f"g.d{i}" for i in range(_N))
_POINT_D = ", ".join(f"p.d[{i + 1}] AS d{i}" for i in range(_N))

# $1 variable, $2 level, $3/$4 first / last+1 cell of the tile, $5/$6 years, $7/$8/$9 z/x/y
LOD_SQL = f"""
WITH r AS (SELECT * FROM argo_bgc_cells WHERE variable = $1::text AND level = $2::smallint
                                          AND cell >= $3::int AND cell < $4::int AND year BETWEEN $5::int AND $6::int),
     g AS (SELECT sum(r.n)::int AS n, max(r.rep) AS k, min(r.year)::int AS a, max(r.year)::int AS b,
                  sum(r.sx) / sum(r.n) AS mx, sum(r.sy) / sum(r.n) AS my, {_MEANS}
           FROM r GROUP BY r.cell)
SELECT {_VERSION}, (SELECT ST_AsMVT(m, 'argo_bgc', {MVT_EXTENT}, 'geom') FROM (
  SELECT g.n, g.k, g.a, g.b, {_CELL_D},
         ST_AsMVTGeom(ST_SetSRID(ST_MakePoint(g.mx, g.my), 3857), ST_TileEnvelope($7::int, $8::int, $9::int),
                      {MVT_EXTENT}, {MVT_BUFFER}, true) AS geom
  FROM g) m) AS mvt"""

# $1 variable, $2/$3 first / last+1 key of the tile, $4/$5 years, $6/$7/$8 z/x/y
POINTS_SQL = f"""
SELECT {_VERSION}, (SELECT ST_AsMVT(m, 'argo_bgc', {MVT_EXTENT}, 'geom') FROM (
  SELECT p.profile_key AS k, p.year::int AS a, {_POINT_D},
         ST_AsMVTGeom(ST_SetSRID(ST_MakePoint(p.x, p.y), 3857), ST_TileEnvelope($6::int, $7::int, $8::int),
                      {MVT_EXTENT}, {MVT_BUFFER}, true) AS geom
  FROM argo_bgc_tile_points p
  WHERE p.variable = $1::text AND p.key >= $2::bigint AND p.key < $3::bigint
    AND p.year BETWEEN $4::int AND $5::int) m) AS mvt"""


def _clean(version: str | None) -> str | None:
    return version if version and VERSION_RE.fullmatch(version) else None


async def render(conn, variable: str, z: int, x: int, y: int, years: tuple[int, int] | None,
                 timeout: str | None = None) -> tuple[str | None, bytes]:
    """(version, MVT bytes) from ONE statement, so the bytes and the version come from one snapshot even if a swap
    commits in between. Past the timeout asyncpg.QueryCanceledError propagates. The caller validated the variable
    (against VARIABLES) and the address."""
    y0, y1 = years or ALL_YEARS
    lo, hi = W.tile_key_range(z, x, y)
    if z >= A.POINT_MIN_ZOOM:
        sql, args = POINTS_SQL, (variable, lo, hi, y0, y1, z, x, y)
    else:
        lv = W.lod_level(z)
        s = 2 * (W.GRID_BITS - W.level_bits(lv))
        sql, args = LOD_SQL, (variable, lv, lo >> s, hi >> s, y0, y1, z, x, y)
    async with conn.transaction():
        await conn.execute(f"SET LOCAL statement_timeout = '{timeout or TILE_STATEMENT_TIMEOUT}'")
        row = await conn.fetchrow(sql, *args)
    return _clean(row["version"]), bytes(row["mvt"] or b"")


async def source_row(conn):
    """The argo_bgc_tile_source row (tile_version, tile_built_at, n_points, stats), or None when the table is missing."""
    try:
        async with conn.transaction():
            return await conn.fetchrow(
                "SELECT tile_version, tile_built_at, n_points, stats FROM argo_bgc_tile_source WHERE id = 1")
    except (asyncpg.UndefinedTableError, asyncpg.UndefinedColumnError):
        return None
