/**
 * The globe of /map-sources. Imported only through React.lazy (GlobeSection), so
 * maplibre-gl stays in its own chunk and never reaches the main page bundle.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Map as MLMap, type PointLike } from "maplibre-gl";
import "../map3d/maplibreWorker";
import "./sourcesGlobe.css";
import { GLOBE_UI, KINDS, REGION_TEXT, type Kind, type L } from "./sourcesGlobeText";
import {
  KIND_COLOR, drawOrder, isWorldwide, parseHash, showLandRaster, unionBounds,
  type RegionCollection, type RegionFeature,
} from "./globeGeo";

const STYLE = (lang: L) => `https://basemap.something-rare.com/styles/labels-v2-${lang}.json`;
const HOME = { center: [15, 30] as [number, number], zoom: 1.35 };
const SRC = "footprints";

interface Props {
  lang: L;
  fc: RegionCollection;
  sourceNames: Record<string, string>;
  /** Source id whose "Show on globe" was pressed; `n` makes repeated presses of one id count. */
  focus: { id: string; n: number } | null;
  onShowCard: (sourceId: string) => void;
  onFail: () => void;
}

const reduced = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

function hashFor(id: string | null) {
  const url = window.location.pathname + window.location.search + (id ? `#src=${id}` : "");
  window.history.replaceState(null, "", url);
}

export default function SourcesGlobe({ lang, fc, sourceNames, focus, onShowCard, onFail }: Props) {
  const el = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MLMap | null>(null);
  const hoverRef = useRef<string | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [on, setOn] = useState<Record<Kind, boolean>>({ depth: true, land: true, imagery: true });
  const [ready, setReady] = useState(false);
  const u = (k: string) => GLOBE_UI[k][lang];
  const feats = useMemo(() => drawOrder(fc), [fc]);
  const byId = useMemo(() => new Map(feats.map((f) => [f.properties.id, f])), [feats]);

  /** Frame the regions; whole-Earth backgrounds are only highlighted, never framed. */
  const frame = useCallback((ids: string[]) => {
    const map = mapRef.current;
    if (!map) return;
    const sel = ids.map((i) => byId.get(i)).filter((f): f is RegionFeature => !!f);
    const b = unionBounds(sel.filter((f) => !isWorldwide(f)));
    const opts = { duration: reduced() ? 0 : 1200 };
    if (b) map.fitBounds(b, { ...opts, padding: 40, maxZoom: 6 });
    else map.easeTo({ ...HOME, ...opts });
  }, [byId]);

  const select = useCallback((ids: string[], doFrame: boolean) => {
    const map = mapRef.current;
    if (map?.getSource(SRC)) {
      for (const f of feats) map.setFeatureState({ source: SRC, id: f.properties.id }, { selected: ids.includes(f.properties.id) });
    }
    setSelected(ids);
    hashFor(ids.length === 1 ? ids[0] : null);
    if (doFrame) frame(ids);
  }, [feats, frame]);

  useEffect(() => {
    if (!el.current) return;
    let map: MLMap;
    try {
      map = new MLMap({
        container: el.current,
        style: STYLE(lang),
        center: HOME.center,
        zoom: HOME.zoom,
        attributionControl: { compact: true },
        cooperativeGestures: true,
        locale: {
          "CooperativeGesturesHandler.WindowsHelpText": GLOBE_UI.scrollHint[lang],
          "CooperativeGesturesHandler.MacHelpText": GLOBE_UI.scrollHintMac[lang],
          "CooperativeGesturesHandler.MobileHelpText": GLOBE_UI.touchHint[lang],
        },
      });
    } catch {
      onFail();
      return;
    }
    mapRef.current = map;
    // start with the attribution collapsed to its "i" button; a click opens it
    const collapse = () => {
      const a = el.current?.querySelector(".maplibregl-ctrl-attrib");
      a?.classList.remove("maplibregl-compact-show");
      a?.removeAttribute("open");
    };
    map.once("load", collapse);
    map.once("idle", collapse);
    map.on("error", (e) => {
      if (/webgl/i.test(String(e?.error?.message))) onFail();
    });
    map.on("style.load", () => {
      map.setProjection({ type: "globe" });
      const sym = map.getStyle().layers.find((l) => l.type === "symbol" && (l.layout as Record<string, unknown> | undefined)?.["text-font"]);
      const font = ((sym?.layout as Record<string, unknown> | undefined)?.["text-font"] as string[] | undefined) ?? ["Noto Sans Regular"];
      const data = {
        type: "FeatureCollection",
        features: feats.map((f) => ({ ...f, properties: { ...f.properties, name: REGION_TEXT[f.properties.id]?.name[lang] ?? f.properties.id } })),
      };
      map.addSource(SRC, { type: "geojson", data: data as never, promoteId: "id" });
      const colour = ["match", ["get", "kind"], "depth", KIND_COLOR.depth, "land", KIND_COLOR.land, KIND_COLOR.imagery];
      map.addLayer({
        id: "fp-fill", type: "fill", source: SRC,
        paint: {
          "fill-color": colour as never,
          "fill-antialias": false,
          "fill-opacity": ["case", ["boolean", ["feature-state", "selected"], false], 0.5,
            ["boolean", ["feature-state", "hover"], false], 0.4,
            ["get", "background"], 0.1, 0.22] as never,
        },
      });
      map.addLayer({
        id: "fp-line", type: "line", source: SRC, filter: ["!", ["get", "background"]],
        paint: {
          "line-color": colour as never,
          "line-width": ["case", ["boolean", ["feature-state", "selected"], false], 3, ["boolean", ["feature-state", "hover"], false], 2.5, 1.2] as never,
        },
      });
      // the label of each region sits at its anchor point, not at the polygon centroid
      const labelPts = {
        type: "FeatureCollection",
        features: feats.map((f) => ({ type: "Feature", properties: { ...f.properties, name: REGION_TEXT[f.properties.id]?.name[lang] ?? f.properties.id }, geometry: { type: "Point", coordinates: f.properties.label } })),
      };
      map.addSource("fp-labels", { type: "geojson", data: labelPts as never });
      map.addLayer({
        id: "fp-label-pt", type: "symbol", source: "fp-labels",
        layout: { "text-field": ["get", "name"], "text-font": font, "text-size": 12, "text-max-width": 8 },
        paint: { "text-color": "#ffffff", "text-halo-color": "#0a0e14", "text-halo-width": 1.5 },
      });
      setReady(true);
      const fromHash = parseHash(window.location.hash, fc);
      if (fromHash.length) select(fromHash, true);
    });

    const pick = (pt: PointLike) => {
      const hit = map.queryRenderedFeatures(pt, { layers: ["fp-fill"] });
      // regions are drawn big first, so the first hit is the smallest one
      return hit.length ? (hit[0].properties?.id as string) : null;
    };
    map.on("click", (e) => {
      const id = pick(e.point);
      select(id ? [id] : [], !!id);
    });
    map.on("mousemove", (e) => {
      const id = pick(e.point);
      if (id === hoverRef.current) return;
      if (hoverRef.current) map.setFeatureState({ source: SRC, id: hoverRef.current }, { hover: false });
      hoverRef.current = id;
      if (id) map.setFeatureState({ source: SRC, id }, { hover: true });
      map.getCanvas().style.cursor = id ? "pointer" : "";
    });
    return () => { map.remove(); mapRef.current = null; setReady(false); };
    // the map is rebuilt for a new language (the parent also keys on it)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang]);

  // layer toggles; maplibre refuses style edits while sources of the style are still loading
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
    const apply = () => {
      const visible = KINDS.filter((k) => on[k]);
      const f = ["in", ["get", "kind"], ["literal", visible]] as never;
      map.setFilter("fp-fill", f);
      map.setFilter("fp-line", ["all", ["!", ["get", "background"]], f] as never);
      map.setFilter("fp-label-pt", f);
      for (const l of map.getStyle().layers) {
        if ("source" in l && l.source === "land") map.setLayoutProperty(l.id, "visibility", showLandRaster(on) ? "visible" : "none");
      }
    };
    if (map.isStyleLoaded()) apply();
    else map.once("idle", apply);
    return () => { map.off("idle", apply); };
  }, [on, ready]);

  // "Show on globe" from a card
  useEffect(() => {
    if (!ready || !focus) return;
    const ids = feats.filter((f) => f.properties.sources.includes(focus.id)).map((f) => f.properties.id);
    if (ids.length) select(ids, true);
    el.current?.scrollIntoView({ behavior: reduced() ? "auto" : "smooth", block: "center" });
  }, [focus, ready, feats, select]);

  const sel = selected.map((i) => byId.get(i)).filter((f): f is RegionFeature => !!f);
  const reset = () => { select([], false); mapRef.current?.easeTo({ ...HOME, duration: reduced() ? 0 : 1200 }); };

  const btn = "rounded-md border border-white/20 px-2.5 py-1 text-white/80 hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#22d3ee]";
  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center gap-2" role="group" aria-label={u("layers")}>
        {KINDS.map((k) => (
          <button key={k} type="button" aria-pressed={on[k]} onClick={() => setOn({ ...on, [k]: !on[k] })}
            className={`${btn} flex items-center gap-1.5 ${on[k] ? "" : "opacity-50"}`}>
            <span aria-hidden className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: KIND_COLOR[k] }} />
            {u(k)}
          </button>
        ))}
        <button type="button" onClick={reset} className={`${btn} ml-auto`}>{u("reset")}</button>
      </div>
      <div className="relative">
        <div ref={el} role="region" aria-label={u("mapLabel")} className="srcglobe h-[420px] w-full overflow-hidden rounded-lg border border-white/10 bg-[#05080d]" />
        {sel.length > 0 && (
          <div className="absolute left-2 right-2 top-2 z-10 max-h-[60%] max-w-sm overflow-y-auto rounded-md border border-white/15 bg-[#0a0e14]/95 p-3 text-xs sm:right-auto" role="status">
            <div className="flex items-start justify-between gap-2">
              <strong className="text-white">{REGION_TEXT[sel[0].properties.id].name[lang]}{sel.length > 1 ? " …" : ""}</strong>
              <button type="button" onClick={() => select([], false)} aria-label={u("close")} className="text-white/60 hover:text-white">×</button>
            </div>
            <p className="mt-1 text-white/75">{REGION_TEXT[sel[0].properties.id].desc[lang]}</p>
            <p className="mt-2 text-white/50">{u("sources")}:</p>
            <ul className="m-0 list-none p-0">
              {[...new Set(sel.flatMap((f) => f.properties.sources))].map((id) => (
                <li key={id}><button type="button" onClick={() => onShowCard(id)} className="text-left text-[#22d3ee] hover:underline">{sourceNames[id] ?? id}</button></li>
              ))}
            </ul>
          </div>
        )}
      </div>
      <ul className="mt-2 flex list-none flex-wrap gap-1.5 p-0" aria-label={u("heading")}>
        {feats.map((f) => (
          <li key={f.properties.id}>
            <button type="button" aria-pressed={selected.includes(f.properties.id)} onClick={() => select([f.properties.id], true)}
              className={`${btn} text-[11px]`} style={{ borderColor: KIND_COLOR[f.properties.kind] + "88" }}>
              {REGION_TEXT[f.properties.id].name[lang]}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
