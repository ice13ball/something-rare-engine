// SPDX-License-Identifier: AGPL-3.0-or-later
// Based on Abyssal Claims — © 2026 Michal Mazurowski — https://something-rare.com

import { useTranslation } from "react-i18next";

/** Phone only (Michał 26.12): two fingers turn the map by accident, and nothing turned it back. The needle shows
 *  where north is; it appears only while the map is turned. The globe has its own (GlobeCanvas). */
export function NorthButton({ bearing, onNorth }: { bearing: number; onNorth: () => void }) {
  const { t } = useTranslation("common");
  if (Math.abs(bearing) < 1) return null;
  return (
    <button
      type="button"
      onClick={onNorth}
      aria-label={t("globe.northUp")}
      title={t("globe.northUp")}
      className="sm:hidden w-11 h-11 bg-surface-overlay border border-white/15 rounded-lg flex items-center justify-center select-none"
    >
      <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" style={{ transform: `rotate(${-bearing}deg)` }}>
        <path d="M12 2 L16 12 H8 Z" fill="#f87171" />
        <path d="M12 22 L16 12 H8 Z" fill="rgba(255,255,255,0.75)" />
      </svg>
    </button>
  );
}
