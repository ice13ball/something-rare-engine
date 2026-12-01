# SPDX-License-Identifier: AGPL-3.0-or-later
# Based on Abyssal Claims — © 2026 Michal Mazurowski — https://something-rare.com

"""Source-contract lookup for /v1/analysis/correlate-plume.

The contractor name stored in plume_paths comes from an ST_Contains test of the
back-tracked origin point (plume_history._resolve_contractor). A contractor holds
several contract areas, often in different oceans, so the area to draw must be
the one that CONTAINS the origin, not the first row for that contractor name.
"""
import asyncpg


async def fetch_source_contract(pool: asyncpg.Pool, origin_lon: float,
                                origin_lat: float, contractor_name: str):
    """Return the mining_contracts row (isa_id, resource_type, geom_json) whose
    geometry contains the origin point, or None. Same ST_Contains as
    _resolve_contractor; contractor_name only narrows the match."""
    return await pool.fetchrow(
        """SELECT isa_id, resource_type, ST_AsGeoJSON(geom)::text AS geom_json
           FROM mining_contracts
           WHERE contractor_name = $1
             AND ST_Contains(geom::geometry, ST_SetSRID(ST_MakePoint($2, $3), 4326))
           LIMIT 1""",
        contractor_name, origin_lon, origin_lat,
    )
