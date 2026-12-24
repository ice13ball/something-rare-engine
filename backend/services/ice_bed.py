# SPDX-License-Identifier: AGPL-3.0-or-later
# Based on Abyssal Claims — © 2026 Michal Mazurowski — https://something-rare.com

"""Modelled bed beneath a grounded ice sheet, served from one GeoTIFF (layers `greenland-bed`, `antarctica-bed`).

The files come from our own `pod-lodem` project: float32, polar stereographic, nodata -9999, the
five bands in BANDS. Only grounded ice carries values; everywhere else is nodata, which the point
answer reports as `covered: false`, never as zero.

⛔ Only files named `*_publiczna.tif` may ever be installed. A sibling without that suffix can hold
a band derived from a map that has no licence. `open_source()` refuses any other band list or CRS.

Tiles and point values are read from the file on demand (windowed reads), so the API process never
holds a grid in memory. rasterio/PIL are imported lazily.
"""
from __future__ import annotations

import io
import pathlib
from dataclasses import dataclass, field
from functools import lru_cache

import numpy as np

_TILE = 256
_MERC = 20037508.342789244

#: Band order in the file -> field name in the API. Units are in the names.
BANDS = {
    "dno_srednia_m": "bed_elevation_m",
    "dno_q05_m": "bed_q05_m",
    "dno_q95_m": "bed_q95_m",
    "grubosc_lodu_m": "ice_thickness_m",
    "odleglosc_od_radaru_km": "distance_to_radar_km",
}

Ramp = list[tuple[float, tuple[int, int, int]]]


@dataclass(frozen=True, eq=False)      # eq=False: hashed by identity, so an instance can key the tile cache
class IceBed:
    slug: str                          # layer id, URL segment and sync_log source
    title: str                         # used in messages only
    tif_path: pathlib.Path
    epsg: int
    grid_m: int
    #: Metres relative to the geoid -> colour. Two stops share 0 m on purpose: the break between
    #: blue (below sea level) and green (above) is sharp. The frontend scale reads this from meta.
    ramp: Ramp
    notice: str
    accuracy: dict
    sources: list[dict]
    acknowledgement: str = field(default="")

    def build_meta(self) -> dict:
        return {
            "units": "m",
            "grid_m": self.grid_m,
            "ramp": [{"value": v, "hex": "#%02x%02x%02x" % rgb} for v, rgb in self.ramp],
            "notice": self.notice,
            "accuracy": self.accuracy,
            "sources": self.sources,
            "acknowledgement": self.acknowledgement,
        }

    def file_stamp(self) -> tuple[int, int] | None:
        """(mtime_ns, size) of the installed file, or None when it is not installed."""
        try:
            st = self.tif_path.stat()
        except FileNotFoundError:
            return None
        return st.st_mtime_ns, st.st_size

    def open_source(self, path: pathlib.Path | None = None):
        import rasterio
        src = rasterio.open(path or self.tif_path)
        if src.descriptions != tuple(BANDS) or src.nodata != -9999 or src.crs.to_epsg() != self.epsg:
            found = f"bands={src.descriptions} nodata={src.nodata} crs={src.crs}"
            src.close()
            raise ValueError(f"not the public {self.title} file: {found}")
        return src

    def open_for_zoom(self, z: int):
        """The file, or its coarsest overview still as fine as the zoom's pixels at 85° (their finest on the
        ground). WarpedVRT never picks an overview by itself, and a full read takes 8 s at zoom 0."""
        import rasterio
        src = self.open_source()
        pixel_m = 2 * _MERC / 2 ** z / _TILE * 0.087
        levels = [i for i, factor in enumerate(src.overviews(1)) if factor * self.grid_m <= pixel_m]
        if not levels:
            return src
        src.close()
        return rasterio.open(self.tif_path, overview_level=levels[-1])

    def colourise(self, elev: np.ndarray, valid: np.ndarray) -> np.ndarray:
        """(H, W) metres -> (H, W, 4) uint8. Each side of 0 m is interpolated on its own stops."""
        split = [v for v, _ in self.ramp].index(0) + 1
        out = np.zeros((*elev.shape, 4), dtype="uint8")
        for stops, mask in ((self.ramp[:split], valid & (elev < 0)), (self.ramp[split:], valid & (elev >= 0))):
            xs = [s[0] for s in stops]
            for c in range(3):
                out[..., c][mask] = np.rint(np.interp(elev[mask], xs, [s[1][c] for s in stops])).astype("uint8")
            out[..., 3][mask] = 255
        return out

    def render_tile(self, z: int, x: int, y: int) -> bytes | None:
        """One 256 px web-mercator PNG, or None when the tile holds no grounded ice."""
        stamp = self.file_stamp()
        if stamp is None:
            raise FileNotFoundError(self.tif_path)
        return _render_tile(self, stamp, z, x, y)

    def sample(self, lat: float, lon: float) -> dict[str, float] | None:
        """The five values of the cell containing the point, or None outside grounded ice."""
        from rasterio.warp import transform
        from rasterio.windows import Window

        with self.open_source() as src:
            xs, ys = transform("EPSG:4326", src.crs, [lon], [lat])
            if not (np.isfinite(xs[0]) and np.isfinite(ys[0])):   # the opposite pole has no position in the grid's CRS
                return None
            row, col = src.index(xs[0], ys[0])
            if not (0 <= row < src.height and 0 <= col < src.width):
                return None
            vals = src.read(window=Window(col, row, 1, 1))[:, 0, 0]
        if (vals == -9999).any() or not np.isfinite(vals).all():
            return None
        return {name: round(float(v), 1) for name, v in zip(BANDS.values(), vals)}


@lru_cache(maxsize=1024)
def _render_tile(bed: IceBed, _stamp: tuple[int, int], z: int, x: int, y: int) -> bytes | None:
    from PIL import Image
    from rasterio.enums import Resampling
    from rasterio.transform import from_origin
    from rasterio.vrt import WarpedVRT

    size = 2 * _MERC / 2 ** z
    transform = from_origin(-_MERC + x * size, _MERC - y * size, size / _TILE, size / _TILE)
    # Bilinear that skips nodata cells: the edge of the ice sheet does not bleed towards -9999.
    with bed.open_for_zoom(z) as src, WarpedVRT(
        src, crs="EPSG:3857", transform=transform, width=_TILE, height=_TILE,
        resampling=Resampling.bilinear, src_nodata=-9999, nodata=-9999,
    ) as vrt:
        elev = vrt.read(1)
    valid = elev != -9999
    if not valid.any():
        return None
    buf = io.BytesIO()
    Image.fromarray(bed.colourise(elev, valid), "RGBA").save(buf, format="PNG", optimize=True)
    return buf.getvalue()
