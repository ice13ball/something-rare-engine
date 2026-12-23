// SPDX-License-Identifier: AGPL-3.0-or-later
// Based on Abyssal Claims — © 2026 Michal Mazurowski — https://something-rare.com

import { TileLayer } from "@deck.gl/geo-layers";
import { BitmapLayer } from "@deck.gl/layers";
import { wrapLongitude } from "../../types/bgcModel";
import { fetchGreenlandBedPoint, GREENLAND_BED_EDITION } from "../../utils/greenlandBed";

const API = import.meta.env.VITE_API_BASE_URL ?? "";

/**
 * Modelled bed beneath the Greenland Ice Sheet as PNG tiles. Not pickable (a BitmapLayer picks its
 * whole quad, transparent pixels included): clicks resolve through `pickGreenlandBed`.
 * maxZoom 7: at 72°N one tile pixel is then about 380 m, already finer than the 750 m grid.
 */
export function greenlandBedLayer(cacheVersion: number | string, onError: (name: string) => void) {
  return new TileLayer({
    id: "greenland-bed-raster",
    data: `${API}/api/v1/greenland-bed/raster/{z}/{x}/{y}.png?v=${cacheVersion}-${GREENLAND_BED_EDITION}`,
    minZoom: 0, maxZoom: 7, tileSize: 256, refinementStrategy: "no-overlap",
    extent: [-75, 58, -8, 84.5],
    opacity: 0.85,
    pickable: false,
    onTileError: () => onError("Bed beneath the Greenland Ice Sheet"),
    renderSubLayers: (props: any) => new BitmapLayer(props, {
      data: undefined, image: props.data,
      bounds: [props.tile.boundingBox[0][0], props.tile.boundingBox[0][1],
               props.tile.boundingBox[1][0], props.tile.boundingBox[1][1]],
    }),
  });
}

/** Selection for a click, or null when there is no grounded ice there (the panel then stays closed). */
export async function pickGreenlandBed(coordinate: number[]) {
  const lat = coordinate[1];
  const lon = wrapLongitude(coordinate[0]);
  if (lat < 58 || lat > 84.5 || lon < -75 || lon > -8) return null;
  try {
    if (!(await fetchGreenlandBedPoint(lat, lon)).covered) return null;
  } catch {
    // Open the panel anyway: it repeats the request and says that it failed.
  }
  // Unrounded, the same id a share link rebuilds (pointFromLink), so the two never stack.
  return { id: `greenland-bed:${lat},${lon}`, layer: "greenland-bed", properties: { _lat: lat, _lon: lon } };
}
