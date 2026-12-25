// SPDX-License-Identifier: AGPL-3.0-or-later
// Based on Abyssal Claims — © 2026 Michal Mazurowski — https://something-rare.com
// Globe controller: deck.gl's own, with a different drag. The stock one keeps north up by turning the globe about the
// Earth's axis, which near a pole spins the picture under the hand and flips it when the pole is passed. Here a drag
// away from the poles keeps north up, near them the globe rolls under the pointer like a ball, and in between the two
// are mixed (globeDrag.ts). Zoom, rotate, pitch and inertia are the stock ones.
import { _GlobeController as GlobeController } from "@deck.gl/core";
import { dragFrame, frameAt, frameView, isFreeDrag, type DragFrame } from "./globeDrag";
import { zoomAdjust } from "./globeView";

interface Internals {
  _panHistory: Array<{ longitude: number; latitude: number; timestamp: number }>;
  controllerState: {
    getState(): { startPanAngularRate?: number };
    getViewportProps(): { longitude: number; latitude: number; zoom: number; bearing?: number };
    _getUpdatedState(p: Record<string, unknown>): unknown;
  };
}

export default class PoleCrossingController extends GlobeController {
  private _drag: { frame: DragFrame; pos: number[] } | null = null;

  protected _onPanStart(event: never): boolean {
    const { longitude, latitude, bearing } = (this as unknown as Internals).controllerState.getViewportProps();
    this._drag = { frame: frameAt(longitude, latitude, bearing ?? 0), pos: this.getCenter(event) };
    return super._onPanStart(event);
  }

  protected _onPanMove(event: never): boolean {
    const self = this as unknown as Internals;
    const rate = self.controllerState.getState().startPanAngularRate;
    if (!this.dragPan || !this._drag || !rate) return super._onPanMove(event);

    const pos = this.getCenter(event);
    const before = frameView(this._drag.frame);
    const frame = dragFrame(this._drag.frame, (pos[0] - this._drag.pos[0]) * rate, (pos[1] - this._drag.pos[1]) * rate);
    this._drag = { frame, pos };
    const view = frameView(frame);
    // The globe keeps its size: the projection's zoom depends on the latitude.
    const zoom = self.controllerState.getViewportProps().zoom + zoomAdjust(view.latitude) - zoomAdjust(before.latitude);
    // The flag picks the stock inertia: a spin about one axis after a free drag, along longitude and latitude otherwise.
    const next = self.controllerState._getUpdatedState({ ...view, zoom, startPanLockBearing: !isFreeDrag(frame) });
    this.updateViewport(next as never, { transitionDuration: 0 }, { isDragging: true, isPanning: true });

    const history = self._panHistory;
    history.push({ longitude: view.longitude, latitude: view.latitude, timestamp: Date.now() });
    if (history.length > 5) history.shift();
    return true;
  }
}
