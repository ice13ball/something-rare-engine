// SPDX-License-Identifier: AGPL-3.0-or-later
// Based on Abyssal Claims — © 2026 Michal Mazurowski — https://something-rare.com
// Nothing on the far side of the globe is drawn. Every layer there runs with depth testing off (drawOrder.ts:
// the array order IS the draw order), so without this a point or a hex in the southern hemisphere was painted on top
// of the near side of the planet.
//
// The test is geometric, so it holds at every rotation and zoom: deck's globe is a sphere of radius GLOBE_RADIUS centred
// on the origin of common space, and a surface point P is in view when the camera C is above P's horizon, i.e. when
// dot(P/|P|, C/|C|) > GLOBE_RADIUS / |C|. Each vertex gets that margin from its own longitude and latitude
// (geometry.worldPosition) and every fragment with a negative margin is discarded. A billboard (a scatterplot dot, an icon)
// has one anchor for all its vertices, so a marker is kept or dropped whole and never cut in half at the limb; a polygon,
// a path or a bitmap is cut along the horizon itself.

import { LayerExtension, _GlobeViewport as GlobeViewport, type Layer } from "@deck.gl/core";

/** deck.gl's globe radius in common units (viewports/globe-viewport). */
export const GLOBE_RADIUS = 256;

/** What the shader gets: the unit vector towards the camera and the cosine of the horizon angle. -2 = draw everything. */
export type HorizonUniforms = { camDir: [number, number, number]; cosHorizon: number };
export const DRAW_ALL: HorizonUniforms = { camDir: [0, 0, 1], cosHorizon: -2 };

/** Uniforms for a camera at `cameraPosition` (common space). Inside or on the sphere nothing is culled. */
export function horizonUniforms(cameraPosition: readonly number[] | undefined): HorizonUniforms {
  if (!cameraPosition || cameraPosition.length < 3) return DRAW_ALL;
  const [x, y, z] = cameraPosition;
  const d = Math.hypot(x, y, z);
  if (!Number.isFinite(d) || d <= GLOBE_RADIUS) return DRAW_ALL;
  return { camDir: [x / d, y / d, z / d], cosHorizon: GLOBE_RADIUS / d };
}

/** The same unit vector deck's GlobeViewport.projectPosition gives a longitude and latitude (before scaling by the radius). */
export function unitVector(lng: number, lat: number): [number, number, number] {
  const lambda = (lng * Math.PI) / 180, phi = (lat * Math.PI) / 180;
  return [Math.sin(lambda) * Math.cos(phi), -Math.cos(lambda) * Math.cos(phi), Math.sin(phi)];
}

/** CPU twin of the shader test (tests and callers that need it): > 0 in view, < 0 behind the planet. */
export function horizonMargin(lng: number, lat: number, u: HorizonUniforms): number {
  const p = unitVector(lng, lat);
  return p[0] * u.camDir[0] + p[1] * u.camDir[1] + p[2] * u.camDir[2] - u.cosHorizon;
}

const module = {
  name: "horizon",
  vs: /* glsl */ `
layout(std140) uniform horizonUniforms {
  vec3 camDir;
  float cosHorizon;
} horizon;

float horizon_margin(vec3 lngLat) {
  float lambda = radians(lngLat.x);
  float phi = radians(lngLat.y);
  vec3 p = vec3(sin(lambda) * cos(phi), -cos(lambda) * cos(phi), sin(phi));
  return dot(p, horizon.camDir) - horizon.cosHorizon;
}
`,
  uniformTypes: { camDir: "vec3<f32>", cosHorizon: "f32" },
} as const;

const inject = {
  "vs:#decl": /* glsl */ `
out float horizon_vMargin;
`,
  "vs:DECKGL_FILTER_GL_POSITION": /* glsl */ `
  horizon_vMargin = horizon_margin(geometry.worldPosition);
`,
  "fs:#decl": /* glsl */ `
in float horizon_vMargin;
`,
  "fs:DECKGL_FILTER_COLOR": /* glsl */ `
  if (horizon_vMargin < 0.0) discard;
`,
};

/** `inset`: the share of the visible cap, from its edge, that is left empty too (0 = up to the horizon). */
export class HorizonCullExtension extends LayerExtension<{ inset: number }> {
  static extensionName = "HorizonCullExtension";

  getShaders(this: Layer) {
    // WebGPU has no GLSL injection; the globe runs on WebGL (webgl.ts), so this is only a guard.
    if (this.context.device.type === "webgpu") return {};
    return { modules: [module], inject };
  }

  draw(this: Layer, _params: unknown, extension: LayerExtension<{ inset: number }>) {
    const vp = this.context.viewport;
    const u = vp instanceof GlobeViewport ? horizonUniforms(vp.cameraPosition) : DRAW_ALL;
    const cosHorizon = u === DRAW_ALL ? u.cosHorizon : u.cosHorizon + (1 - u.cosHorizon) * extension.opts.inset;
    this.setShaderModuleProps({ horizon: { camDir: u.camDir, cosHorizon } });
  }
}

/** One shared instance: deck compares extensions by identity, a new one per render would rebuild every shader. */
export const HORIZON_CULL = new HorizonCullExtension({ inset: 0 });
/** For names: at the edge of the globe the ground is seen at a slant and they would pile up. */
export const NAMES_CULL = new HorizonCullExtension({ inset: 0.35 });

/** The layer's own extensions plus the horizon cull (once). */
export function withHorizonCull(extensions: readonly LayerExtension[] | undefined): LayerExtension[] {
  const list = [...(extensions ?? [])];
  return list.includes(HORIZON_CULL) ? list : [...list, HORIZON_CULL];
}
