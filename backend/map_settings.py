# SPDX-License-Identifier: AGPL-3.0-or-later
# Based on Abyssal Claims — © 2026 Michal Mazurowski — https://something-rare.com

"""Site-wide basemap settings the operator sets in the admin panel (Michał 18.12.2026).

Today one value: `shade`, the strength of the seafloor relief shading, 0–1 in steps of 0.05,
default 0.6. The contract with the basemap (style `floor-shade-{lang}`, MapLibre global state
`shade`) is `abyssal-basemap/docs/cieniowanie-regulowane.md`. The site reads the value with
GET /v1/map/settings; at the default it keeps today's style, so the default costs no extra bytes.

One row per key, value as JSONB, so the next switch (the "uncertain shore" sign) is a new key and
a new validator, not a new table.
"""
from __future__ import annotations

import json
import time

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import Response
from pydantic import BaseModel

import audit
import db as _db
from routers.admin_api import require_super_admin

DEFAULTS: dict[str, float] = {"shade": 0.6}

MAP_SETTINGS_DDL = """
CREATE TABLE IF NOT EXISTS map_settings (
    key        TEXT PRIMARY KEY,
    value      JSONB NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_by TEXT
);
ALTER TABLE map_settings OWNER TO abyssal_user;
"""


async def ensure_map_settings_schema() -> None:
    async with _db.pool.acquire() as conn:
        await conn.execute(MAP_SETTINGS_DDL)


def validate_shade(value: object) -> float:
    """0–1 in steps of 0.05 (the slider's grid); anything else is refused, never clamped."""
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        raise ValueError("shade must be a number")
    v = float(value)
    if not 0.0 <= v <= 1.0:
        raise ValueError("shade must be between 0 and 1")
    steps = round(v / 0.05)
    if abs(steps * 0.05 - v) > 1e-9:
        raise ValueError("shade must be a multiple of 0.05")
    return round(steps * 0.05, 2)


async def read_settings() -> dict[str, float]:
    """Stored values over the defaults. A stored value that no longer validates falls back to
    the default, so a bad row cannot break the map for every visitor."""
    out = dict(DEFAULTS)
    async with _db.pool.acquire() as conn:
        rows = await conn.fetch("SELECT key, value FROM map_settings")
    for r in rows:
        if r["key"] == "shade":
            try:
                out["shade"] = validate_shade(json.loads(r["value"]))
            except ValueError:
                pass
    return out


_cache: tuple[float, bytes] | None = None
_CACHE_S = 30.0

public_router = APIRouter()


@public_router.get("/v1/map/settings")
async def get_map_settings():
    """Public — the basemap settings the map applies at start. 30 s cache."""
    global _cache
    if _cache and time.monotonic() - _cache[0] < _CACHE_S:
        return Response(_cache[1], media_type="application/json")
    data = json.dumps(await read_settings()).encode()
    _cache = (time.monotonic(), data)
    return Response(data, media_type="application/json")


admin_router = APIRouter(prefix="/admin/api", dependencies=[Depends(require_super_admin)])


class _SettingsBody(BaseModel):
    shade: float


@admin_router.get("/map-settings")
async def admin_get_map_settings():
    return {**await read_settings(), "defaults": DEFAULTS}


@admin_router.put("/map-settings")
async def admin_put_map_settings(body: _SettingsBody, admin=Depends(require_super_admin)):
    global _cache
    try:
        shade = validate_shade(body.shade)
    except ValueError as e:
        raise HTTPException(422, str(e))
    actor = admin["username"]
    async with _db.pool.acquire() as conn:
        old = await conn.fetchval("SELECT value FROM map_settings WHERE key = 'shade'")
        await conn.execute(
            "INSERT INTO map_settings (key, value, updated_at, updated_by) VALUES ('shade', $1, now(), $2) "
            "ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now(), "
            "updated_by = EXCLUDED.updated_by",
            json.dumps(shade), actor)
        await audit.write_audit(conn, actor, "map_setting", "shade",
                                {"old": json.loads(old) if old else None, "new": shade})
    _cache = None
    return await read_settings()
