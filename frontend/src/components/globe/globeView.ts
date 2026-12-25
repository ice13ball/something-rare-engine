// SPDX-License-Identifier: AGPL-3.0-or-later
// Based on Abyssal Claims — © 2026 Michal Mazurowski — https://something-rare.com

import { _GlobeView as GlobeView } from "@deck.gl/core";

/** Above zoom 12 deck.gl's GlobeView draws a flat Web Mercator map, so the globe stops there. */
export const ZOOM_MAX = 12;
export const ZOOM_MIN = 0.5;
export const GLOBE_VIEW = new GlobeView({ id: "globe" });

const MERCATOR_LAT = 85.0511287798066;
/** deck.gl's zoomAdjust(lat, true): the zoom the globe projection adds at that latitude. */
export const zoomAdjust = (lat: number) =>
  Math.log2(Math.PI * Math.cos((Math.max(-MERCATOR_LAT, Math.min(MERCATOR_LAT, lat)) * Math.PI) / 180));

export interface GlobeViewState { longitude: number; latitude: number; zoom: number; bearing?: number; pitch?: number }

const adjustGap = (lat: number) => zoomAdjust(0) - zoomAdjust(lat);

/** Whole zoom levels to add to a tile layer: deck picks tiles by the raw zoom, which is up to 3.5 lower at a pole for
 *  the same scale on the ground. At most 2: mercator tiles shrink towards the pole, and each level more means four times
 *  the tiles, hundreds of them, for detail that only the edge of the view would show. */
export const tileZoomOffset = (lat: number) => Math.min(2, Math.round(adjustGap(lat)));

/** Zoom comparable between latitudes: 0 = a globe of about 230 px radius. */
export const scaleZoom = (vs: GlobeViewState) => vs.zoom - zoomAdjust(vs.latitude);
/** From here the first bed images (about 2.7 km per pixel) are coarser than the screen. */
export const SHARP_BEDS_FROM = 1.8;

/** Zoom at which the whole globe fills the window, at any latitude (measured: radius ≈ 230 px at adjusted zoom 0). */
export const fitZoom = (lat: number, width = window.innerWidth, height = window.innerHeight) =>
  Math.log2((Math.min(width, height) * 0.42) / 230) + zoomAdjust(lat);

/** deck's controller lowers both limits by the latitude's adjustment: right for the smallest globe (the same size
 *  everywhere), wrong for the closest view (the poles would stop 3.5 levels short), so only the latter is raised. */
export const withControllerLimits = (vs: GlobeViewState) =>
  ({ ...vs, minZoom: ZOOM_MIN, maxZoom: ZOOM_MAX + adjustGap(vs.latitude) });

export function limitViewState(vs: GlobeViewState): GlobeViewState {
  const latitude = Math.max(-90, Math.min(90, vs.latitude));
  return {
    longitude: ((((vs.longitude + 180) % 360) + 360) % 360) - 180,
    latitude,
    zoom: Math.max(ZOOM_MIN - adjustGap(latitude), Math.min(ZOOM_MAX, vs.zoom)),
    bearing: vs.bearing ?? 0,
    pitch: vs.pitch ?? 0,
  };
}

/** Longitudes and latitudes that may be in view, for layers that leave out what is not. Generous: near a pole or far out, everything. */
export function boxInView(vs: { longitude: number; latitude: number; zoom: number }, width = window.innerWidth, height = window.innerHeight) {
  const cos = (deg: number) => Math.cos((deg * Math.PI) / 180);
  const degPerPx = (360 / (512 * 2 ** vs.zoom)) * cos(vs.latitude);
  const dLat = (height / 2) * degPerPx * 1.3, edge = Math.abs(vs.latitude) + dLat;
  if (edge > 80) return { minLon: -180, maxLon: 180, minLat: -90, maxLat: 90 };
  const dLon = ((width / 2) * degPerPx * 1.3) / cos(edge);
  const wide = Math.abs(vs.longitude) + dLon > 180; // across the date line
  return { minLon: wide ? -180 : vs.longitude - dLon, maxLon: wide ? 180 : vs.longitude + dLon, minLat: vs.latitude - dLat, maxLat: vs.latitude + dLat };
}

/** Longitude, latitude and zoom mean the same on both views (deck.gl gives the globe the map's scale on the ground at the
 *  same latitude), except that the flat map ends before the poles and has a lower limit of zoom 2. */
export const flatView = (vs: GlobeViewState) => ({
  longitude: vs.longitude, latitude: Math.max(-84, Math.min(84, vs.latitude)), zoom: Math.max(2, vs.zoom), pitch: 0, bearing: 0,
});

/** One moment (0..1) of a flight: a straight line in longitude and latitude, the globe's size changing evenly and, on a
 *  long way, shrinking in the middle so that the reader sees where the view is going. */
export function flightAt(from: GlobeViewState, to: GlobeViewState, t: number): GlobeViewState {
  const k = t * t * (3 - 2 * t);
  const dLon = ((to.longitude - from.longitude + 540) % 360) - 180;
  const latitude = from.latitude + (to.latitude - from.latitude) * k;
  const a = scaleZoom(from), b = scaleZoom(to);
  const way = Math.min(1, Math.hypot(dLon * Math.cos((latitude * Math.PI) / 180), to.latitude - from.latitude) / 60);
  const dip = Math.max(0, Math.min(a, b) - 1) * way * Math.sin(Math.PI * k);
  const turn = (((to.bearing ?? 0) - (from.bearing ?? 0) + 540) % 360) - 180;
  return limitViewState({
    longitude: from.longitude + dLon * k, latitude, zoom: a + (b - a) * k - dip + zoomAdjust(latitude),
    bearing: (from.bearing ?? 0) + turn * k, pitch: 0,
  });
}
