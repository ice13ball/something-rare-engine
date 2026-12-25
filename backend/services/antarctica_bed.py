# SPDX-License-Identifier: AGPL-3.0-or-later
# Based on Abyssal Claims — © 2026 Michal Mazurowski — https://something-rare.com

"""Layer `antarctica-bed`: the 1 km bed of the grounded Antarctic Ice Sheet. Code: services/ice_bed.py.

Web-mercator tiles end at 85.05°S, so the map cannot show the area around the pole; the point
answer covers it.
"""
from __future__ import annotations

import os
import pathlib

from services import greenland_bed
from services.ice_bed import IceBed, Ramp

#: Greenland's colours at the same elevations, with one deeper stop.
RAMP: Ramp = [(-2000, (4, 12, 44)), *greenland_bed.RAMP]

#: ⛔ Required wording from pod-lodem; never "most accurate" or "better than BedMachine / Bedmap3".
NOTICE = (
    "Modelled bed elevation beneath the grounded Antarctic Ice Sheet, 1 km grid. Experimental model "
    "output, not a measurement and not for navigation. Typical error of ice thickness is about 270 m "
    "away from radar lines, and more on the Siple Coast and in areas without measurements. Newer "
    "published maps exist and may be more accurate."
)

SOURCES = [
    {"role": "Radar ice thickness", "name": "Bedmap2 standardised points, UK Polar Data Centre, CC BY 4.0 (gridded and cleaned)",
     "url": "https://doi.org/10.5285/2fd95199-365e-4da1-ae26-3b6d48b3e6ac"},
    {"role": "Radar ice thickness", "name": "Bedmap3 standardised points, UK Polar Data Centre, CC BY 4.0 (gridded and cleaned)",
     "url": "https://doi.org/10.5285/91523ff9-d621-46b3-87f7-ffb6efcd1847"},
    {"role": "Radar data description", "name": "Frémand et al. 2023",
     "url": "https://doi.org/10.5194/essd-15-2695-2023"},
    {"role": "Surface, ice mask, geoid", "name": "MEaSUREs BedMachine Antarctica v4, NSIDC-0756",
     "url": "https://doi.org/10.5067/POJQI54A45HX"},
    {"role": "Ice velocity", "name": "MEaSUREs Phase-Based Antarctica Ice Velocity Map v1, NSIDC-0754",
     "url": "https://doi.org/10.5067/PZ3NJ5RXRH10"},
    {"role": "Surface mass balance", "name": "RACMO2.3p2 2 km, Noël et al. 2023, CC BY 4.0 (data transformed)",
     "url": "https://doi.org/10.5281/zenodo.10007855"},
    {"role": "Shape of hills and valleys", "name": "Ockenden et al. 2026, Science",
     "url": "https://doi.org/10.1126/science.ady2532"},
    {"role": "Shape of hills and valleys, data", "name": "Ockenden et al. 2026, CC BY 4.0 (data transformed)",
     "url": "https://doi.org/10.5281/zenodo.17226363"},
    {"role": "Comparison only", "name": "Bedmap2 grid, Fretwell et al. 2013, CC BY 4.0",
     "url": "https://doi.org/10.5194/tc-7-375-2013"},
    {"role": "Method", "name": "after Palmer et al. 2025, CC BY 4.0 (own implementation)",
     "url": "https://doi.org/10.1017/jog.2025.10071"},
]

BED = IceBed(
    slug="antarctica-bed",
    title="Antarctica bed",
    tif_path=pathlib.Path(os.getenv("ANTARCTICA_BED_TIF", "/var/lib/abyssal/antarctica-bed/antarctica_bed_1km.tif")),
    epsg=3031,
    grid_m=1000,
    ramp=RAMP,
    notice=NOTICE,
    accuracy={"rmse_m": 266, "n_points": 232000,
              "note": "Ice thickness; a version trained on the older Bedmap2 surveys only, tested on surveys "
                      "from 2013 on. The published map was trained on all surveys."},
    sources=SOURCES,
)
