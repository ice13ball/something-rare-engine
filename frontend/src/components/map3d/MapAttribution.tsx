// SPDX-License-Identifier: AGPL-3.0-or-later
// Based on Abyssal Claims — © 2026 Michal Mazurowski — https://something-rare.com

import { useEffect, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { OVERLAY_LEGENDS } from "./useBasemapStyle";
import { isPhoneWidth } from "../../utils/phoneWidth";

/**
 * The basemap's source credits as a compact "(i)" in the map's bottom-right corner (Michał 13.11:
 * the credit bar above the footer covered the map). Open on load, folded on the reader's first pan
 * or zoom or after FOLD_AFTER_MS, reopened by the "(i)" — the OSMF attribution guideline allows
 * exactly these. Where the open text goes: see the comment above the JSX.
 *
 * ⛔ Not MapLibre's own AttributionControl: under deck.gl the MapLibre container sits at
 * `z-index: -1` inside deck's view div, so its "(i)" and links render but cannot be clicked.
 * The text is read from the live style's sources, so credits edited on the basemap server
 * (`basemap.something-rare.com/styles/…`) arrive without a release.
 *
 * On a phone (< 640 px) the full text covered most of the map (Michał 26.12), so it starts folded there and
 * one short line of credits stands in for it for BRIEF_MS; the full list is one tap away. ⛔ Do not drop the
 * line: the OSMF guideline allows folding only after five seconds or on interaction, not from the start.
 *
 * The link to /map-sources stands above the credits as its own row (Michał 13.12: inside the text
 * nobody found it), so the copy the styles carry between the credits is left out.
 */

type MapLike = {
  getStyle?: () => { sources?: Record<string, { attribution?: string }>; metadata?: unknown } | undefined;
  on?: (ev: string, fn: () => void) => void;
  off?: (ev: string, fn: () => void) => void;
};

/** Attribution HTML → text and http(s) links only; anything else in the string is dropped. */
function toNodes(html: string, key: string): ReactNode[] {
  const doc = new DOMParser().parseFromString(`<div>${html}</div>`, "text/html");
  const out: ReactNode[] = [];
  doc.body.firstChild?.childNodes.forEach((n, i) => {
    if (n.nodeType === Node.TEXT_NODE) out.push(n.textContent);
    else if (n instanceof HTMLAnchorElement && /^https?:\/\//.test(n.href)) {
      out.push(<a key={`${key}-${i}`} href={n.href} target="_blank" rel="noopener noreferrer">{n.textContent}</a>);
    } else if (n.textContent) out.push(n.textContent);
  });
  return out;
}

type Lang = "en" | "pl" | "de" | "fr";

/** "Basemap built by Michal Mazurowski from these sources:" with the same link (ORCID) as on /map-sources
 * (Michał 15.12: the map itself must say who built it; 16.12: the name only, no company). The `creator` block of basemapSources.json, injected at
 * build time (vite.config.ts), so the two never drift; it lives in this code, not in the tile server's style,
 * because the style also reaches MOCA. */
function creatorLine(lang: Lang): ReactNode[] {
  const creator = __BASEMAP_CREATOR__;
  const link = (href: string, text: string) => (
    <a key={href} href={href} target="_blank" rel="noopener noreferrer">{text}</a>
  );
  return creator.short[lang].split(/(\{name\})/).map((part) =>
    part === "{name}" ? link(creator.nameUrl, creator.name[lang]) : part,
  );
}

/** The styles' own "Map sources & licences" link, with the separator before it. */
const STYLE_SOURCES_LINK = /\s*(?:·\s*)?<a [^>]*\/map-sources[^>]*>.*?<\/a>/g;

/** The styles' own short author credit ("Basemap built by Michal Mazurowski", with or
 * without the older " (AI-Wall)", in en/pl/de/fr, map 6661960; matched on the surname, so either style works),
 * dropped because creatorLine already says it above the credits (AI-Wall 15.12: not twice). Only that one
 * " · "-separated part goes: in the style it shares one attribution string with the GEBCO credit. */
function withoutStyleCreator(html: string): string {
  return html.split(/\s+·\s+/).filter(part => !/Mazurowski/.test(part.replace(/<[^>]*>/g, ""))).join(" · ");
}

const FOLD_AFTER_MS = 8000;
const BRIEF_MS = 5000;

/** The short line: these names, each only when the live style really credits it. */
const BRIEF_CREDITS = ["© OpenStreetMap contributors", "Copernicus", "GEBCO"];

export function MapAttribution({ getMap, folded }: { getMap: () => MapLike | null | undefined; folded: boolean }) {
  const { t, i18n } = useTranslation("common");
  const [phone] = useState(isPhoneWidth);
  const [open, setOpen] = useState(!phone);
  const [brief, setBrief] = useState(phone);
  const [credits, setCredits] = useState<string[]>([]);
  const [legends, setLegends] = useState<Record<string, Partial<Record<Lang, string>>>>({});

  useEffect(() => { if (folded) { setOpen(false); setBrief(false); } }, [folded]);
  // Counted from when the credits first show (the style has loaded), not from mount.
  const shown = credits.length > 0;
  useEffect(() => {
    if (!shown) return;
    const t = setTimeout(() => (phone ? setBrief(false) : setOpen(false)), phone ? BRIEF_MS : FOLD_AFTER_MS);
    return () => clearTimeout(t);
  }, [shown, phone]);

  useEffect(() => {
    let map: MapLike | null | undefined;
    let timer: ReturnType<typeof setInterval> | undefined;
    const read = () => {
      let style: ReturnType<NonNullable<MapLike["getStyle"]>>;
      try { style = map?.getStyle?.(); } catch { return; }  // style not parsed yet
      const sources = style?.sources ?? {};
      const meta = (style?.metadata as Record<string, typeof legends> | undefined)?.[OVERLAY_LEGENDS] ?? {};
      const live = Object.fromEntries(Object.entries(meta).filter(([id]) => id in sources));
      setLegends(prev => (JSON.stringify(prev) === JSON.stringify(live) ? prev : live));
      const seen = [...new Set(Object.values(sources).map(s => s.attribution && withoutStyleCreator(s.attribution.replace(STYLE_SOURCES_LINK, "")).trim()).filter(Boolean) as string[])];
      setCredits(prev => (prev.join("\n") === seen.join("\n") ? prev : seen));
    };
    // The map instance appears after ReactMap mounts; poll briefly for it, then follow style changes
    // (a language switch loads another style).
    timer = setInterval(() => {
      map = getMap();
      if (!map?.on) return;
      clearInterval(timer);
      // An inline style object (the legacy basemap) has already fired `styledata` by now, and
      // `isStyleLoaded()` stays false while any tile is pending, so read once right away too.
      map.on("styledata", read);
      read();
    }, 250);
    return () => { clearInterval(timer); map?.off?.("styledata", read); };
  }, [getMap]);

  if (credits.length === 0) return null;
  // The "i" sits in the very corner, under the "Discover" button. The open text must not cover
  // that button, the zoom buttons above it, or the centred footer bar (Michał 13.11, `map` review):
  // from 640 px it opens LEFT of that button column and ABOVE the footer bar, whose height grows to
  // ~80 px as it wraps on narrow screens (measured 640–1920 px); below 640 px there is no footer bar
  // and the buttons are in the bottom bar (PhoneBar), so it opens above the "i", and scrolls.
  // ⛔ `fixed` below 640 px, not `absolute`: the map is 100vh high and an in-app browser (Reddit on iOS) covers its
  // bottom with its own toolbar, so an "i" pinned to the map was out of sight (Michał 26.12).
  const sourcesLabel = t("site.footer.mapSources");
  const lang = (["pl", "de", "fr"].find(l => i18n.resolvedLanguage?.startsWith(l)) ?? "en") as Lang;
  const plain = credits.join(" ").replace(/<[^>]*>/g, "");
  const briefText = BRIEF_CREDITS.filter(c => plain.includes(c.replace(/^© | contributors$/g, ""))).join(" · ");
  return (
    <>
      {brief && !open && briefText && (
        <button
          type="button"
          onClick={() => { setBrief(false); setOpen(true); }}
          className="absolute z-[21] top-[118px] right-4 max-w-[calc(100vw-32px)] rounded bg-black/60 px-2 py-1 text-right text-[12px] leading-snug text-white/85 pointer-events-auto"
        >
          {briefText}
        </button>
      )}
      {open && (
        <div
          className="fixed z-[21] bottom-[calc(128px+var(--consent-h,0px))] right-4 sm:absolute max-h-[calc(100dvh-250px-var(--consent-h,0px))] overflow-y-auto sm:max-h-none sm:overflow-visible sm:bottom-24 sm:right-[132px] pointer-events-auto rounded bg-black/60 px-2 py-1 text-[12px] leading-snug text-white/75 [&_a]:text-white/90 [&_a]:underline-offset-2 [&_a:hover]:underline"
          style={{ maxWidth: "min(330px, calc(100vw - 72px))" }}
        >
          <a
            href={`/map-sources?lang=${i18n.resolvedLanguage ?? "en"}`}
            target="_blank"
            rel="noopener"
            className="mb-1 flex items-center justify-between gap-3 border-b border-white/15 py-1.5 text-[14px] font-medium"
          >
            {sourcesLabel}
            <span aria-hidden="true">→</span>
          </a>
          <p className="mb-1 text-[13px] text-white/90">{creatorLine(lang)}</p>
          {Object.entries(legends).map(([id, l]) => {
            const text = l[lang] ?? l.en;
            return text ? <p key={id} className="mb-1 text-white/90">{text}</p> : null;
          })}
          {credits.map((c, i) => (
            <span key={i}>{i > 0 && " · "}{toNodes(c, String(i))}</span>
          ))}
        </div>
      )}
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        aria-label={sourcesLabel}
        aria-expanded={open}
        title={sourcesLabel}
        className="fixed z-[19] bottom-[calc(76px+var(--consent-h,0px))] right-3 h-11 w-11 leading-[44px] rounded-full bg-black/70 text-white/80 hover:text-white text-base sm:text-sm font-serif italic text-center pointer-events-auto sm:absolute sm:z-[21] sm:bottom-2 sm:right-2 sm:h-6 sm:w-6 sm:leading-6 sm:bg-black/60"
      >
        i
      </button>
    </>
  );
}
