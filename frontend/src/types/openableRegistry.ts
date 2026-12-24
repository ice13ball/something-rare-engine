// SPDX-License-Identifier: AGPL-3.0-or-later
// Based on Abyssal Claims — © 2026 Michal Mazurowski — https://something-rare.com

/**
 * Which layers a share link may re-open a panel for, and how.
 *
 * ⛔ The point of this file is the guard at the bottom, not the table above it.
 * Stage 1 wired five layers by hand, exactly as `?focus=` and `searchById` did
 * before it — and hand-kept lists are how `DECK_LAYER_ID` ended up describing
 * 6 of the 24 routing keys that differ from a layer id, with nothing to say so.
 * Here every `LayerId` must be either wired or explicitly opted out with a
 * REASON, and `tsc` names the ones that are neither.
 *
 * ⛔ A reason is never invented. If it cannot be established from the code or
 * the data, it says "nieustalone" — a plausible-sounding guess is worse than an
 * admission, because it stops anyone re-checking.
 */
import type { AssertComplete, AssertDisjoint } from "./layerRegistry";
import type { LayerId } from "./layers";
import { isActiveVentStatus } from "../utils/ventStatus";

/** How the client gets at a feature of this layer. */
export type OpenableSource =
  /** The whole FeatureCollection is in React state; find it by id. */
  | "client"
  /** Server-tiled: the client holds only the viewport, so ask `/by-id`. */
  | "by-id";

/**
 * Does this layer's identifier survive a re-ingestion?
 *
 * ⛔ `regenerated` is not a guess: OBIS mints a new `_id` whenever a
 * contributor republishes a dataset — documented in
 * `.claude/rules/layers/obis-occurrences.md`, and it cost 8M duplicated rows
 * in July 2026. A link keyed on such an id WILL rot, and the reader is told so.
 */
export type IdStability = "stable" | "regenerated" | "nieustalone";

export interface OpenableLayer {
  source: OpenableSource;
  /** Candidate id properties, in priority order — see openFromLink.ts. */
  idProps: readonly string[];
  /** Every key `routingKey` can return; needed to build a link from the store. */
  routingKeys: readonly string[];
  routingKey: (properties: Record<string, unknown>) => string;
  zoom: number;
  idStability: IdStability;
  /**
   * Key into the map of already-fetched collections (`searchDataRef` in
   * Map3D — the same one the search bar reads). Absent when the client never
   * holds the whole layer.
   */
  dataKey?: string;
  /**
   * `/by-id` endpoint prefix, for layers the client holds only a viewport of.
   * ⛔ Tried only AFTER `dataKey`. The endpoint supplements the tile, it does
   * not replace it — `PermafrostThawPanel` renders category, type and name
   * straight from the tile's properties, so preferring the network would open
   * a panel poorer than a click produces, and say nothing about it.
   */
  byIdPath?: string;
  /**
   * The `/by-id` answer is a bare object, not a GeoJSON Feature, but carries top-level numeric `lat`/`lon`:
   * build the Point from them so the link can fly there. Opt-in — turning it on for a layer whose endpoint
   * happens to return `lat`/`lon` would change where its links land.
   */
  geometryFromLatLon?: boolean;
  /**
   * Other layers that must be ON for this layer's object to be visible on the map, switched on together with
   * it when a link restores the panel. Typed `LayerId`, so a typo or a removed layer is a tsc error.
   * ⛔ A link without a layer list (`l`) names only its `o` entries: without this the panel opens over a map
   * that draws nothing for it.
   */
  alsoActivate?: readonly LayerId[];
}

/**
 * ⛔ `as const satisfies`, NOT `Partial<Record<LayerId, …>>`. The Partial form
 * compiles and reads correctly and its `keyof` still contains EVERY LayerId —
 * so `Covered` was the whole universe and the completeness guard below could
 * never go red. Caught by sabotage: removing an entry produced no error at all.
 */
/**
 * The property chain the WRITE side already walks.
 *
 * ⭐ Not a per-layer list. `SearchBar`'s `featureId()` reaches an identifier by
 * exactly this order, and whatever it picks is what lands in
 * `SelectedFeature.id` and therefore in a link. Reading by any other order
 * would let the two ends disagree — which is precisely the bug that shipped in
 * stage 1 and was caught only by the miss notice.
 */
// Exported so `__tests__/feature-id-chains-agree.test.ts` can drive SearchBar's
// hand-copied twin with every name in here and catch the two drifting apart.
export const ID_CHAIN = [
  "mmsi", "vessel_id", "event_id", "isa_id", "id", "platform_id", "peak_id", "mrgid",
  "site_id", "device_id", "device_code", "city", "dam_name", "site_name", "station_id",
  "cast_id", "ext_id", "metadata_id", "unique_id",
  // MARHYS keys on the row's position in the published workbook. ⛔ Its
  // `sample_id` is NOT an identifier — 6788 rows carry 6108 distinct labels —
  // so it must never enter this chain. Last in the list: the chain is
  // first-match-wins, and a late, uniquely-named key cannot shadow anything.
  "source_row",
  // Greenland Sea GPP keys on the source's Event label ("FS21_06E"), unique per
  // station. Last, for the same first-match-wins reason as source_row.
  "event",
  // Svalbard Fjords PP keys on position_id
  // ("K:K2:78.97:11.74") — the SAME station name was sampled at more than one
  // position across years, so it is checked BEFORE "station" below (that
  // chain entry stays first-match-wins for every layer with a unique station
  // name; this one just never reaches it).
  "position_id",
  // AOC2025 POC keys on the source's Station label
  // ("AOC2025-2"), unique per station. Last, same first-match-wins reason.
  "station",
  // IMOS zooplankton keys on sample_key (cpr:<Sample_ID> / nrs:<TripCode>), unique per sample. Last, same
  // first-match-wins reason. Keep in the same order as SearchBar.featureId().
  "sample_key",
] as const;

export const OPENABLE = {
  "air-quality": {
    source: "client", idProps: ID_CHAIN,
    routingKeys: ["air-quality"], routingKey: () => "air-quality",
    zoom: 7, idStability: "nieustalone",
    dataKey: "airQuality",
  },
  "ais-live": {
    source: "client", idProps: ID_CHAIN,
    routingKeys: ["ais-live"], routingKey: () => "ais-live",
    zoom: 7, idStability: "nieustalone",
    dataKey: "aisLive",
  },
  "arctic-catchments": {
    source: "by-id", idProps: ["gid", "id"],
    routingKeys: ["arctic-catchments"], routingKey: () => "arctic-catchments",
    zoom: 7, idStability: "nieustalone",
    byIdPath: "/api/v2/spatial/arctic-catchments/by-id/",
  },
  "arctic-rivers": {
    source: "client", idProps: ID_CHAIN,
    routingKeys: ["arctic-rivers"], routingKey: () => "arctic-rivers",
    zoom: 7, idStability: "nieustalone",
    dataKey: "arcticRivers",
  },
  "arctic-sediment-carbon": {
    source: "client", idProps: ID_CHAIN,
    routingKeys: ["arctic-sediment-carbon-stations"], routingKey: () => "arctic-sediment-carbon-stations",
    zoom: 7, idStability: "nieustalone",
    dataKey: "arcticSedimentCarbon",
  },
  "argo": {
    source: "client", idProps: ID_CHAIN,
    routingKeys: ["argo-floats-3d"], routingKey: () => "argo-floats-3d",
    zoom: 7, idStability: "stable",  // WMO float number, an international identifier
    dataKey: "argo",
  },
  "biodiversity-hotspots": {
    source: "client", idProps: ID_CHAIN,
    routingKeys: ["biodiversity-hotspots"], routingKey: () => "biodiversity-hotspots",
    zoom: 7, idStability: "regenerated",  // OBIS mints a new _id on every republication — rules/layers/obis-occurrences.md
    dataKey: "hotspots",
  },
  "chess": {
    source: "client", idProps: ID_CHAIN,
    routingKeys: ["chess"], routingKey: () => "chess",
    zoom: 7, idStability: "nieustalone",
    dataKey: "chess",
  },
  "contracts": {
    source: "client", idProps: ID_CHAIN,
    routingKeys: ["mining-contracts-mvt"], routingKey: () => "mining-contracts-mvt",
    zoom: 6, idStability: "stable",  // ISA's own concession identifier, assigned by the registry
    dataKey: "claims",
  },
  "dams": {
    source: "client", idProps: ID_CHAIN,
    routingKeys: ["dams"], routingKey: () => "dams",
    zoom: 7, idStability: "nieustalone",
    dataKey: "dams",
  },
  "deepdata-stations": {
    source: "by-id", idProps: ["station_id", "id"],
    routingKeys: ["deepdata-stations"], routingKey: () => "deepdata-stations",
    zoom: 7, idStability: "nieustalone",
    dataKey: "deepdataStations",
    byIdPath: "/api/v2/map/deepdata-stations/by-id/",
  },
  "eez": {
    source: "client", idProps: ID_CHAIN,
    routingKeys: ["eez"], routingKey: () => "eez",
    zoom: 7, idStability: "nieustalone",
    dataKey: "eez",
  },
  "fires": {
    source: "client", idProps: ID_CHAIN,
    routingKeys: ["fires"], routingKey: () => "fires",
    zoom: 7, idStability: "nieustalone",
    dataKey: "fires",
  },
  "geotraces": {
    source: "by-id", idProps: ["station_id", "id"],
    routingKeys: ["geotraces"], routingKey: () => "geotraces",
    zoom: 7, idStability: "nieustalone",
    dataKey: "geotraces",
    byIdPath: "/api/v2/spatial/geotraces/by-id/",
  },
  marhys: {
    source: "client", idProps: ID_CHAIN,
    routingKeys: ["marhys"], routingKey: () => "marhys",
    // Vent-field scale: samples from one field sit within a few hundred metres
    // of each other, so a shallower zoom lands on an indistinguishable cluster.
    zoom: 11,
    // ⭐ Genuinely stable, and for a reason worth stating: MARHYS 4.0 is frozen
    // behind a DOI, so a row's position in the workbook cannot change. A
    // version 5.0 would be a different DOI and a different ingest.
    idStability: "stable",
    dataKey: "marhys",
  },
  coastdom: {
    source: "client", idProps: ID_CHAIN,
    routingKeys: ["coastdom"], routingKey: () => "coastdom",
    zoom: 8,
    // site_id is "<lat>,<lon>" of the source's own coordinates. A new PANGAEA
    // version may move a position, so stability across versions is not established.
    idStability: "nieustalone",
    dataKey: "coastdom",
  },
  "greenland-primary-production": {
    source: "client", idProps: ID_CHAIN,
    routingKeys: ["greenland-primary-production"], routingKey: () => "greenland-primary-production",
    zoom: 7,
    idStability: "nieustalone",
    dataKey: "greenlandPp",
  },
  "greenland-sea-poc-aoc2025": {
    source: "client", idProps: ID_CHAIN,
    routingKeys: ["greenland-sea-poc-aoc2025"], routingKey: () => "greenland-sea-poc-aoc2025",
    zoom: 7,
    // station keys on the source's own Station label ("AOC2025-2"); stable
    // across a re-sync only if IO PAN never renames a station, which is not
    // established either way.
    idStability: "nieustalone",
    dataKey: "aocPoc",
  },
  "svalbard-fjords-primary-production": {
    source: "client", idProps: ID_CHAIN,
    routingKeys: ["svalbard-fjords-primary-production"], routingKey: () => "svalbard-fjords-primary-production",
    zoom: 7,
    // position_id keys on region + station + the source's own raw lat/lon
    // strings; stable across a re-sync unless IO PAN changes those fields.
    idStability: "nieustalone",
    dataKey: "svalbardFjordsPp",
  },
  "hydrophone-stations": {
    // by-id as well as the client list: a retired source (navy) is left out of the
    // list, and an old link to one of its stations must still open its panel.
    source: "by-id", idProps: ID_CHAIN,
    routingKeys: ["hydrophone-stations"], routingKey: () => "hydrophone-stations",
    zoom: 7, idStability: "nieustalone",
    dataKey: "hydrophones",
    byIdPath: "/api/v1/map/hydrophones/by-id/",
  },
  "hydrothermal-vents": {
    // ⛔ The only layer that needs a property the shared chain does not carry.
    // `featureId()` never returns `name`, so a link built in the app carries
    // the numeric `id` — but `?focus=vent:<name>` and the "View on map" button
    // on every vent's SEO page carry a NAME. Both must find the same vent.
    source: "client", idProps: ["id", "name"],
    routingKeys: ["hydrothermal-vents-active", "hydrothermal-vents-inactive"], routingKey: (p) => (isActiveVentStatus(p.status) ? "hydrothermal-vents-active" : "hydrothermal-vents-inactive"),
    zoom: 8, idStability: "nieustalone",
    dataKey: "vents",
  },
  "landslides": {
    source: "client", idProps: ID_CHAIN,
    routingKeys: ["landslides"], routingKey: () => "landslides",
    zoom: 7, idStability: "nieustalone",
    dataKey: "landslides",
  },
  "memento": {
    source: "by-id", idProps: ["cast_id", "id"],
    routingKeys: ["memento"], routingKey: () => "memento",
    zoom: 7, idStability: "nieustalone",
    dataKey: "memento",
    byIdPath: "/api/v2/spatial/memento/by-id/",
  },
  "methane-seeps": {
    source: "client", idProps: ID_CHAIN,
    routingKeys: ["methane-seeps"], routingKey: () => "methane-seeps",
    zoom: 7, idStability: "nieustalone",
    dataKey: "methaneSeeps",
  },
  "glodap-points": {
    // cast_key = EXPOCODE_station_cast: stable across re-imports (surrogate ids regenerate on every swap, and
    // the pick index changes with every year filter and variable switch). `key` is the same value under the
    // points document's name. ⛔ Not in ID_CHAIN: the chain is first-match-wins for every layer.
    source: "by-id", idProps: ["cast_key", "key"],
    routingKeys: ["glodap-points"], routingKey: () => "glodap-points",
    zoom: 6, idStability: "stable",
    byIdPath: "/api/v1/glodap/cast/",
    geometryFromLatLon: true,
    // The points are drawn only when the Ocean Carbon field's own toggle is on too (the child toggle sits in
    // its panel), and the panel reads that field's variable/depth.
    alsoActivate: ["ocean-carbon"],
  },
  "socat-points": {
    // obs_key = <expocode>~<ordinal>: stable (the pick index is not, and a tile feature has no row id). The click
    // stores the cell-year's FIRST observation, a real one, so the link always resolves and opens that observation
    // (no cell list: the cell address depends on the zoom it was clicked at). Not in ID_CHAIN, as GLODAP.
    source: "by-id", idProps: ["obs_key"],
    routingKeys: ["socat-points"], routingKey: () => "socat-points",
    zoom: 9, idStability: "stable",
    byIdPath: "/api/v1/socat/obs/",
    geometryFromLatLon: true,
    // Drawn only as the Measurements mode of the Surface Ocean CO₂ field (its toggle must be on too).
    alsoActivate: ["ocean-co2-surface"],
  },
  "wod-casts": {
    // cast_id = the WOD cast id: stable across re-imports of the same release (the pick index is not, and a tile
    // feature carries it as `id`). The click stores the cell's representative cast, a real one, so the link always
    // resolves and opens that cast (no cell list: the cell address depends on the zoom it was clicked at).
    // `cast_id` is also in ID_CHAIN; no earlier chain name (mmsi, id, ...) is among the click's properties, so the
    // two ends agree. Listed here by itself so the by-id lookup does not depend on the chain's order.
    source: "by-id", idProps: ["cast_id"],
    routingKeys: ["wod-casts"], routingKey: () => "wod-casts",
    zoom: 8, idStability: "stable",
    byIdPath: "/api/v1/wod/cast/",
    geometryFromLatLon: true,
    // Drawn only as the Measurements mode of the WOA climatology (its toggle must be on too).
    alsoActivate: ["woa-climatology"],
  },
  "argo-oxygen-points": {
    // profile_key = <dac>_<wmo>_<cycle:03d>[D]: stable across refreshes (the pick index changes with every year
    // filter and depth switch). `key` is the same value under the points document's name. Not in ID_CHAIN.
    source: "by-id", idProps: ["profile_key", "key"],
    routingKeys: ["argo-oxygen-points"], routingKey: () => "argo-oxygen-points",
    zoom: 6, idStability: "stable",
    byIdPath: "/api/v1/argo-oxygen/profile/",
    geometryFromLatLon: true,
    // Drawn only as the Measurements mode of the Ocean Oxygen field; the panel reads that field's depth.
    alsoActivate: ["oxygen-deox"],
  },
  "mosaic-sediment": {
    source: "by-id", idProps: ["core_id", "id"],
    routingKeys: ["mosaic-sediment"], routingKey: () => "mosaic-sediment",
    zoom: 7, idStability: "nieustalone",
    byIdPath: "/api/v2/spatial/mosaic/by-id/",
  },
  "oceansites": {
    // `ref` is OceanSITES' only unique key. ⛔ Not in ID_CHAIN: the chain is
    // first-match-wins for every layer and another layer may carry a `ref`.
    source: "client", idProps: ["ref"],
    routingKeys: ["oceansites"], routingKey: () => "oceansites",
    zoom: 7, idStability: "nieustalone",
    dataKey: "oceansites",
  },
  "offshore-activities": {
    source: "by-id", idProps: ["id", "feature_id"],
    routingKeys: ["offshore-activities-mvt"], routingKey: () => "offshore-activities-mvt",
    zoom: 7, idStability: "nieustalone",
    byIdPath: "/api/v2/spatial/offshore-activities/by-id/",
  },
  "onc": {
    source: "client", idProps: ID_CHAIN,
    routingKeys: ["onc"], routingKey: () => "onc",
    zoom: 7, idStability: "nieustalone",
    dataKey: "onc",
  },
  "onc-instruments": {
    source: "client", idProps: ID_CHAIN,
    routingKeys: ["onc-instruments"], routingKey: () => "onc-instruments",
    zoom: 7, idStability: "nieustalone",
    dataKey: "oncInstruments",
  },
  "permafrost-thaw": {
    source: "by-id", idProps: ["unique_id", "id"],
    routingKeys: ["permafrost-thaw"], routingKey: () => "permafrost-thaw",
    zoom: 7, idStability: "stable",  // deterministic sha1 of lon|lat|FeatureName — opaque but reproducible
    dataKey: "permafrostThaw",
    byIdPath: "/api/v2/map/permafrost-thaw/by-id/",
  },
  "ports": {
    source: "client", idProps: ID_CHAIN,
    routingKeys: ["ports"], routingKey: () => "ports",
    zoom: 7, idStability: "nieustalone",
    dataKey: "ports",
  },
  "protected-marine-sites": {
    source: "client", idProps: ID_CHAIN,
    routingKeys: ["protected-marine-sites"], routingKey: () => "protected-marine-sites",
    zoom: 7, idStability: "nieustalone",
    dataKey: "protectedSites",
  },
  "relinquished-areas": {
    source: "client", idProps: ID_CHAIN,
    routingKeys: ["relinquished-areas"], routingKey: () => "relinquished-areas",
    zoom: 7, idStability: "nieustalone",
    dataKey: "relinquished",
  },
  "reserved-areas": {
    source: "client", idProps: ID_CHAIN,
    routingKeys: ["reserved-areas"], routingKey: () => "reserved-areas",
    zoom: 7, idStability: "nieustalone",
    dataKey: "reserved",
  },
  "seamounts": {
    source: "client", idProps: ID_CHAIN,
    routingKeys: ["seamounts"], routingKey: () => "seamounts",
    zoom: 7, idStability: "nieustalone",
    dataKey: "seamounts",
  },
  "sios-svalbard": {
    source: "client", idProps: ID_CHAIN,
    routingKeys: ["sios-svalbard"], routingKey: () => "sios-svalbard",
    zoom: 7, idStability: "nieustalone",
    dataKey: "sios",
  },
  "submarine-cables": {
    source: "client", idProps: ID_CHAIN,
    routingKeys: ["submarine-cables"], routingKey: () => "submarine-cables",
    zoom: 7, idStability: "stable",  // composite (source_layer, source_id) key, adopted after the old (name,status) key rotted
    dataKey: "cables",
  },
  "tailings": {
    source: "client", idProps: ID_CHAIN,
    routingKeys: ["tailings"], routingKey: () => "tailings",
    zoom: 7, idStability: "nieustalone",
    dataKey: "tailings",
  },
  "tectonic-plates": {
    source: "client", idProps: ID_CHAIN,
    routingKeys: ["tectonic-plates-boundaries"], routingKey: () => "tectonic-plates-boundaries",
    zoom: 7, idStability: "nieustalone",
    dataKey: "tectonic",
  },
  "vessel-events": {
    source: "client", idProps: ID_CHAIN,
    routingKeys: ["vessel-events"], routingKey: () => "vessel-events",
    zoom: 7, idStability: "nieustalone",
    dataKey: "vessels",
  },
  "wod-oxygen": {
    source: "by-id", idProps: ["id", "feature_id"],
    routingKeys: ["wod-oxygen"], routingKey: () => "wod-oxygen",
    zoom: 7, idStability: "nieustalone",
    byIdPath: "/api/v2/spatial/wod-oxygen/by-id/",
  },
  "plankton-occurrences": {
    // site_key = lon,lat rounded to 6 decimals: stable across the monthly re-import (site_id is regenerated
    // by every build). ⛔ Not in ID_CHAIN: the chain is first-match-wins for every layer.
    source: "by-id", idProps: ["site_key"],
    routingKeys: ["plankton-occurrences"], routingKey: () => "plankton-occurrences",
    zoom: 8, idStability: "stable",
    byIdPath: "/api/v1/plankton/site/",
    geometryFromLatLon: true,
  },
  "imos-zooplankton": {
    source: "client", idProps: ID_CHAIN,
    routingKeys: ["imos-zooplankton"], routingKey: () => "imos-zooplankton",
    // Samples are single stations or tow points; a sample is not findable at a wide zoom.
    zoom: 8,
    // The AODN export is a frozen snapshot (2026-11-15). Sample_ID / TripCode are the source's own labels; a
    // later export could in principle relabel them, which is not established either way.
    idStability: "nieustalone",
    dataKey: "imosZooplankton",
  },
} as const satisfies Record<string, OpenableLayer>;

/**
 * Widened view for lookup code.
 *
 * ⛔ `OPENABLE` itself must keep its literal types — `as const satisfies` is
 * what lets `keyof` name the covered layers, and that is the whole basis of the
 * completeness guard at the bottom. But those literal types also mean an entry
 * without `dataKey` genuinely has no such property, so a union access will not
 * compile. This alias is the shape lookup code wants. Same pattern as
 * `LEGEND_ENTRIES` in LegendPanel.tsx.
 */
export const OPENABLE_LOOKUP: Record<string, OpenableLayer> = OPENABLE;

/**
 * Layers a link may NOT carry an object for, each with the reason.
 *
 * ⛔ Every reason below is lifted from a list that already carried it —
 * `NO_SEARCH` in `SearchBar.tsx`, or the absence of a `/by-id` endpoint. None
 * was invented for this file.
 */
export const NOT_OPENABLE = [
  // A "feature" here is a probe point, pixel or cell — not a discrete named
  // thing. There is no name-shaped field anywhere in its properties, so there
  // is no identifier a link could carry. These are stage 3's territory: the
  // link will carry a COORDINATE instead.
  "bathymetry",
  "ocean-currents",
  "woa-climatology",
  "ocean-nutrients-model",
  "ocean-colour-satellite",
  "oxygen-deox",
  "ocean-carbon",
  "ocean-co2-surface",
  "marine-carbon",
  "seabed-substrate",
  "vme-suitability",
  "ocean-acidification",
  "coral-acid-exposure",
  "cumulative-human-impact",
  "greenland-bed",
  "antarctica-bed",
  "forest-loss",
  "surface-water",
  "carbon-flux",
  "soil-carbon",
  "noise-risk",
  "monitoring-density",
  // Server-tiled — the client holds only the current viewport — AND, unlike the
  // other four tiled layers, it has no `/by-id` endpoint to ask instead.
  // Openable the day one exists; nothing else is in the way.
  "water-risk",
  // The client DOES hold the whole set, but nothing in the data functions as a
  // name or a number: apeis ships AreaKM2/Remarks/Status/arcgis_id only,
  // mining-footprints ships area_km2/country/ftype/source only.
  // (Checked against production 2026-09-11, recorded in SearchBar's NO_SEARCH.)
  "mining-footprints",
  "apeis",
  // Map-only by design: no per-feature id a link could carry (the click is a point lookup on raster tiles).
  "offshore-pipelines",
] as const;

// ⛔ No `& LayerId` intersection. That form makes a key which is NOT a real
// layer id vanish from `Covered` instead of erroring, so a typo'd entry would
// leave the guard green while covering nothing — the same "guard that cannot
// go red" defect this file's `as const satisfies` exists to prevent. Without
// it the `Covered extends Universe` constraint fails and names the bad key.
type Covered = keyof typeof OPENABLE;
type OptedOut = (typeof NOT_OPENABLE)[number];

export const _openableIsComplete: AssertComplete<Covered, OptedOut> = true;
export const _openableIsDisjoint: AssertDisjoint<Covered, OptedOut> = true;
