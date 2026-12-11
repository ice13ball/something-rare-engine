// SPDX-License-Identifier: AGPL-3.0-or-later
// Based on Abyssal Claims — © 2026 Michal Mazurowski — https://something-rare.com

/**
 * Turns `[public layer id, feature id]` from a share link into everything
 * needed to open that feature's panel — without importing deck.gl, so it can
 * be tested directly (same reasoning as shareBootstrap.ts).
 *
 * ⛔ Two namespaces meet here and they are NOT the same. A link carries the
 * PUBLIC layer id (`hydrothermal-vents`), because an address someone keeps for
 * months must not depend on the name of a variable in our code. `DetailPanel`
 * dispatches on a private routing key (`hydrothermal-vents-active`), 24 of
 * which differ from any layer id. The bridge works because the routing key is
 * chosen AFTER the feature is found — so the resolver has the properties in
 * hand, exactly as `SearchBar`'s `DECK_LAYER_ID[id]?.(properties)` does today.
 *
 * Which layers may be carried, and how each one is found, lives in
 * `types/openableRegistry.ts` — where a compile-time guard forces every layer
 * to be either wired or opted out with a reason. Anything not wired is refused
 * here rather than emitted into a link the reader cannot honour.
 */
import type { Feature, FeatureCollection } from "geojson";

import { OPENABLE, OPENABLE_LOOKUP } from "../../types/openableRegistry";
import { argoProfilePath } from "../../utils/argoBgc";
import { useMapStore } from "../../store/mapStore";

/** What the caller needs to fly to a feature and open its panel. */
export interface OpenTarget {
  /** The string `DetailPanel` dispatches on — not the public layer id. */
  routingKey: string;
  id: string | number;
  properties: Record<string, unknown>;
  feature: Feature;
  /** Landing zoom, mirroring what `?focus=` uses for the same layer. */
  zoom: number;
}

/** The layer ids a link may carry. Used on the WRITE side too. */
export const OPENABLE_LAYER_IDS: readonly string[] = Object.keys(OPENABLE);

export function isOpenableLayer(layerId: string): boolean {
  return layerId in OPENABLE;
}

/** Re-exported so callers have one import for the whole subject. */
export { OPENABLE, OPENABLE_LOOKUP };

/**
 * Find the feature a link names. Returns null when the layer is not openable,
 * the data has not arrived, or nothing matches — the caller must treat null as
 * "say so", never as "do nothing".
 *
 * ⚠️ Matching is exact (case-insensitive). `searchById` uses a substring match
 * because a human is typing there; a link is machine-generated, and a
 * substring match would let one link open a different vent than the sender saw.
 */
export function resolveOpenTarget(
  layerId: string,
  featureId: string,
  collection: FeatureCollection | null | undefined,
): OpenTarget | null {
  const cfg = OPENABLE_LOOKUP[layerId];
  if (!cfg || !collection?.features?.length) return null;

  const wanted = featureId.trim().toLowerCase();
  if (!wanted) return null;

  // Try each candidate property in turn, so a link built from the search bar
  // (which carries `id`) and one built from an SEO page (which carries `name`)
  // both land on the same feature.
  let matchedProp = null as string | null;
  const feature = collection.features.find((f) => {
    const props = f.properties as Record<string, unknown> | null;
    for (const prop of cfg.idProps) {
      const raw = props?.[prop];
      if (raw != null && String(raw).trim().toLowerCase() === wanted) {
        matchedProp = prop;
        return true;
      }
    }
    return false;
  });
  // Links written before 2026-11-05 carry the pick index of the 3D layer, which drew all seamounts in API order.
  // Try it only when no peak_id matched. The weekly rebuild inserts the PANGAEA file in its own order, then the
  // in_concession UPDATE moves those rows to the end of the table, in an order that depends on the join plan.
  // So an index reads reliably only outside that end block: a concession seamount found this way opens the view
  // without a selection, because a wrong seamount marked inside a concession misleads more than none (05.11).
  let legacyFeature = feature;
  if (!legacyFeature && layerId === "seamounts" && /^\d+$/.test(wanted) && Number(wanted) < collection.features.length) {
    const candidate = collection.features[Number(wanted)];
    if (!(candidate.properties as Record<string, unknown> | null)?.in_concession) {
      legacyFeature = candidate;
      matchedProp = "peak_id";
    }
  }
  if (!legacyFeature || !matchedProp) return null;

  const properties = (legacyFeature.properties ?? {}) as Record<string, unknown>;
  return {
    routingKey: cfg.routingKey(properties),
    // ⛔ The id handed to the store must be the value the panel and the store's
    // own dedup expect — the raw property, not the lower-cased search key.
    id: (properties[matchedProp] as string | number) ?? featureId,
    properties,
    feature: legacyFeature,
    zoom: cfg.zoom,
  };
}

/**
 * Routing key → public layer id, for building a link from what the store holds.
 *
 * ⛔ `SelectedFeature.layer` is the routing key, not the layer id. Writing it
 * into a URL verbatim would put a private name in an address someone keeps for
 * months — and `argo-floats-3d` is not a thing anyone can look up.
 */
const ROUTING_KEY_TO_LAYER: Record<string, string> = Object.fromEntries(
  Object.entries(OPENABLE_LOOKUP).flatMap(([layerId, cfg]) =>
    cfg.routingKeys.map((k) => [k, layerId] as const),
  ),
);

/** Null when this panel is not one a stage-1 link may carry. */
export function layerIdForRoutingKey(routingKey: string): string | null {
  return ROUTING_KEY_TO_LAYER[routingKey] ?? null;
}

/**
 * Open panels, as `[public layer id, feature id]`.
 *
 * ⛔ A panel whose routing key is not one a link may carry is DROPPED at write
 * time, not just refused at read time. Emitting it would produce a link that
 * is well-formed and still fails — and links travel: it would be in someone
 * else's inbox long before the layer became openable.
 */
export function openObjectsFor(
  selected: ReadonlyArray<{ id: string | number; layer: string }>,
): Array<[string, string]> {
  const out: Array<[string, string]> = [];
  for (const f of selected) {
    const layerId = layerIdForRoutingKey(f.layer);
    if (!layerId) continue;
    out.push([layerId, String(f.id)]);
  }
  return out;
}

/** Mirror of backend `SITE_KEY_RE`: lon,lat to six decimals. */
const PLANKTON_SITE_KEY_RE = /^-?[0-9]{1,3}\.[0-9]{6},-?[0-9]{1,2}\.[0-9]{6}$/;

/**
 * Ask the server for one feature of a tiled layer.
 *
 * ⛔ Tried only AFTER the client-held collection, never instead of it. `/by-id`
 * supplements a tile, it does not reproduce one: `PermafrostThawPanel` renders
 * category, type and site name straight from the tile's properties and the
 * endpoint returns none of them. Preferring the network would open a panel
 * poorer than a click produces — and say nothing about the difference.
 *
 * Returns null on any failure. The caller must report a null, not swallow it.
 */
export async function fetchOpenTarget(
  layerId: string,
  featureId: string,
  api: string,
  signal?: AbortSignal,
): Promise<OpenTarget | null> {
  const cfg = OPENABLE_LOOKUP[layerId];
  if (!cfg?.byIdPath) return null;
  // A hand-edited link must not reach the network: the endpoint's own pattern (backend SITE_KEY_RE), checked first.
  if (layerId === "plankton-occurrences" && !PLANKTON_SITE_KEY_RE.test(featureId)) return null;
  try {
    const r = await fetch(`${api}${layerId === "argo-oxygen-points" ? argoProfilePath(useMapStore.getState().argoBgcVariable) : cfg.byIdPath}${encodeURIComponent(featureId)}`, { signal });
    if (!r.ok) return null;
    const body = await r.json();
    // The endpoints answer either a bare object or a GeoJSON Feature.
    const feature = (body?.type === "Feature" ? body : null) as Feature | null;
    const properties = (feature?.properties ?? body ?? {}) as Record<string, unknown>;
    if (Object.keys(properties).length === 0) return null;
    // A bare object has no geometry, so the link could not fly anywhere. Layers that opt in (the `/by-id`
    // answer carries top-level lat/lon) get a Point built from those two numbers.
    const lat = properties.lat, lon = properties.lon;
    const geometry = cfg.geometryFromLatLon && typeof lat === "number" && typeof lon === "number"
      && Number.isFinite(lat) && Number.isFinite(lon)
      ? { type: "Point" as const, coordinates: [lon, lat] }
      : null;
    return {
      routingKey: cfg.routingKey(properties),
      id: featureId,
      properties,
      feature: feature ?? ({ type: "Feature", geometry, properties } as unknown as Feature),
      zoom: cfg.zoom,
    };
  } catch {
    return null;
  }
}

/**
 * The whole lookup, in the order that matters: what the client already holds,
 * and only then the network.
 *
 * ⛔ Reversing these two compiles, passes a smoke test, and quietly opens a
 * poorer panel than a click does — `/by-id` supplements a tile rather than
 * reproducing it. Exists as one function so that ordering can be sabotaged in
 * a test instead of living inside a React effect nothing can reach.
 */
/**
 * The id Map3D's click handler writes into `SelectedFeature.id` — and from
 * there into a share link via `openObjectsFor`.
 *
 * ⛔ A THIRD hand-copied chain, next to `SearchBar.featureId()` and
 * `openableRegistry.ID_CHAIN`. A layer missing here still opens on click
 * (the panel reads live `properties`) — it just writes a deck.gl pick index
 * into the link, which stops matching the moment the data reorders. That is
 * exactly what happened to `coastdom` and `greenland-primary-production`:
 * both fell through to the generic tail, which has no branch for their id
 * property, so the index became the link's id.
 */
export function clickIdFor(
  layerId: string,
  props: Record<string, unknown>,
  index: number,
): string | number {
  return layerId === "plankton-occurrences"
    // ⛔ site_key (lon,lat to 6 decimals): the pick index changes with every filter, and site_id is regenerated
    // by every monthly import. A grid cell has no site_key and never reaches here (its click zooms in).
    ? ((props.site_key as string | undefined) ?? String(index))
    : layerId === "argo-oxygen-points"
    // ⛔ The pick index changes with every year filter and depth switch (grey points sort first). The profile key
    // <dac>_<wmo>_<cycle>[D] is the only stable name; the click stores `profile_key`, the document calls it `key`.
    ? ((props.profile_key as string | undefined) ?? (props.key as string | undefined) ?? String(index))
    : layerId === "socat-points"
    // ⛔ The pick index changes with every filter and zoom, and a tile feature has no row id. obs_key
    // (<expocode>~<ordinal>) is the only stable name; the click stores it as `obs_key` (the cell-year's first
    // observation, a real one, so a link by-id always resolves).
    ? ((props.obs_key as string | undefined) ?? String(index))
    : layerId === "wod-casts"
    // ⛔ The pick index changes with every filter and zoom; the tile feature's cast id (stored as `cast_id` by the
    // click) is the only stable name, and a real cast, so a link by-id always resolves.
    ? ((props.cast_id as string | number | undefined) ?? String(index))
    : layerId === "glodap-points"
    // ⛔ The pick index changes with every year filter and variable switch (grey points sort first), and the
    // surrogate row id regenerates on every swap. cast_key (EXPOCODE_station_cast) is the only stable name.
    // The click handler stores `cast_key`; the points document calls the same value `key` — accept both.
    ? ((props.cast_key as string | undefined) ?? (props.key as string | undefined) ?? String(index))
    : layerId === "oceansites"
    // ⛔ OceanSITES features carry none of isa_id/id/platform_id; `ref` is the
    // only unique key (1038 of 1038 on prod). Without this branch the pick
    // index went into the link and reopened nothing.
    ? ((props.ref as string | number | undefined) ?? String(index))
    : layerId === "chess"
    ? ((props.locality as string | number | undefined) ?? String(index))
    : layerId === "deepdata-stations"
      ? ((props.station_id as string | number | undefined) ?? String(index))
      : layerId === "hydrophone-stations"
        ? ((props.station_id as string | number | undefined) ?? String(index))
        : layerId === "arctic-rivers"
          ? ((props.station_id as string | number | undefined) ?? String(index))
          : layerId === "sios-svalbard"
            ? ((props.metadata_id as string | number | undefined) ?? (props.station_key as string | number | undefined) ?? String(index))
            : layerId === "memento"
              ? ((props.cast_id as string | number | undefined) ?? String(index))
              : layerId === "geotraces"
                ? ((props.station_id as string | number | undefined) ?? String(index))
                : layerId === "arctic-catchments"
                  ? ((props.gid as string | number | undefined) ?? String(index))
                  : layerId === "imos-zooplankton"
                    // ⛔ The pick index changes with the data order; sample_key (cpr:<id> / nrs:<trip>) is the
                    // only unique name, and it is in ID_CHAIN, so the link resolves against the client copy.
                    ? ((props.sample_key as string | undefined) ?? String(index))
                  : layerId === "coastdom"
                    ? ((props.site_id as string | number | undefined) ?? String(index))
                    : layerId === "greenland-primary-production"
                      ? ((props.event as string | number | undefined) ?? String(index))
                      : layerId === "greenland-sea-poc-aoc2025"
                        ? ((props.station as string | number | undefined) ?? String(index))
                        : layerId === "svalbard-fjords-primary-production"
                          // ⛔ NOT props.station — station names repeat at more than one
                          // position in this dataset (see rules/subsystems...); position_id
                          // is the only unique key.
                          ? ((props.position_id as string | number | undefined) ?? String(index))
                          : layerId === "seamounts"
                            // ⛔ The pick index differs between the low-zoom dots (only the tallest) and the 3D view (all), and it is not an
                            // identifier anyway. peak_id is the seamount's stable id; links written before 2026-11-05 carried the index
                            // (see the fallback in resolveOpenTarget).
                            ? ((props.peak_id as string | number | undefined) ?? String(index))
                            : ((props.isa_id as string | number | undefined) ?? (props.id as string | number | undefined) ?? (props.platform_id as string | number | undefined) ?? String(index));
}

export async function openTargetFor(
  layerId: string,
  featureId: string,
  collection: FeatureCollection | null | undefined,
  api: string,
  signal?: AbortSignal,
): Promise<OpenTarget | null> {
  return (
    resolveOpenTarget(layerId, featureId, collection) ??
    (await fetchOpenTarget(layerId, featureId, api, signal))
  );
}

