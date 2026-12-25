// SPDX-License-Identifier: AGPL-3.0-or-later
// Based on Abyssal Claims — © 2026 Michal Mazurowski — https://something-rare.com
// Turning the globe by hand. The camera is a point on the unit sphere (`position`) and the direction that is up on the
// screen (`up`); each pointer move rotates both a little, so nothing depends on where the drag began and nothing jumps.

type Vec3 = [number, number, number];
export interface DragFrame { position: Vec3; up: Vec3 }
export interface FrameView { longitude: number; latitude: number; bearing: number }

const D2R = Math.PI / 180;
/** Below the first latitude a drag keeps north up, above the second the globe rolls freely; mixed in between. */
const LOCKED_BELOW = 45;
const FREE_ABOVE = 65;
/** A picture turned by this many degrees or more is dragged freely at any latitude. */
const FREE_BEARING = 8;

const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: Vec3): Vec3 => { const n = Math.hypot(...a) || 1; return [a[0] / n, a[1] / n, a[2] / n]; };
const mix = (a: Vec3, b: Vec3, t: number): Vec3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** Rodrigues rotation of v about a unit axis, right-handed. */
function rotate(v: Vec3, axis: Vec3, angle: number): Vec3 {
  const c = Math.cos(angle), s = Math.sin(angle), k = cross(axis, v), d = dot(axis, v) * (1 - c);
  return [v[0] * c + k[0] * s + axis[0] * d, v[1] * c + k[1] * s + axis[1] * d, v[2] * c + k[2] * s + axis[2] * d];
}

function northEast(longitude: number, latitude: number): { north: Vec3; east: Vec3 } {
  const phi = latitude * D2R, lam = longitude * D2R;
  return {
    north: [-Math.sin(phi) * Math.cos(lam), -Math.sin(phi) * Math.sin(lam), Math.cos(phi)],
    east: [-Math.sin(lam), Math.cos(lam), 0],
  };
}

export function frameAt(longitude: number, latitude: number, bearing: number): DragFrame {
  const phi = latitude * D2R, lam = longitude * D2R, b = bearing * D2R;
  const { north, east } = northEast(longitude, latitude);
  return {
    position: [Math.cos(phi) * Math.cos(lam), Math.cos(phi) * Math.sin(lam), Math.sin(phi)],
    up: [0, 1, 2].map((i) => north[i] * Math.cos(b) + east[i] * Math.sin(b)) as Vec3,
  };
}

export function frameView({ position, up }: DragFrame): FrameView {
  const longitude = Math.atan2(position[1], position[0]) / D2R;
  const latitude = Math.asin(Math.max(-1, Math.min(1, position[2]))) / D2R;
  const { north, east } = northEast(longitude, latitude);
  return { longitude, latitude, bearing: Math.atan2(dot(up, east), dot(up, north)) / D2R };
}

/** 0 = north stays up, 1 = the globe rolls freely. */
function freedom(f: DragFrame): number {
  const { latitude, bearing } = frameView(f);
  const t = Math.max(0, Math.min(1, (Math.abs(latitude) - LOCKED_BELOW) / (FREE_ABOVE - LOCKED_BELOW)));
  return Math.max(t * t * (3 - 2 * t), Math.min(1, Math.abs(bearing) / FREE_BEARING));
}

export const isFreeDrag = (f: DragFrame) => freedom(f) > 0.01;

/** The frame after the pointer moved right and down by these angles (radians at the centre of the globe). */
export function dragFrame(f: DragFrame, right: number, down: number): DragFrame {
  const w = freedom(f);
  // About the Earth's axis the centre moves by cos(latitude) of the angle; the gain keeps the ground under the pointer.
  const gain = 1 / Math.max(Math.hypot(f.position[0], f.position[1]), 0.4);
  const axis = unit(mix([0, 0, 1], f.up, w));
  const h = -right * (gain + (1 - gain) * w);
  let position = rotate(f.position, axis, h);
  let up = rotate(f.up, axis, h);
  const side = unit(cross(position, up));
  position = unit(rotate(position, side, down));
  up = rotate(up, side, down);
  const tilt = dot(up, position); // rounding would slowly tilt the two against each other
  return { position, up: unit([up[0] - position[0] * tilt, up[1] - position[1] * tilt, up[2] - position[2] * tilt]) };
}
