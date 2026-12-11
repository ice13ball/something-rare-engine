// SPDX-License-Identifier: AGPL-3.0-or-later
// Based on Abyssal Claims — © 2026 Michal Mazurowski — https://something-rare.com

import { useTranslation } from "react-i18next";
import { useMapStore } from "../../../../store/mapStore";
import {
  ARGO_BGC_RAMP, ARGO_BGC_VARIABLES, argoBgcFmt, argoBgcScale, argoBgcVarMeta,
  type ArgoBgcMeta, type ArgoVariableSel,
} from "../../../../utils/argoBgc";

const SELECT_CLS =
  "w-full bg-white/5 text-white/90 text-[12px] font-mono rounded px-2 py-1 border border-white/10 focus:outline-none focus:border-cyan-400/40";
const LABEL_CLS = "text-[11px] font-mono text-white/70 uppercase tracking-wide";

/** Variable of the Measurements points: Oxygen (the existing tiles) or one BGC variable. Display state, not a filter. */
export function ArgoBgcVariableSwitch() {
  const { t } = useTranslation("panels");
  const { argoBgcVariable, setArgoBgcVariable } = useMapStore();
  const options: ArgoVariableSel[] = ["oxygen", ...ARGO_BGC_VARIABLES];
  return (
    <div className="flex flex-col gap-1">
      <span className={LABEL_CLS}>{t("layers.oxygenDeox.points.bgc.variable")}</span>
      <select
        aria-label={t("layers.oxygenDeox.points.bgc.variable")}
        value={argoBgcVariable}
        onChange={(e) => setArgoBgcVariable(e.target.value as ArgoVariableSel)}
        className={SELECT_CLS}
      >
        {options.map((v) => (
          <option key={v} value={v}>{t(`layers.oxygenDeox.points.bgc.variables.${v}`)}</option>
        ))}
      </select>
    </div>
  );
}

/** Depth select and colour scale of a BGC variable: depths, p1/p99 span and units all from /argo-bgc/meta. */
export function ArgoBgcScaleBlock({ meta }: { meta: ArgoBgcMeta | null }) {
  const { t } = useTranslation("panels");
  const { argoBgcVariable, oxygenDepth, setOxygenDepth } = useMapStore();
  const vm = argoBgcVarMeta(meta, argoBgcVariable);
  if (!meta || !vm) return <p className="text-[11px] text-white/50">{t("layers.oxygenDeox.points.loading")}</p>;
  const scale = argoBgcScale(vm, oxygenDepth);
  const stops = ARGO_BGC_RAMP.map((s) => `${s.hex} ${Math.round(s.pos * 100)}%`).join(", ");
  const mid = scale ? (scale.log ? Math.sqrt(scale.lo * scale.hi) : (scale.lo + scale.hi) / 2) : null;
  return (
    <>
      <div className="flex flex-col gap-1">
        <span className={LABEL_CLS}>{t("controls.fieldLayer.depth")}</span>
        <select value={oxygenDepth} onChange={(e) => setOxygenDepth(Number(e.target.value))} className={SELECT_CLS}>
          {meta.display_depths_m.map((d) => (
            <option key={d} value={d}>{d === 0 ? "Surface" : `${d} m`}</option>
          ))}
        </select>
      </div>
      <div className="flex flex-col gap-1 mt-1">
        <span className={LABEL_CLS}>{t("controls.fieldLayer.scale", { units: vm.units })}</span>
        {scale && mid !== null ? (
          <>
            <div className="h-3 w-full rounded-sm border border-white/10" style={{ background: `linear-gradient(to right, ${stops})` }} />
            <div className="flex justify-between text-[10px] font-mono text-white/75">
              <span>{argoBgcFmt(scale.lo)}</span>
              <span>{argoBgcFmt(mid)}</span>
              <span>{argoBgcFmt(scale.hi)}</span>
            </div>
            <span className="text-[10px] text-white/55 leading-snug">
              {t(scale.log ? "layers.oxygenDeox.points.bgc.scaleLog" : "layers.oxygenDeox.points.bgc.scaleLinear")}
            </span>
          </>
        ) : (
          <span className="text-[10px] text-white/55 leading-snug">{t("layers.oxygenDeox.points.bgc.noScale")}</span>
        )}
      </div>
    </>
  );
}
