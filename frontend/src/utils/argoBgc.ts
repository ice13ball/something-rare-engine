// SPDX-License-Identifier: AGPL-3.0-or-later
// Based on Abyssal Claims — © 2026 Michal Mazurowski — https://something-rare.com

import { rampColor } from "../components/map3d/colors";
import { ARGO_NO_VALUE_RGBA } from "./argoOxygenPoints";

const API = import.meta.env.VITE_API_BASE_URL ?? "";

/** The BGC variables of /api/v1/argo-bgc (closed list: also the legal values of the shared `argoBgcVariable`). */
export const ARGO_BGC_VARIABLES = [
  "CHLA", "BBP700", "NITRATE", "PH_IN_SITU_TOTAL", "DOWNWELLING_PAR", "DOWN_IRRADIANCE490",
] as const;
export type ArgoBgcVariable = (typeof ARGO_BGC_VARIABLES)[number];
/** "oxygen" = the existing oxygen tiles and panel, unchanged. */
export type ArgoVariableSel = "oxygen" | ArgoBgcVariable;

export const isArgoBgcVariable = (v: string): v is ArgoBgcVariable =>
  (ARGO_BGC_VARIABLES as readonly string[]).includes(v);

/** Spans decades: a log ramp. NITRATE and pH are linear. */
const LOG_VARIABLES: ReadonlySet<string> = new Set(["CHLA", "BBP700", "DOWNWELLING_PAR", "DOWN_IRRADIANCE490"]);
export const argoBgcIsLog = (v: string): boolean => LOG_VARIABLES.has(v);

export type ArgoBgcVariableMeta = {
  variable: string; units: string; n_rows: number; n_drawable: number;
  year_min: number | null; year_max: number | null;
  depth_counts?: Record<string, number>;
  range_p1_p50_p99: Record<string, [number, number, number] | null>;
};
export type ArgoBgcMeta = {
  tile_version: string | null; n_points?: number; point_min_zoom?: number; tile_max_zoom?: number;
  display_depths_m: number[]; variables: ArgoBgcVariableMeta[];
  citations?: unknown; licence?: unknown; source?: unknown;
};

export const argoBgcVarMeta = (m: ArgoBgcMeta | null | undefined, v: string): ArgoBgcVariableMeta | null =>
  m?.variables.find((x) => x.variable === v) ?? null;

export const argoBgcTileUrl = (variable: string, version: string, range: readonly [number, number] | null): string =>
  `${API}/api/v1/argo-bgc/tiles/${encodeURIComponent(variable)}/{z}/{x}/{y}.pbf?v=${encodeURIComponent(version)}`
  + (range ? `&y0=${range[0]}&y1=${range[1]}` : "");

/** By-id path of the profile a point opens: oxygen keeps its endpoint, a BGC variable uses the BGC one. */
export const argoProfilePath = (sel: string): string =>
  isArgoBgcVariable(sel) ? "/api/v1/argo-bgc/profile/" : "/api/v1/argo-oxygen/profile/";

export type ArgoBgcScale = { log: boolean; lo: number; hi: number };

/** Ramp span from the meta p1/p99 at the depth; null when meta holds none (the point is then drawn grey). */
export function argoBgcScale(vm: ArgoBgcVariableMeta | null, depth: number): ArgoBgcScale | null {
  const r = vm?.range_p1_p50_p99?.[String(depth)];
  if (!vm || !r || !Number.isFinite(r[0]) || !Number.isFinite(r[2])) return null;
  const log = argoBgcIsLog(vm.variable);
  let lo = r[0];
  const hi = r[2];
  if (log && (lo <= 0 || lo >= hi)) lo = hi > 0 ? hi / 1000 : 1e-6;
  if (!log && lo >= hi) return null;
  return { log, lo, hi: hi > lo ? hi : lo * 10 };
}

/** Sequential, colour-blind-safe (viridis-like). */
export const ARGO_BGC_RAMP = [
  { pos: 0, hex: "#440154" }, { pos: 0.25, hex: "#3b528b" }, { pos: 0.5, hex: "#21908d" },
  { pos: 0.75, hex: "#5dc863" }, { pos: 1, hex: "#fde725" },
];
const POINT_ALPHA = 235;

/** ⛔ null / non-finite = no good value: grey, never the low end of the ramp. A log ramp clamps v <= 0 to its low end. */
export function argoBgcColor(value: number | null, scale: ArgoBgcScale | null): [number, number, number, number] {
  if (value === null || !Number.isFinite(value) || !scale) return ARGO_NO_VALUE_RGBA;
  if (!scale.log) return rampColor(value, scale.lo, scale.hi, ARGO_BGC_RAMP, POINT_ALPHA);
  const v = value > 0 ? Math.log10(value) : Math.log10(scale.lo);
  return rampColor(v, Math.log10(scale.lo), Math.log10(scale.hi), ARGO_BGC_RAMP, POINT_ALPHA);
}

/** Compact number for legend ends and panel values, as sent (no unit conversion). */
export function argoBgcFmt(v: number): string {
  const a = Math.abs(v);
  if (a !== 0 && (a < 0.01 || a >= 10000)) return v.toExponential(1);
  return String(Number(v.toPrecision(3)));
}
