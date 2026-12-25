// SPDX-License-Identifier: AGPL-3.0-or-later
// Based on Abyssal Claims — © 2026 Michal Mazurowski — https://something-rare.com

// The "Map / Globe" switch on the map, forced on where the service has GLOBE_TRIAL=1 (dev); elsewhere
// the admin panel decides (backend/map_settings.py, `globe`). Delivered like the hidden
// layers (hidden-layers.js): a meta tag, read by src/components/globe/globeMode.ts. Off = the HTML is untouched.

export const GLOBE_ON = process.env.GLOBE_TRIAL === '1';

export function injectGlobeFlag(html, on = GLOBE_ON) {
  return on ? html.replace(/<head(\s[^>]*)?>/i, (open) => `${open}\n  <meta name="abyssal-globe" content="1" />`) : html;
}
