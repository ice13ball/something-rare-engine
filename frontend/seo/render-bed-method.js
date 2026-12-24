// SPDX-License-Identifier: AGPL-3.0-or-later
// Based on Abyssal Claims — © 2026 Michal Mazurowski — https://something-rare.com

/**
 * /greenland-bed-method and /antarctica-bed-method — how the two modelled bed layers were made.
 *
 * Server-only pages: one markdown file per language in content/<layer>-method/.
 * en.md is the authoritative text, supplied by the project that built the model
 * (pod-lodem). ⛔ Never change a figure or a caveat in one language only.
 *
 * `mdToHtml` knows headings, bullets and links but no tables or numbered lists; those are handled here.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { mdToHtml, wrapHtml } from './render-page.js';
import { hydrates } from './route-categories.js';
import { shareLinkHref } from './share-link.js';

const here = dirname(fileURLToPath(import.meta.url));
const LANGS = { en: 'English', pl: 'Polski', de: 'Deutsch', fr: 'Français' };
const BACK = {
  en: 'Open the layer on the map',
  pl: 'Otwórz warstwę na mapie',
  de: 'Ebene auf der Karte öffnen',
  fr: 'Ouvrir la couche sur la carte',
};
/** layer id -> camera of the link back to the map, and the page description per language. */
const BEDS = {
  'greenland-bed': {
    camera: [-41, 72, 3.6],
    description: {
      en: 'How the modelled bed beneath the Greenland Ice Sheet was made: radar data, model inputs, tests against independent measurements, and known weaknesses.',
      pl: 'Jak powstał model podłoża pod lądolodem Grenlandii: dane radarowe, dane wejściowe, testy na niezależnych pomiarach i znane słabości.',
      de: 'Wie das Modell des Untergrunds unter dem Grönländischen Eisschild entstand: Radardaten, Eingangsdaten, Tests mit unabhängigen Messungen und bekannte Schwächen.',
      fr: 'Comment le modèle du socle sous la calotte groenlandaise a été réalisé : données radar, entrées, tests sur des mesures indépendantes et faiblesses connues.',
    },
  },
  'antarctica-bed': {
    camera: [20, -80, 2],
    description: {
      en: 'How the modelled bed beneath the Antarctic Ice Sheet was made: radar data, model inputs, a test against later surveys, and known weaknesses.',
      pl: 'Jak powstał model podłoża pod lądolodem Antarktydy: dane radarowe, dane wejściowe, test na późniejszych pomiarach i znane słabości.',
      de: 'Wie das Modell des Untergrunds unter dem Antarktischen Eisschild entstand: Radardaten, Eingangsdaten, ein Test mit späteren Messungen und bekannte Schwächen.',
      fr: 'Comment le modèle du socle sous la calotte antarctique a été réalisé : données radar, entrées, un test sur des levés ultérieurs et faiblesses connues.',
    },
  },
};

const inline = (md) => mdToHtml(md.trim()).replace(/^<p>|<\/p>$/g, '');
const cells = (row) => row.trim().replace(/^\||\|$/g, '').split('|').map(inline);
const listHtml = (block) => `<ol>${block.trim().split('\n').map((l) => `<li>${inline(l.replace(/^\d+\.\s+/, ''))}</li>`).join('')}</ol>`;
const blockHtml = (b) => (b.startsWith('|') ? tableHtml(b) : /^\d+\. /.test(b) ? listHtml(b) : mdToHtml(b));

function tableHtml(block) {
  const [head, , ...rows] = block.trim().split('\n').map(cells);
  const tr = (r, tag) => `<tr>${r.map((c) => `<${tag}>${c}</${tag}>`).join('')}</tr>`;
  return `<div class="gbm-table"><table><thead>${tr(head, 'th')}</thead><tbody>${rows.map((r) => tr(r, 'td')).join('')}</tbody></table></div>`;
}

const loadPages = (bed) => Object.fromEntries(Object.keys(LANGS).map((lang) => {
  const md = readFileSync(join(here, `content/${bed}-method/${lang}.md`), 'utf8');
  const html = md.split(/\n{2,}/).map(blockHtml).join('\n');
  return [lang, { title: md.match(/^# (.+)$/m)[1], html }];
}));

function bodyHtml(bed, page, lang) {
  const mapHref = shareLinkHref({ layers: [bed], camera: BEDS[bed].camera });
  const nav = Object.entries(LANGS).map(([l, name]) => (l === lang
    ? `<span aria-current="page">${name}</span>`
    : `<a href="/${bed}-method?lang=${l}" hreflang="${l}">${name}</a>`)).join(' · ');
  return `<style>
      .gbm{max-width:760px;margin:0 auto;padding:2rem 1rem;font-family:system-ui,sans-serif;color:#c9d1d9;line-height:1.65}
      .gbm h1,.gbm h2,.gbm strong{color:#fff}.gbm h1{line-height:1.25}.gbm h2{margin-top:2.2rem}
      .gbm a{color:#22d3ee;overflow-wrap:anywhere}.gbm li{margin:.4rem 0}
      .gbm nav{font-size:.9em;color:#8b98a8}
      .gbm-table{overflow-x:auto;margin:1rem 0}.gbm table{border-collapse:collapse;width:100%}
      .gbm th,.gbm td{border:1px solid #2b3644;padding:.45rem .7rem;text-align:left;vertical-align:top}.gbm th{color:#fff;background:#111822}
    </style>
    <main class="gbm">
      <nav>${nav}</nav>
      ${page.html}
      <p><a href="${mapHref}&lang=${lang}">← ${BACK[lang]}</a></p>
    </main>`;
}

/** Static content: no upstream, so no 503 path. ?lang= picks the language (default en). */
export function bedMethodHandler(site, bed) {
  const url = `${site}/${bed}-method`;
  const pages = loadPages(bed);
  return (req, res) => {
    const lang = Object.hasOwn(LANGS, req.query.lang) ? req.query.lang : 'en';
    const title = `${pages[lang].title} — Abyssal Claims`;
    const description = BEDS[bed].description[lang];
    const head = `
      <title>${title}</title>
      <meta name="description" content="${description}" />
      <link rel="canonical" href="${url}" />
      <meta property="og:type" content="article" />
      <meta property="og:url" content="${url}" />
      <meta property="og:title" content="${title}" />
      <meta property="og:description" content="${description}" />
      <meta property="og:image" content="${site}/og.jpg" />
      <meta name="twitter:card" content="summary" />
      <link rel="icon" type="image/svg+xml" href="/favicon.svg" />`;
    res.type('html').send(wrapHtml(head, bodyHtml(bed, pages[lang], lang), { hydrate: hydrates(req.path) })
      .replace('<html lang="en">', `<html lang="${lang}">`));
  };
}
