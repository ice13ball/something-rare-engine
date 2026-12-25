# SPDX-License-Identifier: AGPL-3.0-or-later
# Based on Abyssal Claims — © 2026 Michal Mazurowski — https://something-rare.com
"""Ready-made images of the two ice-bed layers for the 3D globe (/globe): run on the VPS, output as a tar on stdout.

    python scripts/bake_globe_beds.py > beds.tar      # unpack into frontend/public/globe-assets/

The map's web-mercator tiles are rendered on request (about 0.6 s each) and a pole needs hundreds of them, so the
globe draws these instead. Names and bounds must match BED_IMAGES in frontend/src/components/globe/bedImages.ts.
Run again, and bump the edition there, whenever a bed file is replaced.
"""
import io
import pathlib
import sys
import tarfile

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))

import rasterio  # noqa: E402
from PIL import Image  # noqa: E402
from rasterio.enums import Resampling  # noqa: E402
from rasterio.transform import from_bounds  # noqa: E402
from rasterio.vrt import WarpedVRT  # noqa: E402

from services.antarctica_bed import BED as ANTARCTICA  # noqa: E402
from services.greenland_bed import BED as GREENLAND  # noqa: E402

# name, bed, (west, south, east, north), width, height
JOBS = [
    ("antarctica-pole", ANTARCTICA, (-180, -90, 180, -83), 4096, 780),
    ("antarctica-low", ANTARCTICA, (-180, -83, 180, -60), 4096, 1024),
    ("greenland-low", GREENLAND, (-74, 59, -10, 84), 1024, 1024),
    ("greenland-full", GREENLAND, (-74, 59, -10, 84), 3072, 3700),
]
for i in range(8):
    w = -180 + i * 45
    JOBS.append((f"antarctica-a{i}", ANTARCTICA, (w, -83, w + 45, -74), 1536, 1000))
    JOBS.append((f"antarctica-b{i}", ANTARCTICA, (w, -74, w + 45, -60), 2048, 1556))


def bake(bed, bounds, width, height) -> bytes | None:
    # A source overview about as fine as the output keeps a reduced image from aliasing.
    pixel_m = (bounds[3] - bounds[1]) / height * 111_000
    with rasterio.open(bed.tif_path) as probe:
        levels = [i for i, f in enumerate(probe.overviews(1)) if f * bed.grid_m <= pixel_m]
    kw = {"overview_level": levels[-1]} if levels else {}
    with rasterio.open(bed.tif_path, **kw) as src, WarpedVRT(
        src, crs="EPSG:4326", transform=from_bounds(*bounds, width, height), width=width, height=height,
        resampling=Resampling.bilinear, src_nodata=-9999, nodata=-9999,
    ) as vrt:
        elev = vrt.read(1)
    valid = elev != -9999
    if not valid.any():
        return None
    buf = io.BytesIO()
    Image.fromarray(bed.colourise(elev, valid), "RGBA").save(buf, "WEBP", quality=82, method=5)
    return buf.getvalue()


with tarfile.open(fileobj=sys.stdout.buffer, mode="w|") as tar:
    for name, bed, bounds, width, height in JOBS:
        data = bake(bed, bounds, width, height)
        print(name, len(data) if data else "empty", file=sys.stderr)
        if data:
            info = tarfile.TarInfo(f"{name}.webp")
            info.size = len(data)
            tar.addfile(info, io.BytesIO(data))
