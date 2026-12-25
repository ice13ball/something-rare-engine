// SPDX-License-Identifier: AGPL-3.0-or-later
// Based on Abyssal Claims — © 2026 Michal Mazurowski — https://something-rare.com

import { BitmapLayer } from "@deck.gl/layers";

/** Mesh step, in degrees, of an image on the globe. */
export const GLOBE_MESH_DEG = 1;

/**
 * A BitmapLayer for images that span many degrees (fields, the pole cap, the pole fills) on a globe.
 *
 * ⛔ deck.gl cuts such an image into flat triangles of 10 degrees, whose middle lies up to 24 km below the sphere. From
 * zoom 10 the globe camera is nearer to the surface than that: the triangle under the camera then counts as beyond the
 * horizon (horizonCull.ts) and the image disappears. With 1 degree the middle is 0.25 km down, against a camera
 * at 2 km or more at the closest globe zoom. Tiles do not need it: at close zoom they are small.
 * The flat map is untouched: its viewport has no `resolution` and an image there is one quad.
 */
export class GlobeBitmapLayer extends BitmapLayer {
  static layerName = "GlobeBitmapLayer";

  protected _createMesh() {
    const context = this.context;
    if (!context.viewport.resolution) return super._createMesh();
    // The parent reads nothing but `viewport.resolution` here.
    this.context = { ...context, viewport: { resolution: GLOBE_MESH_DEG } as never };
    try {
      return super._createMesh();
    } finally {
      this.context = context;
    }
  }
}
