// SPDX-License-Identifier: AGPL-3.0-or-later
// Based on Abyssal Claims — © 2026 Michal Mazurowski — https://something-rare.com

// Names and borders of the basemap on the globe. MapLibre draws them on the flat map; here the same vector tiles
// (style source `labels`) go through deck.gl, with the style's colours and close to its sizes.

import { useMemo, useState } from "react";
import type { Layer } from "@deck.gl/core";
import { PathStyleExtension } from "@deck.gl/extensions";
import { GeoJsonLayer, TextLayer } from "@deck.gl/layers";
import { MVTLayer } from "@deck.gl/geo-layers";
import type { StyleSpecification } from "maplibre-gl";
import { ON_GLOBE, TILE_WAIT_MS, WORLD, fetchTile } from "./globeBasemap";
import { scaleZoom, zoomAdjust, type GlobeViewState } from "./globeView";
import { HORIZON_CULL, NAMES_CULL } from "./horizonCull";

type Kind = "countries" | "marine" | "islands" | "places";
interface Label { kind: Kind; text: string; lon: number; lat: number; rank: number; capital: boolean }
interface Placed extends Label { size: number }

const NAMED = new Set<string>(["countries", "marine", "islands", "places"]);
const DASH = new PathStyleExtension({ dash: true });

/** Text size at [zoom, size for each rank step] stops, as in the style. */
const SIZES: Record<Kind, { steps: number[]; stops: Array<[number, number[]]> }> = {
  countries: { steps: [4], stops: [[1, [10, 9]], [4, [14, 12]], [7, [19, 16]]] },
  marine: { steps: [1, 3], stops: [[1, [13, 11, 11]], [4, [17, 14, 12]], [8, [24, 19, 15]]] },
  islands: { steps: [], stops: [[3, [10]], [8, [13]], [12, [16]]] },
  places: { steps: [5, 7], stops: [[2, [12, 10.5, 9.5]], [5, [15, 13, 11.5]], [8, [18, 15, 13]], [12, [21, 18, 14]]] },
};
/** Who gives way when two names collide: a lower number stays. */
const PRIORITY: Record<Kind, number> = { countries: 0, marine: 0.5, places: 2, islands: 2.5 };

function sizeAt({ kind, rank }: Label, zoom: number): number {
  const { steps, stops } = SIZES[kind];
  const col = steps.filter((s) => rank >= s).length;
  const k = stops.findIndex(([z]) => z >= zoom);
  if (k === 0) return stops[0][1][col];
  if (k < 0) return stops[stops.length - 1][1][col];
  const [z0, a] = stops[k - 1], [z1, b] = stops[k];
  return a[col] + ((zoom - z0) / (z1 - z0)) * (b[col] - a[col]);
}

/** Lines of at most `max` characters, broken between words. */
function wrap(text: string, max: number): string {
  const lines: string[] = [];
  for (const word of text.split(" ")) {
    const last = lines[lines.length - 1];
    if (last !== undefined && last.length + word.length < max) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  return lines.join("\n");
}

/** Names that fit without touching, the most important first. Measured on the ground (east and north of each other), not
 *  on the screen, so turning the globe changes nothing and the names do not flicker during a drag. */
export function placeLabels(labels: readonly Label[], view: GlobeViewState): Placed[] {
  const pxPerDeg = (256 * 2 ** scaleZoom(view) * Math.PI) / 180;
  const zoom = scaleZoom(view) + zoomAdjust(0);
  const kept: Array<{ label: Placed; w: number; h: number }> = [];
  const sorted = [...labels].sort((a, b) => a.rank + PRIORITY[a.kind] - b.rank - PRIORITY[b.kind]);
  for (const l of sorted) {
    if (l.kind === "countries" && zoom > 8.5) continue;
    const size = sizeAt(l, zoom);
    const text = wrap(l.kind === "countries" ? l.text.toUpperCase() : l.text, 14);
    const lines = text.split("\n");
    const w = Math.max(...lines.map((s) => s.length)) * size * (l.kind === "countries" ? 0.72 : 0.58) + 8;
    const h = lines.length * size * 1.2 + 6;
    const clash = kept.some((k) => {
      const dLon = Math.abs(((k.label.lon - l.lon + 540) % 360) - 180);
      return dLon * Math.cos((l.lat * Math.PI) / 180) * pxPerDeg < (k.w + w) / 2 && Math.abs(k.label.lat - l.lat) * pxPerDeg < (k.h + h) / 2;
    });
    if (!clash) kept.push({ label: { ...l, text, size }, w, h });
    if (kept.length >= 300) break;
  }
  return kept.map((k) => k.label);
}

function readLabels(tiles: any[], lang: string): Label[] {
  const seen = new Map<string, Label>();
  for (const tile of tiles) {
    for (const f of Array.isArray(tile.content) ? tile.content : []) {
      const p = f.properties;
      if (!NAMED.has(p?.layerName) || f.geometry?.type !== "Point") continue;
      const text = p[`name_${lang}`] ?? p.name_en ?? p.name;
      const [lon, lat] = f.geometry.coordinates;
      if (text) seen.set(`${p.layerName}:${text}:${Math.round(lat)}`, { kind: p.layerName, text, lon, lat, rank: p.rank ?? 9, capital: p.capital === 1 });
    }
  }
  return [...seen.values()];
}

const LOOKS: Array<{ id: string; weight: string; colour: number[]; of: (l: Placed) => boolean }> = [
  { id: "marine", weight: "italic 400", colour: [207, 230, 255], of: (l) => l.kind === "marine" },
  { id: "islands", weight: "italic 400", colour: [232, 240, 224], of: (l) => l.kind === "islands" },
  { id: "places", weight: "400", colour: [255, 255, 255], of: (l) => l.kind === "places" && !l.capital },
  { id: "bold", weight: "700", colour: [255, 255, 255], of: (l) => l.kind === "countries" || (l.kind === "places" && l.capital) },
];

/** `view` is the view at rest: nothing here is rebuilt while the reader drags. */
export function useGlobeLabels(style: StyleSpecification | null, lang: string, view: GlobeViewState, zoomOffset: number): Layer[] {
  const [labels, setLabels] = useState<Label[]>([]);
  const source = style?.sources.labels;
  const url = source?.type === "vector" ? source.tiles?.[0] : undefined;
  const maxZoom = (source?.type === "vector" ? source.maxzoom : undefined) ?? 10;

  const borders = useMemo(() => url && new MVTLayer({
    id: "globe-borders", data: url, minZoom: 2, maxZoom, zoomOffset, // names start at zoom 2
    extent: WORLD, pickable: false, debounceTime: TILE_WAIT_MS, ...ON_GLOBE,
    loadOptions: { core: { fetch: fetchTile } },
    onViewportLoad: (tiles: any) => setLabels(readLabels(tiles ?? [], lang)),
    updateTriggers: { onViewportLoad: lang },
    renderSubLayers: (props: any) => {
      const lines = (Array.isArray(props.data) ? props.data : []).filter((f: any) =>
        f.properties.layerName === "boundaries" && (f.properties.kind === "country" || props.tile.index.z >= 4));
      if (!lines.length) return null;
      const dashed = (f: any) => f.properties.kind !== "country" || f.properties.disputed === 1;
      return new GeoJsonLayer({
        id: `${props.id}-lines`, data: lines, pickable: false, filled: false, ...ON_GLOBE, extensions: [HORIZON_CULL, DASH],
        getLineColor: (f: any) => (f.properties.kind === "country" ? [255, 255, 255, dashed(f) ? 190 : 215] : [255, 255, 255, 100]),
        getLineWidth: (f: any) => (f.properties.kind === "country" ? 1 : 0.7), lineWidthUnits: "pixels",
        getDashArray: (f: any) => (dashed(f) ? [4, 3] : [0, 0]),
      } as any);
    },
  } as any), [url, maxZoom, lang, zoomOffset]);

  const step = Math.round(scaleZoom(view) * 4) / 4;
  const placed = useMemo(
    () => placeLabels(labels, { longitude: 0, latitude: 0, zoom: step + zoomAdjust(0) }),
    [labels, step],
  );

  return useMemo(() => [
    ...(borders ? [borders] : []),
    ...LOOKS.map(({ id, weight, colour, of }) => new TextLayer<Placed>({
      id: `globe-names-${id}`, data: placed.filter(of), pickable: false, extensions: [NAMES_CULL],
      parameters: { ...ON_GLOBE.parameters, cullMode: "none" }, // ⛔ deck culls back faces on the globe, and its letters are back faces
      getPosition: (l: Placed) => [l.lon, l.lat], getText: (l: Placed) => l.text, getSize: (l: Placed) => l.size, getColor: colour,
      fontFamily: '"Noto Sans", "Helvetica Neue", Arial, sans-serif', fontWeight: weight, characterSet: "auto",
      fontSettings: { sdf: true, fontSize: 48, buffer: 8, radius: 16 }, outlineWidth: 3, outlineColor: [6, 20, 40, 230],
    } as any)),
  ], [borders, placed]);
}
