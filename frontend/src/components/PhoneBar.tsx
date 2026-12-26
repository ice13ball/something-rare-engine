// SPDX-License-Identifier: AGPL-3.0-or-later
// Based on Abyssal Claims — © 2026 Michal Mazurowski — https://something-rare.com

import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useMapStore } from "../store/mapStore";
import { useGlobeMode } from "./globe/globeMode";
import { usePhoneBar } from "./phoneSheet";

const icon = (paths: ReactNode) => (
  <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{paths}</svg>
);
const ICONS = {
  layers: icon(<><path d="M12 3 3 8l9 5 9-5-9-5Z" /><path d="m3 13 9 5 9-5" /></>),
  search: icon(<><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></>),
  globe: icon(<><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18" /></>),
  map: icon(<><path d="m9 4-6 2v14l6-2 6 2 6-2V4l-6 2-6-2Z" /><path d="M9 4v14M15 6v14" /></>),
  discover: icon(<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9V16h7v-2.1A6 6 0 0 0 12 3Z" />),
  more: icon(<><circle cx="5" cy="12" r="1" /><circle cx="12" cy="12" r="1" /><circle cx="19" cy="12" r="1" /></>),
};

/** The map's buttons on a phone, below 640 px (layout A, chosen by Michał 26.12): all within the thumb's reach and
 *  each with its name, the rest of the screen for the map. Other things at the bottom start above it (76 px). */
export function PhoneBar() {
  const { t } = useTranslation("common");
  const { sheet, toggle } = usePhoneBar();
  const { on, setOn, available } = useGlobeMode();
  const discoveryOpen = useMapStore((s) => s.discoveryOpen);
  const setDiscoveryOpen = useMapStore((s) => s.setDiscoveryOpen);
  const closeSheet = () => usePhoneBar.setState({ sheet: null });

  const item = (key: keyof typeof ICONS, label: string, onClick: () => void, pressed?: boolean) => (
    <button
      key={key}
      type="button"
      onClick={onClick}
      aria-pressed={pressed}
      className={`flex min-w-0 flex-1 flex-col items-center justify-center gap-1 text-[12px] ${pressed ? "text-sky-300" : "text-white/85"}`}
    >
      {ICONS[key]}
      <span className="max-w-full truncate px-0.5">{label}</span>
    </button>
  );
  const open = (key: "layers" | "search" | "more") =>
    item(key, t(`phoneBar.${key}`), () => { setDiscoveryOpen(false); toggle(key); }, sheet === key);

  return (
    <nav
      aria-label={t("phoneBar.label")}
      className="fixed inset-x-0 bottom-0 z-panel flex h-16 border-t border-white/[0.14] bg-[rgba(10,14,20,0.94)] sm:hidden"
    >
      {open("layers")}
      {open("search")}
      {available && item(on ? "map" : "globe", t(on ? "globe.map" : "globe.globe"), () => {
        closeSheet();
        useMapStore.getState().setSelectionMode(null); // areas are drawn on the flat map only
        setOn(!on);
      })}
      {item("discover", t("phoneBar.discover"), () => { closeSheet(); setDiscoveryOpen(!discoveryOpen); }, discoveryOpen)}
      {open("more")}
    </nav>
  );
}
