// SPDX-License-Identifier: AGPL-3.0-or-later
// Based on Abyssal Claims — © 2026 Michal Mazurowski — https://something-rare.com

import { useEffect, useMemo, useState } from "react";
import type { Layer } from "@deck.gl/core";
import { BitmapLayer } from "@deck.gl/layers";
import { TileLayer } from "@deck.gl/geo-layers";
import type { StyleSpecification } from "maplibre-gl";
import { DARK, switchOn, useBasemapSettings } from "../map3d/basemapSettings";
import { abyssalBasemapStyle } from "../map3d/viewState";
import { GlobeBitmapLayer } from "./globeBitmapLayer";
import { HORIZON_CULL } from "./horizonCull";

type Extent = [number, number, number, number];

/** Layers on one sphere fight in the depth buffer: depth is off, the array order is the draw order, HORIZON_CULL hides the far side. */
export const ON_GLOBE = { parameters: { depthCompare: "always", depthWriteEnabled: false }, extensions: [HORIZON_CULL] } as const;
/** Without an extent deck draws no tiles while the view zoom is below a layer's minZoom. */
export const WORLD: Extent = [-180, -85.0511, 180, 85.0511];
type Look = { tintColor?: [number, number, number]; desaturate?: number; opacity?: number };

/** What deck can do of the style's raster paint: the light style darkens the sea floor x0.85, the dark one everything,
 *  with less colour. `raster-brightness-min` and `raster-contrast` have no counterpart and are left out. */
function lookOf(paint: Record<string, unknown> | undefined): Look {
  const max = paint?.["raster-brightness-max"], sat = paint?.["raster-saturation"];
  const v = typeof max === "number" ? Math.round(max * 255) : null;
  return { ...(v !== null ? { tintColor: [v, v, v] as [number, number, number] } : {}), ...(typeof sat === "number" && sat < 0 ? { desaturate: -sat } : {}) };
}

export interface RasterSpec { id: string; url: string; minZoom: number; maxZoom: number; extent: Extent; look: Look }

/** The raster sources of the live basemap style, in its own order. Labels and borders (vector): globeLabels.ts. */
export function rasterSpecs(style: StyleSpecification | null): RasterSpec[] {
  const out: RasterSpec[] = [];
  for (const layer of style?.layers ?? []) {
    if (layer.type !== "raster") continue;
    const s = style!.sources[layer.source];
    if (s?.type !== "raster" || !s.tiles?.[0] || out.some((o) => o.id === layer.source)) continue;
    const b = (s.bounds as Extent | undefined) ?? WORLD;
    out.push({
      id: layer.source, url: s.tiles[0], minZoom: s.minzoom ?? 0, maxZoom: s.maxzoom ?? 22,
      extent: [b[0], Math.max(b[1], WORLD[1]), b[2], Math.min(b[3], WORLD[3])],
      look: lookOf(layer.paint as Record<string, unknown> | undefined),
    });
  }
  return out;
}

/** Tiles are asked for only once the view has stood still this long: a flight passes thousands that nobody would see. */
export const TILE_WAIT_MS = 120;
const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));

/** The tile server answers 429 when asked too fast. ⛔ Never take that for "no tile here": the layer keeps the answer, and
 *  the reader would see a hole in the sea floor for the rest of the visit. */
export async function fetchTile(url: string, init?: RequestInit): Promise<Response> {
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(url, init);
    if ((res.status !== 429 && res.status < 500) || attempt === 5) return res;
    await pause(400 * attempt + Math.random() * 300);
    init?.signal?.throwIfAborted();
  }
}

/** One tile; null where the server has none (204, 404) or deck asks below the source's first zoom for far ground. */
async function loadTile(url: string, minZoom: number, { x, y, z }: { x: number; y: number; z: number }, signal?: AbortSignal) {
  if (z < minZoom) return null;
  const res = await fetchTile(url.replace("{z}", String(z)).replace("{x}", String(x)).replace("{y}", String(y)), { signal });
  if (res.status === 429 || res.status >= 500) throw new Error(`tile ${res.status}`); // not kept: asked for again when next in view
  if (res.status !== 200) return null;
  const blob = await res.blob();
  return blob.size ? createImageBitmap(blob) : null;
}

/** Web-mercator raster tiles on the sphere. HTTP/2 host, so more than deck's 6 requests at a time. */
export function rasterTiles(id: string, s: Omit<RasterSpec, "id" | "look">, zoomOffset: number, look: Look = {}) {
  return new TileLayer({
    id, zoomOffset, maxRequests: 12, debounceTime: TILE_WAIT_MS, data: s.url, tileSize: 256, minZoom: s.minZoom, maxZoom: s.maxZoom, extent: s.extent, ...ON_GLOBE,
    getTileData: ({ index, signal }: any) => loadTile(s.url, s.minZoom, index, signal),
    updateTriggers: { renderSubLayers: JSON.stringify(look) }, // deck keeps drawn tiles: without it light/dark would not repaint them
    renderSubLayers: (props: any) => {
      if (!props.data) return null;
      const { west, south, east, north } = props.tile.bbox;
      return new BitmapLayer({
        id: `${props.id}-bmp`, image: props.data, bounds: [west, south, east, north],
        _imageCoordinateSystem: "cartesian", ...ON_GLOBE, ...look,
      } as any);
    },
  } as any);
}

/** A plate-carree image around a pole, where web-mercator tiles do not reach.
 *  ⛔ No mipmaps: meridians converge at the pole, so the GPU would pick a very small copy of the image there and draw
 *  radial streaks that look like terrain. */
export const poleImage = (id: string, image: unknown, bounds: Extent, look: Look & { onError?: () => boolean } = {}) =>
  new GlobeBitmapLayer({ id, image, bounds, _imageCoordinateSystem: "lnglat",
    textureParameters: { minFilter: "linear", magFilter: "linear", mipmapFilter: "nearest", lodMaxClamp: 0, addressModeU: "clamp-to-edge", addressModeV: "clamp-to-edge" }, pickable: false, ...ON_GLOBE, ...look } as any);

/** South of 85.05°S the basemap has no tiles: the ice sheet's own colour closes the gap. */
function iceColour(): HTMLCanvasElement {
  const c = Object.assign(document.createElement("canvas"), { width: 8, height: 8 });
  const ctx = c.getContext("2d");
  if (ctx) { ctx.fillStyle = "#c0c6c9"; ctx.fillRect(0, 0, 8, 8); }
  return c;
}

/** What the globe adds to the style's own sources. */
const CAP_CREDIT = '<a href="https://doi.org/10.17043/ibcao-5.2">IBCAO 5.2</a> (ODC-By 1.0)';

/** The published style plus the overlay the admin switched on for the map (rivers), so both views show the same ground.
 *  ⛔ Not the map's style itself: at another shading it draws the floor from two blended sets, which deck cannot do. */
function withMapOverlay(style: StyleSpecification, map: string | StyleSpecification | undefined): StyleSpecification {
  const sources = { ...style.sources, "globe-arctic-cap": { type: "raster" as const, tiles: [], attribution: CAP_CREDIT } };
  const id = "arctic_rivers";
  const river = typeof map === "object" ? map.layers.find((l) => l.id === id) : undefined;
  if (typeof map !== "object" || !river || !map.sources[id]) return { ...style, sources };
  const at = style.layers.findIndex((l) => l.id === "arctic_relief") + 1;
  return {
    ...style, metadata: map.metadata, sources: { ...sources, [id]: map.sources[id] },
    layers: [...style.layers.slice(0, at), river, ...style.layers.slice(at)],
  };
}

export function useGlobeStyle(language: string, mapStyle: string | StyleSpecification | undefined) {
  const [style, setStyle] = useState<StyleSpecification | null>(null);
  const [failed, setFailed] = useState(false);
  const dark = useBasemapSettings((s) => switchOn(s, DARK));
  useEffect(() => {
    const ctrl = new AbortController();
    const get = (inDark: boolean) => fetch(abyssalBasemapStyle(language, undefined, inDark), { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))));
    (dark ? get(true).catch(() => get(false)) : get(false))
      .then((s) => { setStyle(s); setFailed(false); })
      .catch(() => { if (!ctrl.signal.aborted) setFailed(true); });
    return () => ctrl.abort();
  }, [language, dark]);
  return { style: useMemo(() => style && withMapOverlay(style, mapStyle), [style, mapStyle]), failed };
}

/** `zoom` and `zoomOffset` are those of the view at rest: a new value rebuilds the tile layers. */
export function useGlobeBasemap(style: StyleSpecification | null, zoom: number, zoomOffset: number): Layer[] {
  const ice = useMemo(iceColour, []);
  const specs = useMemo(() => rasterSpecs(style), [style]);
  // A tier below its first zoom would fetch every one of its tiles in view; rebuild only when a tier is crossed.
  const tiers = specs.map((s) => (Math.ceil(zoom) + zoomOffset + 1 >= s.minZoom ? "1" : "0")).join("");
  // Until the relief tiles are drawn the sea floor is smooth, and the sharp cap would stand out in it as a grainy disc.
  const capSize = tiers[specs.findIndex((s) => s.id === "depth_far")] === "0" ? "far" : "8192";
  // The pole pictures follow the ground next to them.
  const sea = specs.find((s) => s.id === "gebco")?.look, land = specs.find((s) => s.id === "land")?.look;
  return useMemo(() => [
    poleImage("globe-cap-north", `/globe-assets/arctic-cap-4326-83-90-${capSize}.jpg`, [-180, 83, 180, 90], sea),
    poleImage("globe-cap-south", ice, [-180, -90, 180, -84.9], land),
    ...specs.filter((_, i) => tiers[i] === "1").map((s) => rasterTiles(`globe-${s.id}`, s, zoomOffset, s.look)),
  ], [specs, tiers, ice, zoomOffset, capSize, sea, land]);
}
