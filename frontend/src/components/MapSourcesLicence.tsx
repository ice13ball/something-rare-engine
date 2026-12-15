// SPDX-License-Identifier: AGPL-3.0-or-later
// Based on Abyssal Claims — © 2026 Michal Mazurowski — https://something-rare.com

import data from "../content/basemapSources.json";
import { Inline } from "./MapSourcesLandMask";

/**
 * Licence of the basemap (CC BY-NC 4.0 on Michał's own contribution), right under the creator sentence
 * (Michał 15.12). The English text is binding; the other languages say so. Same data as the SSR page
 * (seo/render-map-sources.js `licenceHtml`).
 */
type L = "en" | "pl" | "de" | "fr";
type Tr = Record<L, string>;
const LIC = (data as unknown as { licence: { h: Tr; binding: Tr; paras: Record<L, string[]> } }).licence;

export function LicenceSection({ lang }: { lang: L }) {
  return (
    <section id="licence" className="mt-6 rounded border border-white/15 px-4 py-3">
      <h2 className="text-white text-base font-semibold mb-2">{LIC.h[lang]}</h2>
      {LIC.binding[lang] && <p className="mb-2 text-white/50">{LIC.binding[lang]}</p>}
      {LIC.paras[lang].map((t, i) => (
        <p key={i} className={i ? "mt-2" : undefined}><Inline text={t} /></p>
      ))}
    </section>
  );
}
