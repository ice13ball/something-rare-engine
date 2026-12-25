// SPDX-License-Identifier: AGPL-3.0-or-later
// Based on Abyssal Claims — © 2026 Michal Mazurowski — https://something-rare.com

import { useTranslation } from "react-i18next";
import { useMapStore } from "../../../store/mapStore";
import type { LayerId } from "../../../types/layers";
import { ICE_BEDS, iceBedMethodHref, useIceBedMeta, type IceBedId } from "../../../utils/iceBed";
import { LayerRow } from "../rows";

interface Props {
  id: IceBedId;
  toggle: (id: LayerId) => void;
  flyToLayer: ((id: LayerId) => void) | null;
  expanded: boolean;
  setExpanded: (open: boolean) => void;
}

/** Modelled bed beneath an ice sheet. Opens its scale and the required notice when switched on. */
export function IceBedRow({ id, toggle, flyToLayer, expanded, setExpanded }: Props) {
  const active = useMapStore((s) => s.activeLayers.has(id));
  const { t, i18n } = useTranslation(["panels", "common"]);
  const text = (key: "toggle" | "scaleHint" | "notice") => t(`layers.${ICE_BEDS[id].i18n}.${key}`);
  const ramp = useIceBedMeta(id, active)?.ramp;
  const lo = ramp?.[0].value ?? 0;
  const span = ramp ? ramp[ramp.length - 1].value - lo : 1;
  const pct = (v: number) => ((v - lo) / span) * 100;
  return (
    <LayerRow
      id={id}
      label={text("toggle")}
      color="#4191cd"
      active={active}
      onToggle={() => { toggle(id); setExpanded(!active); }}
      onLocate={() => flyToLayer?.(id)}
      expanded={expanded}
      onExpandToggle={() => setExpanded(!expanded)}
      filterContent={
        <div className="flex flex-col gap-1">
          <a href={iceBedMethodHref(id, i18n.resolvedLanguage)} target="_blank" rel="noopener"
            className="text-[13px] text-sky-400 hover:underline">
            {t("greenlandBed.howMade")} <span aria-hidden="true">↗</span>
          </a>
          {ramp && (
            <>
              <span className="text-[13px] font-mono text-white/70 uppercase tracking-wide">{t("controls.fieldLayer.scale", { units: "m" })}</span>
              <div className="h-3 w-full rounded-sm border border-white/10"
                style={{ background: `linear-gradient(to right, ${ramp.map((s) => `${s.hex} ${pct(s.value)}%`).join(", ")})` }} />
              <div className="relative h-4 text-[12px] font-mono text-white/75">
                <span className="absolute left-0">{lo}</span>
                <span className="absolute -translate-x-1/2 whitespace-nowrap" style={{ left: `${pct(0)}%` }}>0</span>
                <span className="absolute right-0">{lo + span}</span>
              </div>
              <span className="text-[12px] text-white/70 leading-snug">{text("scaleHint")}</span>
              {id === "antarctica-bed" && (
                <span className="text-[12px] text-white/70 leading-snug">{t("layers.antarcticaBed.radarLines")}</span>
              )}
              {id === "antarctica-bed" && (
                <div className="flex items-start gap-2 text-[12px] text-white/70 leading-snug">
                  {/* The basemap's ice shelf, visible where the layer has no data. */}
                  <span aria-hidden="true" className="mt-0.5 h-3 w-5 shrink-0 rounded-sm border border-white/10 bg-[#c0c6c9]" />
                  <span>{t("layers.antarcticaBed.noData")}</span>
                </div>
              )}
            </>
          )}
          <p className="text-[13px] text-orange-300 leading-snug">{text("notice")}</p>
          <p className="text-[12px] text-white/70">{t("greenlandBed.edition", { v: ICE_BEDS[id].edition })}</p>
        </div>
      }
    />
  );
}
