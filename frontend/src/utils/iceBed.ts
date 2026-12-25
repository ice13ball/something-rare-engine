// SPDX-License-Identifier: AGPL-3.0-or-later
// Based on Abyssal Claims — © 2026 Michal Mazurowski — https://something-rare.com

import { useEffect, useState } from "react";

const API = import.meta.env.VITE_API_BASE_URL ?? "";

export interface IceBedMeta {
  ramp: Array<{ value: number; hex: string }>;
  sources: Array<{ role: string; name: string; url: string }>;
  acknowledgement: string;
}

export interface IceBedPoint {
  covered: boolean;
  cell: {
    bed_elevation_m: number;
    bed_q05_m: number;
    bed_q95_m: number;
    ice_thickness_m: number;
    distance_to_radar_km: number;
  } | null;
}

/**
 * The layers that show a modelled bed beneath an ice sheet. All share one backend (services/ice_bed.py),
 * one menu row, one panel and one method-page renderer.
 *
 * `edition` names the installed GeoTIFF and is part of every data URL: responses are cached for a day,
 * so bump it with each new file. `bounds` = west, south, east, north of the grounded ice.
 * `i18n` = key under `layers.*` and at the root of panels.json.
 */
export const ICE_BEDS = {
  "greenland-bed": {
    edition: "14b2", i18n: "greenlandBed", methodPage: "/greenland-bed-method",
    title: "Bed beneath the Greenland Ice Sheet", bounds: [-75, 58, -8, 84.5], maxZoom: 7,
  },
  "antarctica-bed": {
    edition: "20", i18n: "antarcticaBed", methodPage: "/antarctica-bed-method",
    title: "Bed beneath the Antarctic Ice Sheet", bounds: [-180, -90, 180, -62], maxZoom: 6,
  },
} as const;

export type IceBedId = keyof typeof ICE_BEDS;
export const ICE_BED_IDS = Object.keys(ICE_BEDS) as IceBedId[];

export async function fetchIceBedPoint(id: IceBedId, lat: number, lon: number, signal?: AbortSignal): Promise<IceBedPoint> {
  const r = await fetch(`${API}/api/v1/${id}/point?lat=${lat}&lon=${lon}&v=${ICE_BEDS[id].edition}`, { signal });
  if (!r.ok) throw new Error(String(r.status));
  return r.json();
}

const metaPromises: Partial<Record<IceBedId, Promise<IceBedMeta>>> = {};

/** Scale and sources, fetched once per page; a failed fetch is retried the next time it is needed. */
export function useIceBedMeta(id: IceBedId, active: boolean): IceBedMeta | null {
  const [meta, setMeta] = useState<IceBedMeta | null>(null);
  useEffect(() => {
    if (!active) return;
    let gone = false;
    const promise = (metaPromises[id] ??= fetch(`${API}/api/v1/${id}/meta?v=${ICE_BEDS[id].edition}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status))))));
    promise
      .then((m) => { if (!gone) setMeta(m); })
      .catch(() => { delete metaPromises[id]; });
    return () => { gone = true; };
  }, [id, active]);
  return meta;
}

/** Server-rendered page (seo/render-bed-method.js); the app has no route for it, so link with a plain <a>. */
export const iceBedMethodHref = (id: IceBedId, lang: string | undefined) =>
  `${ICE_BEDS[id].methodPage}?lang=${(lang ?? "en").slice(0, 2)}`;
