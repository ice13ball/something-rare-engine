// SPDX-License-Identifier: AGPL-3.0-or-later
// Based on Abyssal Claims — © 2026 Michal Mazurowski — https://something-rare.com

import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useGlobeMode } from "../../globe/globeMode";
import { BASEMAP_OVERLAYS, DARK, SHADE_STEP, effectiveShade, linkDiffers, switchOn, useBasemapSettings } from "../../map3d/basemapSettings";
import { InfoPopup } from "../InfoPopup";
import { USE_ABYSSAL_BASEMAP, abyssalBasemapLang } from "../../map3d/viewState";

const OPEN_KEY = "abyssal_basemap_section";

/** The map follows once the slider has stood still this long: every new value may load floor tiles. */
const SETTLE_MS = 200;

function ReliefSlider({ value, defaultValue, onCommit, t }: {
  value: number; defaultValue: number; onCommit: (v: number) => void; t: (k: string) => string;
}) {
  const [draft, setDraft] = useState<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => { clearTimeout(timer.current); setDraft(null); }, [value]); // "restore defaults" wins over a pending move
  const shown = draft ?? value;
  const move = (v: number) => {
    setDraft(v);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => { onCommit(v); setDraft(null); }, SETTLE_MS);
  };
  const text = `${Math.round(shown * 100)}%${shown === defaultValue ? ` (${t("steps.default")})` : ""}`;
  return (
    <>
      <div className="flex items-center gap-1 text-[14px] text-white/85">
        <label htmlFor="basemap-relief">{t("relief")}</label>
        <InfoPopup label={t("relief")}><p>{t("reliefInfo")}</p></InfoPopup>
        <span className="ml-auto text-[13px] text-white/70 tabular-nums">{text}</span>
      </div>
      <input
          id="basemap-relief" type="range" min={0} max={1} step={SHADE_STEP} value={shown} aria-valuetext={text}
          onChange={(e) => move(Math.round(Number(e.target.value) * 20) / 20)}
          className="block w-full h-11 sm:h-7 cursor-pointer accent-cyan-400"
      />
      <div className="flex justify-between text-[12px] text-white/60" aria-hidden="true">
        <span>{t("steps.flat")}</span><span>{t("steps.strong")}</span>
      </div>
    </>
  );
}

/** The visitor's own basemap settings (Michał 29.12.2026): one narrow row at the top of the menu, the rest under "more".
 *  The row itself is the light/dark choice. The admin's values are the defaults: basemapSettings.ts. */
export function BasemapSection() {
  const { t: typed, i18n } = useTranslation("panels");
  const t = (k: string) => (typed as unknown as (k: string) => string)(`controls.basemap.${k}`);
  const { t: tc } = useTranslation("common");
  const [open, setOpen] = useState(() => { try { return localStorage.getItem(OPEN_KEY) === "1"; } catch { return false; } });
  const globeOn = useGlobeMode((s) => s.on);
  const s = useBasemapSettings();
  if (!USE_ABYSSAL_BASEMAP) return null; // ?basemap=legacy has none of these layers

  const flip = () => {
    setOpen(!open);
    try { localStorage.setItem(OPEN_KEY, open ? "0" : "1"); } catch { /* private mode */ }
  };
  const shade = effectiveShade(s);
  const dark = switchOn(s, DARK);
  const lang = abyssalBasemapLang(i18n.resolvedLanguage);
  const changed = linkDiffers(s) || s.user.shade !== undefined || Object.keys(s.user.overlays).length > 0;

  return (
    <div data-section="basemap" className="border-b border-white/[0.06]">
      <div className="flex items-center">
        <span className="text-white/80 text-[12px] font-mono uppercase tracking-[0.03em] sm:tracking-[0.1em] whitespace-nowrap">{t("heading")}</span>
        <div role="group" aria-label={t("heading")} className="ml-2 flex shrink-0 overflow-hidden rounded border border-white/15">
          {[false, true].map((d) => (
            <button key={String(d)} type="button" aria-pressed={dark === d} onClick={() => { if (dark !== d) s.setSwitch(DARK, d); }}
              className={`px-1.5 sm:px-2 min-h-[44px] sm:min-h-[26px] text-[12px] transition-colors ${dark === d ? "bg-cyan-400/20 text-white" : "text-white/65 hover:text-white"}`}>
              {t(d ? "dark" : "light")}
            </button>
          ))}
        </div>
        <button type="button" onClick={flip} aria-expanded={open} className="ml-auto py-1.5 pl-2 min-h-[44px] sm:min-h-[36px] whitespace-nowrap text-white/60 text-[12px] hover:text-white/80 transition-colors">
          {t(open ? "less" : "more")} {open ? "▴" : "▾"}
        </button>
        <InfoPopup label={t("heading")}>
          <p>{t("info")}</p>
          <a href={`/map-sources?lang=${lang}`} target="_blank" rel="noopener" className="inline-block text-cyan-300 hover:text-cyan-200 underline underline-offset-2">
            {tc("site.footer.mapSources")} <span aria-hidden="true">↗</span>
          </a>
        </InfoPopup>
      </div>
      {open && (
        <div className="pl-3 pb-3 border-l border-white/[0.06] space-y-3">
          {linkDiffers(s) && (
            <div className="rounded border border-cyan-400/30 bg-cyan-400/10 px-2 py-1.5 text-[12px] leading-snug text-white/80">
              <p>{t("fromLink")}</p>
              <button type="button" onClick={s.leaveLink} className="min-h-[44px] sm:min-h-[26px] text-[13px] text-cyan-300 hover:text-cyan-200">
                {t("useMine")}
              </button>
            </div>
          )}
          <div>
            <ReliefSlider value={shade} defaultValue={s.admin.shade} onCommit={s.setShade} t={t} />
            {globeOn && <p className="text-[12px] leading-snug text-white/60 pt-1.5">{t("globeNote")}</p>}
          </div>

          {BASEMAP_OVERLAYS.map(({ id, flatOnly }) => {
            const off = !!flatOnly && globeOn;
            const on = switchOn(s, id);
            const legend = on ? s.loaded[id] : undefined;
            return (
              <div key={id}>
                <div className="flex items-center gap-1">
                  <label className={`flex items-center gap-2 min-h-[44px] sm:min-h-[28px] text-[14px] ${off ? "text-white/50" : "cursor-pointer text-white/85"}`}>
                    <input type="checkbox" checked={on} disabled={off} onChange={() => s.setSwitch(id, !on)} className="w-4 h-4 shrink-0 accent-cyan-400" />
                    {t(`overlays.${id}.label`)}
                  </label>
                  <InfoPopup label={t(`overlays.${id}.label`)}>
                    <p>{t(`overlays.${id}.info`)}</p>
                    {legend && <p>{legend[lang] ?? legend.en}</p>}
                  </InfoPopup>
                </div>
                <p className="text-[12px] leading-snug text-white/60">
                  {off ? tc("globe.flatOnly") : legend === null ? t("unavailable") : t(`overlays.${id}.hint`)}
                </p>
              </div>
            );
          })}

          <div>
            <button
              type="button"
              onClick={s.reset}
              disabled={!changed}
              className="px-2 min-h-[44px] sm:min-h-[30px] rounded border border-white/15 text-[13px] text-white/80 hover:text-white hover:border-white/30 disabled:opacity-50 disabled:pointer-events-none transition-colors"
            >
              {t("reset")}
            </button>
            <p className="text-[12px] leading-snug text-white/60 pt-1.5">{t("stored")}</p>
          </div>
        </div>
      )}
    </div>
  );
}
