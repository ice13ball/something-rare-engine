// SPDX-License-Identifier: AGPL-3.0-or-later
// Based on Abyssal Claims — © 2026 Michal Mazurowski — https://something-rare.com

import { create } from "zustand";

/** Written into the page by the server where GLOBE_TRIAL=1 (seo/globe-flag.js). Without it there is no switch at all. */
export const globeAvailable: boolean = (() => {
  if (import.meta.env.VITE_GLOBE === "1") return true;
  try { return document.querySelector('meta[name="abyssal-globe"]')?.getAttribute("content") === "1"; } catch { return false; }
})();

/** Menu ids of the layers the globe can draw. ⛔ A layer joins only with its source, legend and caveats: the globe takes
 *  the map's own menu row, panel and legend, so check that all three read true for the globe before adding an id. */
const GLOBE_READY: ReadonlySet<string> = new Set([
  "contracts", "hydrothermal-vents", "argo", "seamounts", "greenland-bed", "antarctica-bed",
]);
export const isGlobeReady = (layerId: string) => GLOBE_READY.has(layerId);

interface GlobeMode {
  on: boolean;
  setOn: (on: boolean) => void;
  /** Set by the globe while it is on screen: the +/− buttons belong to the map, whose zoom limits do not fit a pole. */
  zoomBy: ((delta: number) => void) | null;
}

export const useGlobeMode = create<GlobeMode>((set) => ({
  on: globeAvailable && new URLSearchParams(window.location.search).get("view") === "globe",
  setOn: (on) => set({ on: on && globeAvailable }),
  zoomBy: null,
}));

/** The layers whose clicks and hints apply in the current view: a layer the globe does not draw must not answer a click. */
export const visibleLayers = <T extends string>(active: Set<T>, globe: boolean): Set<T> =>
  (globe ? new Set([...active].filter(isGlobeReady)) : active);
