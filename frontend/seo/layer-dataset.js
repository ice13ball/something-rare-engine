// SPDX-License-Identifier: AGPL-3.0-or-later
// Based on Abyssal Claims — © 2026 Michal Mazurowski — https://something-rare.com

// JSON-LD `Dataset` for the server-rendered /layer/:layerId pages.
//
// Google's Dataset spec (developers.google.com/search/docs/appearance/structured-data/dataset):
//   isPartOf — "URL or Dataset"; a Dataset value "has to include all of the
//              properties required for a standalone Dataset".
//   license  — "URL or CreativeWork".
// isPartOf used to be a WebApplication, which Search Console flagged as an invalid
// object type. It now points at the URL of the homepage Dataset (index.html, url
// https://something-rare.com), which is the aggregate these layers belong to.
//
// ⛔ Licences are copied from DATA-LICENCES.md, never guessed. A layer whose
// upstream publishes no single licence (mixed per record, under review, or
// redistribution restricted) is deliberately ABSENT here and its page emits no
// `license` — a missing field is a warning; a wrong licence is a false statement.
// Where the upstream publishes terms but no licence, the terms page is given as a
// CreativeWork (the form Google documents for custom licences).

const CC_BY_4 = 'https://creativecommons.org/licenses/by/4.0/';
const ISA_TERMS = {
  '@type': 'CreativeWork',
  name: 'International Seabed Authority — terms and conditions of use',
  url: 'https://isa.org.jm/term-and-conditions-of-use-of-the-international-seabed-authority-website/',
};

export const LAYER_LICENCES = {
  'contracts': ISA_TERMS,
  'reserved-areas': ISA_TERMS,
  'apeis': ISA_TERMS,
  'relinquished-areas': ISA_TERMS,
  'seamounts': CC_BY_4,                       // Yesson et al. 2020, PANGAEA.921688
  'argo': CC_BY_4,                            // Argo (2000), SEANOE doi:10.17882/42182
  'hydrothermal-vents': 'https://creativecommons.org/licenses/by-nc-sa/4.0/', // InterRidge v3.4, PANGAEA.917894
  'eez': CC_BY_4,                             // MarineRegions EEZ v12
  'protected-marine-sites': CC_BY_4,          // MarineRegions WFS, DOI 10.14284/592
  'chess': CC_BY_4,                           // ChEssBase doi:10.15468/6v6ug8 (as in site-graph.json)
  'oceansites': {                             // OceanOPS: non-commercial, all rights reserved
    '@type': 'CreativeWork',
    name: 'OceanOPS API terms of use (non-commercial, all rights reserved)',
    url: 'https://www.ocean-ops.org/api/help',
  },
  'ports': 'https://spdx.org/licenses/MIT.html', // tayljordan/ports
  'mining-footprints': CC_BY_4,               // Maus et al. 2022, PANGAEA.942325
  'tailings': 'https://creativecommons.org/publicdomain/zero/1.0/', // WAPHA, Dryad
  'surface-water': {                          // CC-BY, conditional attribution (JRC + Google)
    '@type': 'CreativeWork',
    name: 'JRC Global Surface Water — terms of use',
    url: 'https://global-surface-water.appspot.com/faq',
  },
  'dams': CC_BY_4,                            // GDW v1.0, figshare
  'water-risk': CC_BY_4,                      // WRI Aqueduct 4.0
};

export function layerDatasetJsonLd(layerId, meta, description, canonical) {
  const licence = LAYER_LICENCES[layerId];
  return {
    '@context': 'https://schema.org',
    '@type': 'Dataset',
    name: meta.label,
    description,
    url: canonical,
    creator: { '@type': 'Organization', name: meta.source },
    keywords: `${meta.label}, ${meta.category === 'ocean' ? 'ocean' : 'land'} environmental data, environmental monitoring, ${meta.source}`,
    ...(licence ? { license: licence } : {}),
    isPartOf: 'https://something-rare.com',
  };
}
