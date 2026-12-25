// SPDX-License-Identifier: AGPL-3.0-or-later
// Based on Abyssal Claims — © 2026 Michal Mazurowski — https://something-rare.com

import { create } from "zustand";

/** Written into the page by the server where GLOBE_TRIAL=1 (seo/globe-flag.js): the globe is there whatever the admin set. */
const alwaysThere: boolean = (() => {
  if (import.meta.env.VITE_GLOBE === "1") return true;
  try { return document.querySelector('meta[name="abyssal-globe"]')?.getAttribute("content") === "1"; } catch { return false; }
})();

/** Menu ids of the layers the globe can draw. ⛔ A layer joins only with its source, legend and caveats: the globe takes
 *  the map's own menu row, panel and legend, so check that all three read true for the globe before adding an id.
 *  Every display mode of the layer must draw too: a layer with a raster or density view waits until that view works. */
const GLOBE_READY: ReadonlySet<string> = new Set([
  "contracts", "hydrothermal-vents", "argo", "seamounts", "greenland-bed", "antarctica-bed",
  // areas and lines
  "reserved-areas", "relinquished-areas", "apeis", "eez", "protected-marine-sites", "tectonic-plates", "offshore-activities",
  "submarine-cables", "water-risk",
  // grids of cells
  "monitoring-density", "marine-carbon", "vme-suitability", "coral-acid-exposure",
  // points
  "biodiversity-hotspots", "noise-risk", "oceansites", "onc", "onc-instruments", "chess", "deepdata-stations", "hydrophone-stations",
  "ports", "vessel-events", "ais-live", "wod-oxygen", "plankton-occurrences", "imos-zooplankton", "memento", "geotraces",
  "mosaic-sediment", "methane-seeps", "coastdom", "sios-svalbard", "greenland-primary-production", "greenland-sea-poc-aoc2025",
  "svalbard-fjords-primary-production", "arctic-rivers", "permafrost-thaw", "tailings", "fires", "air-quality", "landslides", "dams",
  "marhys", "glodap-points", "argo-oxygen-points", "socat-points", "wod-casts",
  // pictures and fields
  "bathymetry", "ocean-currents", "woa-climatology", "ocean-nutrients-model", "ocean-colour-satellite", "oxygen-deox", "ocean-carbon",
  "ocean-co2-surface", "ocean-acidification", "cumulative-human-impact", "seabed-substrate", "arctic-sediment-carbon",
  "arctic-catchments", "offshore-pipelines", "surface-water", "forest-loss", "carbon-flux", "soil-carbon", "mining-footprints",
]);
export const isGlobeReady = (layerId: string) => GLOBE_READY.has(layerId);

const ADMIN_KEY = "abyssal_globe";
/** What the admin had set at this browser's last visit, so the switch does not blink in on every load. */
const lastSetting = (() => { try { return localStorage.getItem(ADMIN_KEY) === "1"; } catch { return false; } })();
const asked = () => new URLSearchParams(window.location.search).get("view") === "globe";

/** A copied address and a reload open the view the reader is looking at. */
function writeView(globe: boolean) {
  const url = new URL(window.location.href);
  if ((url.searchParams.get("view") === "globe") === globe) return;
  // Cut and paste, not searchParams.set: that would re-encode `s` (see i18n.ts).
  const rest = url.search.slice(1).split("&").filter((p) => p && !p.startsWith("view="));
  if (globe) rest.push("view=globe");
  window.history.replaceState(window.history.state, "", `${url.pathname}${rest.length ? `?${rest.join("&")}` : ""}${url.hash}`);
}

interface GlobeMode {
  /** Is there a globe on this site at all (admin panel, Settings)? Without it there is no switch. */
  available: boolean;
  /** The admin's setting, from GET /api/v1/map/settings. */
  setAvailable: (available: boolean) => void;
  on: boolean;
  setOn: (on: boolean) => void;
  /** Set by the globe while it is on screen: the +/− buttons belong to the map, whose zoom limits do not fit a pole. */
  zoomBy: ((delta: number) => void) | null;
}

export const useGlobeMode = create<GlobeMode>((set) => ({
  available: alwaysThere || lastSetting,
  setAvailable: (setting) => {
    try { localStorage.setItem(ADMIN_KEY, setting ? "1" : "0"); } catch { /* private mode */ }
    const available = alwaysThere || setting;
    set((s) => (s.available === available ? s : { available, on: available && asked() }));
  },
  on: (alwaysThere || lastSetting) && asked(),
  setOn: (on) => set((s) => { const next = on && s.available; writeView(next); return { on: next }; }),
  zoomBy: null,
}));

/** The layers whose clicks and hints apply in the current view: a layer the globe does not draw must not answer a click. */
export const visibleLayers = <T extends string>(active: Set<T>, globe: boolean): Set<T> =>
  (globe ? new Set([...active].filter(isGlobeReady)) : active);
