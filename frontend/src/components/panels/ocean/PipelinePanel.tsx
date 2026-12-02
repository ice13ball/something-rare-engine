// SPDX-License-Identifier: AGPL-3.0-or-later
// Based on Abyssal Claims — © 2026 Michal Mazurowski — https://something-rare.com

import { useTranslation } from "react-i18next";
import { Row, Section, Badge, PanelHeader } from "../shared/primitives";

const CLASS_COLOR: Record<string, string> = {
  active: "text-lime-300 border-lime-500/40",
  planned: "text-sky-300 border-sky-500/40",
  inactive: "text-white/60 border-white/20",
  abandoned: "text-white/50 border-white/15",
  unknown: "text-white/50 border-white/15",
};

const str = (v: unknown): string | null => (v == null || v === "" ? null : String(v));

/** Attributes only: the line geometry never leaves the server (map-only layer). */
export function PipelinePanel({ properties: p }: { properties: Record<string, unknown> }) {
  const { t } = useTranslation("panels");
  const cls = str(p.status_class) ?? "unknown";
  const diameter = str(p.diameter_raw);
  const unit = str(p.diameter_unit);
  const lengthM = typeof p.length_m === "number" ? p.length_m : null;
  const route = [str(p.from_loc), str(p.to_loc)].filter(Boolean).join(" → ");
  const src = str(p.source);
  const url = str(p.source_url);
  const licence = str(p.licence);
  return (
    <>
      <Badge label={t("pipeline.panelBadge")} color="text-lime-300 border-lime-500/40" />
      <PanelHeader>{str(p.name) ?? `${t("pipeline.unnamed")} ${str(p.source_id) ?? ""}`.trim()}</PanelHeader>
      <Section title={t("pipeline.detailsSectionTitle")}>
        {str(p.feature_type) && <Row label={t("pipeline.featureTypeLabel")} value={String(p.feature_type)} />}
        {str(p.medium) && <Row label={t("pipeline.mediumLabel")} value={String(p.medium)} />}
        <Row
          label={t("pipeline.statusLabel")}
          value={
            <span className="inline-flex items-center gap-1.5">
              {str(p.status_raw) ?? "—"}
              <Badge label={t(`pipeline.statusClass.${cls}`, { defaultValue: cls })} color={CLASS_COLOR[cls] ?? CLASS_COLOR.unknown} />
            </span>
          }
        />
        {str(p.operator) && <Row label={t("pipeline.operatorLabel")} value={String(p.operator)} />}
        {diameter && <Row label={t("pipeline.diameterLabel")} value={unit ? `${diameter} ${unit}` : diameter} />}
        {lengthM != null && <Row label={t("pipeline.lengthLabel")} value={`${(lengthM / 1000).toFixed(1)} km`} />}
        {str(p.year_raw) && <Row label={t("pipeline.yearLabel")} value={String(p.year_raw)} />}
        {route && <Row label={t("pipeline.routeLabel")} value={route} />}
        {str(p.country) && <Row label={t("pipeline.countryLabel")} value={String(p.country)} />}
      </Section>
      <p className="text-[12px] text-white/50 mt-2">
        {t("pipeline.sourceLabel")}:{" "}
        {url ? (
          <a href={url} target="_blank" rel="noopener noreferrer" className="underline hover:text-white/80">
            {src?.toUpperCase() ?? url}
          </a>
        ) : (src?.toUpperCase() ?? "—")}
        {licence ? ` · ${licence}` : ""}
      </p>
      {src === "nsta" && <p className="text-[12px] text-amber-300/80 mt-1">{t("pipeline.nstaNote")}</p>}
      <p className="text-[12px] text-white/40 mt-2">{t("pipeline.mapOnlyNote")}</p>
    </>
  );
}
