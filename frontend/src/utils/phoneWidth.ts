// SPDX-License-Identifier: AGPL-3.0-or-later
// Based on Abyssal Claims — © 2026 Michal Mazurowski — https://something-rare.com

/** Below Tailwind's `sm` (640 px): the phone layout of the map. */
export const isPhoneWidth = (): boolean =>
  typeof window !== "undefined" && window.matchMedia?.("(max-width: 639px)").matches === true;
