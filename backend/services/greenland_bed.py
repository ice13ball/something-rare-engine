# SPDX-License-Identifier: AGPL-3.0-or-later
# Based on Abyssal Claims — © 2026 Michal Mazurowski — https://something-rare.com

"""Layer `greenland-bed`: the 750 m bed of the grounded Greenland Ice Sheet. Code: services/ice_bed.py."""
from __future__ import annotations

import os
import pathlib

from services.ice_bed import IceBed, Ramp

RAMP: Ramp = [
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

BED = IceBed(
    slug="greenland-bed",
    title="Greenland bed",
    tif_path=pathlib.Path(os.getenv("GREENLAND_BED_TIF", "/var/lib/abyssal/greenland-bed/greenland_bed_750m.tif")),
    epsg=3413,
    grid_m=750,
    ramp=RAMP,
    notice=NOTICE,
    accuracy={"rmse_m": 120, "n_points": 594986,
              "note": "Independent PROMICE points, mostly near the ice-sheet margin."},
    sources=SOURCES,
    acknowledgement=ACKNOWLEDGEMENT,
)
