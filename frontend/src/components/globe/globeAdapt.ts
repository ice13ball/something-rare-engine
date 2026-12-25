// SPDX-License-Identifier: AGPL-3.0-or-later
// Based on Abyssal Claims — © 2026 Michal Mazurowski — https://something-rare.com

// The map's own deck.gl layers, as built by Map3D (colours, filters, click handlers), redrawn for the sphere. Nothing about
// the data is decided here, so the globe cannot say something else than the map.

import type { Layer } from "@deck.gl/core";
import { MVTLayer } from "@deck.gl/geo-layers";
import { ColumnLayer, ScatterplotLayer } from "@deck.gl/layers";
import { ICE_BED_IDS } from "../../utils/iceBed";
import { bedLayers } from "./bedImages";
import { ON_GLOBE, WORLD } from "./globeBasemap";
import { withHorizonCull } from "./horizonCull";

/** Deck ids drawn on the globe besides the beds; the menu's list (globeMode.ts) and this one describe the same layers. */
const DECK_IDS = new Set([
  "mining-contracts-mvt", "seamounts-dots", "seamounts",
  "hydrothermal-vents-active-glow", "hydrothermal-vents-active", "hydrothermal-vents-inactive",
  "argo-sensor-fault-ring", "argo-glow", "argo-floats-3d", "argo-drift-trail", "argo-drift-dots", "argo-drift-arrows",
]);
/** Plumes traced from an Argo float or a concession panel. */
const onGlobe = (id: string) => DECK_IDS.has(id) || id.startsWith("plume-");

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
    if (layer instanceof MVTLayer) return [layer.clone({ ...look, zoomOffset, extent: WORLD } as any)];
    return [layer.clone({ ...look, ...(layer instanceof ScatterplotLayer ? { billboard: true } : {}) } as any)];
  });
}
