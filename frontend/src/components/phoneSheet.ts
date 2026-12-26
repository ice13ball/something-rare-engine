// SPDX-License-Identifier: AGPL-3.0-or-later
// Based on Abyssal Claims — © 2026 Michal Mazurowski — https://something-rare.com

import { create } from "zustand";

export type PhoneSheet = "layers" | "search" | "more" | null;

/** What the phone's bottom bar has open: one at a time. The panels keep their own state and follow this one. */
interface PhoneBarState {
  sheet: PhoneSheet;
  /** Opens it, or closes it when it is the one open. */
  toggle: (sheet: Exclude<PhoneSheet, null>) => void;
  /** Closes it only if it is still the one open, so a panel closing late cannot shut its successor. */
  closed: (sheet: Exclude<PhoneSheet, null>) => void;
  /** The data reference: a button of its own on a desktop, under "More" on a phone. */
  legendOpen: boolean;
  setLegendOpen: (open: boolean) => void;
}

export const usePhoneBar = create<PhoneBarState>((set) => ({
  sheet: null,
  toggle: (sheet) => set((s) => ({ sheet: s.sheet === sheet ? null : sheet })),
  closed: (sheet) => set((s) => (s.sheet === sheet ? { sheet: null } : s)),
  legendOpen: false,
  setLegendOpen: (legendOpen) => set({ legendOpen }),
}));
