# How the Greenland bed layer was made

*Model version: December 2026 (stage 14b). Experimental model output, not a measurement and not for navigation.*

## In short

Aircraft radar has measured the thickness of the Greenland Ice Sheet along flight lines, but there are wide gaps between the lines. We trained a statistical model on those measurements. It learns how the bed relates to what can be seen from above, such as the shape of the ice surface and the speed of the ice, and then estimates the bed everywhere under the grounded ice sheet on a 750 m grid. Every cell also has a range that shows how uncertain the estimate is.

The approach follows Palmer, Kirkwood, Luo and Morlighem (2025), *Journal of Glaciology*, [doi:10.1017/jog.2025.10071](https://doi.org/10.1017/jog.2025.10071). The implementation is our own, and so are the additional inputs described below.

## 1. The radar measurements

- **Source:** about 34 million ice-thickness points collected by CReSIS and NASA Operation IceBridge between 1993 and 2019, from NSIDC and Open Polar Radar.
- **Cleaning:** we compared flights with each other where they cross. We removed 5 whole flights and more than 800 short sections that disagreed with their neighbours or jumped implausibly.
- **Balancing:** some glaciers were flown many times and other areas hardly at all. We drew a training sample of about 3.3 million rows spread evenly over the ice sheet, so that busy flight lines do not dominate.
- **Target:** bed elevation, which is the ice surface elevation minus the measured thickness.

## 2. What the model looks at

For every location the model receives 52 numbers:

| Group | Inputs | What it describes |
|---|---|---|
| Position | 16 | location, expressed along 16 directions |
| Ice surface and flow | 6 | surface height and roughness, ice speed and direction |
| Surface relief | 11 | bumps, slopes and curvature at scales from 150 m to 15 km |
| Satellite image | 9 | brightness patterns in a low-sun MODIS mosaic, which bring out subtle relief |
| Ice margin | 6 | distance to land and ocean, valley width, nearby exposed terrain |
| Mass conservation | 4 | ice thickness implied by snowfall and ice speed |

**Mass conservation** works like this: snow that accumulates inland must flow out to the coast. We routed the average 1961–1990 surface mass balance down the ice surface. The amount of ice passing through a place, divided by its speed, gives an estimate of the thickness.

BedMachine v7 supplies the ice surface, the ice mask and the sea-level reference. **We do not use its bed or ice thickness as model inputs.**

## 3. The model

The model is a quantile regression forest of 100 decision trees. Each tree is trained on a different random sample of the measurements.

- **Bed elevation** is the average of the 100 trees.
- **The 90% range** comes from the spread of measured values that the trees consider similar to the location.
- **Ice thickness** is the ice surface minus the estimated bed.

**Correction from nearby radar.** The forest smooths the measurements it learned from, so at measured cells its estimate can differ from the radar itself. We take that difference and spread it to the surroundings, fading with distance (kriging). In fast-flowing ice it reaches further along the flow than across it, because troughs are long and narrow. Beyond about 5 km from a radar measurement it changes almost nothing.

**Ice flow between flights.** Where ice moves faster than 100 m per year, we also require the flow to add up: the ice passing one point must reach the next, allowing for snowfall and melt. Radar shows how much ice passes at the flight lines, and satellite velocities show where it goes. The thickness between the lines is adjusted to fit both, by at most about 30% of the ice thickness. This is the same principle that BedMachine uses, but we use neither its bed nor its thickness.

Close to radar lines the range can be only a few metres wide. In about 0.02% of cells the average falls slightly outside it.

## 4. How it was tested

**Independent radar.** The PROMICE airborne surveys of 2007 and 2011 used a different radar and were never used for training. At 594,986 points inside the map:

- the root-mean-square error of the map cells is **120 m**, and **81 m** in ice faster than 100 m per year;
- the 90% range contains **92%** of the measurements.

These points lie mostly near the ice-sheet margin.

**Hidden glacier basins.** We hid all measurements from entire basins and predicted them from the rest. This shows how the model behaves where there are no data nearby:

| Area | Root-mean-square error |
|---|---|
| All hidden basins | 163 m |
| Within 50 km of the margin | 194 m |
| Interior | 132 m |
| Ice faster than 100 m per year | 242 m |

This test covers the forest alone, without the two later steps (correction from nearby radar and ice flow between flights). It ran on a graphics-card version of the model that gives nearly the same accuracy (within 1 m on PROMICE).

New groups of inputs were kept unless they made these tests worse. One idea, using the measured sea-floor depth in front of glaciers, made them worse and was dropped.

**Hidden flights.** We hid whole flights and predicted them from the others. In ice faster than 100 m per year, in cells with no other measurement, the error was 100 m. Without the ice-flow step it was 115 m, and without either step 123 m.

## 5. Known weaknesses

- **Deep troughs are too shallow.** In hidden basins, places where the bed lies more than 500 m below sea level were estimated about 600 m too high on average. Radar nearby reduces the problem but does not remove it: on hidden flights, such places in fast ice were still about 130 m too high on average.
- **Large ice-flow adjustments are uncertain.** In about 400 cells the ice-flow step moved the bed by more than 300 m. It sometimes overshoots and leaves an isolated jump in the bed, even close to a radar line.
- **Small features are missing.** Valleys narrower than about 1.5 km are not resolved.
- **Time is ignored.** Radar was collected over more than 25 years, while the ice surface is a single snapshot. Snowfall data are from 1961–1990 and ice speed from 2020–2021. In fast ice the bed is on average about 13 m too high compared with PROMICE.
- **The interior has no independent radar test.** It was checked only by hiding part of the training data.
- **PROMICE also guided our choices.** It was not used for training, but we did use it to decide which inputs to keep, so the error there may be slightly optimistic.
- **Not everywhere improved.** In one 25 km square in the northwest the current version is less accurate than an earlier one.

- **Zero ice thickness in some cells.** In about 0.5% of cells the model put the bed above the ice surface, so we set it to the surface and the thickness reads 0 m. There is ice there. Most of these cells lie within 2 km of the ice margin and far from radar measurements.
- **Faint flight-line traces.** In slow-moving interior ice, changes of a few metres can follow radar flight lines.

Floating ice, the sea floor and ice-free land are not covered.

## 6. Data sources

- **Radar:** IceBridge and Pre-IceBridge MCoRDS L2, [doi:10.5067/GDQ0CUCVTE2Q](https://doi.org/10.5067/GDQ0CUCVTE2Q); IceBridge MCoRDS L3, [doi:10.5067/YP1PVPR72IHG](https://doi.org/10.5067/YP1PVPR72IHG); CReSIS / [Open Polar Radar](https://data.cresis.ku.edu/)
- **Ice surface, mask and geoid:** BedMachine Greenland v7, [doi:10.5067/7U2049INNRMP](https://doi.org/10.5067/7U2049INNRMP)
- **Ice velocity:** MEaSUREs Greenland Annual Ice Sheet Velocity Mosaics v5, NSIDC-0725
- **Satellite image:** MEaSUREs MODIS Mosaic of Greenland v2, [doi:10.5067/9ZO79PHOTYE5](https://doi.org/10.5067/9ZO79PHOTYE5)
- **Surface mass balance:** RACMO2.3p2 at 1 km, 1961–1990, [doi:10.5281/zenodo.3367211](https://doi.org/10.5281/zenodo.3367211), CC BY 4.0, transformed
- **Test data:** PROMICE airborne radar, [doi:10.22008/FK2/KWAZGT](https://doi.org/10.22008/FK2/KWAZGT), CC0

We acknowledge the use of data and/or data products from CReSIS generated with support from the University of Kansas, NASA Operation IceBridge grant NNX16AH54G, NSF grants ACI-1443054, OPP-1739003, and IIS-1838230, Lilly Endowment Incorporated, and Indiana METACyt Initiative.
