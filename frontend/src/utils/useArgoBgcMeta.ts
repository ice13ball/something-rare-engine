// SPDX-License-Identifier: AGPL-3.0-or-later
// Based on Abyssal Claims — © 2026 Michal Mazurowski — https://something-rare.com

import { useEffect, useState } from "react";
import type { ArgoBgcMeta } from "./argoBgc";

const API = import.meta.env.VITE_API_BASE_URL ?? "";
let cached: ArgoBgcMeta | null = null;
let inflight: Promise<ArgoBgcMeta | null> | null = null;

function load(): Promise<ArgoBgcMeta | null> {
  if (cached) return Promise.resolve(cached);
  inflight ??= fetch(`${API}/api/v1/argo-bgc/meta`)
    .then((r) => (r.ok ? (r.json() as Promise<ArgoBgcMeta>) : null))
    .then((m) => { cached = m && Array.isArray(m.variables) ? m : null; return cached; })
    .catch(() => null)
    .finally(() => { inflight = null; });
  return inflight;
}

/** /api/v1/argo-bgc/meta, fetched once per page and only while `enabled` (a BGC variable is selected). null = not
 *  loaded (yet, or failed: the next enable retries). */
export function useArgoBgcMeta(enabled: boolean): ArgoBgcMeta | null {
  const [meta, setMeta] = useState<ArgoBgcMeta | null>(cached);
  useEffect(() => {
    if (!enabled || meta) return;
    let live = true;
    void load().then((m) => { if (live && m) setMeta(m); });
    return () => { live = false; };
  }, [enabled, meta]);
  return meta;
}
