// SPDX-License-Identifier: AGPL-3.0-or-later
// Based on Abyssal Claims — © 2026 Michal Mazurowski — https://something-rare.com

import { useEffect, useRef, useState } from "react";
import type { LayerSpecification, SourceSpecification, StyleSpecification } from "maplibre-gl";
import { useGlobeMode } from "../globe/globeMode";
import { BASEMAP_OVERLAYS, DARK, effectiveShade, switchOn, useBasemapSettings, type OverlayDef, type OverlayLegend } from "./basemapSettings";
import { BASEMAP, DEFAULT_SHADE, TILES_BASE, USE_ABYSSAL_BASEMAP, abyssalBasemapLang, abyssalBasemapStyle } from "./viewState";

/** An overlay that has not arrived by then is left out: a map without it, never a blank map. */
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
  /** One layer, or several (a line with its labels), bottom to top. */
  layer?: LayerSpecification;
  layers?: LayerSpecification[];
  legend?: Record<string, string>;
}

/** The published `floor-shade` style with the chosen strength baked in: the global-state default, and at 0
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

/** The overlay's layers go right above `above`; null when the style has no such layer. */
function withOverlay(style: StyleSpecification, ov: Overlay): StyleSpecification | null {
  const k = style.layers.findIndex(l => l.id === ov.above);
  if (k < 0) return null;
  const meta = (style.metadata ?? {}) as Record<string, unknown>;
  return {
    ...style,
    metadata: { ...meta, [OVERLAY_LEGENDS]: { ...(meta[OVERLAY_LEGENDS] as object ?? {}), [ov.id]: ov.legend ?? {} } },
    sources: { ...style.sources, [ov.id]: ov.source },
    layers: [...style.layers.slice(0, k + 1), ...overlayLayers(ov), ...style.layers.slice(k + 1)],
  };
}

const overlayLayers = (ov: Overlay) => ov.layers ?? (ov.layer ? [ov.layer] : []);

async function fetchJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const r = await fetch(url, { signal });
  if (!r.ok) throw new Error(String(r.status));
  return r.json() as Promise<T>;
}

async function fetchOverlay(file: string): Promise<Overlay | null> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), OVERLAY_TIMEOUT_MS);
  try {
    const ov = await fetchJson<Overlay>(`${TILES_BASE}/styles/${file}`, ctl.signal);
    return ov?.id && ov.above && ov.source && overlayLayers(ov).length ? ov : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

interface Built { style: string | StyleSpecification; loaded: Record<string, OverlayLegend | null> }

/** The style with the settings applied. A dark style that cannot be fetched gives way to the `light` one, settings
 *  included; when that fails too, its plain URL (its own default shading: heavier at 0, never a blank map). */
async function buildStyle(url: string, light: string, shade: number, overlays: OverlayDef[], lang: string): Promise<Built> {
  const files = overlays.map(o => fetchOverlay(o.file(lang)));
  const loaded: Built["loaded"] = Object.fromEntries(overlays.map(o => [o.id, null]));
  try {
    const plain = await fetchJson<StyleSpecification>(url)
      .catch(e => (url === light ? Promise.reject(e) : fetchJson<StyleSpecification>(light)));
    let style = shade === DEFAULT_SHADE ? plain : withShade(plain, shade);
    for (const [i, o] of overlays.entries()) {
      const ov = await files[i];
      const next = ov && withOverlay(style, ov);
      if (!next) continue;
      style = next;
      loaded[o.id] = ov.legend ?? {};
    }
    return { style, loaded };
  } catch {
    return { style: light, loaded };
  }
}

/** The map's style: a URL at the built-in settings (or the legacy object), otherwise a style object with the
 *  shading and overlays in it: the visitor's choice, else the admin's (basemapSettings.ts). Overlays do not change
 *  WHICH style loads: at the default shading they go onto `labels-v2`, because `floor-shade` costs twice the floor tiles.
 *  Starts from the values this browser saw last, so a normal visit never swaps styles, then asks
 *  GET /api/v1/map/settings; a changed value swaps the style once, and the previous style stays on the
 *  map until the new one is ready (`undefined` only before the first).
 *  ⛔ Never touches the sources' attribution (the contracts forbid trimming it, also at shade 0). */
export function useBasemapStyle(language: string | undefined): string | StyleSpecification | undefined {
  const shade = useBasemapSettings(effectiveShade);
  const on = useBasemapSettings(s => BASEMAP_OVERLAYS.filter(o => switchOn(s, o.id)).map(o => o.id).join(","));
  useEffect(() => {
    if (!USE_ABYSSAL_BASEMAP) return;
    let gone = false;
    fetchJson<Record<string, unknown> | null>("/api/v1/map/settings")
      .then(j => {
        if (gone) return;
        useBasemapSettings.getState().setAdmin(j);
        if (typeof j?.globe === "boolean") useGlobeMode.getState().setAvailable(j.globe);
      })
      .catch(() => { /* keep the last known values */ });
    return () => { gone = true; };
  }, []);

  const dark = useBasemapSettings(s => switchOn(s, DARK));
  const light = abyssalBasemapStyle(language, shade);
  const url = abyssalBasemapStyle(language, shade, dark);
  const plain = shade === DEFAULT_SHADE && !on && !dark;
  const key = `${url}|${shade}|${on}`;
  const [built, setBuilt] = useState<{ key: string; style: string | StyleSpecification } | null>(null);
  useEffect(() => {
    if (!USE_ABYSSAL_BASEMAP || plain) return;
    let gone = false;
    const wanted = BASEMAP_OVERLAYS.filter(o => on.split(",").includes(o.id));
    void buildStyle(url, light, shade, wanted, abyssalBasemapLang(language)).then(({ style, loaded }) => {
      if (gone) return;
      setBuilt({ key, style });
      useBasemapSettings.getState().setLoaded(loaded);
    });
    return () => { gone = true; };
  }, [key, plain, url, light, shade, on, language]);

  const ready = !USE_ABYSSAL_BASEMAP ? BASEMAP : plain ? url : built?.key === key ? built.style : undefined;
  const last = useRef<string | StyleSpecification | undefined>(undefined);
  useEffect(() => { if (ready !== undefined) last.current = ready; }, [ready]);
  return ready ?? last.current;
}
