// SPDX-License-Identifier: AGPL-3.0-or-later
// Based on Abyssal Claims — © 2026 Michal Mazurowski — https://something-rare.com

// The map's own deck.gl layers, as built by Map3D (colours, filters, click handlers), redrawn for the sphere. Nothing about
// the data is decided here, so the globe cannot say something else than the map.

import type { Layer } from "@deck.gl/core";
import { MVTLayer } from "@deck.gl/geo-layers";
import { ColumnLayer, GeoJsonLayer, ScatterplotLayer, TextLayer } from "@deck.gl/layers";
import { ICE_BED_IDS } from "../../utils/iceBed";
import { toggleIdForDeckLayer } from "../../utils/layerConfig";
import { bedLayers } from "./bedImages";
import { ON_GLOBE, WORLD } from "./globeBasemap";
import { isGlobeReady } from "./globeMode";
import { NAMES_CULL, withHorizonCull } from "./horizonCull";

/** Drawn when the layer's menu id is on the globe's list (globeMode.ts): one list for the menu and the drawing. Below: deck
 *  ids that belong to no menu id, i.e. drift trails, a followed vessel and plumes traced from a float or a concession panel. */
const COMPANIONS = ["argo-drift-", "argo-sensor-fault-ring", "vessel-track-", "plume-"];
const onGlobe = (id: string) => id === "eez-labels" || isGlobeReady(toggleIdForDeckLayer(id)) || COMPANIONS.some((p) => id.startsWith(p));

/** Columns stand on a flat map; on the sphere they become dots in the same colours. Radius in pixels. */
const DOT_RADIUS: Record<string, number> = {
  "seamounts": 3, "hydrothermal-vents-active": 4, "hydrothermal-vents-inactive": 4, "argo-floats-3d": 3,
};

function columnAsDots({ id, props: p }: any): Layer {
  return new ScatterplotLayer({
    id, data: p.data, getPosition: p.getPosition, getFillColor: p.getFillColor, updateTriggers: p.updateTriggers,
    getRadius: DOT_RADIUS[id] ?? 3, radiusUnits: "pixels", billboard: true,
    stroked: true, getLineColor: [10, 20, 40, 200], getLineWidth: 0.5, lineWidthUnits: "pixels",
    pickable: true, autoHighlight: true, highlightColor: [255, 255, 255, 120], onClick: p.onClick, ...ON_GLOBE,
  } as any);
}

export function toGlobeLayers(layers: readonly Layer[], zoomOffset: number, sharpBeds: boolean): Layer[] {
  return layers.flatMap((layer): Layer[] => {
    const props = layer.props as any;
    const bed = ICE_BED_IDS.find((id) => layer.id === `${id}-raster`);
    if (bed) return bedLayers(bed, sharpBeds, props.onTileError);
    if (!onGlobe(layer.id)) return [];
    const column = props.column ?? layer; // 3D models wrap their column (modelsFlag.ts)
    if (column instanceof ColumnLayer) return [columnAsDots(column)];
    const look = { ...ON_GLOBE, extensions: withHorizonCull(props.extensions) };
    // Letters face away from deck's globe camera, so they need cullMode off (globeLabels.ts).
    if (layer instanceof TextLayer) return [layer.clone({ ...look, extensions: [NAMES_CULL], parameters: { ...ON_GLOBE.parameters, cullMode: "none" } } as any)];
    // Dots face the reader; lying on the ground they shrink to slivers towards the edge of the globe.
    if (layer instanceof MVTLayer) return [layer.clone({ ...look, pointBillboard: true, zoomOffset, extent: WORLD } as any)];
    if (layer instanceof GeoJsonLayer) return [layer.clone({ ...look, pointBillboard: true } as any)];
    return [layer.clone({ ...look, ...(layer instanceof ScatterplotLayer ? { billboard: true } : {}) } as any)];
  });
}
