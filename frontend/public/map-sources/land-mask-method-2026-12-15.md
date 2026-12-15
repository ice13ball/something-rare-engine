# Method of the land mask, basemap release 2026-12-15 (ODbL 4.6)

Releases: `2026-12-14` (layer coast, z12–13, only map tiles in the Arctic coastal belt north of about 60° N) and its `land` update of 2026-12-15
(layer land, z0–11, the same belt); everything else is unchanged and follows the method of [2026-12-01](https://something-rare.com/map-sources/land-mask-method-2026-12-01.md). Licence of this method description: [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/).

The satellite imagery of the basemap (layers `land`, `coast`, `coast14`) is cut to land with a land/water mask.
The mask is derived from OpenStreetMap data and is therefore a Derivative Database under the
[Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). As required by section 4.6, this is the
method by which anyone can rebuild it from the same inputs. The method is offered under ODbL 1.0; the licence of the
tiles does not apply to it.

**Inputs**
- OpenStreetMap land polygons (derived from the OSM coastline), taken from the
  [Overture Maps](https://docs.overturemaps.org/attribution/) base theme, release `2026-10-21.0`, `type=land`,
  `subtype=land`, `class=land` (all selected rows have `sources.dataset = OpenStreetMap`).
  © OpenStreetMap contributors, [ODbL](https://www.openstreetmap.org/copyright).
- Copernicus Sentinel-2 imagery, green (B03) and near-infrared (B08) bands: Sentinel-2 Level 3 quarterly mosaics
  2025 from the [Copernicus Data Space Ecosystem](https://dataspace.copernicus.eu/) (for 139 Arctic tiles the summer
  of another year, 2021–2026).

**Steps (per map tile, in Web Mercator, EPSG:3857)**
1. Rasterise the OSM land polygons to the tile grid (anti-aliased, 2× supersampling): OSM land = 1, sea = 0.
2. Compute NDWI = (green − NIR) / (green + NIR) from the imagery. Map it to a soft "not water" value: 1 at
   NDWI ≤ −0.05, 0 at NDWI ≥ 0.10, linear in between.
3. Keep that image-derived "not water" only within 1,000 m seaward of OSM land (distance measured to the nearest
   OSM land pixel, including OSM land in neighbouring tiles). Further out to sea it is ignored.
4. Final mask = maximum of step 1 and step 3. So the mask is OSM land plus what the image shows as not water close
   to the OSM coastline: piers, breakwaters, harbour moles, sandbanks and coastline changes newer than OSM.
5. Light smoothing of the image-derived part (Gaussian, σ = 0.8 px) so the edge is not jagged.
6. Low zooms only (z8–11, layer `land`): the mask is eroded by one pixel, so the coarse coastline stays inside the
   sharper coastline of the z12–14 layers. Pixels set back to water by step 7 count as land for this erosion only
   (they stay water), so thin OSM land beside them is not eroded away.
7. Dark sea read as land is removed from step 3: a connected patch inside the 1 km zone and outside OSM land is set
   back to water when its mean NIR reflectance is below 0.03, at most 10% of its pixels exceed 0.12, its mean red
   reflectance is at most 0.026, and no bright (cloud-like) pixel, blue > 0.20, lies within 300 m. The patch is
   widened by one pixel before it is cleared, so no faint rim of the soft edge remains.

**Arctic coastal belt (layer coast, z12–13, north of about 60° N): steps 2–5 are replaced by A1–A6**

There the OSM coastline is coarse and sea ice looks like land in step 2. Distances are ground metres, px = z13 pixels (19.1 m × cos latitude).
"White" = snow or ice in the imagery: mean visible reflectance ≥ 0.30 and saturation ≤ 0.15.

- A1. *Snap outward.* Within 120 m outside the OSM edge, a pixel with NDWI ≤ 0.05 that is not white becomes land when it is connected to OSM land that
  is not an ice body, and lies more than 30 m from white pixels. Slivers are removed with a 3×3 opening.
- A2. *Cut ice rims.* Within 60 m inside the OSM edge, pixels with NDWI > 0.15 that are not white become sea when they touch the sea and belong to an ice
  patch at most 36 m thick. Thicker ice (glacier fronts, ice shelves, snow fields) is never cut.
- A3. *Extend.* Within 1,000 m seaward of OSM land, pixels with NDWI ≤ 0.025 that are not white, and white pixels with NDWI ≤ −0.04 (snow on land), become
  land when they are connected to OSM land (gaps up to 2 px). A closing of 3 px bridges snow gullies. White patches fully enclosed by land are land.
- A4. Dark sea read as land is removed as in step 7.
- A5. The edge is softened (Gaussian, σ = 1.2 px) only where the shoreline moved; elsewhere the anti-aliased OSM edge stays.
- A6. *Ground given back.* A1–A4 run on one z11 tile at a time, so land joined to the coast only through the neighbouring tile, and river-delta islands
  that OSM does not have, were lost. Where the release of 2026-12-01 showed land and A1–A5 show sea, the older land comes back if the pixels are neither
  white nor bluish, form a solid patch of at least 300 z13 pixels, and are not streaks or crumbs inside drifting ice.

**Arctic coastal belt, layer land (z0–11): update of 2026-12-15**

The style shows the z11 `land` tile under the transparent sea of `coast` at every zoom. After the release of 2026-12-14 `land` still had the mask of
2026-12-01, so patches of old sea ice showed through. For each z11 tile re-rendered in that release, the old and the new `coast` mask (four z12 tiles
averaged to z11 pixels) are compared. Only within 2 px of a place where they differ by more than 0.1, the `land` mask becomes the new `coast` mask eroded
by one pixel as in step 6 (islets and spits kept); land that is new takes its colour from the `coast` tile. A tile is rewritten only when this changes
at least one pixel of its mask by more than 0.15; all other tiles keep their bytes. Tiles of zoom 10 down to 0 above a changed tile are the mean of their four children.

**Not part of the mask:** the imagery itself, GEBCO bathymetry and the place-name labels.

The mask is not a product of its own and is not published as a file; this description is the offer under
ODbL 4.6. Questions: through the contact on [something-rare.com](https://something-rare.com/).
