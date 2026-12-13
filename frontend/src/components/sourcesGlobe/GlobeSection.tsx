/**
 * Lightweight wrapper on /map-sources: fetches the small footprints file, tells the page
 * which sources have a region, and loads the map (maplibre) only when the section scrolls into view.
 */
import { Suspense, lazy, useEffect, useRef, useState } from "react";
import { GLOBE_UI, type L } from "./sourcesGlobeText";
import { sourceIdsOf, type RegionCollection } from "./globeGeo";

const SourcesGlobe = lazy(() => import("./SourcesGlobe"));

export const FOOTPRINTS_URL = "/map-sources/source-footprints.geojson";

function hasWebgl(): boolean {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

interface Props {
  lang: L;
  sourceNames: Record<string, string>;
  focus: { id: string; n: number } | null;
  onReady: (sourceIds: string[]) => void;
  onShowCard: (sourceId: string) => void;
}

export function GlobeSection({ lang, sourceNames, focus, onReady, onShowCard }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [fc, setFc] = useState<RegionCollection | null>(null);
  const [visible, setVisible] = useState(false);
  const [failed, setFailed] = useState(false);
  const u = (k: string) => GLOBE_UI[k][lang];

  useEffect(() => {
    if (!hasWebgl()) { setFailed(true); return; }
    let live = true;
    fetch(FOOTPRINTS_URL)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((j: RegionCollection) => { if (live) { setFc(j); onReady(sourceIdsOf(j)); } })
      .catch(() => live && setFailed(true));
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const node = box.current;
    if (!node) return;
    // a deep link or a card button must load the globe even before it is scrolled to
    if (typeof IntersectionObserver === "undefined" || /src=/.test(window.location.hash)) { setVisible(true); return; }
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { setVisible(true); io.disconnect(); } }, { rootMargin: "200px" });
    io.observe(node);
    return () => io.disconnect();
  }, []);

  useEffect(() => { if (focus) setVisible(true); }, [focus]);

  return (
    <section ref={box} aria-labelledby="sources-globe-h">
      <h2 id="sources-globe-h" className="text-white text-base font-semibold mt-8 mb-2">{u("heading")}</h2>
      <p className="mb-3">{u("intro")}</p>
      {failed ? (
        <p className="rounded-md border border-white/15 px-3 py-2 text-white/70">{u("noWebgl")}</p>
      ) : visible && fc ? (
        <Suspense fallback={<p className="text-white/50">{u("loading")}</p>}>
          <SourcesGlobe key={lang} lang={lang} fc={fc} sourceNames={sourceNames} focus={focus} onShowCard={onShowCard} onFail={() => setFailed(true)} />
        </Suspense>
      ) : (
        <div className="h-[420px] rounded-lg border border-white/10 bg-[#05080d]" aria-hidden />
      )}
    </section>
  );
}
