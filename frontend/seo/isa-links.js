// Small HTML fragments for the ISA concession, contractor and ONC pages.
// Kept out of render-page.js (over 600 lines, must not grow). Each fragment degrades to
// '' when the backend field it needs is absent, because backend and frontend deploy
// independently (git poll vs Cloud Build).

function esc(str) {
  return String(str)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// Mirrors backend/domains/seo.py contractor_slug(): lower-case, [^a-z0-9]+ -> "-", trimmed, 80 chars.
export function contractorSlug(name) {
  return String(name || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80);
}

// Concession -> contractor hub link.
export function contractorLinkHtml(name) {
  const slug = contractorSlug(name);
  if (!slug) return '';
  return `<p><a href="https://something-rare.com/contractor/${esc(slug)}" style="color:#22d3ee">All ISA contracts held by ${esc(name)} →</a></p>`;
}

// Contractor page: name variants and listing country, as they appear in the ISA contractor name.
export function contractorNamesHtml(d) {
  const rows = [];
  if (Array.isArray(d.aliases) && d.aliases.length) {
    rows.push(`<tr><td style="padding:4px 12px 4px 0;color:#888">Also listed as</td><td>${esc(d.aliases.join(', '))}</td></tr>`);
  }
  if (d.listed_country) {
    rows.push(`<tr><td style="padding:4px 12px 4px 0;color:#888">Country in the ISA listing</td><td>${esc(d.listed_country)}</td></tr>`);
  }
  return rows.join('');
}

// ONC page: what the station measures (labels from ONC's latest readings).
export function oncSensorsHtml(sensors) {
  if (!Array.isArray(sensors) || !sensors.length) return '';
  return `<h2>Measured here</h2><p>${esc(sensors.join(', '))} — latest readings delivered by Ocean Networks Canada.</p>`;
}
