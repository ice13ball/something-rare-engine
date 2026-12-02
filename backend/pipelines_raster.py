# SPDX-License-Identifier: AGPL-3.0-or-later
"""Offshore pipelines raster tiles: Pillow line drawing, pure of the database.

`draw_tile(z, x, y, rows)` takes rows of (GeoJSON text, status_class) and returns
PNG bytes or None when nothing was drawn. `fetch_rows` is the only SQL. Style:
one lime hue #A3E635 (cables are amber, OOI cables fuchsia) at full strength for active/planned/unknown,
dimmed and thinner for inactive/abandoned. Rendered at 1024, LANCZOS to 512.
"""
from __future__ import annotations

import io
import json
from typing import Iterable

import mercantile
from PIL import Image, ImageDraw

from raster_tiles import _SIZE, _merc_y, _tolerance_for_zoom

MAX_Z = 12
_BRIGHT = (163, 230, 53, 235)
_DIM = (163, 230, 53, 120)
_DIM_CLASSES = ("inactive", "abandoned")
_BUFFER_DEG_FACTOR = 6  # tile-edge buffer, in output pixels' worth of degrees

FETCH_SQL = """
SELECT ST_AsGeoJSON(
         CASE WHEN $5::float8 > 0 THEN ST_Simplify(geom, $5::float8) ELSE geom END
       )::text AS g, status_class
  FROM offshore_pipelines
 WHERE geom && ST_MakeEnvelope($1, $2, $3, $4, 4326)
   AND status_class <> 'removed' AND feature_type = 'PIPELINE'
 LIMIT 60000
"""


def line_width(z: int, dim: bool) -> int:
    """Width in 1024-px render pixels (2x the 512 output): ~1 px at z<=4, ~3 px at z12."""
    w = 1.0 + max(0, min(z, MAX_Z) - 4) * 0.25
    if dim:
        w = max(1.0, w * 0.6)
    return max(1, round(w * 2))


def tile_bbox(z: int, x: int, y: int) -> tuple[float, float, float, float]:
    """(west, south, east, north) of the tile plus a buffer so lines are not clipped at edges."""
    b = mercantile.bounds(mercantile.Tile(x, y, z))
    px = (b.east - b.west) / 512 * _BUFFER_DEG_FACTOR
    return b.west - px, max(b.south - px, -85.0511), b.east + px, min(b.north + px, 85.0511)


async def fetch_rows(conn, z: int, x: int, y: int) -> list[tuple[str, str]]:
    west, south, east, north = tile_bbox(z, x, y)
    recs = await conn.fetch(FETCH_SQL, west, south, east, north, _tolerance_for_zoom(z))
    return [(r["g"], r["status_class"]) for r in recs]


def _lines(geom: dict) -> Iterable[list]:
    t = geom.get("type")
    if t == "LineString":
        yield geom["coordinates"]
    elif t == "MultiLineString":
        yield from geom["coordinates"]


def draw_tile(z: int, x: int, y: int, rows: Iterable[tuple[str, str]]) -> bytes | None:
    b = mercantile.bounds(mercantile.Tile(x, y, z))
    west, east = b.west, b.east
    mn, ms = _merc_y(min(b.north, 85.0511)), _merc_y(max(b.south, -85.0511))
    img = Image.new("RGBA", (_SIZE, _SIZE), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    parsed = [(json.loads(g), cls) for g, cls in rows if g]
    drew = False
    for dim in (True, False):  # dim classes first so bright lines sit on top
        w = line_width(z, dim)
        colour = _DIM if dim else _BRIGHT
        for geom, cls in parsed:
            if (cls in _DIM_CLASSES) != dim:
                continue
            for line in _lines(geom):
                pts = [((lon - west) / (east - west) * _SIZE,
                        (mn - _merc_y(max(min(lat, 85.0511), -85.0511))) / (mn - ms) * _SIZE)
                       for lon, lat in (c[:2] for c in line)]
                if len(pts) >= 2:
                    draw.line(pts, fill=colour, width=w, joint="curve")
                    drew = True
    if not drew:
        return None
    out = img.resize((512, 512), Image.LANCZOS)
    buf = io.BytesIO()
    out.save(buf, format="PNG")
    return buf.getvalue()
