// SPDX-License-Identifier: AGPL-3.0-or-later
// Based on Abyssal Claims — © 2026 Michal Mazurowski — https://something-rare.com

import { useState, useEffect } from "react";
import { SEA_LAYER_IDS } from "../types/layers";
import { LAND_LAYER_IDS } from "../types/landLayers";
import { applyHiddenLayers } from "./hiddenLayers";

export interface LayerConfig {
  id: string;
  order_idx: number;
  default_on: boolean;
  modes: string[];
}

// Mirrors backend/startup_seeds.py LAYER_DEFAULTS_PY — one-time DB seed + runtime fallback.
// KEEP IN SYNC WITH backend/startup_seeds.py LAYER_DEFAULTS_PY.
export const LAYER_DEFAULTS: LayerConfig[] = [
  // Bathymetry MUST stay at the lowest order_idx so it always renders behind
  // everything else (concessions, vents, Argo, etc.). Layers missing from this
  // list fall back to 9999 and end up on top — which would hide concessions
  // under the GEBCO shaded relief. Don't reassign without testing every layer.
  { id: "bathymetry",             order_idx: 50,   default_on: false, modes: ["ocean","continue"] },
  { id: "tectonic-plates",        order_idx: 100,  default_on: false, modes: ["ocean","continue"] },
  { id: "offshore-activities",    order_idx: 200,  default_on: false, modes: ["ocean","continue"] },
  { id: "relinquished-areas",     order_idx: 300,  default_on: true,  modes: ["ocean","continue"] },
  { id: "reserved-areas",         order_idx: 400,  default_on: true,  modes: ["ocean","continue"] },
  { id: "apeis",                  order_idx: 500,  default_on: true,  modes: ["ocean","continue"] },
  { id: "eez",                    order_idx: 600,  default_on: false, modes: ["ocean","continue"] },
  { id: "protected-marine-sites", order_idx: 700,  default_on: true,  modes: ["ocean","continue"] },
  { id: "contracts",              order_idx: 800,  default_on: true,  modes: ["ocean","continue"] },
  { id: "seamounts",              order_idx: 900,  default_on: false, modes: ["ocean","continue"] },
  { id: "biodiversity-hotspots",  order_idx: 1000, default_on: true,  modes: ["ocean","continue"] },
  // OBIS plankton (stage 2): under the OBIS species dots (1000), above the seamounts (900).
  // Pinned by deck-layer-z-order.test.ts.
  { id: "plankton-occurrences",   order_idx: 950,  default_on: false, modes: ["ocean","continue"] },
  // IMOS zooplankton (AusCPR + NRS): next to the OBIS plankton layer, above it. KEEP IN SYNC with startup_seeds.py.
  { id: "imos-zooplankton",      order_idx: 960,  default_on: false, modes: ["ocean","continue"] },
  { id: "monitoring-density",     order_idx: 1100, default_on: false, modes: ["ocean","continue"] },
  { id: "noise-risk",             order_idx: 1200, default_on: false, modes: ["ocean","continue"] },
  { id: "hydrophone-stations",    order_idx: 1250, default_on: false, modes: ["ocean","continue"] },
  { id: "argo",                   order_idx: 1300, default_on: true,  modes: ["ocean","continue"] },
  { id: "hydrothermal-vents",     order_idx: 1400, default_on: true,  modes: ["ocean","continue"] },
  { id: "oceansites",             order_idx: 1500, default_on: true,  modes: ["ocean","continue"] },
  { id: "onc",                    order_idx: 1600, default_on: true,  modes: ["ocean","continue"] },
  { id: "chess",                  order_idx: 1700, default_on: true,  modes: ["ocean","continue"] },
  { id: "deepdata-stations",      order_idx: 1750, default_on: false, modes: ["ocean","continue"] },
  { id: "submarine-cables",       order_idx: 1800, default_on: false, modes: ["ocean","continue"] },
  { id: "offshore-pipelines",     order_idx: 1810, default_on: false, modes: ["ocean","continue"] },
  { id: "onc-instruments",        order_idx: 1900, default_on: true,  modes: ["ocean","continue"] },
  { id: "ports",                  order_idx: 2000, default_on: false, modes: ["ocean","continue"] },
  { id: "ocean-currents",         order_idx: 2050, default_on: false, modes: ["ocean","continue"] },
  // The four ambient colour fields (WOA, oxygen, ocean-carbon, CO2-surface) sit in
  // the low band 75-78, under every point layer, like their siblings at 68-74. They
  // were 2075-2082 — above memento/geotraces/wod-oxygen — and only looked right while
  // their unmapped deck ids forced them to the very top anyway. The sort needs the
  // number to be right now. Pinned by deck-layer-z-order.test.ts.
  { id: "woa-climatology",        order_idx: 75, default_on: false, modes: ["ocean","continue"] },
  { id: "oxygen-deox",            order_idx: 76, default_on: false, modes: ["ocean","continue"] },
  { id: "wod-oxygen",             order_idx: 2077, default_on: false, modes: ["ocean","continue"] },
  { id: "ocean-nutrients-model",  order_idx: 73,   default_on: false, modes: ["ocean","continue"] },
  { id: "ocean-colour-satellite", order_idx: 74,   default_on: false, modes: ["ocean","continue"] },
  { id: "geotraces",             order_idx: 2074, default_on: false, modes: ["ocean","continue"] },
  { id: "memento",               order_idx: 2078, default_on: false, modes: ["ocean","continue"] },
  { id: "surface-water",          order_idx: 2100, default_on: false, modes: ["land"] },
  { id: "forest-loss",            order_idx: 2200, default_on: false, modes: ["land"] },
  { id: "carbon-flux",            order_idx: 2300, default_on: false, modes: ["land"] },
  { id: "soil-carbon",            order_idx: 2400, default_on: false, modes: ["land"] },
  { id: "water-risk",             order_idx: 2500, default_on: false, modes: ["land"] },
  { id: "mining-footprints",      order_idx: 2600, default_on: true,  modes: ["land"] },
  { id: "tailings",               order_idx: 2900, default_on: false, modes: ["land"] },
  { id: "fires",                  order_idx: 3000, default_on: true,  modes: ["land"] },
  { id: "air-quality",            order_idx: 3100, default_on: true,  modes: ["land"] },
  { id: "landslides",             order_idx: 3200, default_on: false, modes: ["land"] },
  { id: "dams",                   order_idx: 3300, default_on: false, modes: ["land"] },
  { id: "ais-live",               order_idx: 3400, default_on: false, modes: ["ocean","continue"] },
  { id: "vessel-events",          order_idx: 3500, default_on: false, modes: ["ocean","continue"] },
  { id: "arctic-rivers",          order_idx: 2079, default_on: false, modes: ["ocean","continue"] },
  { id: "methane-seeps",          order_idx: 2080, default_on: false, modes: ["ocean","continue"] },
  { id: "ocean-carbon",           order_idx: 77, default_on: false, modes: ["ocean","continue"] },
  { id: "ocean-co2-surface",      order_idx: 78, default_on: false, modes: ["ocean","continue"] },
  // Point layer (bottle casts) in the point band, above every field at 68-78. 2093 and not a
  // free 2081/2082: databases not yet UPDATEd still hold the fields at the old 2075-2082.
  { id: "glodap-points",          order_idx: 2093, default_on: false, modes: ["ocean","continue"] },
  { id: "argo-oxygen-points",     order_idx: 2094, default_on: false, modes: ["ocean","continue"] },
  // SOCAT v2026 observation points; Measurements REPLACE the ocean-co2-surface field. KEEP IN SYNC with startup_seeds.py.
  { id: "socat-points",           order_idx: 2095, default_on: false, modes: ["ocean","continue"] },
  // WOD23 casts; Measurements REPLACE the woa-climatology field. KEEP IN SYNC with startup_seeds.py.
  { id: "wod-casts",              order_idx: 2096, default_on: false, modes: ["ocean","continue"] },
  { id: "marine-carbon",          order_idx: 70,   default_on: false, modes: ["ocean","continue"] },
  { id: "sios-svalbard",          order_idx: 2083, default_on: false, modes: ["ocean","continue"] },
  { id: "arctic-catchments",      order_idx: 2084, default_on: false, modes: ["ocean","continue"] },
  { id: "seabed-substrate",       order_idx: 70,   default_on: false, modes: ["ocean","continue"] },
  { id: "arctic-sediment-carbon", order_idx: 2085, default_on: false, modes: ["ocean","continue"] },
  { id: "marhys",                 order_idx: 2087, default_on: false, modes: ["ocean","continue"] },
  { id: "permafrost-thaw",        order_idx: 2086, default_on: false, modes: ["ocean","continue"] },
  { id: "mosaic-sediment",        order_idx: 2088, default_on: false, modes: ["ocean","continue"] },
  { id: "coastdom",               order_idx: 2089, default_on: false, modes: ["ocean","continue"] },
  { id: "greenland-primary-production", order_idx: 2090, default_on: false, modes: ["ocean","continue"] },
  // Forced into this registry by the FE↔BE parity test; not added to the
  // export registry, DATA-LICENCES inventory counts, llms.txt or SEO.
  { id: "greenland-sea-poc-aoc2025", order_idx: 2091, default_on: false, modes: ["ocean","continue"] },
  // Not added to the export registry, DATA-LICENCES inventory counts,
  // llms.txt, sitemap or public API docs — same as its sibling above.
  { id: "svalbard-fjords-primary-production", order_idx: 2092, default_on: false, modes: ["ocean","continue"] },
  { id: "vme-suitability",        order_idx: 68,   default_on: false, modes: ["ocean","continue"] },
  { id: "ocean-acidification",    order_idx: 69,   default_on: false, modes: ["ocean","continue"] },
  { id: "coral-acid-exposure",    order_idx: 71,   default_on: false, modes: ["ocean","continue"] },
  // Our own modelled bed beneath the Greenland Ice Sheet: lowest of the colour fields, under every point layer.
  { id: "antarctica-bed",         order_idx: 66,   default_on: false, modes: ["ocean","continue"] },
  { id: "greenland-bed",          order_idx: 67,   default_on: false, modes: ["ocean","continue"] },
  { id: "cumulative-human-impact", order_idx: 72,  default_on: false, modes: ["ocean","continue"] },
];

// Maps deck.gl layer `.id` to toggle group id for ordering in Map3D.tsx.
// Only entries that differ from the toggle id are listed; others pass through as-is.
export const DECK_TO_TOGGLE: Record<string, string> = {
  "seamounts-dots": "seamounts",  // the flat low-zoom view of the same layer; without this the z-order falls back to 9999
  "tectonic-plates-fill":           "tectonic-plates",
  "tectonic-plates-boundaries":     "tectonic-plates",
  "offshore-zones-mvt":             "offshore-activities",
  "offshore-activities-mvt":        "offshore-activities",
  "mining-contracts-mvt":           "contracts",
  "marine-carbon-hexes":            "marine-carbon",
  // The SOCAT points' vector-tile deck layer; without this the z-order falls back to 9999 (above everything).
  "socat-points-mvt":               "socat-points",
  // The WOD casts' vector-tile deck layer; same z-order trap as above.
  "wod-casts-mvt":                  "wod-casts",
  // Hex aggregations of layers that also draw individual stations. Without
  // these two, clicking a GEOTRACES station showed its layer's time frame and
  // clicking a GEOTRACES hex of the same layer showed nothing.
  "geotraces-hexes":                "geotraces",
  "memento-hexes":                  "memento",
  "vme-suitability-hexes":          "vme-suitability",
  "ocean-acidification-raster":     "ocean-acidification",
  "ocean-acidification-hexes":      "ocean-acidification",
  "coral-acid-exposure-hexes":      "coral-acid-exposure",
  "greenland-bed-raster":           "greenland-bed",
  "antarctica-bed-raster":          "antarctica-bed",
  "cumulative-human-impact-raster": "cumulative-human-impact",
  "cumulative-human-impact-hexes":  "cumulative-human-impact",
  "biodiversity-hotspots-glow":     "biodiversity-hotspots",
  // The two zoom-dependent grid aggregations of the same layer. Without these,
  // clicking an OBIS point showed its frame and clicking an OBIS grid cell of the
  // very same data showed nothing.
  "biodiversity-hotspots-grid-coarse": "biodiversity-hotspots",
  "biodiversity-hotspots-grid-fine":   "biodiversity-hotspots",
  "argo-glow":                      "argo",
  "argo-floats-3d":                 "argo",
  // A dot on a float's drift trail is the same Argo layer, and the panel it
  // opens is an Argo panel — without this it resolved to itself and showed no
  // time frame. Caught by test_no_variant_of_an_anchored_layer_is_left_without_its_frame
  // the moment `argo` was anchored, 2026-09-15.
  "argo-trail-dot":                 "argo",
  "hydrothermal-vents-active-glow": "hydrothermal-vents",
  "hydrothermal-vents-active":      "hydrothermal-vents",
  "hydrothermal-vents-inactive":    "hydrothermal-vents",
  "onc-glow":                       "onc",
  "onc-cables":                     "submarine-cables",
  "ooi-cables":                     "submarine-cables",
  "noaa-cables":                    "submarine-cables",
  "nz-cables":                      "submarine-cables",
  "au-cables":                      "submarine-cables",
  "water-risk-mvt":                 "water-risk",
  "arctic-catchments-mvt":          "arctic-catchments",
  "offshore-pipelines-raster":      "offshore-pipelines",
  "seabed-substrate-raster":        "seabed-substrate",
  "seabed-substrate-hexes":         "seabed-substrate",
  "arctic-sediment-carbon-raster":   "arctic-sediment-carbon",
  "arctic-sediment-carbon-stations": "arctic-sediment-carbon",
  // MARHYS draws either individual samples or a density aggregation of the
  // same samples. Without this the density view sorts at 9999 — forced to the
  // top, ignoring its order_idx — and covers the layers above it.
  "marhys-density":                  "marhys",
  "mosaic-hexes":                   "mosaic-sediment",
  // Hex views of the four ambient-field layers (their sliced bitmaps are in
  // DECK_ID_PREFIX_TO_TOGGLE below). Unmapped, they sorted at 9999 — on top of
  // every point layer, ignoring order_idx.
  "woa-hexes":                      "woa-climatology",
  "oxygen-hexes":                   "oxygen-deox",
  "ocean-carbon-hexes":             "ocean-carbon",
  "ocean-co2-surface-hexes":        "ocean-co2-surface",
};

/**
 * Deck ids that carry a variable part (a sliced raster is one BitmapLayer per
 * tile, id'd by variable, month and tile index) cannot sit in DECK_TO_TOGGLE,
 * which matches exactly. They are matched by prefix here instead. Without this
 * the tiles resolve to themselves, miss `order_idx` and sort at 9999 — on top
 * of every point layer.
 */
const DECK_ID_PREFIX_TO_TOGGLE: ReadonlyArray<readonly [string, string]> = [
  ["ocean-nutrients-model-bitmap-", "ocean-nutrients-model"],
  ["ocean-colour-satellite-bitmap-", "ocean-colour-satellite"],
  // The older sliced fields. Their bitmaps were moved to the front of the layer
  // array to "render behind" (2026-06-19), which the sort undid: the ids were
  // unmapped, so they sat at 9999 and covered the dots of every layer below.
  ["woa-climatology-bitmap-", "woa-climatology"],
  ["oxygen-deox-bitmap-", "oxygen-deox"],
  ["ocean-carbon-bitmap-", "ocean-carbon"],
  ["ocean-co2-surface-bitmap-", "ocean-co2-surface"],
  ["ocean-acidification-bitmap-", "ocean-acidification"],
];

/** The toggle id a deck.gl layer id belongs to (exact map first, then prefixes). */
export function toggleIdForDeckLayer(deckId: string): string {
  const exact = DECK_TO_TOGGLE[deckId];
  if (exact) return exact;
  const hit = DECK_ID_PREFIX_TO_TOGGLE.find(([prefix]) => deckId.startsWith(prefix));
  return hit ? hit[1] : deckId;
}

/** Flatten any depth of nested arrays and drop null/false/undefined entries. */
function flattenDeckLayers(raw: readonly unknown[], out: unknown[] = []): unknown[] {
  for (const item of raw) {
    if (Array.isArray(item)) flattenDeckLayers(item, out);
    else if (item) out.push(item);
  }
  return out;
}

/**
 * The deck.gl layer list in draw order: flat, falsy entries dropped, sorted by the
 * `order_idx` of each layer's toggle (see `toggleIdForDeckLayer`), stable for equal
 * order. A layer whose toggle has no order_idx sorts last (9999) — on top.
 *
 * ⛔ Flatten FIRST. `layersRaw` in Map3D holds the sliced field bitmaps as one nested
 * array per layer (one BitmapLayer per tile, built with `tiles.map`), and deck.gl is happy
 * with that. A sort that reads `.id` off such an array gets undefined, so the whole
 * slice set resolved to 9999 and was drawn on top of every point layer — whatever the
 * id maps or the order_idx say. That kept the WOA field over MEMENTO after both had
 * been fixed (2026-10-06); the mapping tests passed because they fed ids, not the
 * list the map really builds.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function sortDeckLayers(raw: readonly unknown[], layerOrder: readonly LayerConfig[]): any[] {
  const flat = flattenDeckLayers(raw);
  if (!layerOrder.length) return flat;
  const orderMap = new Map(layerOrder.map((c) => [c.id, c.order_idx]));
  const rank = (layer: unknown): number => {
    const id = (layer as { id?: string }).id ?? "";
    return orderMap.get(toggleIdForDeckLayer(id)) ?? 9999;
  };
  return flat
    .map((layer, i) => ({ layer, i, r: rank(layer) }))
    .sort((a, b) => a.r - b.r || a.i - b.i)
    .map((x) => x.layer);
}

const LS_KEY = "abyssal_layer_config";
const LS_TTL_MS = 60 * 1000; // visibility must be fresh — a disabled layer disappears within ~1 min

/** Merge LAYER_DEFAULTS into API response so any layer added to the frontend
 * before the backend's layer_config table is updated still gets its order_idx
 * (otherwise sorting falls back to 9999 → renders on top of everything). */
function mergeDefaults(apiData: LayerConfig[]): LayerConfig[] {
  const present = new Set(apiData.map(d => d.id));
  const missing = LAYER_DEFAULTS.filter(d => !present.has(d.id));
  return [...apiData, ...missing];
}

/** The enabled-layer id set from a successful API response (which returns only
 *  status='enabled' rows). null means "unknown / fetch failed" → callers allow all. */
export function deriveEnabledIds(apiData: LayerConfig[] | null): Set<string> | null {
  return applyHiddenLayers(apiData ? new Set(apiData.map(d => d.id)) : null, knownLayerIds());
}

/** Every layer id the app can render — what "allow-all" means once some ids are
 *  hidden per environment (HIDDEN_LAYERS) and null can no longer express it. */
function knownLayerIds(): Set<string> {
  return new Set<string>([...LAYER_DEFAULTS.map(d => d.id), ...SEA_LAYER_IDS, ...LAND_LAYER_IDS]);
}

/** The enabled set before /layer-config has answered: null (allow-all) unless the
 *  environment hides layers, in which case they must be hidden from the first paint. */
export function initialEnabledIds(): Set<string> | null {
  return applyHiddenLayers(null, knownLayerIds());
}

export async function fetchLayerConfig(): Promise<{ config: LayerConfig[]; enabledIds: Set<string> | null }> {
  // 1. localStorage cache (short TTL) — cached payload is the enabled-only API data.
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (raw) {
      const { ts, data } = JSON.parse(raw) as { ts: number; data: LayerConfig[] };
      if (Date.now() - ts < LS_TTL_MS) {
        return { config: mergeDefaults(data), enabledIds: deriveEnabledIds(data) };
      }
    }
  } catch {}

  // 2. API (5s timeout)
  try {
    const ctrl = new AbortController();
    const tid = setTimeout(() => ctrl.abort(), 5000);
    const res = await fetch("/api/v1/map/layer-config", { signal: ctrl.signal });
    clearTimeout(tid);
    if (res.ok) {
      const data: LayerConfig[] = await res.json();
      try { localStorage.setItem(LS_KEY, JSON.stringify({ ts: Date.now(), data })); } catch {}
      return { config: mergeDefaults(data), enabledIds: deriveEnabledIds(data) };
    }
  } catch {}

  // 3. Hardcoded fallback — allow-all (enabledIds null) so a backend outage NEVER blanks the map.
  console.warn("[layerConfig] using hardcoded LAYER_DEFAULTS fallback (allow-all)");
  return { config: LAYER_DEFAULTS, enabledIds: initialEnabledIds() };
}

export function useLayerConfig(): [LayerConfig[], boolean, Set<string> | null] {
  const [config, setConfig] = useState<LayerConfig[]>(LAYER_DEFAULTS);
  const [enabledIds, setEnabledIds] = useState<Set<string> | null>(initialEnabledIds);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    fetchLayerConfig().then(({ config, enabledIds }) => {
      setConfig(config);
      setEnabledIds(enabledIds);
      setLoaded(true);
    });
  }, []);

  return [config, loaded, enabledIds];
}
