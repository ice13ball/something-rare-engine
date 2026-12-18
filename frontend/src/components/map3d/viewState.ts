// SPDX-License-Identifier: AGPL-3.0-or-later
// Based on Abyssal Claims — © 2026 Michal Mazurowski — https://something-rare.com

import { useEffect, useState } from "react";
import { MapView } from "@deck.gl/core";
import type { ExpressionSpecification, LayerSpecification, StyleSpecification } from "maplibre-gl";

// Basemap (Michal, 2026-11-06): NASA GIBS instead of Esri World Imagery, which had no licence for this use.
// ⛔ GIBS tiles exist only up to the TileMatrixSet's level (Blue Marble: GoogleMapsCompatible_Level8); `maxzoom` makes MapLibre overzoom instead of asking for levels that answer 400. The REST path is
// .../{TileMatrix}/{TileRow}/{TileCol}, i.e. z/y/x (from WMTSCapabilities.xml, epsg3857/best).
// ⛔ Coastlines, names and borders come from OpenFreeMap (OpenStreetMap data), NOT from GIBS: on 2026-11-06 GIBS'
// Reference_Labels_15m and Reference_Features_15m answered EPSG:3857 tiles with solid black images or 500s.
// ⛔ OpenFreeMap tiles carry the whole map, not only names: one z2 tile is ~700 KB gzipped, and a globe view
// pulled 6.2 MB. Below zoom 6 the labels read the z0/z1 tiles (`openfreemap-low`, maxzoom 1, overzoomed:
// countries, seas, borders, capitals); the full tiles load from zoom 6 on. The tile URL is set directly
// (`planet/latest`): with a TileJSON `url`, the TileJSON's maxzoom would override ours.
// Every host here must also be in server.js's CSP (img-src for rasters, connect-src for the vector tiles and
// glyphs), and in the privacy texts (each one receives the visitor's IP).
const GIBS = "https://gibs.earthdata.nasa.gov/wmts/epsg3857/best";
const OFM_TILES = "https://tiles.openfreemap.org/planet/latest/{z}/{x}/{y}.pbf";
const OFM_ATTRIBUTION = '<a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> <a href="https://www.openmaptiles.org/" target="_blank" rel="noopener">&copy; OpenMapTiles</a> Data &copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>';
const FULL_FROM_ZOOM = 6;
const NAME: ExpressionSpecification = ["coalesce", ["get", "name:en"], ["get", "name:latin"], ["get", "name"]];
const HALO = { "text-halo-color": "rgba(8, 14, 24, 0.85)", "text-halo-width": 1.2 };

/** Borders and names from one OpenFreeMap source, shown in [minzoom, maxzoom). */
function labelLayers(source: string, suffix: string, minzoom: number, maxzoom: number): LayerSpecification[] {
  const range = { minzoom, maxzoom };
  return [
    { id: `borders${suffix}`, type: "line", source, "source-layer": "boundary", ...range,
      filter: ["all", ["==", ["get", "admin_level"], 2], ["!=", ["get", "maritime"], 1]],
      paint: { "line-color": "rgba(235, 240, 245, 0.55)", "line-width": ["interpolate", ["linear"], ["zoom"], 1, 0.5, 8, 1.2] } },
    { id: `sea-names${suffix}`, type: "symbol", source, "source-layer": "water_name", ...range,
      filter: ["in", ["get", "class"], ["literal", ["ocean", "sea", "bay", "strait"]]],
      layout: { "text-field": NAME, "text-font": ["Noto Sans Italic"], "text-size": 11, "text-max-width": 8 },
      paint: { "text-color": "#9cc8e8", ...HALO } },
    { id: `country-names${suffix}`, type: "symbol", source, "source-layer": "place", ...range,
      filter: ["==", ["get", "class"], "country"],
      layout: { "text-field": NAME, "text-font": ["Noto Sans Bold"], "text-size": 11,
                "text-transform": "uppercase", "text-letter-spacing": 0.08, "text-max-width": 8 },
      paint: { "text-color": "#e8edf2", ...HALO } },
    { id: `city-names${suffix}`, type: "symbol", source, "source-layer": "place", minzoom: Math.max(minzoom, 4), maxzoom,
      filter: ["match", ["get", "class"], ["city", "town"], true, false],
      layout: { "text-field": NAME, "text-font": ["Noto Sans Regular"], "text-size": 11, "text-max-width": 8 },
      paint: { "text-color": "#e8edf2", ...HALO } },
  ];
}

export const BASEMAP: StyleSpecification = {
  version: 8,
  glyphs: "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf",
  sources: {
    "gibs-bluemarble": {
      type: "raster",
      tiles: [`${GIBS}/BlueMarble_ShadedRelief_Bathymetry/default/GoogleMapsCompatible_Level8/{z}/{y}/{x}.jpeg`],
      tileSize: 256,
      maxzoom: 8,
      attribution: 'Imagery: <a href="https://earthdata.nasa.gov/gibs" target="_blank" rel="noopener">NASA GIBS / ESDIS</a>, Blue Marble: NASA Earth Observatory',
    },
    "openfreemap-low": { type: "vector", tiles: [OFM_TILES], maxzoom: 1, attribution: OFM_ATTRIBUTION },
    "openfreemap":     { type: "vector", tiles: [OFM_TILES], maxzoom: 14, attribution: OFM_ATTRIBUTION },
  },
  layers: [
    { id: "satellite", type: "raster", source: "gibs-bluemarble" },
    // Blue Marble is ~500 m per pixel, so coasts blur past z8; the OpenStreetMap water outline keeps them readable when
    // zoomed in. ⛔ Not GIBS Coastlines_15m: on 2026-11-06 it also returned solid black tiles (dark 256 px squares).
    { id: "coastlines", type: "line", source: "openfreemap", "source-layer": "water", minzoom: FULL_FROM_ZOOM,
      paint: { "line-color": "rgba(235, 240, 245, 0.45)", "line-width": ["interpolate", ["linear"], ["zoom"], 6, 0.4, 12, 1] } },
    ...labelLayers("openfreemap-low", "-low", 0, FULL_FROM_ZOOM),
    ...labelLayers("openfreemap", "", FULL_FROM_ZOOM, 24),
  ],
};

// ── abyssal-basemap (our own tiles: GEBCO bathymetry + Copernicus Sentinel-2 L3 2025 land imagery + OSM/Overture labels) ──
// The default on every host since 2026-11-13 (dev preview from 11.11). BASEMAP above is only the
// `?basemap=legacy` fallback now.
// ⛔ The base URL lives ONLY here: moving the tiles (e.g. to IO PAN) is this constant or a DNS record.
// The published styles carry the sources, layer order, glyphs and per-source attribution; the labels go
// under the deck.gl layers, like the OpenFreeMap labels before. Brief: abyssal-basemap/docs/INTEGRATION.md.
export const TILES_BASE = "https://basemap.something-rare.com";
const ABM_LANGS = ["pl", "en", "de", "fr"] as const;

/** Seafloor relief shading the admin panel sets (Michał 18.12.2026; contract:
 *  abyssal-basemap/docs/cieniowanie-regulowane.md). At the default the site keeps `labels-v2`, which is
 *  byte-for-byte the look of `floor-shade` at 0.6 but loads ONE set of floor tiles: `floor-shade` loads two
 *  (`_col` + `_str`) for any value above 0, about twice the floor bytes (Michał chose this 18.12). */
export const DEFAULT_SHADE = 0.6;

/** URL of the published basemap style for the app's language (falls back to English). */
export function abyssalBasemapStyle(language: string | undefined, shade: number = DEFAULT_SHADE): string {
  const base = (language ?? "en").slice(0, 2).toLowerCase();
  const lang = (ABM_LANGS as readonly string[]).includes(base) ? base : "en";
  return `${TILES_BASE}/styles/${shade === DEFAULT_SHADE ? "labels-v2" : "floor-shade"}-${lang}.json`;
}

function abyssalBasemapEnabled(): boolean {
  if (typeof window === "undefined") return false;
  // On everywhere since 2026-11-13 (Michał: "czas ją wrzucić na produkcję"). `?basemap=legacy` is the
  // fallback to NASA GIBS + OpenFreeMap if basemap.something-rare.com is down, which is why the
  // CSP in server.js still admits those two hosts.
  return new URLSearchParams(window.location.search).get("basemap") !== "legacy";
}

export const USE_ABYSSAL_BASEMAP = abyssalBasemapEnabled();

// repeat:true makes deck.gl draw layers in every visible world copy, matching
// the basemap's renderWorldCopies. Without it, data renders only in the canonical
// [-180,180] copy and abruptly disappears at a vertical seam when panning across
// the Pacific / antimeridian.
export const MAP_VIEW = new MapView({ id: "default", repeat: true });

// Shared style for DeckGL hover tooltips.
export const tooltipStyle = {
  backgroundColor: "rgba(10, 14, 22, 0.92)",
  color: "#e6edf6",
  fontSize: "12px",
  padding: "6px 8px",
  borderRadius: "6px",
  border: "1px solid rgba(255,255,255,0.08)",
  pointerEvents: "none" as const,
  maxWidth: "260px",
};

const SHADE_KEY = "abyssal_basemap_shade";

function validShade(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 1 ? Math.round(v * 20) / 20 : null;
}

function cachedShade(): number {
  try {
    const raw = localStorage.getItem(SHADE_KEY);
    return (raw === null ? null : validShade(Number(raw))) ?? DEFAULT_SHADE;
  } catch { return DEFAULT_SHADE; }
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

/** The map's style: a URL at the default shading (or the legacy object), otherwise the `floor-shade`
 *  style with the admin's value baked in (`undefined` for the moment it takes to fetch it).
 *  Starts from the value this browser saw last, so a normal visit never swaps styles, then asks
 *  GET /api/v1/map/settings; a changed value swaps the style once.
 *  ⛔ Never touches the sources' attribution (the contract forbids trimming it, also at 0). */
export function useBasemapStyle(language: string | undefined): string | StyleSpecification | undefined {
  const [shade, setShade] = useState(cachedShade);
  useEffect(() => {
    if (!USE_ABYSSAL_BASEMAP) return;
    let gone = false;
    fetch("/api/v1/map/settings")
      .then(r => (r.ok ? r.json() : null))
      .then(j => {
        const s = validShade(j?.shade);
        if (gone || s === null) return;
        try { localStorage.setItem(SHADE_KEY, String(s)); } catch { /* private mode */ }
        setShade(s);
      })
      .catch(() => { /* keep the last known value */ });
    return () => { gone = true; };
  }, []);
  const url = abyssalBasemapStyle(language, shade);
  const [shaded, setShaded] = useState<{ url: string; shade: number; style: StyleSpecification | null } | null>(null);
  useEffect(() => {
    if (!USE_ABYSSAL_BASEMAP || shade === DEFAULT_SHADE) return;
    let gone = false;
    fetch(url)
      .then(r => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((style: StyleSpecification) => { if (!gone) setShaded({ url, shade, style: withShade(style, shade) }); })
      // Fallback: the plain URL, i.e. the style's own default shading. Heavier at 0, never a blank map.
      .catch(() => { if (!gone) setShaded({ url, shade, style: null }); });
    return () => { gone = true; };
  }, [url, shade]);
  if (!USE_ABYSSAL_BASEMAP) return BASEMAP;
  if (shade === DEFAULT_SHADE) return url;
  return shaded && shaded.url === url && shaded.shade === shade ? (shaded.style ?? url) : undefined;
}
