// SPDX-License-Identifier: AGPL-3.0-or-later
// Based on Abyssal Claims — © 2026 Michal Mazurowski — https://something-rare.com

/**
 * Click panel for one BGC-Argo profile's non-oxygen variables (`/api/v1/argo-bgc/profile/{key}`), the sibling of
 * ArgoOxygenProfilePanel (same states, same chart pattern).
 *
 * ⛔ The chart draws the ADJUSTED values. QC 3/4 adjusted values are marked (hollow red), never joined to the line.
 * Raw values appear only behind an explicit switch, labelled raw/unadjusted, in another colour and dash.
 * ⛔ Units and mode come from the payload, never from this file. Values are shown as sent.
 * ⛔ Missing (404) and broken (anything else: retry) never share a state.
 */
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { API } from "../shared/tokens";
import { PanelHeader, Row, Section, WarningBanner } from "../shared/primitives";
import { useMapStore } from "../../../store/mapStore";
import { argoBgcFmt, isArgoBgcVariable } from "../../../utils/argoBgc";
import { ArgoBgcProfileChart, bgcSeries, type BgcLevels } from "./ArgoBgcProfileChart";
import { modeLabelKey, profileMoment } from "./ArgoOxygenProfilePanel";

type VarBlock = {
  units: string; mode: string; drawable: boolean; n_good: number; n_levels: number; n_levels_source: number;
  pres_source: string; levels: BgcLevels;
  at_depth: { depths_m: number[]; values: (number | null)[]; actual_depth_m: (number | null)[] };
};
type BgcProfile = {
  profile_key: string; dac: string; platform_number: string; cycle_number: number; direction: "A" | "D";
  lat: number | null; lon: number | null; position_qc: number | null; profile_time: string | null;
  gdac_file: string; gdac_file_url: string; citations?: unknown; licence?: string;
  variables: Record<string, VarBlock>;
};

const citationText = (c: unknown): string =>
  typeof c === "string" ? c : c && typeof c === "object"
    ? String((c as Record<string, unknown>).citation ?? (c as Record<string, unknown>).text ?? (c as Record<string, unknown>).name ?? JSON.stringify(c))
    : "";

export function ArgoBgcProfilePanel({ id }: { id: string }) {
  const { t } = useTranslation("panels");
  const oxygenDepth = useMapStore((s) => s.oxygenDepth);
  const storeVar = useMapStore((s) => s.argoBgcVariable);
  const [data, setData] = useState<BgcProfile | null>(null);
  const [state, setState] = useState<"loading" | "missing" | "error" | "ok">("loading");
  const [attempt, setAttempt] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [showRaw, setShowRaw] = useState(false);

  useEffect(() => {
    const ctrl = new AbortController();
    setState("loading");
    setData(null);
    fetch(`${API}/api/v1/argo-bgc/profile/${encodeURIComponent(id)}`, { signal: ctrl.signal })
      .then((r) => {
        if (r.status === 404) { setState("missing"); return null; }
        if (!r.ok) throw new Error(String(r.status));
        return r.json();
      })
      .then((j) => { if (j) { setData(j as BgcProfile); setState("ok"); } })
      .catch((e) => { if (e?.name !== "AbortError") setState("error"); });
    return () => ctrl.abort();
  }, [id, attempt]);

  if (state === "loading") return <p className="text-white/60 text-xs animate-pulse">{t("argoProfile.loading")}</p>;
  if (state === "missing") return <p className="text-white/70 text-sm" role="status">{t("argoProfile.missing")}</p>;
  if (state === "error" || !data) {
    return (
      <div role="alert">
        <p className="text-amber-300/90 text-sm mb-2">{t("argoProfile.unavailable")}</p>
        <button type="button" onClick={() => setAttempt((n) => n + 1)}
          className="text-xs text-cyan-300 border border-cyan-500/40 rounded px-2 py-1 hover:bg-cyan-500/10">
          {t("argoProfile.retry")}
        </button>
      </div>
    );
  }

  const names = Object.keys(data.variables);
  // The map's variable first; the user's own pick wins once made; a variable this profile lacks falls back to its first.
  const want = picked ?? (isArgoBgcVariable(storeVar) ? storeVar : null);
  const cur = want && data.variables[want] ? want : names[0];
  const vb = cur ? data.variables[cur] : null;
  const when = profileMoment(data.profile_time);
  const dir = t(data.direction === "D" ? "argoProfile.descending" : "argoProfile.ascending");
  const credits = (Array.isArray(data.citations) ? data.citations : []).map(citationText).filter(Boolean);

  const series = vb ? bgcSeries(vb.levels) : null;
  const di = vb ? vb.at_depth.depths_m.indexOf(oxygenDepth) : -1;
  const atVal = vb && di >= 0 ? vb.at_depth.values[di] : null;
  const atDepth = vb && di >= 0 ? vb.at_depth.actual_depth_m[di] : null;

  return (
    <div data-testid="argo-bgc-profile-panel">
      <PanelHeader>{t("argoProfile.title", { wmo: data.platform_number, cycle: data.cycle_number })}</PanelHeader>
      <p className="text-white/65 text-xs mb-3">{dir}</p>

      {names.length > 1 && (
        <div className="flex flex-wrap gap-1 mb-3" role="group" aria-label={t("argoBgcProfile.variables")}>
          {names.map((n) => (
            <button key={n} type="button" aria-pressed={n === cur} onClick={() => setPicked(n)}
              className={`text-[11px] font-mono rounded px-2 py-1 border transition-colors ${n === cur ? "bg-cyan-400/20 border-cyan-400/50 text-cyan-300" : "bg-white/5 border-white/10 text-white/80 hover:bg-white/10"}`}>
              {isArgoBgcVariable(n) ? t(`layers.oxygenDeox.points.bgc.variables.${n}`) : n}
            </button>
          ))}
        </div>
      )}

      {!vb || !series ? (
        <p className="text-white/65 text-xs mb-3">{t("argoBgcProfile.noVariables")}</p>
      ) : (
        <>
          {!vb.drawable && <WarningBanner color="orange">{t("argoProfile.notDrawn")}</WarningBanner>}
          {series.good.length + series.flagged.length > 0 ? (
            <>
              <ArgoBgcProfileChart good={series.good} flagged={series.flagged} raw={series.raw} showRaw={showRaw}
                units={vb.units} depthLabel={t("argoProfile.depthAxis")}
                label={isArgoBgcVariable(cur) ? t(`layers.oxygenDeox.points.bgc.variables.${cur}`) : cur}
                ariaLabel={t("argoBgcProfile.chartAria")} />
              <p className="text-white/60 text-[11px] mb-2">{t("argoBgcProfile.chartCaption")}</p>
            </>
          ) : (
            <p className="text-white/65 text-xs mb-3" data-testid="argo-bgc-no-good">{t("argoBgcProfile.noChart")}</p>
          )}
          {series.raw.length > 0 && (
            <label className="flex items-start gap-2 text-[11px] text-white/70 mb-3 cursor-pointer">
              <input type="checkbox" checked={showRaw} onChange={(e) => setShowRaw(e.target.checked)} className="mt-0.5" />
              <span>{t("argoBgcProfile.showRaw", { count: series.raw.length })}</span>
            </label>
          )}

          <Section title={t("argoProfile.atDepth", { depth: oxygenDepth })}>
            <Row label={t("argoBgcProfile.adjustedValue")}
              value={atVal !== null && atVal !== undefined
                ? `${argoBgcFmt(atVal)} ${vb.units}${atDepth != null ? ` · ${t("argoBgcProfile.atActualDepth", { depth: argoBgcFmt(atDepth) })}` : ""}`
                : t("argoBgcProfile.noValueAtDepth")} />
          </Section>

          <Section title={t("argoBgcProfile.sectionVariable")}>
            <Row label={t("argoBgcProfile.units")} value={vb.units} />
            <Row label={t("argoProfile.dataMode")} value={t(modeLabelKey(vb.mode))} />
            <Row label={t("argoProfile.levels")} value={t("argoProfile.goodCount", { good: vb.n_good, total: vb.n_levels_source })} />
            {series.flagged.length > 0 && (
              <p className="text-white/55 text-[11px] leading-snug mt-1">{t("argoBgcProfile.flaggedCount", { count: series.flagged.length })}</p>)}
          </Section>
        </>
      )}

      <Section title={t("argoProfile.sectionProfile")}>
        <Row label={t("argoProfile.float")} value={data.platform_number} />
        <Row label={t("argoProfile.dac")} value={data.dac} />
        <Row label={t("argoProfile.cycle")} value={String(data.cycle_number)} />
        <Row label={t("argoProfile.date")} value={when ?? t("argoProfile.noDate")} />
        {data.lat !== null && data.lon !== null && (
          <Row label={t("argoProfile.position")}
            value={`${data.lat.toFixed(3)}°, ${data.lon.toFixed(3)}°${data.position_qc != null ? ` · ${t("argoProfile.positionQc", { qc: data.position_qc })}` : ""}`} />)}
      </Section>

      <Section title={t("argoProfile.sectionSource")}>
        <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs mb-2">
          <a href={data.gdac_file_url} target="_blank" rel="noopener noreferrer" className="text-cyan-300 hover:underline">
            {t("argoProfile.dataFile")} <span aria-hidden="true">↗</span>
          </a>
          <a href="https://doi.org/10.17882/42182" target="_blank" rel="noopener noreferrer" className="text-cyan-300 hover:underline">
            {t("argoProfile.sourceHome")} <span aria-hidden="true">↗</span>
          </a>
        </div>
        {data.licence && <p className="text-white/55 text-[11px] leading-snug mb-1">{t("argoBgcProfile.licence", { licence: data.licence })}</p>}
        {credits.map((c) => <p key={c} className="text-white/55 text-[11px] leading-snug mb-1">{c}</p>)}
      </Section>
    </div>
  );
}
