// SPDX-License-Identifier: AGPL-3.0-or-later
// Based on Abyssal Claims — © 2026 Michal Mazurowski — https://something-rare.com

import { argoBgcFmt } from "../../../utils/argoBgc";

export type BgcLevels = {
  pres_dbar: number[]; depth_m: number[]; adj: (number | null)[]; adj_qc: (number | null)[];
  raw: (number | null)[]; raw_qc: (number | null)[];
};
type Pt = [number, number];
/** Adjusted QC 3/4 are drawn as marked hollow points, never in the line; 1, 2, 5, 8 are the map's good flags. */
const GOOD_QC = new Set([1, 2, 5, 8]);
const BAD_QC = new Set([3, 4]);

const has = (v: number | null | undefined): v is number => v !== null && v !== undefined && Number.isFinite(v);

export function bgcSeries(lv: BgcLevels): { good: Pt[]; flagged: Pt[]; raw: Pt[] } {
  const good: Pt[] = [], flagged: Pt[] = [], raw: Pt[] = [];
  lv.depth_m.forEach((d, i) => {
    const v = lv.adj[i], q = lv.adj_qc[i];
    if (has(v) && q != null && GOOD_QC.has(q)) good.push([d, v]);
    else if (has(v) && q != null && BAD_QC.has(q)) flagged.push([d, v]);
    if (has(lv.raw[i])) raw.push([d, lv.raw[i] as number]);
  });
  return { good, flagged, raw };
}

/** Depth on y (m, down), value on x. Raw points only when `showRaw`, in a visibly different style. */
export function ArgoBgcProfileChart({ good, flagged, raw, showRaw, units, label, depthLabel, ariaLabel }: {
  good: Pt[]; flagged: Pt[]; raw: Pt[]; showRaw: boolean; units: string; label: string; depthLabel: string; ariaLabel: string;
}) {
  const W = 300, H = 240, L = 50, R = 14, T = 16, B = 46, dw = W - L - R, dh = H - T - B;
  const shown = [...good, ...flagged, ...(showRaw ? raw : [])];
  const maxD = Math.max(...shown.map(([d]) => d), 10);
  const minV = Math.min(...shown.map(([, v]) => v)), maxV = Math.max(...shown.map(([, v]) => v));
  const rv = Math.max(maxV - minV, 1e-9);
  const px = (v: number) => L + ((v - minV) / rv) * dw;
  const py = (d: number) => T + (d / maxD) * dh;
  return (
    <svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`} className="block bg-black/40 rounded-md mb-2 border border-white/10"
      role="img" aria-label={ariaLabel} data-testid="argo-bgc-profile-chart">
      <line x1={L} y1={T} x2={L} y2={T + dh} stroke="white" strokeOpacity={0.18} />
      <line x1={L} y1={T + dh} x2={L + dw} y2={T + dh} stroke="white" strokeOpacity={0.18} />
      {[0, maxD / 2, maxD].map((d, i) => (
        <text key={`d${i}`} x={L - 6} y={py(d) + 3} textAnchor="end" fontSize="9" fill="rgba(255,255,255,0.55)">{Math.round(d)}</text>))}
      {[minV, (minV + maxV) / 2, maxV].map((v, i) => (
        <text key={`v${i}`} x={px(v)} y={T + dh + 14} textAnchor="middle" fontSize="9" fill="rgba(255,255,255,0.55)">{argoBgcFmt(v)}</text>))}
      {showRaw && raw.length > 0 && (
        <g data-testid="argo-bgc-raw" opacity={0.7}>
          <polyline points={raw.map(([d, v]) => `${px(v)},${py(d)}`).join(" ")} fill="none"
            stroke="rgb(251 146 60)" strokeDasharray="3 3" strokeWidth={1} />
          {raw.map(([d, v], i) => <rect key={i} x={px(v) - 1.5} y={py(d) - 1.5} width={3} height={3} fill="rgb(251 146 60)" />)}
        </g>)}
      {good.length > 0 && (
        <polyline points={good.map(([d, v]) => `${px(v)},${py(d)}`).join(" ")} fill="none"
          stroke="rgb(248 250 252)" strokeOpacity={0.85} strokeWidth={1.4} />)}
      {good.map(([d, v], i) => <circle key={i} cx={px(v)} cy={py(d)} r={2} fill="rgb(248 250 252)" />)}
      {flagged.map(([d, v], i) => (
        <circle key={`q${i}`} data-testid="argo-bgc-flagged" cx={px(v)} cy={py(d)} r={2.8} fill="none" stroke="rgb(248 113 113)" strokeWidth={1.2} />))}
      <text transform={`translate(11 ${T + dh / 2}) rotate(-90)`} textAnchor="middle" fontSize="10" fill="rgba(255,255,255,0.5)">{depthLabel}</text>
      <text x={L + dw / 2} y={H - 6} textAnchor="middle" fontSize="10" fill="rgba(255,255,255,0.5)">{label}{units ? ` (${units})` : ""}</text>
    </svg>
  );
}
