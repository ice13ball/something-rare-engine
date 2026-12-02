# SPDX-License-Identifier: AGPL-3.0-or-later
# Based on Abyssal Claims — © 2026 Michal Mazurowski — https://something-rare.com

"""Schema DDL — offshore_pipelines (four sources: NSTA, Sodir, BOEM/BSEE, EMODnet).

Units rule: a unit is part of a column name only where the source declares it
(NSTA DIAMETERMM and LENGTH_M, EMODnet size_in and length_m, Sodir "Dimension [inch]").
Everything else is stored as sent, in `*_raw`, with the unit beside it or NULL.
"""
from __future__ import annotations

PIPELINES_DDL = """
CREATE TABLE IF NOT EXISTS offshore_pipelines (
  id serial PRIMARY KEY,
  source text NOT NULL CHECK (source IN ('nsta', 'sodir', 'boem', 'emodnet')),
  source_id text NOT NULL,  -- NSTA FEATURE_ID, Sodir pplNpdidPipeline, BOEM SEGMENT_NUM, EMODnet WFS feature id
  source_ref text,  -- EMODnet: the layer's own id, which is NOT unique (2,957 distinct in 3,490, 534 null). Other sources: null
  feature_type text,  -- NSTA INF_TYPE, PIPELINE for the other sources
  name text,
  operator text,
  medium text,  -- as sent: fluid, product code or medium
  country text,
  from_loc text,
  to_loc text,
  status_raw text,  -- verbatim from the source
  status_class text NOT NULL DEFAULT 'unknown' CHECK (status_class IN ('active', 'inactive', 'abandoned', 'removed', 'planned', 'unknown')),
  diameter_raw text,  -- as sent
  diameter_unit text,  -- mm (NSTA), inch (Sodir, EMODnet), null where the source declares none (BOEM)
  length_m double precision,  -- only where the source declares metres (NSTA, EMODnet)
  year_raw text,  -- as sent (EMODnet) or the year of NSTA START_DATE
  source_updated date,
  geom geometry(MultiLineString, 4326) NOT NULL,
  synced_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT offshore_pipelines_source_key UNIQUE (source, source_id)
)"""


async def ensure_offshore_pipelines(conn) -> None:
    """offshore_pipelines, empty until the first sync (domains.pipelines)."""
    await conn.execute(PIPELINES_DDL)
    await conn.execute("ALTER TABLE offshore_pipelines OWNER TO abyssal_user")
    await conn.execute("CREATE INDEX IF NOT EXISTS offshore_pipelines_geom_gix ON offshore_pipelines USING GIST (geom)")
