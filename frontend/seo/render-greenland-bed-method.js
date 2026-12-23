// SPDX-License-Identifier: AGPL-3.0-or-later
// Based on Abyssal Claims — © 2026 Michal Mazurowski — https://something-rare.com

/**
 * /greenland-bed-method — how the `greenland-bed` layer was made.
 *
 * Server-only page: one markdown file per language in content/greenland-bed-method/.
 * en.md is the authoritative text, supplied by the project that built the model
 * (pod-lodem). ⛔ Never change a figure or a caveat in one language only.
 *
 * `mdToHtml` knows headings, bullets and links but no tables; tables are handled here.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { mdToHtml, wrapHtml } from './render-page.js';
import { hydrates } from './route-categories.js';
import { shareLinkHref } from './share-link.js';

const here = dirname(fileURLToPath(import.meta.url));
const LANGS = { en: 'English', pl: 'Polski', de: 'Deutsch', fr: 'Français' };
const UI = {
  en: { back: 'Open the layer on the map', description: 'How the modelled bed beneath the Greenland Ice Sheet was made: radar data, model inputs, tests against independent measurements, and known weaknesses.' },
  pl: { back: 'Otwórz warstwę na mapie', description: 'Jak powstał model podłoża pod lądolodem Grenlandii: dane radarowe, dane wejściowe, testy na niezależnych pomiarach i znane słabości.' },
  de: { back: 'Ebene auf der Karte öffnen', description: 'Wie das Modell des Untergrunds unter dem Grönländischen Eisschild entstand: Radardaten, Eingangsdaten, Tests mit unabhängigen Messungen und bekannte Schwächen.' },
  fr: { back: 'Ouvrir la couche sur la carte', description: 'Comment le modèle du socle sous la calotte groenlandaise a été réalisé : données radar, entrées, tests sur des mesures indépendantes et faiblesses connues.' },
};

const cells = (row) => row.trim().replace(/^\||\|$/g, '').split('|')
  .map((c) => mdToHtml(c.trim()).replace(/^<p>|<\/p>$/g, ''));

function tableHtml(block) {
  const [head, , ...rows] = block.trim().split('\n').map(cells);
  const tr = (r, tag) => `<tr>${r.map((c) => `<${tag}>${c}</${tag}>`).join('')}</tr>`;
  return `<div class="gbm-table"><table><thead>${tr(head, 'th')}</thead><tbody>${rows.map((r) => tr(r, 'td')).join('')}</tbody></table></div>`;
}

const PAGES = Object.fromEntries(Object.keys(LANGS).map((lang) => {
  const md = readFileSync(join(here, `content/greenland-bed-method/${lang}.md`), 'utf8');
  const html = md.split(/\n{2,}/).map((b) => (b.startsWith('|') ? tableHtml(b) : mdToHtml(b))).join('\n');
  return [lang, { title: md.match(/^# (.+)$/m)[1], html }];
}));

const MAP_HREF = shareLinkHref({ layers: ['greenland-bed'], camera: [-41, 72, 3.6] });

function bodyHtml(lang) {
  const nav = Object.entries(LANGS).map(([l, name]) => (l === lang
    ? `<span aria-current="page">${name}</span>`
    : `<a href="/greenland-bed-method?lang=${l}" hreflang="${l}">${name}</a>`)).join(' · ');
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
      ${PAGES[lang].html}
      <p><a href="${MAP_HREF}&lang=${lang}">← ${UI[lang].back}</a></p>
    </main>`;
}

/** Static content: no upstream, so no 503 path. ?lang= picks the language (default en). */
export function greenlandBedMethodHandler(site) {
  const url = `${site}/greenland-bed-method`;
  return (req, res) => {
    const lang = Object.hasOwn(LANGS, req.query.lang) ? req.query.lang : 'en';
    const title = `${PAGES[lang].title} — Abyssal Claims`;
    const { description } = UI[lang];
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
    res.type('html').send(wrapHtml(head, bodyHtml(lang), { hydrate: hydrates(req.path) })
      .replace('<html lang="en">', `<html lang="${lang}">`));
  };
}
