// SPDX-License-Identifier: AGPL-3.0-or-later
// Based on Abyssal Claims — © 2026 Michal Mazurowski — https://something-rare.com

import { useEffect, useState } from "react";

const API = import.meta.env.VITE_API_BASE_URL ?? "";

export interface GreenlandBedMeta {
  ramp: Array<{ value: number; hex: string }>;
  sources: Array<{ role: string; name: string; url: string }>;
  acknowledgement: string;
}

export interface GreenlandBedPoint {
  covered: boolean;
  cell: {
    bed_elevation_m: number;
    bed_q05_m: number;
    bed_q95_m: number;
    ice_thickness_m: number;
    distance_to_radar_km: number;
  } | null;
}

/** Edition of the installed GeoTIFF, part of every data URL: responses are cached for a day, so bump it with each new file. */
export const GREENLAND_BED_EDITION = "14b";

export async function fetchGreenlandBedPoint(lat: number, lon: number, signal?: AbortSignal): Promise<GreenlandBedPoint> {
  const r = await fetch(`${API}/api/v1/greenland-bed/point?lat=${lat}&lon=${lon}&v=${GREENLAND_BED_EDITION}`, { signal });
  if (!r.ok) throw new Error(String(r.status));
  return r.json();
}

let metaPromise: Promise<GreenlandBedMeta> | null = null;

/** Scale and sources, fetched once per page; a failed fetch is retried the next time it is needed. */
export function useGreenlandBedMeta(active: boolean): GreenlandBedMeta | null {
  const [meta, setMeta] = useState<GreenlandBedMeta | null>(null);
  useEffect(() => {
    if (!active) return;
    let gone = false;
    metaPromise ??= fetch(`${API}/api/v1/greenland-bed/meta?v=${GREENLAND_BED_EDITION}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))));
    metaPromise
      .then((m) => { if (!gone) setMeta(m); })
      .catch(() => { metaPromise = null; });
    return () => { gone = true; };
  }, [active]);
  return meta;
}

/** Server-rendered page (seo/render-greenland-bed-method.js); the app has no route for it, so link with a plain <a>. */
export const greenlandBedMethodHref = (lang: string | undefined) =>
  `/greenland-bed-method?lang=${(lang ?? "en").slice(0, 2)}`;
