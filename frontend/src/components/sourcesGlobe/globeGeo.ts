/** Pure helpers of the /map-sources globe: no map, no DOM. */
import type { Kind } from "./sourcesGlobeText";

export const KIND_COLOR: Record<Kind, string> = { depth: "#38bdf8", land: "#f59e0b", imagery: "#a78bfa" };

export interface RegionProps {
  id: string;
  layer: string;
  kind: Kind;
  sources: string[];
  background: boolean;
  bounds: [number, number, number, number];
  label: [number, number];
  shape: string;
}
export interface RegionFeature {
  type: "Feature";
  properties: RegionProps;
  geometry: { type: string; coordinates: unknown };
}
export interface RegionCollection { type: "FeatureCollection"; features: RegionFeature[] }

/** Size of the bounds in square degrees, to draw big regions first and small ones on top. */
export function boundsArea(b: [number, number, number, number]): number {
  return Math.abs(b[2] - b[0]) * Math.abs(b[3] - b[1]);
}

export function drawOrder(fc: RegionCollection): RegionFeature[] {
  return [...fc.features].sort((a, z) => boundsArea(z.properties.bounds) - boundsArea(a.properties.bounds));
}

/** Source ids that have at least one region. */
export function sourceIdsOf(fc: RegionCollection): string[] {
  return [...new Set(fc.features.flatMap((f) => f.properties.sources))];
}

/** `#src=<id>`: a region id selects that region, a source id selects every region of the source. */
export function parseHash(hash: string, fc: RegionCollection): string[] {
  const m = /(?:^#|&)src=([\w.-]+)/.exec(hash);
  if (!m) return [];
  const key = m[1];
  const own = fc.features.filter((f) => f.properties.id === key);
  if (own.length) return own.map((f) => f.properties.id);
  return fc.features.filter((f) => f.properties.sources.includes(key)).map((f) => f.properties.id);
}

/** Union of the bounds of the given regions, for fitBounds. */
export function unionBounds(feats: RegionFeature[]): [[number, number], [number, number]] | null {
  if (!feats.length) return null;
  let w = 180, s = 90, e = -180, n = -90;
  for (const f of feats) {
    const [a, b, c, d] = f.properties.bounds;
    w = Math.min(w, a); s = Math.min(s, b); e = Math.max(e, c); n = Math.max(n, d);
  }
  return [[w, s], [e, n]];
}

/** True when the globe is a whole-Earth background that must not frame the camera. */
export function isWorldwide(f: RegionFeature): boolean {
  const [w, , e] = f.properties.bounds;
  return e - w >= 359;
}

/** Visible kinds -> should the `land` raster of the basemap show. Depth alone hides it. */
export function showLandRaster(on: Record<Kind, boolean>): boolean {
  return on.land || on.imagery;
}

export function featuresOfSource(fc: RegionCollection, sourceId: string): string[] {
  return fc.features.filter((f) => f.properties.sources.includes(sourceId)).map((f) => f.properties.id);
}
