# SPDX-License-Identifier: AGPL-3.0-or-later
# Based on Abyssal Claims — © 2026 Michal Mazurowski — https://something-rare.com

"""BGC-Argo map-tile DDL (stage 2b) — a LEAF module (imports only the rules), the BGC twin of the tile part of
argo_doxy_ddl.py. ONE build covers every variable: each table carries a `variable` column.

argo_bgc_tile_points and argo_bgc_cells are rebuilt by ingestion/argo_bgc_tiles.py as `<name>_new` and swapped in with
a new argo_bgc_tile_source.tile_version, so every name is derived from the table name. ensure_schema creates the empty
live tables and the source row, so the tile route answers 503 "not built", never a missing table.
Values are `real`, not whole numbers: CHLA 0.13 mg/m3 and BBP700 0.0008 m-1 would round to 0 or 1 as oxygen does.
No statement contains a semicolon or a -- comment: the DDL snapshot splits on ";"."""
from __future__ import annotations

from ingestion.argo_doxy_rules import DISPLAY_DEPTHS

_N = len(DISPLAY_DEPTHS)
POINTS, CELLS, SOURCE_TABLE = "argo_bgc_tile_points", "argo_bgc_cells", "argo_bgc_tile_source"
TILE_POINT_COLUMNS = ("profile_key", "variable", "year", "key", "x", "y", "d")


def tile_points_ddl(t: str) -> list[str]:
    """One row per drawable (profile, variable): key = wod_casts_rules.morton_key over EPSG:3857 x/y,
    d = the 8 display-depth values in the units of the variable, NULL element = no good adjusted value there."""
    return [f"""
CREATE TABLE IF NOT EXISTS {t} (
  profile_key text NOT NULL,
  variable text NOT NULL,
  year smallint NOT NULL,
  key bigint NOT NULL,
  x real NOT NULL,
  y real NOT NULL,
  d real[] NOT NULL CHECK (cardinality(d) = {_N})
)""", f"ALTER TABLE {t} OWNER TO abyssal_user"]


def tile_points_index_ddl(t: str) -> list[str]:
    return [f"CREATE INDEX IF NOT EXISTS {t}_key_idx ON {t} (variable, key)"]


def tile_points_index_names(t: str) -> list[str]:
    return [f"{t}_key_idx"]


def cells_ddl(t: str) -> list[str]:
    """Per (variable, LOD level, cell, year): n profiles, rep = max(profile_key), sums of EPSG:3857 x / y, per display
    depth the sum (s) and count (c) of the values, NULL when none."""
    return [f"""
CREATE TABLE IF NOT EXISTS {t} (
  variable text NOT NULL,
  level smallint NOT NULL,
  cell integer NOT NULL,
  year smallint NOT NULL,
  n integer NOT NULL,
  rep text NOT NULL,
  sx double precision NOT NULL,
  sy double precision NOT NULL,
  s double precision[] NOT NULL,
  c integer[] NOT NULL,
  CONSTRAINT {t}_pkey PRIMARY KEY (variable, level, cell, year)
)""", f"ALTER TABLE {t} OWNER TO abyssal_user"]


def cells_index_names(t: str) -> list[str]:
    return [f"{t}_pkey"]


# One row (id = 1): the live tile version and what the build measured (per variable: units from the files, counts,
# per-depth counts, p1 / p50 / p99 per depth) so /meta needs no scan of the profile table.
SOURCE_DDL = [f"""
CREATE TABLE IF NOT EXISTS {SOURCE_TABLE} (
  id smallint PRIMARY KEY CHECK (id = 1),
  tile_version text,
  tile_built_at timestamptz,
  n_points integer,
  stats jsonb
)""", f"INSERT INTO {SOURCE_TABLE} (id) VALUES (1) ON CONFLICT (id) DO NOTHING",
    f"ALTER TABLE {SOURCE_TABLE} OWNER TO abyssal_user"]


async def ensure_argo_bgc_tiles(conn) -> None:
    for sql in (SOURCE_DDL + tile_points_ddl(POINTS) + tile_points_index_ddl(POINTS) + cells_ddl(CELLS)):
        await conn.execute(sql)
