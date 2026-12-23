// SPDX-License-Identifier: AGPL-3.0-or-later
// Based on Abyssal Claims — © 2026 Michal Mazurowski — https://something-rare.com

import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { fetchGreenlandBedPoint, greenlandBedMethodHref, useGreenlandBedMeta, type GreenlandBedPoint } from "../../../utils/greenlandBed";
import { Badge, Section, WarningBanner } from "../shared/primitives";

export function GreenlandBedPanel({ props: p }: { props: Record<string, unknown> }) {
  const lat = p._lat as number;
  const lon = p._lon as number;
  const { t, i18n } = useTranslation("panels");
  const meta = useGreenlandBedMeta(true);
  const [state, setState] = useState<GreenlandBedPoint | "loading" | "failed">("loading");

  useEffect(() => {
    setState("loading");
    const ctrl = new AbortController();
    fetchGreenlandBedPoint(lat, lon, ctrl.signal)
      .then((d) => { if (!ctrl.signal.aborted) setState(d); })
      .catch(() => { if (!ctrl.signal.aborted) setState("failed"); });
    return () => ctrl.abort();
  }, [lat, lon]);

  const cell = typeof state === "object" ? state.cell : null;
  const m = (v: number) => `${Math.round(v)}\u00a0m`;
  // 0 m = the model put the bed above the ice surface and it was clipped there; the ice exists.
  const rows: Array<[string, string]> = cell ? [
    [t("greenlandBed.bed"), m(cell.bed_elevation_m)],
    [t("greenlandBed.range"), `${m(cell.bed_q05_m)}\u00a0…\u00a0${m(cell.bed_q95_m)}`],
    [t("greenlandBed.ice"), cell.ice_thickness_m < 0.5 ? t("greenlandBed.iceThin") : m(cell.ice_thickness_m)],
    [t("greenlandBed.radar"), `${cell.distance_to_radar_km.toFixed(1)}\u00a0km`],
  ] : [];

  return (
    <>
      <WarningBanner color="orange">{t("layers.greenlandBed.notice")}</WarningBanner>
      <Badge label={t("greenlandBed.badge")} color="text-sky-300 border-sky-500/40" />
      <p className="text-sm text-white/80 mb-3">{lat.toFixed(3)}°, {lon.toFixed(3)}°</p>
      <a href={greenlandBedMethodHref(i18n.resolvedLanguage)} target="_blank" rel="noopener"
        className="inline-block text-[13px] mb-3 text-sky-400 hover:underline">
        {t("greenlandBed.howMade")} <span aria-hidden="true">↗</span>
      </a>

      {state === "loading" && <p className="text-white/60 text-xs animate-pulse">{t("greenlandBed.loading")}</p>}
      {state === "failed" && <p className="text-white/80 text-xs">{t("greenlandBed.failed")}</p>}
      {typeof state === "object" && !cell && <p className="text-white/80 text-xs">{t("greenlandBed.notCovered")}</p>}
      {cell && (
        <Section title={t("greenlandBed.cell")}>
          <table className="w-full text-[12px] rounded border border-white/10">
            <tbody>
              {rows.map(([label, value]) => (
                <tr key={label} className="odd:bg-white/[0.025]">
                  <td className="px-2 py-1 text-white/85">{label}</td>
                  <td className="px-2 py-1 text-right font-mono text-sky-300">{value}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="text-[11px] text-white/65 mt-1">{t("greenlandBed.accuracy")}</p>
        </Section>
      )}

      {meta && (
        <Section title={t("greenlandBed.sources")}>
          <ul className="text-[11px] text-white/75 space-y-1">
            {meta.sources.map((s) => (
              <li key={s.url}>
                {s.role}:{" "}
                <a href={s.url} target="_blank" rel="noopener noreferrer" className="text-sky-400 hover:underline">
                  {s.name} <span aria-hidden="true">↗</span>
                </a>
              </li>
            ))}
          </ul>
          <p className="text-[11px] text-white/65 mt-2">{meta.acknowledgement}</p>
        </Section>
      )}
    </>
  );
}
