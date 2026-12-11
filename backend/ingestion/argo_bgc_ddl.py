# SPDX-License-Identifier: AGPL-3.0-or-later
# Based on Abyssal Claims — © 2026 Michal Mazurowski — https://something-rare.com

"""BGC-Argo (variables beside DOXY) storage DDL and write statements — a LEAF module (imports only the rules).

Two tables, created by the BGC pass itself (CREATE IF NOT EXISTS, owner abyssal_user, the worker's role):
- argo_bgc_profiles: one row per (profile, variable), the same thin shape as argo_doxy_profiles (<= 150 levels,
  real[] values, smallint[] flags, 8 window values `at_depth` for the map). Values are in the unit the file declared
  (`units`, read from the netCDF attribute), never converted.
- argo_bgc_floats: the resume cursor, one row per float read (rules version + the Sprof stamp it was read at).
⛔ No foreign key to argo_doxy_profiles and no write to any argo_doxy_* table: the oxygen rows, their
RULES_VERSION and their behaviour are independent of this family.
Wired into schema/ensure_schema (appended last, snapshot-tested) since stage 2a; the tile tables are in argo_bgc_tile_ddl."""
from __future__ import annotations

from ingestion.argo_bgc_rules import PROFILE_COLUMNS
from ingestion.argo_doxy_rules import DISPLAY_DEPTHS, MAX_STORED_LEVELS

_N = len(DISPLAY_DEPTHS)

PROFILES_DDL = [f"""
CREATE TABLE IF NOT EXISTS argo_bgc_profiles (
  profile_key text NOT NULL CHECK (profile_key ~ '^[a-z]+_[0-9]{{4,8}}_[0-9]{{3,4}}D?$'),
  variable text NOT NULL,
  dac text NOT NULL,
  platform_number text NOT NULL,
  cycle_number integer NOT NULL,
  direction char(1) NOT NULL CHECK (direction IN ('A','D')),
  gdac_file text NOT NULL,
  gdac_date_update timestamptz NOT NULL,
  profile_time timestamptz,
  juld_qc smallint,
  year smallint,
  lat double precision CHECK (lat BETWEEN -90 AND 90),
  lon double precision CHECK (lon BETWEEN -180 AND 180),
  position_qc smallint,
  mode char(1) NOT NULL,
  units text,
  pres_source text NOT NULL CHECK (pres_source IN ('adjusted','raw','mixed')),
  n_levels_source integer NOT NULL,
  n_good integer NOT NULL,
  n_levels smallint NOT NULL CHECK (n_levels BETWEEN 1 AND {MAX_STORED_LEVELS}),
  pres_dbar real[] NOT NULL,
  depth_m real[] NOT NULL,
  adj real[] NOT NULL,
  adj_qc smallint[] NOT NULL,
  raw real[] NOT NULL,
  raw_qc smallint[] NOT NULL,
  at_depth real[] NOT NULL CHECK (cardinality(at_depth) = {_N}),
  at_depth_m real[] NOT NULL CHECK (cardinality(at_depth_m) = {_N}),
  drawable boolean NOT NULL,
  rules_version smallint NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT argo_bgc_profiles_pkey PRIMARY KEY (profile_key, variable)
)""",
    "CREATE INDEX IF NOT EXISTS argo_bgc_profiles_float_idx ON argo_bgc_profiles (dac, platform_number)",
    # the map's read: one variable, drawable rows only (stage 2b builds tiles/cells from this)
    "CREATE INDEX IF NOT EXISTS argo_bgc_profiles_drawn_idx ON argo_bgc_profiles (variable, year) WHERE drawable",
    "ALTER TABLE argo_bgc_profiles OWNER TO abyssal_user",
]

FLOATS_DDL = ["""
CREATE TABLE IF NOT EXISTS argo_bgc_floats (
  dac text NOT NULL,
  wmo text NOT NULL,
  rules_version smallint NOT NULL,
  sprof_date_update timestamptz NOT NULL,
  n_rows integer NOT NULL,
  n_deleted_held integer NOT NULL DEFAULT 0,
  read_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT argo_bgc_floats_pkey PRIMARY KEY (dac, wmo)
)""", "ALTER TABLE argo_bgc_floats OWNER TO abyssal_user"]

_COLS = ", ".join(PROFILE_COLUMNS)
_VALS = ", ".join(f"${i + 1}" for i in range(len(PROFILE_COLUMNS)))
_SET = ", ".join(f"{c} = EXCLUDED.{c}" for c in PROFILE_COLUMNS if c not in ("profile_key", "variable"))
UPSERT_SQL = (f"INSERT INTO argo_bgc_profiles ({_COLS}) VALUES ({_VALS}) "
              f"ON CONFLICT (profile_key, variable) DO UPDATE SET {_SET}, updated_at = now()")
# Stored (key, variable) pairs of one float, for the emptied-row judgement
FLOAT_ROWS_SQL = "SELECT profile_key, variable FROM argo_bgc_profiles WHERE dac = $1 AND platform_number = $2"
DELETE_PAIRS_SQL = ("DELETE FROM argo_bgc_profiles p USING unnest($1::text[], $2::text[]) AS d(k, v) "
                    "WHERE p.profile_key = d.k AND p.variable = d.v")
CURSOR_SQL = "SELECT dac, wmo, rules_version, sprof_date_update FROM argo_bgc_floats"
UPSERT_CURSOR_SQL = ("INSERT INTO argo_bgc_floats (dac, wmo, rules_version, sprof_date_update, n_rows, n_deleted_held) "
                     "VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT (dac, wmo) DO UPDATE SET "
                     "rules_version = EXCLUDED.rules_version, sprof_date_update = EXCLUDED.sprof_date_update, "
                     "n_rows = EXCLUDED.n_rows, n_deleted_held = EXCLUDED.n_deleted_held, read_at = now()")
COUNT_SQL = "SELECT count(*) FROM argo_bgc_profiles"


async def ensure_argo_bgc(conn) -> None:
    for sql in PROFILES_DDL + FLOATS_DDL:
        await conn.execute(sql)
