// SPDX-License-Identifier: AGPL-3.0-or-later
// Based on Abyssal Claims — © 2026 Michal Mazurowski — https://something-rare.com

import { useTranslation } from "react-i18next";
import { useMapStore } from "../../store/mapStore";
import { isGlobeReady, useGlobeMode } from "./globeMode";

/** "Map / Globe" (on a phone the button is in PhoneBar), and beside it how many of the reader's layers the globe leaves out: they must not vanish unsaid. */
export function GlobeSwitch() {
  const { t } = useTranslation("common");
  const { on, setOn, available } = useGlobeMode();
  const left = useMapStore((s) => [...s.activeLayers].filter((id) => !isGlobeReady(id)).length);
  if (!available) return null;
  const choose = (globe: boolean) => {
    useMapStore.getState().setSelectionMode(null); // areas are drawn on the flat map only
    setOn(globe);
  };
  const side = (globe: boolean, label: string) => (
    <button type="button" aria-pressed={on === globe} onClick={() => choose(globe)}
      className={`px-3 py-2 text-[14px] ${on === globe ? "bg-white/20 text-white" : "text-white/75 hover:text-white"}`}>
      {label}
    </button>
  );
  return (
    <div className="absolute left-4 top-4 sm:left-auto sm:right-4 sm:top-[62px] z-panel flex flex-col items-end gap-1.5">
      <div role="group" aria-label={t("globe.view")} className="hidden sm:flex overflow-hidden rounded border border-white/15 bg-surface-overlay">
        {side(false, t("globe.map"))}
        {side(true, t("globe.globe"))}
      </div>
      {on && left > 0 && <p className="w-44 sm:absolute sm:right-full sm:top-0 sm:mr-2 rounded bg-surface-overlay px-2 py-1 text-[12px] leading-snug text-white/75">{t("globe.leftOut", { n: left })}</p>}
    </div>
  );
}

/** For the legend: it describes the map's 3D columns, which the globe draws as dots (globeAdapt.ts). */
export function GlobeLegendNote() {
  const { t } = useTranslation("common");
  const on = useGlobeMode((s) => s.on);
  return on ? <p className="px-5 pt-3 text-[14px] text-sky-300">{t("globe.legendNote")}</p> : null;
}
