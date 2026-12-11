# SPDX-License-Identifier: AGPL-3.0-or-later
# Based on Abyssal Claims — © 2026 Michal Mazurowski — https://something-rare.com

"""BGC-Argo (non-oxygen) map tiles, builder side (stage 2b): rebuild argo_bgc_tile_points + argo_bgc_cells for ALL
variables from the drawable rows of argo_bgc_profiles as `_new` copies, check them and swap them in with a new
argo_bgc_tile_source.tile_version. The BGC twin of ingestion/argo_doxy_tiles.py, same shape.

A LEAF: imports the rules, the DDL modules and wod_casts_rules (numpy) only.
⛔ Never services.*, schema, domains or fastapi (tests/test_argo_doxy_worker_db.py checks the worker's imports).
⛔ argo_bgc_profiles is only READ; no argo_doxy_* table is touched. Every check runs before the swap: a mismatch
leaves the live tiles and the version as they are and no `_new` table behind.
⛔ Only `drawable` rows are tiled: a raw or non-drawable value is never drawn. A depth without a good value stays NULL
(no property in the tile), never 0.
Besides the tiles the build measures what /meta reports: units (from the files), counts, per-depth counts and the
p1 / p50 / p99 of every display depth per variable, stored in argo_bgc_tile_source.stats."""
from __future__ import annotations

import asyncio
import json
import logging
import math

import asyncpg
import numpy as np

from ingestion import argo_doxy_rules as A
from ingestion import wod_casts_rules as W
from ingestion.argo_bgc_rules import VARIABLES
from ingestion.argo_bgc_tile_ddl import (CELLS, POINTS, SOURCE_TABLE, TILE_POINT_COLUMNS, cells_ddl, cells_index_names,
                                         tile_points_ddl, tile_points_index_ddl, tile_points_index_names)

log = logging.getLogger("argo_bgc_tiles")
POINTS_NEW, CELLS_NEW = POINTS + "_new", CELLS + "_new"
COPY_CHUNK = 50_000
LOCK_BACKOFF = (10, 30, 60)          # four swap attempts at a 3 s lock_timeout
_N = len(A.DISPLAY_DEPTHS)
STAMP_KEY = "_stamp"      # in argo_bgc_tile_source.stats: what the live profiles looked like at the build (see stamp_sql)
STAMP_SQL = ("SELECT count(*) FILTER (WHERE drawable)::text || ':' || coalesce(max(updated_at)::text, '') "
             "FROM argo_bgc_profiles")
_DRAWABLE_SQL = "SELECT profile_key, variable, year, lat, lon, at_depth FROM argo_bgc_profiles WHERE drawable"

if A.LOD_LEVELS != tuple(sorted({W.lod_level(z) for z in range(A.POINT_MIN_ZOOM)})):
    raise RuntimeError("argo_doxy_rules.LOD_LEVELS disagrees with wod_casts_rules.lod_level below POINT_MIN_ZOOM")


class NothingToDraw(RuntimeError):
    """argo_bgc_profiles holds no drawable row (before the first BGC pass, or after a purge): nothing is built."""


class TileBuildMismatch(RuntimeError):
    """A count disagrees (a variable, a level, a depth, or the live table moved under the build): nothing is swapped."""


def tile_point_records(rows) -> list[tuple]:
    """(profile_key, variable, year, key, x, y, d) per drawable row, in TILE_POINT_COLUMNS order. Values stay floats
    in the unit of the file; a non-finite value becomes NULL."""
    if not rows:
        return []
    lon = np.fromiter((r["lon"] for r in rows), dtype=np.float64, count=len(rows))
    lat = np.fromiter((r["lat"] for r in rows), dtype=np.float64, count=len(rows))
    x, y = W.to_3857(lon, lat)
    keys = W.morton_key(x, y)
    out = []
    for r, k, xi, yi in zip(rows, keys.tolist(), x.tolist(), y.tolist()):
        d = [None if v is None or not math.isfinite(v) else float(v) for v in r["at_depth"]]
        out.append((r["profile_key"], r["variable"], r["year"], k, xi, yi, d))
    return out


def cells_build_sql() -> list[str]:
    """Finest level from the points, every coarser level from the next finer one (4 Morton bits per level step)."""
    top = A.LOD_LEVELS[-1]
    shift = 2 * (W.GRID_BITS - W.level_bits(top))
    s_pts = ", ".join(f"sum(p.d[{i}])::float8" for i in range(1, _N + 1))
    c_pts = ", ".join(f"nullif(count(p.d[{i}]), 0)::int" for i in range(1, _N + 1))
    s_cells = ", ".join(f"sum(w.s[{i}])" for i in range(1, _N + 1))
    c_cells = ", ".join(f"sum(w.c[{i}])::int" for i in range(1, _N + 1))
    out = [f"""INSERT INTO {CELLS_NEW} (variable, level, cell, year, n, rep, sx, sy, s, c)
      SELECT p.variable, {top}, (p.key >> {shift})::int, p.year, count(*)::int, max(p.profile_key),
             sum(p.x::float8), sum(p.y::float8), ARRAY[{s_pts}]::float8[], ARRAY[{c_pts}]::int[]
      FROM {POINTS_NEW} p GROUP BY 1, 3, 4"""]
    for lv in reversed(A.LOD_LEVELS[:-1]):
        out.append(f"""INSERT INTO {CELLS_NEW} (variable, level, cell, year, n, rep, sx, sy, s, c)
          SELECT w.variable, {lv}, (w.cell >> 4)::int, w.year, sum(w.n)::int, max(w.rep), sum(w.sx), sum(w.sy),
                 ARRAY[{s_cells}]::float8[], ARRAY[{c_cells}]::int[]
          FROM {CELLS_NEW} w WHERE w.level = {lv + 1} GROUP BY 1, 3, 4""")
    return out


async def _check(conn, n: int) -> None:
    """Every count the swap relies on, per variable; TileBuildMismatch on the first that disagrees."""
    live = {r["variable"]: r["n"] for r in await conn.fetch(
        "SELECT variable, count(*)::bigint AS n FROM argo_bgc_profiles WHERE drawable GROUP BY variable")}
    tab = {r["variable"]: r["n"] for r in await conn.fetch(
        f"SELECT variable, count(*)::bigint AS n FROM {POINTS_NEW} GROUP BY variable")}
    if not n == sum(live.values()) == sum(tab.values()) or live != tab:
        raise TileBuildMismatch(f"read {n} drawable rows, the live table holds {live}, {POINTS_NEW} {tab}")
    if set(live) - set(VARIABLES):
        raise TileBuildMismatch(f"unknown variables {sorted(set(live) - set(VARIABLES))}")
    per_level = {(r["variable"], r["level"]): r["n"] for r in await conn.fetch(
        f"SELECT variable, level, sum(n)::bigint AS n FROM {CELLS_NEW} GROUP BY 1, 2")}
    if {lv for _, lv in per_level} - set(A.LOD_LEVELS):
        raise TileBuildMismatch("unexpected LOD levels")
    for var, cnt in live.items():
        for lv in A.LOD_LEVELS:
            if per_level.get((var, lv), 0) != cnt:
                raise TileBuildMismatch(f"{var} LOD level {lv} represents {per_level.get((var, lv), 0)}, not {cnt}")
    cols = ", ".join(f"count(d[{i}])::bigint" for i in range(1, _N + 1))
    sums = ", ".join(f"coalesce(sum(c[{i}]), 0)::bigint" for i in range(1, _N + 1))
    for var in live:
        want = list(await conn.fetchrow(f"SELECT {cols} FROM {POINTS_NEW} WHERE variable = $1", var))
        for lv in A.LOD_LEVELS:
            got = list(await conn.fetchrow(f"SELECT {sums} FROM {CELLS_NEW} WHERE variable = $1 AND level = $2", var, lv))
            if got != want:
                raise TileBuildMismatch(f"{var} LOD level {lv} per-depth counts {got} != values {want}")


async def _stats(conn) -> dict:
    """Per variable: units as the files declared them (never typed here), counts, per-depth counts and p1 / p50 / p99
    per display depth of the drawn values. Read inside the build's snapshot."""
    out: dict = {}
    for r in await conn.fetch(
            """SELECT variable, count(*)::int AS n_rows, count(*) FILTER (WHERE drawable)::int AS n_drawable,
                      mode() WITHIN GROUP (ORDER BY units) FILTER (WHERE drawable) AS units,
                      min(year) FILTER (WHERE drawable)::int AS year_min, max(year) FILTER (WHERE drawable)::int AS year_max
               FROM argo_bgc_profiles GROUP BY variable"""):
        out[r["variable"]] = {"units": r["units"], "n_rows": r["n_rows"], "n_drawable": r["n_drawable"],
                              "year_min": r["year_min"], "year_max": r["year_max"]}
    pct = ", ".join(f"percentile_cont(ARRAY[0.01, 0.5, 0.99]) WITHIN GROUP (ORDER BY d[{i}])" for i in range(1, _N + 1))
    cnt = ", ".join(f"count(d[{i}])::int" for i in range(1, _N + 1))
    for r in await conn.fetch(f"SELECT variable, ARRAY[{cnt}] AS cnt, {pct} FROM {POINTS_NEW} GROUP BY variable"):
        vals = [r[i] for i in range(2, 2 + _N)]
        st = out.setdefault(r["variable"], {})
        st["depth_counts"] = {str(d): c for d, c in zip(A.DISPLAY_DEPTHS, r["cnt"])}
        st["range_p1_p50_p99"] = {str(d): ([float(f"{x:.6g}") for x in v] if v is not None else None)
                                  for d, v in zip(A.DISPLAY_DEPTHS, vals)}
    return out


async def _build(conn) -> tuple[int, dict, str]:
    """One REPEATABLE READ transaction: the read, the COPY, the checks and the stats see one snapshot; a failure rolls
    the `_new` tables back with it."""
    async with conn.transaction(isolation="repeatable_read"):
        await conn.execute("SET LOCAL statement_timeout = 0")
        await conn.execute("SET LOCAL maintenance_work_mem = '256MB'")
        await conn.execute(f"DROP TABLE IF EXISTS {POINTS_NEW}, {CELLS_NEW}")
        for sql in tile_points_ddl(POINTS_NEW) + cells_ddl(CELLS_NEW):
            await conn.execute(sql)
        n = 0
        cur = await conn.cursor(_DRAWABLE_SQL)
        while True:
            rows = await cur.fetch(COPY_CHUNK)
            if not rows:
                break
            recs = tile_point_records(rows)
            await conn.copy_records_to_table(POINTS_NEW, records=recs, columns=TILE_POINT_COLUMNS)
            n += len(recs)
        if n == 0:
            raise NothingToDraw("argo_bgc_profiles holds no drawable row")
        for sql in tile_points_index_ddl(POINTS_NEW) + cells_build_sql():
            await conn.execute(sql)
        await _check(conn, n)
        stats = await _stats(conn)
        await conn.execute(f"ANALYZE {POINTS_NEW}")
        await conn.execute(f"ANALYZE {CELLS_NEW}")
        stamp = await conn.fetchval(STAMP_SQL)
    return n, stats, stamp


async def _swap(conn, n: int, stats: dict, stamp: str) -> str:
    for attempt in range(len(LOCK_BACKOFF) + 1):
        try:
            async with conn.transaction():
                await conn.execute("SET LOCAL lock_timeout = '3s'")
                # Locks first, THEN the count (a BGC write that commits after an earlier count would be overwritten).
                # The profiles in SHARE mode (readers go on, writers wait) BEFORE the tile tables, as a purge takes them.
                await conn.execute("LOCK TABLE argo_bgc_profiles IN SHARE MODE")
                await conn.execute(f"LOCK TABLE {POINTS}, {CELLS} IN ACCESS EXCLUSIVE MODE")
                now_n = await conn.fetchval("SELECT count(*) FROM argo_bgc_profiles WHERE drawable")
                if now_n != n:      # a BGC pass or a purge committed between the build and the swap
                    raise TileBuildMismatch(f"drawable rows moved {n} -> {now_n} during the build")
                await conn.execute(f"DROP TABLE {POINTS}, {CELLS}")
                await conn.execute(f"ALTER TABLE {POINTS_NEW} RENAME TO {POINTS}")
                await conn.execute(f"ALTER TABLE {CELLS_NEW} RENAME TO {CELLS}")
                for old, new in (list(zip(tile_points_index_names(POINTS_NEW), tile_points_index_names(POINTS)))
                                 + list(zip(cells_index_names(CELLS_NEW), cells_index_names(CELLS)))):
                    await conn.execute(f'ALTER INDEX "{old}" RENAME TO "{new}"')
                for chk in await conn.fetch("SELECT conname FROM pg_constraint WHERE conrelid = $1::regclass "
                                            "AND contype = 'c'", POINTS):
                    await conn.execute(f'ALTER TABLE {POINTS} RENAME CONSTRAINT "{chk["conname"]}" TO "{POINTS}_d_check"')
                version = await conn.fetchval(
                    f"""INSERT INTO {SOURCE_TABLE} (id, tile_version, tile_built_at, n_points, stats)
                        VALUES (1, to_char(clock_timestamp() AT TIME ZONE 'UTC', 'YYYYMMDDHH24MISS') || '-' ||
                                   left(md5($1), 6), clock_timestamp(), $2, $3::jsonb)
                        ON CONFLICT (id) DO UPDATE SET tile_version = EXCLUDED.tile_version,
                          tile_built_at = EXCLUDED.tile_built_at, n_points = EXCLUDED.n_points, stats = EXCLUDED.stats
                        RETURNING tile_version""", stamp, n, json.dumps({**stats, STAMP_KEY: stamp}, allow_nan=False))
                return version
        except asyncpg.exceptions.LockNotAvailableError:
            if attempt == len(LOCK_BACKOFF):
                raise
            await asyncio.sleep(LOCK_BACKOFF[attempt])
    raise AssertionError("unreachable")


async def rebuild_tiles(conn) -> dict:
    """Build, check, swap. Raises NothingToDraw / TileBuildMismatch / a DB error with the live tiles untouched."""
    n, stats, stamp = await _build(conn)
    try:
        version = await _swap(conn, n, stats, stamp)
    except BaseException:
        try:
            await conn.execute(f"DROP TABLE IF EXISTS {POINTS_NEW}, {CELLS_NEW}")   # live tables intact; free the space
        except Exception:
            log.warning("argo-bgc-tiles: could not drop the unswapped _new tables", exc_info=True)
        raise
    return {"version": version, "n_points": n,
            "per_variable": {v: s.get("n_drawable") for v, s in stats.items()}}
