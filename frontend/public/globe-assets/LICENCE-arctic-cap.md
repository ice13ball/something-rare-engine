# Arctic pole cap 83-90N, EPSG:4326 - sources and licence (built 2026-12-25 with the shading of the sea-floor tiles; earlier builds 2026-11-29, 2026-12-15)

## Source data
IBCAO Version 5.2 (released June 2026), with and without the Greenland ice-sheet surface, EPSG:3996: files
ibcao_v5_2_2026_100m_ice (100 m) and ibcao_v5_2_2026_depth_200m (200 m); the ice mask compares the two
(ice = ice surface minus bedrock > 30 m). From CEDA (dap.ceda.ac.uk/bodc/gebco/ibcao/ibcao_v5.2/), linked from
https://www.gebco.net/data-products/gridded-bathymetry-data/arctic-ocean . IBCAO covers the whole cap, so GEBCO_2026 is NOT used
in these files (unlike the 2026-11-27 EPSG:3413 background, which uses it in the corners).

## Licence (checked 25.11 and 27.11.2026)
- IBCAO, originator (Bolin Centre, https://bolin.su.se/data/ibcao-5.2): ODC-By 1.0; commercial use allowed.
  CEDA/BODC copy: UK Open Government Licence v3.0 (catalogue https://catalogue.ceda.ac.uk/uuid/30ad58b60d8c4a4dab6d64a40640540a).
  One notice citing Jakobsson et al. 2026, the DOI and ODC-By satisfies both (LICENCES.md section 13).

## Citation
Short form: "Bathymetry and topography: IBCAO 5.2 (Jakobsson et al. 2026, doi:10.17043/ibcao-5.2), ODC-By 1.0."
IBCAO notice (ODC-By 4.3): "Contains information from IBCAO 5.2, which is made available under the ODC Attribution License."
IBCAO background paper: Jakobsson et al., Sci Data 11, 1420 (2024), doi:10.1038/s41597-024-04278-w.

## Our processing
IBCAO 5.2 depths (100 m, EPSG:3996) averaged to 800 m, shaded with the functions of our `depth_far` tiles (`pipeline/polar_bg/cap_far.py`): same depth
palette, relief strengthened by local contrast, weaker where the type-identifier grid shows no measurement; light from the local north-west at every
longitude, so the relief continues without a seam at 85.05 N. RGB resampled to EPSG:4326, lon -180..180, lat 83..90, pixel-is-area, row 0 = 90N, 8192 x 1024.
Land pixels come from the 2026-12-15 build (Greenland ice-sheet surface version). The brightness is NOT baked in (the consumer applies 0.85).
No OpenStreetMap-derived data.

`arctic-cap-4326-83-90-far.jpg` (2048 x 256) is the 2026-12-15 build (same IBCAO 5.2 data,
plain hillshade) smoothed (Gaussian, sigma 9 km on the ground); it is shown only in views of the whole globe, where the sea-floor tiles are smooth too.

## Disclaimer
NOT FOR NAVIGATION or any purpose involving safety at sea. Provided as is, without guarantee of accuracy or completeness.
