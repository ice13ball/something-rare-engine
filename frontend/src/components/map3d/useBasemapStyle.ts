// SPDX-License-Identifier: AGPL-3.0-or-later
// Based on Abyssal Claims — © 2026 Michal Mazurowski — https://something-rare.com

import { useEffect, useRef, useState } from "react";
import type { LayerSpecification, SourceSpecification, StyleSpecification } from "maplibre-gl";
import { useGlobeMode } from "../globe/globeMode";
import { BASEMAP, DEFAULT_SHADE, TILES_BASE, USE_ABYSSAL_BASEMAP, abyssalBasemapStyle } from "./viewState";

const SHADE_KEY = "abyssal_basemap_shade";
const RIVERS_KEY = "abyssal_basemap_rivers";
/** An overlay that has not arrived by then is left out: a map without rivers, never a blank map. */
const OVERLAY_TIMEOUT_MS = 4000;

/** Style metadata key: legends of the overlays that are really in the style ({ overlay id: { lang: text } }).
 *  MapAttribution reads it from the live map, so a legend shows only when its overlay does. */
export const OVERLAY_LEGENDS = "abyssal:overlay-legends";

/** `styles/overlay-*.json` of the basemap server (abyssal-basemap/docs/rzeki-arktyki-przelacznik.md).
 *  ⛔ Source, zooms, tile version and attribution stay on the server; never copy them into this code. */
interface Overlay {
  id: string;
  above: string;
  source: SourceSpecification;
  layer: LayerSpecification;
  legend?: Record<string, string>;
}

function validShade(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 1 ? Math.round(v * 20) / 20 : null;
}

function cachedShade(): number {
  try {
    const raw = localStorage.getItem(SHADE_KEY);
    return (raw === null ? null : validShade(Number(raw))) ?? DEFAULT_SHADE;
  } catch { return DEFAULT_SHADE; }
}

function cachedRivers(): boolean {
  try { return localStorage.getItem(RIVERS_KEY) === "1"; } catch { return false; }
}

/** The published `floor-shade` style with the admin's value baked in: the global-state default, and at 0
 *  the `*_str` layers hidden from the start, so their tiles are never requested (hiding them after load
 *  is too late: the first tiles are already on the wire). Sources and their attribution are untouched. */
function withShade(style: StyleSpecification, shade: number): StyleSpecification {
  const st = style as StyleSpecification & { state?: Record<string, { default: unknown }> };
  return {
    ...st,
    state: { ...(st.state ?? {}), shade: { default: shade } },
    layers: st.layers.map(l => (shade === 0 && l.id.endsWith("_str")
      ? ({ ...l, layout: { ...(l.layout ?? {}), visibility: "none" } } as LayerSpecification)
      : l)),
  } as StyleSpecification;
}

/** The overlay's layer goes right above `above`; without that layer the style is returned unchanged. */
function withOverlay(style: StyleSpecification, ov: Overlay): StyleSpecification {
  const k = style.layers.findIndex(l => l.id === ov.above);
  if (k < 0) return style;
  const meta = (style.metadata ?? {}) as Record<string, unknown>;
  return {
    ...style,
    metadata: { ...meta, [OVERLAY_LEGENDS]: { ...(meta[OVERLAY_LEGENDS] as object ?? {}), [ov.id]: ov.legend ?? {} } },
    sources: { ...style.sources, [ov.id]: ov.source },
    layers: [...style.layers.slice(0, k + 1), ov.layer, ...style.layers.slice(k + 1)],
  };
}

async function fetchJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const r = await fetch(url, { signal });
  if (!r.ok) throw new Error(String(r.status));
  return r.json() as Promise<T>;
}

async function fetchRivers(): Promise<Overlay | null> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), OVERLAY_TIMEOUT_MS);
  try {
    const ov = await fetchJson<Overlay>(`${TILES_BASE}/styles/overlay-arctic-rivers.json`, ctl.signal);
    return ov?.id && ov.above && ov.source && ov.layer ? ov : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** The style with the admin's settings applied; the plain URL when the style itself cannot be fetched
 *  (the style's own default shading: heavier at 0, never a blank map). */
async function buildStyle(url: string, shade: number, rivers: boolean): Promise<string | StyleSpecification> {
  const overlay = rivers ? fetchRivers() : Promise.resolve(null);
  try {
    const plain = await fetchJson<StyleSpecification>(url);
    const style = shade === DEFAULT_SHADE ? plain : withShade(plain, shade);
    const ov = await overlay;
    return ov ? withOverlay(style, ov) : style;
  } catch {
    return url;
  }
}

/** The map's style: a URL at the default settings (or the legacy object), otherwise a style object with the
 *  admin's shading and overlays in it. Rivers do not change WHICH style loads: at the default shading they
 *  go onto `labels-v2`, because `floor-shade` costs twice the floor tiles.
 *  Starts from the values this browser saw last, so a normal visit never swaps styles, then asks
 *  GET /api/v1/map/settings; a changed value swaps the style once, and the previous style stays on the
 *  map until the new one is ready (`undefined` only before the first).
 *  ⛔ Never touches the sources' attribution (the contracts forbid trimming it, also at shade 0). */
export function useBasemapStyle(language: string | undefined): string | StyleSpecification | undefined {
  const [shade, setShade] = useState(cachedShade);
  const [rivers, setRivers] = useState(cachedRivers);
  useEffect(() => {
    if (!USE_ABYSSAL_BASEMAP) return;
    let gone = false;
    fetchJson<{ shade?: unknown; rivers?: unknown; globe?: unknown }>("/api/v1/map/settings")
      .then(j => {
        if (gone) return;
        const s = validShade(j?.shade);
        const r = typeof j?.rivers === "boolean" ? j.rivers : null;
        try {
          if (s !== null) localStorage.setItem(SHADE_KEY, String(s));
          if (r !== null) localStorage.setItem(RIVERS_KEY, r ? "1" : "0");
        } catch { /* private mode */ }
        if (s !== null) setShade(s);
        if (r !== null) setRivers(r);
        if (typeof j?.globe === "boolean") useGlobeMode.getState().setAvailable(j.globe);
      })
      .catch(() => { /* keep the last known values */ });
    return () => { gone = true; };
  }, []);

  const url = abyssalBasemapStyle(language, shade);
  const plain = shade === DEFAULT_SHADE && !rivers;
  const key = `${url}|${shade}|${rivers}`;
  const [built, setBuilt] = useState<{ key: string; style: string | StyleSpecification } | null>(null);
  useEffect(() => {
    if (!USE_ABYSSAL_BASEMAP || plain) return;
    let gone = false;
    void buildStyle(url, shade, rivers).then(style => { if (!gone) setBuilt({ key, style }); });
    return () => { gone = true; };
  }, [key, plain, url, shade, rivers]);

  const ready = !USE_ABYSSAL_BASEMAP ? BASEMAP : plain ? url : built?.key === key ? built.style : undefined;
  const last = useRef<string | StyleSpecification | undefined>(undefined);
  useEffect(() => { if (ready !== undefined) last.current = ready; }, [ready]);
  return ready ?? last.current;
}
