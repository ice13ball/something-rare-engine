// SPDX-License-Identifier: AGPL-3.0-or-later
// Based on Abyssal Claims — © 2026 Michal Mazurowski — https://something-rare.com

import { TileLayer } from "@deck.gl/geo-layers";
import { BitmapLayer } from "@deck.gl/layers";
import { wrapLongitude } from "../../types/bgcModel";
import { fetchIceBedPoint, ICE_BED_IDS, ICE_BEDS, type IceBedId } from "../../utils/iceBed";

const API = import.meta.env.VITE_API_BASE_URL ?? "";

/**
 * Modelled bed beneath an ice sheet as PNG tiles. Not pickable (a BitmapLayer picks its whole quad,
 * transparent pixels included): clicks resolve through `pickIceBed`.
 * maxZoom: one tile pixel is then finer than the grid (72°N at z7 about 380 m, 75°S at z6 about 630 m).
 * Web-mercator tiles end at 85.05°S, so the area around the south pole stays empty.
 */
function iceBedLayer(id: IceBedId, cacheVersion: number | string, onError: (name: string) => void) {
  const { edition, title, bounds: [w, s, e, n], maxZoom } = ICE_BEDS[id];
  return new TileLayer({
    id: `${id}-raster`,
    data: `${API}/api/v1/${id}/raster/{z}/{x}/{y}.png?v=${cacheVersion}-${edition}`,
    minZoom: 0, maxZoom, tileSize: 256, refinementStrategy: "no-overlap",
    extent: [w, Math.max(s, -85.05), e, n],
    opacity: 0.85,
    pickable: false,
    onTileError: () => onError(title),
    renderSubLayers: (props: any) => new BitmapLayer(props, {
      data: undefined, image: props.data,
      bounds: [props.tile.boundingBox[0][0], props.tile.boundingBox[0][1],
               props.tile.boundingBox[1][0], props.tile.boundingBox[1][1]],
    }),
  });
}

/** Spread the result into the layer list: a nested array would escape the z-order sort. */
export const iceBedLayers = (active: ReadonlySet<string>, cacheVersion: number | string, onError: (name: string) => void) =>
  ICE_BED_IDS.filter((id) => active.has(id)).map((id) => iceBedLayer(id, cacheVersion, onError));

/** Selection for a click, or null when no active bed layer has grounded ice there (the panel then stays closed). */
export async function pickIceBed(active: ReadonlySet<string>, coordinate: number[]) {
  const lat = coordinate[1];
  const lon = wrapLongitude(coordinate[0]);
  const id = ICE_BED_IDS.find((b) => {
    const [w, s, e, n] = ICE_BEDS[b].bounds;
    return active.has(b) && lat >= s && lat <= n && lon >= w && lon <= e;
  });
  if (!id) return null;
  try {
    if (!(await fetchIceBedPoint(id, lat, lon)).covered) return null;
  } catch {
    // Open the panel anyway: it repeats the request and says that it failed.
  }
  // Unrounded, the same id a share link rebuilds (pointFromLink), so the two never stack.
  return { id: `${id}:${lat},${lon}`, layer: id, properties: { _lat: lat, _lon: lon } };
}
