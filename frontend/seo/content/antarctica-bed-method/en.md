# How the Antarctic bed layer was made

*Model version: December 2026 (stage 20). Experimental model output, not a measurement and not for navigation.*

## In short

Aircraft and ground radar have measured the thickness of the Antarctic Ice Sheet along survey lines, but there are wide gaps between the lines. We trained a statistical model on those measurements. It learns how ice thickness relates to what can be seen from above, such as the shape of the ice surface and the speed of the ice, and then estimates the thickness everywhere under the grounded ice on a 1 km grid. The bed is the ice surface minus that thickness. Every cell also has a range that shows how uncertain the estimate is.

This is the same approach as our Greenland layer, with one important difference: the model does not know where it is. It receives no coordinates, so it has to rely on the physics visible at the surface.

**This is not the best available map of the Antarctic bed.** Newer maps, such as BedMachine Antarctica v4 and Bedmap3, already contain the survey flights we used for testing, so we could not compare with them fairly.

## 1. The radar measurements

- **Source:** the Bedmap2 and Bedmap3 collections of ice-thickness points, from many institutions. We took the median in each 1 km cell, which gives about 1.4 million measured cells. We left out Bedmap1 and the seismic surveys.
- **Cleaning:** survey lines were cut into sections of up to 50 km and compared with each other where they meet. We removed 1,291 sections (0.7% of the data) that disagreed with their neighbours or were far from anything the model or other lines supported.

## 2. What the model looks at

For every cell the model receives 30 numbers: ice speed; bumps, slopes and curvature of the surface at scales from 1.5 to 10 km; distance to the edge of the grounded ice, to exposed rock and to water; valley width; the thickness implied by the surface slope; and the thickness implied by snowfall and ice speed. The last one describes hills and valleys less than about 30 km wide, taken from the map of Ockenden et al. (2026), who inferred them from the shape and motion of the ice surface. We use the version without radar correction and remove its large-scale depth.

BedMachine Antarctica v4.1 supplies the ice surface, the ice mask and the sea-level reference. **We do not use its bed or ice thickness as model inputs.**

## 3. The model

1. **Forest.** A quantile regression forest of 300 decision trees estimates the thickness. Each cell is estimated only by the 100 trees that did not see any measurement from its surroundings (blocks of 100 km). The 90% range comes from the spread of measured values that the trees consider similar to the location.
2. **Correction from radar.** Where this estimate differs from the measurements, we spread the difference to the surroundings, fading with distance over about 100 km, and in more detail within several kilometres of a measurement. An earlier version measured the difference with trees that had already seen the measurement, which made the correction too weak and left visible lines along the flight tracks.
3. **Ice flow between survey lines.** Where ice moves faster than 100 m per year, we also require the flow to add up: the ice passing one point must reach the next, allowing for snowfall. The thickness is adjusted by at most about 30%. This assumes that the ice sheet is in balance, which is not true everywhere.

## 4. How it was tested

We trained the model only on the older Bedmap2 surveys, almost all flown before 2013, and compared it with surveys that began in 2013 or later, at least 5 km from any older data. For comparison we used the published Bedmap2 map from 2013, which had not seen those surveys either.

| Root-mean-square error of ice thickness | This model | Bedmap2 (2013) |
|---|---|---|
| All 232,000 test cells | 266 m | 349 m |
| Ice faster than 100 m per year | 239 m | 420 m |

- The 90% range contained 94% of the new measurements. The range is wide, typically about 920 m.
- More than 50 km from older data, the model was not reliably better than Bedmap2, and the ice-flow step did not help.
- The map of Ockenden et al. lowered the error from 277 m to 266 m. It relies on an earlier BedMachine bed that already contains some of the test surveys, so this gain may be overstated.
- Part of the advantage may come from newer satellite maps of the ice surface and speed, which did not exist in 2013.
- The published map was trained on all surveys, old and new, so no independent data remain to test it directly.
- We had already seen results on the test surveys for earlier versions, but the settings were chosen on the older surveys only.

## 5. Known weaknesses

- **Siple Coast is the weakest area.** Ice streams there have changed speed, so the balance assumption is doubtful. In fast ice there the error is about 490 m and the ice is on average about 200 m too thin.
- **Fast ice is slightly too thin,** by about 44 m on average, so the bed there is slightly too high.
- **Large areas have no measurements.** In East Antarctica some cells are more than 100 km from the nearest radar line. Around 78°S, 53°E our ice is typically 330–770 m thinner than in BedMachine, and nobody has measured which is right.
- **Mountains.** In parts of the Transantarctic Mountains and Victoria Land our ice is much thicker than in BedMachine. The nearby radar supports our values, but there is little of it.
- **Small features are missing.** Valleys only a few kilometres wide may not be resolved.
- **Zero ice thickness in some cells.** In about 7,900 cells (0.07%), more than half of them on the Antarctic Peninsula, the thickness reads 0 m. There is ice there.
- **Faint flight-line traces.** In West Antarctica the bed along some radar tracks still differs slightly from its surroundings. At the tracks themselves the map differs from the radar by about 54 m.
- **Snow correction.** Surveys treat the light snow layer at the surface differently, which can shift thickness by up to about 10 m.

Floating ice shelves, the sea floor and ice-free land are not covered.

## 6. Data sources

- **Radar:** Bedmap2 and Bedmap3 standardised ice-thickness points, UK Polar Data Centre, CC BY 4.0, [doi:10.5285/2fd95199-365e-4da1-ae26-3b6d48b3e6ac](https://doi.org/10.5285/2fd95199-365e-4da1-ae26-3b6d48b3e6ac) and [doi:10.5285/91523ff9-d621-46b3-87f7-ffb6efcd1847](https://doi.org/10.5285/91523ff9-d621-46b3-87f7-ffb6efcd1847); described by Frémand et al. (2023), [doi:10.5194/essd-15-2695-2023](https://doi.org/10.5194/essd-15-2695-2023). Data processed: gridded to 1 km and cleaned
- **Ice surface, mask and geoid:** MEaSUREs BedMachine Antarctica v4, NSIDC-0756, [doi:10.5067/POJQI54A45HX](https://doi.org/10.5067/POJQI54A45HX)
- **Ice velocity:** MEaSUREs phase-based Antarctica ice velocity map v1, NSIDC-0754, [doi:10.5067/PZ3NJ5RXRH10](https://doi.org/10.5067/PZ3NJ5RXRH10)
- **Surface mass balance:** RACMO2.3p2 downscaled to 2 km, 1979–2021 mean, Noël et al. (2023), [doi:10.5281/zenodo.10007855](https://doi.org/10.5281/zenodo.10007855), CC BY 4.0, transformed
- **Shape of hills and valleys:** Ockenden et al. (2026), Science, [doi:10.1126/science.ady2532](https://doi.org/10.1126/science.ady2532); data [doi:10.5281/zenodo.17226363](https://doi.org/10.5281/zenodo.17226363), CC BY 4.0, transformed
- **Comparison only:** Bedmap2 grid, Fretwell et al. (2013), [doi:10.5194/tc-7-375-2013](https://doi.org/10.5194/tc-7-375-2013), CC BY 4.0
- **Method:** after Palmer et al. (2025), [doi:10.1017/jog.2025.10071](https://doi.org/10.1017/jog.2025.10071), own implementation
