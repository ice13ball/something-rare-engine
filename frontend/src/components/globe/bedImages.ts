// SPDX-License-Identifier: AGPL-3.0-or-later
// Based on Abyssal Claims — © 2026 Michal Mazurowski — https://something-rare.com
// The ice-bed layers on the globe: ready-made images, not the map's tiles. Those are rendered on request, about 0.6 s
// each, and a pole needs hundreds. Made by backend/scripts/bake_globe_beds.py from the files named by `edition` in
// utils/iceBed.ts: bake again and change BAKED_FROM with each new file.

import type { Layer } from "@deck.gl/core";
import type { ICE_BEDS, IceBedId } from "../../utils/iceBed";
import { poleImage } from "./globeBasemap";

type Bounds = [number, number, number, number];
interface BedImage { name: string; bounds: Bounds }

/** The model edition each set of images was baked from. ⛔ A type error here means that the map shows a newer bed than these
 *  images: do not just change the text, run the script first. */
export const BAKED_FROM: { [K in IceBedId]: (typeof ICE_BEDS)[K]["edition"] } = { "antarctica-bed": "20", "greenland-bed": "14b2" };
const SECTORS = [0, 1, 2, 3, 4, 5, 6, 7];

/** `first` shows at once; `sharp` (full grid resolution) is drawn over it once the view is close enough to need it. */
const BED_IMAGES: Record<IceBedId, { first: BedImage[]; sharp: BedImage[] }> = {
  "antarctica-bed": {
    first: [{ name: "antarctica-low", bounds: [-180, -83, 180, -60] }, { name: "antarctica-pole", bounds: [-180, -90, 180, -83] }],
    sharp: SECTORS.flatMap((i) => {
      const w = -180 + i * 45;
      return [
        { name: `antarctica-a${i}`, bounds: [w, -83, w + 45, -74] as Bounds },
        ...(i === 0 ? [] : [{ name: `antarctica-b${i}`, bounds: [w, -74, w + 45, -60] as Bounds }]), // b0 holds no grounded ice
      ];
    }),
  },
  "greenland-bed": {
    first: [{ name: "greenland-low", bounds: [-74, 59, -10, 84] }],
    sharp: [{ name: "greenland-full", bounds: [-74, 59, -10, 84] }],
  },
};

/** With `sharp`, an image without its detailed twin (the pole) stays; the others are covered as the detail arrives.
 *  `onError` is the map layer's own, so a missing image is reported like a missing tile. */
export const bedLayers = (id: IceBedId, sharp: boolean, onError?: () => void): Layer[] =>
  [...BED_IMAGES[id].first, ...(sharp ? BED_IMAGES[id].sharp : [])].map(({ name, bounds }) =>
    poleImage(`globe-bed-${name}`, `/globe-assets/beds/${name}.webp?v=${BAKED_FROM[id]}`, bounds, {
      opacity: 1, ...(onError ? { onError: () => { onError(); return true; } } : {}),
    }));
