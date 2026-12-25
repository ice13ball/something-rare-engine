// SPDX-License-Identifier: AGPL-3.0-or-later
// Based on Abyssal Claims — © 2026 Michal Mazurowski — https://something-rare.com

import { ScatterplotLayer } from "@deck.gl/layers";
import { ON_GLOBE } from "./globeBasemap";
import type { boxInView } from "./globeView";
import { unitVector } from "./horizonCull";

/** deck.gl's heatmap colours (its defaultColorRange), few samples to many: the flat map's density view uses them. */
const RAMP: [number, number, number][] = [[255, 255, 178], [254, 217, 118], [254, 178, 76], [253, 141, 60], [240, 59, 32], [189, 0, 38]];
const RINGS = 8;
/** Radius of the globe on screen, in pixels, at scaleZoom 0 (globeView.ts). */
const GLOBE_PX = 230;

export type Box = ReturnType<typeof boxInView>;
interface Ring { position: [number, number]; radius: number; share: number }

/** Sum of a bell curve over the samples around each sampled place, relative to the densest place in view, as on the flat map. */
export function densityRings(points: readonly [number, number][], radiusPixels: number, threshold: number, scale: number, box: Box): Ring[] {
  const sites = new Map<string, { position: [number, number]; v: [number, number, number]; n: number }>();
  for (const p of points) {
    const key = `${p[0]},${p[1]}`, site = sites.get(key);
    if (site) site.n++; else sites.set(key, { position: p, v: unitVector(p[0], p[1]), n: 1 });
  }
  const list = [...sites.values()].sort((a, b) => a.v[2] - b.v[2]);
  const reach = radiusPixels / (GLOBE_PX * 2 ** scale); // in globe radii
  const sums = list.map((s) => s.n);
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length && list[j].v[2] - list[i].v[2] < reach; j++) {
      const a = list[i].v, b = list[j].v;
      const d2 = ((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2) / reach ** 2;
      if (d2 >= 1) continue;
      const w = Math.exp(-4.5 * d2);
      sums[i] += w * list[j].n;
      sums[j] += w * list[i].n;
    }
  }
  const inView = ([lon, lat]: [number, number]) => lon >= box.minLon && lon <= box.maxLon && lat >= box.minLat && lat <= box.maxLat;
  const top = sums.reduce((m, s, i) => (inView(list[i].position) ? Math.max(m, s) : m), 0);
  if (!top) return [];
  const rings: Ring[] = [];
  list.forEach((s, i) => {
    for (let k = 1; k <= RINGS; k++) {
      const share = Math.min(1, sums[i] / top) * Math.exp(-4.5 * ((k - 0.5) / RINGS) ** 2);
      if (share >= threshold) rings.push({ position: s.position, radius: (k / RINGS) * radiusPixels, share });
    }
  });
  return rings.sort((a, b) => a.share - b.share); // the densest on top
}

/** The density view of a point layer. deck's HeatmapLayer adds up its samples on a flat Mercator sheet and cannot draw on a sphere. */
export function densityOnGlobe({ id, props: p }: any, scale: number, box: Box) {
  return new ScatterplotLayer<Ring>({
    id, data: densityRings((p.data as any[]).map(p.getPosition), p.radiusPixels, p.threshold, scale, box),
    getPosition: (d: Ring) => d.position, getRadius: (d: Ring) => d.radius, radiusUnits: "pixels", billboard: true,
    getFillColor: (d: Ring) => [...RAMP[Math.min(RAMP.length - 1, Math.floor(d.share * RAMP.length))], 110 + 100 * d.share] as [number, number, number, number],
    pickable: false, ...ON_GLOBE,
  } as any);
}
