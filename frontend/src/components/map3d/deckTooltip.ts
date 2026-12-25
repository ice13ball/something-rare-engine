// SPDX-License-Identifier: AGPL-3.0-or-later
// Based on Abyssal Claims — © 2026 Michal Mazurowski — https://something-rare.com

import { classifyShipType } from "../../utils/aisFilters";
import { depthLineFromCache } from "./depthCache";
import { tooltipStyle } from "./viewState";

/** deck.gl puts `html` into the page as it is, and some values are typed in by strangers (a ship's crew sets its AIS name
 *  and destination), so every text value of the feature is escaped here, once, before any line is built. */
const escapeText = (v: unknown) => (typeof v === "string"
  ? v.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
  : v !== null && typeof v === "object" ? undefined : v);

const escapeProps = (props: Record<string, unknown>): Record<string, any> =>
  Object.fromEntries(Object.entries(props).map(([k, v]) => [k, escapeText(v)]));

/** What the map and the globe show at the pointer. */
export function deckTooltip(info: any, activeLayers: ReadonlySet<string>) {
  const layerId = info?.layer?.id as string | undefined;
  const raw = info?.object?.properties;
  const p = raw && escapeProps(raw);
  const bathyOn = activeLayers.has("bathymetry");
  // When bathymetry is on AND user hovers a feature, append the
  // seafloor depth (from the prefetch cache) to whatever the
  // feature-specific tooltip would otherwise show.
  const depthLine = bathyOn && info?.coordinate
    ? depthLineFromCache(info.coordinate[1], info.coordinate[0])
    : null;
  if (!layerId || !p) {
    return null;
  }

  if (layerId === "deepdata-stations") {
    const code = p.contractor_code ?? "Unparsed";
    const proto = p.sampling_protocol;
    const loc = p.location_id;
    const dMin = p.depth_m_min, dMax = p.depth_m_max;
    const depth = (dMin != null && dMax != null && dMin !== dMax)
      ? `${Math.round(dMin)}–${Math.round(dMax)} m`
      : (dMin != null ? `${Math.round(dMin)} m` : null);
    const occ = p.occurrence_count;
    const sp  = p.species_count;
    const lines = [
      `<b>${code}</b>${proto ? ` · ${proto}` : ""}`,
      loc ? `<span style="color:#94a3b8">${loc}</span>` : null,
      depth,
      [
        occ != null ? `${occ.toLocaleString()} occurrences` : null,
        sp  != null ? `${sp} species` : null,
      ].filter(Boolean).join(" · ") || null,
      depthLine,
    ].filter(Boolean);
    return { html: lines.join("<br/>"), style: tooltipStyle };
  }

  if (layerId === "arctic-rivers") {
    const nm = p.river_name ?? p.site_label ?? p.station_id;
    const srcLabel = p.source === "arcticgro"
      ? "ArcticGRO"
      : p.source === "pangaea_caa" ? "PANGAEA (Canadian Arctic)" : null;
    const lines = [
      nm ? `<b>${String(nm)}</b>` : null,
      srcLabel ? `<span style="color:#94a3b8">${srcLabel}</span>` : null,
      depthLine,
    ].filter(Boolean);
    return lines.length ? { html: lines.join("<br/>"), style: tooltipStyle } : null;
  }

  if (layerId === "ais-live") {
    const name     = p.name ?? (p.mmsi ? `MMSI ${p.mmsi}` : "Unknown vessel");
    const cls      = classifyShipType(p.ship_type);
    const speed    = p.sog_knots != null ? `${Number(p.sog_knots).toFixed(1)} kn` : null;
    const lenStr   = p.length_m ? `${p.length_m} m` : null;
    const flag     = p.flag ?? null;
    const dest     = p.destination ?? null;
    const lines = [
      `<b>${name}</b>`,
      [cls, flag, lenStr].filter(Boolean).join(" · "),
      speed ? `Speed: ${speed}` : null,
      dest ? `→ ${dest}` : null,
    ].filter(Boolean);
    return { html: lines.join("<br/>"), style: tooltipStyle };
  }

  if (layerId === "vessel-events") {
    const cls   = String(p.classification ?? "ambiguous");
    const label = cls === "dark" ? "Dark vessel (SAR, no AIS)"
                : p.vessel_name ?? (p.matched_mmsi ? `MMSI ${p.matched_mmsi}` : "Vessel event");
    const inside = p.inside_polygon_name ?? p.inside_polygon_type;
    const lines = [
      `<b>${label}</b>`,
      `Class: ${cls}`,
      inside ? `Inside: ${inside}` : null,
    ].filter(Boolean);
    return { html: lines.join("<br/>"), style: tooltipStyle };
  }

  // Generic fallback: show the hovered feature's name (plus the GEBCO
  // seafloor depth when bathymetry is on). Previously a tooltip only
  // appeared with bathymetry enabled, so hovering a vent/station/etc.
  // showed nothing — you couldn't see a feature's name without clicking.
  // river_name/site_label added so any future name-bearing layer beats
  // a raw slug id.
  const name = (p.name ?? p.platform_id ?? p.river_name ?? p.site_label ?? p.station_id ?? p.isa_id ?? p.peak_id ?? p.site_id);
  if (name || depthLine) {
    return {
      html: [name ? `<b>${String(name)}</b>` : null, depthLine]
        .filter(Boolean).join("<br/>"),
      style: tooltipStyle,
    };
  }

  return null;
}
