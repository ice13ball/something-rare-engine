// SPDX-License-Identifier: AGPL-3.0-or-later
// Based on Abyssal Claims — © 2026 Michal Mazurowski — https://something-rare.com

import { create } from "zustand";
import { DEFAULT_SHADE, USE_ABYSSAL_BASEMAP } from "./viewState";

/**
 * What each visitor sets for the basemap in the "Basemap" menu section (Michał 29.12.2026).
 * Precedence: the opened link, else the visitor's own choice, else the admin panel's value, else the built-in default.
 * Only real choices are stored, so an admin change reaches everyone who chose nothing and never overwrites a choice.
 * A link governs only the view it opened: it is never stored, and changing one setting stores that setting alone.
 * Kept in this browser and in the address (`b` in `?s=`); ⛔ nothing here is sent to the server or to analytics.
 */

/** Switches of the section. To add one: an entry here plus `controls.basemap.overlays.<id>` in the four panels.json.
 *  What the file must carry: docs/ops/2026-12-29-basemap-user-settings.md. */
export interface OverlayDef {
  /** ⛔ Written into shared links and into visitors' browsers: never rename one. */
  id: string;
  /** File under `styles/` of the basemap server. */
  file: (lang: string) => string;
  /** The key in GET /v1/map/settings with the admin's default; without one the overlay starts off. */
  adminKey?: string;
  /** Vector overlays: the globe draws only raster ones (withMapOverlay in globeBasemap.ts). */
  flatOnly?: boolean;
}
export const BASEMAP_OVERLAYS: readonly OverlayDef[] = [
  { id: "rivers", file: () => "overlay-arctic-rivers.json", adminKey: "rivers" },
  { id: "seafloorNames", file: (lang) => `overlay-seafloor-names-${lang}.json`, flatOnly: true },
  { id: "isobaths", file: () => "overlay-isobaths.json", flatOnly: true },
];

/** The dark variant: the same tiles in darker paint (abyssal-basemap/docs/wariant-ciemny.md). An on/off value like the
 *  overlays, kept, shared and restored with them; light unless switched on. ⛔ Permanent name, see OverlayDef.id. */
export const DARK = "dark";
const SWITCHES: ReadonlyArray<{ id: string; adminKey?: string }> = [{ id: DARK }, ...BASEMAP_OVERLAYS];

/** The relief slider's grid, the same as in the admin panel (Michał 29.12.2026: a slider, not four buttons).
 *  0 and DEFAULT_SHADE load one set of floor tiles, any other value two. */
export const SHADE_STEP = 0.05;

const USER_KEY = "abyssal_basemap_user";
const ADMIN_SHADE_KEY = "abyssal_basemap_shade";
const adminOverlayKey = (key: string) => `abyssal_basemap_${key}`;

type Switches = Record<string, boolean>;
interface UserChoice { shade?: number; overlays: Switches }
interface AdminDefaults { shade: number; overlays: Switches }

function validShade(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 1 ? Math.round(v * 20) / 20 : null;
}

function readUser(): UserChoice {
  const out: UserChoice = { overlays: {} };
  try {
    const raw = JSON.parse(localStorage.getItem(USER_KEY) ?? "null");
    out.shade = validShade(raw?.shade) ?? undefined;
    for (const { id } of SWITCHES) {
      if (typeof raw?.overlays?.[id] === "boolean") out.overlays[id] = raw.overlays[id];
    }
  } catch { /* unreadable or private mode: the defaults */ }
  return out;
}

function writeUser(user: UserChoice) {
  try {
    if (user.shade === undefined && Object.keys(user.overlays).length === 0) localStorage.removeItem(USER_KEY);
    else localStorage.setItem(USER_KEY, JSON.stringify(user));
  } catch { /* private mode: the choice lasts for this visit */ }
}

/** The admin's values this browser saw last, so a normal visit never swaps styles. */
function readAdmin(): AdminDefaults {
  const out: AdminDefaults = { shade: DEFAULT_SHADE, overlays: {} };
  try {
    const raw = localStorage.getItem(ADMIN_SHADE_KEY);
    out.shade = (raw === null ? null : validShade(Number(raw))) ?? DEFAULT_SHADE;
    for (const { id, adminKey } of SWITCHES) {
      if (adminKey) out.overlays[id] = localStorage.getItem(adminOverlayKey(adminKey)) === "1";
    }
  } catch { /* private mode */ }
  return out;
}

export type OverlayLegend = Record<string, string>;

interface BasemapSettings {
  /** What the opened link asked for; empty without one. */
  link: UserChoice;
  user: UserChoice;
  admin: AdminDefaults;
  /** Overlays asked for in the current style: the legend of one that arrived, null for one that did not. */
  loaded: Record<string, OverlayLegend | null>;
  /** `undefined` = follow the default. */
  setShade: (shade: number | undefined) => void;
  setSwitch: (id: string, on: boolean) => void;
  reset: () => void;
  /** Takes the `b` part of a shared link; unknown names and impossible values are left out. */
  openLink: (basemap: Record<string, unknown> | undefined) => void;
  /** Back from the link's look to the visitor's own settings. */
  leaveLink: () => void;
  /** Takes the answer of GET /v1/map/settings; a missing or invalid key keeps the last known value. */
  setAdmin: (settings: Record<string, unknown> | null) => void;
  setLoaded: (loaded: Record<string, OverlayLegend | null>) => void;
}

export const useBasemapSettings = create<BasemapSettings>((set) => {
  /** The same change to both: the link lets go of the setting the visitor has just decided on. */
  const choose = (user: (u: UserChoice) => UserChoice, link: (l: UserChoice) => UserChoice) => set((s) => {
    const next = user(s.user);
    writeUser(next);
    return { user: next, link: link(s.link) };
  });
  const NONE: UserChoice = { overlays: {} };
  return {
    link: NONE,
    user: readUser(),
    admin: readAdmin(),
    loaded: {},
    setShade: (shade) => choose(
      ({ overlays }) => (shade === undefined ? { overlays } : { shade, overlays }),
      ({ overlays }) => ({ overlays }),
    ),
    setSwitch: (id, on) => choose(
      (u) => ({ ...u, overlays: { ...u.overlays, [id]: on } }),
      (l) => ({ ...l, overlays: Object.fromEntries(Object.entries(l.overlays).filter(([k]) => k !== id)) }),
    ),
    reset: () => choose(() => NONE, () => NONE),
    openLink: (basemap) => {
      const link: UserChoice = { overlays: {} };
      const shade = validShade(basemap?.relief);
      if (shade !== null) link.shade = shade;
      for (const { id } of SWITCHES) {
        const v = basemap?.[id];
        if (typeof v === "boolean") link.overlays[id] = v;
      }
      set({ link });
    },
    leaveLink: () => set({ link: NONE }),
    setAdmin: (settings) => set((s) => {
      const admin: AdminDefaults = { shade: validShade(settings?.shade) ?? s.admin.shade, overlays: { ...s.admin.overlays } };
      for (const { id, adminKey } of SWITCHES) {
        const v = adminKey ? settings?.[adminKey] : undefined;
        if (typeof v === "boolean") admin.overlays[id] = v;
      }
      try {
        localStorage.setItem(ADMIN_SHADE_KEY, String(admin.shade));
        for (const { id, adminKey } of SWITCHES) {
          if (adminKey) localStorage.setItem(adminOverlayKey(adminKey), admin.overlays[id] ? "1" : "0");
        }
      } catch { /* private mode */ }
      return { admin };
    }),
    setLoaded: (loaded) => set({ loaded }),
  };
});

type Values = Pick<BasemapSettings, "link" | "user" | "admin">;
export const effectiveShade = ({ link, user, admin }: Values): number => link.shade ?? user.shade ?? admin.shade;
export const switchOn = ({ link, user, admin }: Values, id: string): boolean =>
  link.overlays[id] ?? user.overlays[id] ?? admin.overlays[id] ?? false;

/** Does the opened link show anything other than the visitor's own settings would? */
export const linkDiffers = (s: Values): boolean => {
  const own = { ...s, link: { overlays: {} } };
  return effectiveShade(s) !== effectiveShade(own) || SWITCHES.some(({ id }) => switchOn(s, id) !== switchOn(own, id));
};

/** The look on screen, for a link. Every setting is written out, also one at its default: the admin's default may change
 *  after the link is sent, and the recipient may have settings of their own. */
export function shareableBasemap(): Record<string, number | boolean> | undefined {
  if (!USE_ABYSSAL_BASEMAP) return undefined;
  const s = useBasemapSettings.getState();
  return { relief: effectiveShade(s), ...Object.fromEntries(SWITCHES.map(({ id }) => [id, switchOn(s, id)])) };
}
