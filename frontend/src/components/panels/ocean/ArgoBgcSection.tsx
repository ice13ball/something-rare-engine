// SPDX-License-Identifier: AGPL-3.0-or-later
// Based on Abyssal Claims — © 2026 Michal Mazurowski — https://something-rare.com

// BGC sensor values for one Argo profile (chlorophyll, nitrate, backscatter, irradiance …), fetched by
// profile id only after the float is clicked — never part of the map document. Backend:
// backend/domains/argo_bgc_values.py. Two levels only (near surface ≤50 dbar, deepest measurement),
// exactly as the sync stores them. Renders nothing until values exist: a float without BGC sensors
// looks exactly as it did before this block existed.

import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { API } from "../shared/tokens";
import { Section, HintText } from "../shared/primitives";
import { QcChip } from "../shared/chips";

type BgcValue = { param: string; level: "surface" | "deep"; value: number | null; qc: number | null; unit: string };
type BgcRow = { param: string; unit: string; surface?: BgcValue; deep?: BgcValue };

// Same pattern the backend accepts; anything else is not an ArgoVis profile id, so no request.
const PROFILE_ID_RE = /^[0-9]{5,8}_[0-9]{3,4}D?$/;

function groupRows(values: BgcValue[]): BgcRow[] {
  const rows = new Map<string, BgcRow>();
  for (const v of values) {
    const row = rows.get(v.param) ?? { param: v.param, unit: v.unit };
    row[v.level] = v;
    rows.set(v.param, row);
  }
  return [...rows.values()];
}

function fmt(v: number | null | undefined): string {
  if (v == null || !Number.isFinite(v)) return "—";
  return String(Number(v.toPrecision(3)));
}

// QC 0 = "no QC performed". The shared QcChip shows only 3/4 (the oxygen/pH rule), but some BGC
// parameters carry nothing else (turbidity, upwelling radiance on 2026-12-10), so an unchecked
// value must say so instead of reading as a good one.
function Cell({ v, qc0Title }: { v?: BgcValue; qc0Title: string }) {
  if (!v) return <span className="text-white/40">—</span>;
  return (
    <span className="whitespace-nowrap">
      {fmt(v.value)}
      {v.qc === 0
        ? <span title={qc0Title} className="ml-1 px-1 py-0.5 text-[10px] rounded bg-white/10 text-white/60 font-mono">QC 0</span>
        : <QcChip qc={v.qc} />}
    </span>
  );
}

export function ArgoBgcSection({ profileId }: { profileId: unknown }) {
  const { t } = useTranslation("panels");
  const [rows, setRows] = useState<BgcRow[]>([]);
  const id = profileId == null ? "" : String(profileId);

  // Literal keys (the t() keys are typed from en/panels.json); banded params carry their wavelength.
  const label = (param: string): string => {
    const band = /^(down_irradiance|up_radiance|bbp)(\d{3})$/.exec(param);
    if (band?.[1] === "down_irradiance") return t("argo.bgc.param.downIrradiance", { nm: band[2] });
    if (band?.[1] === "up_radiance") return t("argo.bgc.param.upRadiance", { nm: band[2] });
    if (band?.[1] === "bbp") return t("argo.bgc.param.bbp", { nm: band[2] });
    switch (param) {
      case "chla": return t("argo.bgc.param.chla");
      case "nitrate": return t("argo.bgc.param.nitrate");
      case "cdom": return t("argo.bgc.param.cdom");
      case "downwelling_par": return t("argo.bgc.param.downwelling_par");
      case "turbidity": return t("argo.bgc.param.turbidity");
      case "cp660": return t("argo.bgc.param.cp660");
      case "bisulfide": return t("argo.bgc.param.bisulfide");
      default: return param;
    }
  };

  useEffect(() => {
    setRows([]);
    if (!PROFILE_ID_RE.test(id)) return;
    const ctrl = new AbortController();
    fetch(`${API}/api/v1/argo/profile/${encodeURIComponent(id)}/bgc`, { signal: ctrl.signal })
      .then(r => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((d: { values?: BgcValue[] }) => setRows(groupRows(d.values ?? [])))
      .catch(e => {
        if (e?.name !== "AbortError") console.warn(`Argo BGC values for ${id} not shown:`, e);
      });
    return () => ctrl.abort();
  }, [id]);

  if (rows.length === 0) return null;
  return (
    <Section title={t("argo.bgc.sectionTitle")}>
      <HintText className="mb-1">{t("argo.bgc.levelsNote")}</HintText>
      <div className="grid grid-cols-[1fr_auto_auto] gap-x-3 text-[13px]">
        <span />
        <span className="text-white/50 text-[11px] text-right">{t("argo.bgc.surfaceHeader")}</span>
        <span className="text-white/50 text-[11px] text-right">{t("argo.bgc.deepHeader")}</span>
        {rows.map(r => (
          <div key={r.param} className="contents">
            <span className="py-1 border-b border-white/5 text-white/70">
              {label(r.param)} <span className="text-white/40 text-[11px]">{r.unit}</span>
            </span>
            <span className="py-1 border-b border-white/5 text-right font-mono text-white/90"><Cell v={r.surface} qc0Title={t("argo.bgc.qc0Title")} /></span>
            <span className="py-1 border-b border-white/5 text-right font-mono text-white/90"><Cell v={r.deep} qc0Title={t("argo.bgc.qc0Title")} /></span>
          </div>
        ))}
      </div>
    </Section>
  );
}
