# SPDX-License-Identifier: AGPL-3.0-or-later
# Based on Abyssal Claims — © 2026 Michal Mazurowski — https://something-rare.com

"""Modelled bed elevation beneath the grounded Greenland Ice Sheet (layer `greenland-bed`).

One GeoTIFF made by our own `pod-lodem` project: float32, EPSG:3413, 2043 x 3669 cells of
750 m, nodata -9999, five bands (see BANDS). Only grounded ice carries values; everywhere
else is nodata, which the point answer reports as `covered: false`, never as zero.

⛔ Only the file named `*_publiczna.tif` may ever be installed here. Its sibling without that
suffix holds a band derived from a map that has no licence. `open_source()` refuses any file
whose band list differs from BANDS, so the sibling cannot be served by mistake.

Tiles and point values are read from the file on demand (windowed reads), so the API process
never holds the grid in memory. rasterio/PIL are imported lazily.
"""
from __future__ import annotations

import io
import os
import pathlib
from functools import lru_cache

import numpy as np

SYNC_SOURCE = "greenland-bed"
TIF_PATH = pathlib.Path(os.getenv("GREENLAND_BED_TIF", "/var/lib/abyssal/greenland-bed/greenland_bed_750m.tif"))
GRID_M = 750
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

#: Metres relative to the geoid -> colour. Two stops share 0 m on purpose: the break between
#: blue (below sea level) and green (above) is sharp. The frontend scale reads this from meta.
RAMP: list[tuple[float, tuple[int, int, int]]] = [
    (-1000, (8, 29, 88)),
    (-500, (34, 94, 168)),
    (-200, (65, 145, 205)),
    (0, (190, 225, 245)),
    (0, (38, 110, 70)),
    (400, (140, 180, 100)),
    (900, (222, 203, 140)),
    (1600, (176, 122, 72)),
    (2500, (110, 66, 40)),
]

NOTICE = (
    "Modelled bed elevation beneath the grounded Greenland Ice Sheet, 750 m grid. Experimental "
    "model output, not a measurement and not for navigation. About 90% of independent radar "
    "measurements fall within the stated range. Deep glacier troughs are typically shown too "
    "shallow, especially far from radar lines."
)

ACKNOWLEDGEMENT = (
    "We acknowledge the use of data and/or data products from CReSIS generated with support from "
    "the University of Kansas, NASA Operation IceBridge grant NNX16AH54G, NSF grants ACI-1443054, "
    "OPP-1739003, and IIS-1838230, Lilly Endowment Incorporated, and Indiana METACyt Initiative."
)

SOURCES = [
    {"role": "Radar ice thickness", "name": "IceBridge / Pre-IceBridge MCoRDS L2, NSIDC",
     "url": "https://doi.org/10.5067/GDQ0CUCVTE2Q"},
    {"role": "Radar ice thickness", "name": "IceBridge MCoRDS L3, NSIDC; CReSIS / Open Polar Radar",
     "url": "https://doi.org/10.5067/YP1PVPR72IHG"},
    {"role": "Surface, ice mask, geoid", "name": "Morlighem et al., IceBridge BedMachine Greenland v7, NSIDC",
     "url": "https://doi.org/10.5067/7U2049INNRMP"},
    {"role": "Ice velocity", "name": "Joughin et al., MEaSUREs Greenland Annual Ice Sheet Velocity Mosaics v5, NSIDC-0725",
     "url": "https://nsidc.org/data/nsidc-0725"},
    {"role": "Surface image", "name": "MEaSUREs MODIS Mosaic of Greenland v2, NSIDC-0547",
     "url": "https://doi.org/10.5067/9ZO79PHOTYE5"},
    {"role": "Surface mass balance", "name": "RACMO2.3p2 1 km, Noël et al., CC BY 4.0 (data transformed)",
     "url": "https://doi.org/10.5281/zenodo.3367211"},
    {"role": "Independent test", "name": "Sørensen et al. 2018, PROMICE, CC0",
     "url": "https://doi.org/10.22008/FK2/KWAZGT"},
    {"role": "Method", "name": "after Palmer et al. 2025, CC BY 4.0 (own implementation)",
     "url": "https://doi.org/10.1017/jog.2025.10071"},
]


def build_meta() -> dict:
    return {
        "units": "m",
        "grid_m": GRID_M,
        "ramp": [{"value": v, "hex": "#%02x%02x%02x" % rgb} for v, rgb in RAMP],
        "notice": NOTICE,
        "accuracy": {"rmse_m": 124, "n_points": 616191,
                     "note": "Independent PROMICE points, mostly near the ice-sheet margin."},
        "sources": SOURCES,
        "acknowledgement": ACKNOWLEDGEMENT,
    }


def file_stamp() -> tuple[int, int] | None:
    """(mtime_ns, size) of the installed file, or None when it is not installed."""
    try:
        st = TIF_PATH.stat()
    except FileNotFoundError:
        return None
    return st.st_mtime_ns, st.st_size


def open_source(path: pathlib.Path | None = None):
    import rasterio
    src = rasterio.open(path or TIF_PATH)
    if src.descriptions != tuple(BANDS) or src.nodata != -9999 or src.crs.to_epsg() != 3413:
        found = f"bands={src.descriptions} nodata={src.nodata} crs={src.crs}"
        src.close()
        raise ValueError(f"not the public Greenland bed file: {found}")
    return src


def colourise(elev: np.ndarray, valid: np.ndarray) -> np.ndarray:
    """(H, W) metres -> (H, W, 4) uint8. Each side of 0 m is interpolated on its own stops."""
    below = RAMP[:4]
    above = RAMP[4:]
    out = np.zeros((*elev.shape, 4), dtype="uint8")
    for stops, mask in ((below, valid & (elev < 0)), (above, valid & (elev >= 0))):
        xs = [s[0] for s in stops]
        for c in range(3):
            out[..., c][mask] = np.rint(np.interp(elev[mask], xs, [s[1][c] for s in stops])).astype("uint8")
        out[..., 3][mask] = 255
    return out


def render_tile(z: int, x: int, y: int) -> bytes | None:
    """One 256 px web-mercator PNG, or None when the tile holds no grounded ice."""
    stamp = file_stamp()
    if stamp is None:
        raise FileNotFoundError(TIF_PATH)
    return _render_tile(stamp, z, x, y)


@lru_cache(maxsize=512)
def _render_tile(_stamp: tuple[int, int], z: int, x: int, y: int) -> bytes | None:
    from PIL import Image
    from rasterio.enums import Resampling
    from rasterio.transform import from_origin
    from rasterio.vrt import WarpedVRT

    size = 2 * _MERC / 2 ** z
    transform = from_origin(-_MERC + x * size, _MERC - y * size, size / _TILE, size / _TILE)
    # Bilinear that skips nodata cells: the coast of the ice sheet does not bleed towards -9999.
    with open_source() as src, WarpedVRT(
        src, crs="EPSG:3857", transform=transform, width=_TILE, height=_TILE,
        resampling=Resampling.bilinear, src_nodata=-9999, nodata=-9999,
    ) as vrt:
        elev = vrt.read(1)
    valid = elev != -9999
    if not valid.any():
        return None
    buf = io.BytesIO()
    Image.fromarray(colourise(elev, valid), "RGBA").save(buf, format="PNG", optimize=True)
    return buf.getvalue()


def sample(lat: float, lon: float) -> dict[str, float] | None:
    """The five values of the 750 m cell containing the point, or None outside grounded ice."""
    from rasterio.warp import transform
    from rasterio.windows import Window

    with open_source() as src:
        xs, ys = transform("EPSG:4326", src.crs, [lon], [lat])
        if not (np.isfinite(xs[0]) and np.isfinite(ys[0])):   # the south pole has no EPSG:3413 position
            return None
        row, col = src.index(xs[0], ys[0])
        if not (0 <= row < src.height and 0 <= col < src.width):
            return None
        vals = src.read(window=Window(col, row, 1, 1))[:, 0, 0]
    if (vals == -9999).any() or not np.isfinite(vals).all():
        return None
    return {name: round(float(v), 1) for name, v in zip(BANDS.values(), vals)}
