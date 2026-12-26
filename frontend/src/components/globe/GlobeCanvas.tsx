// SPDX-License-Identifier: AGPL-3.0-or-later
// Based on Abyssal Claims — © 2026 Michal Mazurowski — https://something-rare.com

import { useCallback, useEffect, useMemo, useRef, useState, type ComponentProps } from "react";
import DeckGL from "@deck.gl/react";
import type { Layer } from "@deck.gl/core";
import { useTranslation } from "react-i18next";
import type { StyleSpecification } from "maplibre-gl";
import { CurrentsParticleCanvas } from "../CurrentsParticleCanvas";
import { MapAttribution } from "../map3d/MapAttribution";
import PoleCrossingController from "./PoleCrossingController";
import { needsBox, toGlobeLayers } from "./globeAdapt";
import { useGlobeBasemap, useGlobeStyle } from "./globeBasemap";
import { useGlobeLabels } from "./globeLabels";
import { useGlobeMode } from "./globeMode";
import { GLOBE_VIEW, SHARP_BEDS_FROM, boxInView, fitZoom, flatView, flightAt, limitViewState, scaleZoom, tileZoomOffset, withControllerLimits, type GlobeViewState } from "./globeView";

type DeckProps = ComponentProps<typeof DeckGL>;
interface Props {
  /** The map's own layers, in draw order. */
  layers: readonly Layer[];
  /** The map's view. A new object from outside (search, a "locate" button) is a place to fly to. */
  viewState: Record<string, unknown>;
  /** Called with the flat map's equivalent of the view once the globe has come to rest. */
  onViewStateChange: (change: { viewState: Record<string, unknown> }) => void;
  basemapStyle: string | StyleSpecification | undefined;
  currents: Omit<ComponentProps<typeof CurrentsParticleCanvas>, "viewState" | "globe">;
  onClick: DeckProps["onClick"];
  getTooltip: DeckProps["getTooltip"];
}

const REST_MS = 150;
const read = (vs: Record<string, unknown>): GlobeViewState =>
  limitViewState({ longitude: vs.longitude as number, latitude: vs.latitude as number, zoom: vs.zoom as number, bearing: 0, pitch: 0 });
// Narrow enough to stand beside the open credits.
const button = "max-w-[104px] min-h-[44px] sm:min-h-0 rounded border border-white/15 bg-surface-overlay px-2.5 py-2 text-[13px] text-white/85 hover:bg-surface-primary hover:text-white";

/** The globe in place of the flat map: only the view is different; data, menu, panels and legend stay the map's. */
export default function GlobeCanvas({ layers, viewState, onViewStateChange, basemapStyle, currents, onClick, getTooltip }: Props) {
  const { t, i18n } = useTranslation("common");
  const lang = (i18n.resolvedLanguage ?? "en").slice(0, 2);
  const [view, setView] = useState(() => read(viewState));
  // Layers follow the view at rest: rebuilding tile layers in the middle of a drag made it stutter.
  const [rest, setRest] = useState(view);
  const [moved, setMoved] = useState(false);
  const now = useRef(view);
  const known = useRef(viewState);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const frame = useRef(0);
  const report = useRef(onViewStateChange);
  report.current = onViewStateChange;

  const show = useCallback((next: GlobeViewState) => {
    now.current = next;
    setView(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      setRest(next);
      known.current = { ...known.current, ...flatView(next), transitionDuration: 0, transitionInterpolator: undefined };
      report.current({ viewState: known.current });
    }, REST_MS);
  }, []);

  const flyTo = useCallback((to: GlobeViewState, ms = 1200) => {
    cancelAnimationFrame(frame.current);
    const from = now.current, start = performance.now();
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const tick = (time: number) => {
      const k = still ? 1 : Math.min(1, Math.max(0, (time - start) / ms));
      show(flightAt(from, to, k));
      if (k < 1) frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
  }, [show]);

  useEffect(() => {
    if (viewState === known.current) return;
    known.current = viewState;
    flyTo(read(viewState));
  }, [viewState, flyTo]);

  useEffect(() => {
    useGlobeMode.setState({ zoomBy: (d) => flyTo(limitViewState({ ...now.current, zoom: now.current.zoom + d }), 300) });
    return () => { useGlobeMode.setState({ zoomBy: null }); cancelAnimationFrame(frame.current); clearTimeout(timer.current); };
  }, [flyTo]);

  const zoomOffset = tileZoomOffset(rest.latitude);
  const scale = Math.round(scaleZoom(rest) * 4) / 4;
  const sharpBeds = scaleZoom(rest) > SHARP_BEDS_FROM;
  const { style, failed } = useGlobeStyle(lang, basemapStyle);
  const ground = useGlobeBasemap(style, rest.zoom, zoomOffset);
  const names = useGlobeLabels(style, lang, rest, zoomOffset);
  const box = useMemo(() => (needsBox(layers) ? boxInView(rest) : null), [layers, rest]);
  const data = useMemo(() => toGlobeLayers(layers, zoomOffset, sharpBeds, scale, box), [layers, zoomOffset, sharpBeds, scale, box]);
  const all = useMemo(() => [...ground, ...names, ...data], [ground, names, data]);

  // MapAttribution reads the credits from a MapLibre map; here the same style is read without one.
  const credits = useCallback(() => (style ? { getStyle: () => style as { sources: Record<string, { attribution?: string }> }, on: () => {}, off: () => {} } : null), [style]);

  const pole = (latitude: number) => flyTo({ longitude: now.current.longitude, latitude, zoom: fitZoom(latitude), bearing: 0 });
  return (
    <>
      <div className="absolute inset-0 bg-black">
        <DeckGL
          views={GLOBE_VIEW}
          viewState={withControllerLimits(view) as never}
          onViewStateChange={(({ viewState: vs }: { viewState: GlobeViewState }) => {
            cancelAnimationFrame(frame.current);
            setMoved(true);
            show(limitViewState(vs));
          }) as never}
          controller={{ type: PoleCrossingController } as never}
          layers={all}
          pickingRadius={8}
          onClick={onClick}
          getTooltip={getTooltip}
          getCursor={({ isDragging, isHovering }) => (isDragging ? "grabbing" : isHovering ? "pointer" : "grab")}
          useDevicePixels={Math.min(window.devicePixelRatio ?? 1, 1.5)}
          style={{ touchAction: "none" }}
        />
      </div>
      <CurrentsParticleCanvas {...currents} viewState={view} globe />
      <MapAttribution getMap={credits} folded={moved} />
      {failed && <p role="alert" className="absolute left-1/2 top-20 z-panel -translate-x-1/2 rounded bg-surface-overlay px-3 py-2 text-[14px] text-orange-300">{t("globe.failed")}</p>}
      <div className="absolute right-4 top-[120px] sm:top-[108px] z-panel flex flex-col items-end gap-1.5">
        <button type="button" className={button} aria-label={t("globe.northPole")} title={t("globe.northPole")} onClick={() => pole(90)}>{t("globe.northPoleShort")}</button>
        <button type="button" className={button} aria-label={t("globe.southPole")} title={t("globe.southPole")} onClick={() => pole(-90)}>{t("globe.southPoleShort")}</button>
        {Math.abs(view.bearing ?? 0) > 1 && (
          <button type="button" className={`${button} !text-sky-300`} onClick={() => flyTo({ ...now.current, bearing: 0 }, 600)}>{t("globe.northUp")}</button>
        )}
      </div>
    </>
  );
}
