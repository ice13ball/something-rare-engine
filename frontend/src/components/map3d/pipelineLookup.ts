// SPDX-License-Identifier: AGPL-3.0-or-later
// Based on Abyssal Claims — © 2026 Michal Mazurowski — https://something-rare.com

/**
 * Offshore pipelines are raster tiles only (map-only by design), so a click is resolved
 * server-side: `/by-point` returns the nearest pipeline within ~6 tile pixels at the
 * current zoom, or 404 when there is none. 404 means "nothing here" — never an error toast.
 */
export interface PipelineHit {
  id: string;
  properties: Record<string, unknown>;
}

export async function fetchPipelineAtPoint(
  api: string, lat: number, lon: number, zoom: number,
): Promise<PipelineHit | null> {
  const z = Math.max(0, Math.min(24, Math.round(zoom)));
  const r = await fetch(`${api}/api/v1/map/offshore-pipelines/by-point?lat=${lat}&lon=${lon}&z=${z}`);
  if (!r.ok) return null;
  const row = await r.json();
  if (!row || typeof row !== "object") return null;
  return { id: `pipeline:${row.source}:${row.source_id}`, properties: row };
}
