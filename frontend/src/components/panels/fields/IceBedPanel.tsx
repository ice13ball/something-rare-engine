// SPDX-License-Identifier: AGPL-3.0-or-later
// Based on Abyssal Claims — © 2026 Michal Mazurowski — https://something-rare.com

import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { fetchIceBedPoint, ICE_BEDS, iceBedMethodHref, useIceBedMeta, type IceBedId, type IceBedPoint } from "../../../utils/iceBed";
import { Badge, Section, WarningBanner } from "../shared/primitives";

export function IceBedPanel({ id, props: p }: { id: IceBedId; props: Record<string, unknown> }) {
  const lat = p._lat as number;
  const lon = p._lon as number;
  const { t, i18n } = useTranslation("panels");
  // Texts that name the grid or the test differ per ice sheet; the rest is shared under greenlandBed.*
  const own = ICE_BEDS[id].i18n;
  const meta = useIceBedMeta(id, true);
  const [state, setState] = useState<IceBedPoint | "loading" | "failed">("loading");

  useEffect(() => {
    setState("loading");
    const ctrl = new AbortController();
    fetchIceBedPoint(id, lat, lon, ctrl.signal)
      .then((d) => { if (!ctrl.signal.aborted) setState(d); })
      .catch(() => { if (!ctrl.signal.aborted) setState("failed"); });
    return () => ctrl.abort();
  }, [id, lat, lon]);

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
      <WarningBanner color="orange">{t(`layers.${own}.notice`)}</WarningBanner>
      <Badge label={t(`${own}.badge`)} color="text-sky-300 border-sky-500/40" />
      <p className="text-sm text-white/80 mb-3">{lat.toFixed(3)}°, {lon.toFixed(3)}°</p>
      <a href={iceBedMethodHref(id, i18n.resolvedLanguage)} target="_blank" rel="noopener"
        className="inline-block text-[14px] mb-3 text-sky-400 hover:underline">
        {t("greenlandBed.howMade")} <span aria-hidden="true">↗</span>
      </a>

      {state === "loading" && <p className="text-white/60 text-sm animate-pulse">{t("greenlandBed.loading")}</p>}
      {state === "failed" && <p className="text-white/80 text-sm">{t("greenlandBed.failed")}</p>}
      {typeof state === "object" && !cell && <p className="text-white/80 text-sm">{t("greenlandBed.notCovered")}</p>}
      {cell && (
        <Section title={t(`${own}.cell`)}>
          <table className="w-full text-[14px] rounded border border-white/10">
            <tbody>
              {rows.map(([label, value]) => (
                <tr key={label} className="odd:bg-white/[0.025]">
                  <td className="px-2 py-1 text-white/85">{label}</td>
                  <td className="px-2 py-1 text-right font-mono text-sky-300">{value}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="text-[13px] text-white/65 mt-1">{t(`${own}.accuracy`)}</p>
        </Section>
      )}

      {meta && (
        <Section title={t("greenlandBed.sources")}>
          <ul className="text-[13px] text-white/75 space-y-1">
            {meta.sources.map((s) => (
              <li key={s.url}>
                {s.role}:{" "}
                <a href={s.url} target="_blank" rel="noopener noreferrer" className="text-sky-400 hover:underline">
                  {s.name} <span aria-hidden="true">↗</span>
                </a>
              </li>
            ))}
          </ul>
          {meta.acknowledgement && <p className="text-[13px] text-white/65 mt-2">{meta.acknowledgement}</p>}
        </Section>
      )}
    </>
  );
}
