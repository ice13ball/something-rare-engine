// SPDX-License-Identifier: AGPL-3.0-or-later
// Based on Abyssal Claims — © 2026 Michal Mazurowski — https://something-rare.com

import { useCallback, useEffect, useRef, useState, type MutableRefObject } from "react";
import type { FeatureCollection } from "geojson";
import { create } from "zustand";
import type { LayerId } from "../../types/layers";
import type { ClaimFeatureCollection } from "../../types/claims";
import { useMapStore } from "../../store/mapStore";

/**
 * Six datasets that until 26.12.2026 were fetched on every visit (about 1.75 MB), also for a link with no
 * layer on. Now each comes with its layer, or when something else needs it and says so with `wantLayerData`:
 * search and `?focus=` look through all of them ("all"), the zoom-to button and the contractor list through one.
 *
 * ⛔ Anything new that reads one of these six while its layer may be off must call `wantLayerData`; the data is
 * no longer "always there", and a missing call shows as an empty list, not as an error.
 */
export type StartupLayer = "contracts" | "reserved-areas" | "apeis" | "relinquished-areas" | "argo" | "hydrothermal-vents";
const STARTUP: ReadonlySet<string> = new Set<StartupLayer>([
  "contracts", "reserved-areas", "apeis", "relinquished-areas", "argo", "hydrothermal-vents",
]);
const isStartupLayer = (id: string): id is StartupLayer => STARTUP.has(id);

const useWanted = create<{ wanted: ReadonlySet<string> }>(() => ({ wanted: new Set() }));
export const wantLayerData = (id: StartupLayer | "all") => {
  const { wanted } = useWanted.getState();
  if (!wanted.has(id)) useWanted.setState({ wanted: new Set(wanted).add(id) });
};

type Guarded = (ref: MutableRefObject<boolean>, path: string, setter: (d: FeatureCollection) => void, name: string) => void;

export function useStartupData(activeLayers: Set<LayerId>, fetchGuarded: Guarded, failedLayers: string[], restored: boolean) {
  const [claimsData, setClaimsData] = useState<ClaimFeatureCollection | null>(null);
  const [reservedData, setReservedData] = useState<FeatureCollection | null>(null);
  const [apeisData, setApeisData] = useState<FeatureCollection | null>(null);
  const [relinquishedData, setRelinquishedData] = useState<FeatureCollection | null>(null);
  const [argoData, setArgoData] = useState<FeatureCollection | null>(null);
  const [ventsData, setVentsData] = useState<FeatureCollection | null>(null);
  const claimsRef = useRef(false), reservedRef = useRef(false), apeisRef = useRef(false);
  const relinquishedRef = useRef(false), argoRef = useRef(false), ventsRef = useRef(false);

  const wanted = useWanted((s) => s.wanted);
  const claimPanelOpen = useMapStore((s) => s.selectedFeatures.some((f) => f.layer === "mining-contracts-mvt"));
  const need = (id: StartupLayer) => activeLayers.has(id) || wanted.has(id) || wanted.has("all");
  // The concession panel also lists the floats and vents near the concession.
  const claims = need("contracts") || claimPanelOpen;
  const reserved = need("reserved-areas"), apeis = need("apeis"), relinquished = need("relinquished-areas");
  const argo = need("argo") || claims, vents = need("hydrothermal-vents") || claims;

  useEffect(() => {
    if (claims) fetchGuarded(claimsRef, "/api/v1/map/claims", (d) => setClaimsData(d as ClaimFeatureCollection), "Mining Concessions");
    if (reserved) fetchGuarded(reservedRef, "/api/v1/map/reserved-areas", setReservedData, "Reserved Areas");
    if (apeis) fetchGuarded(apeisRef, "/api/v1/map/apeis", setApeisData, "Protected Areas (APEIs)");
    if (relinquished) fetchGuarded(relinquishedRef, "/api/v1/map/relinquished-areas", setRelinquishedData, "Relinquished Areas");
    if (argo) fetchGuarded(argoRef, "/api/v1/map/argo", setArgoData, "Argo Floats");
    if (vents) fetchGuarded(ventsRef, "/api/v1/map/vents", setVentsData, "Hydrothermal Vents");
  }, [claims, reserved, apeis, relinquished, argo, vents, fetchGuarded]);

  // The "loading" veil is for the page's first view only: it waits for the concessions if that view has them.
  const [loading, setLoading] = useState(true);
  const settled = claimsData !== null || failedLayers.includes("Mining Concessions");
  useEffect(() => { if (restored && (!claims || settled)) setLoading(false); }, [restored, claims, settled]);

  return { claimsData, reservedData, apeisData, relinquishedData, argoData, ventsData, loading };
}

/** "Zoom to" on a layer that is off: its data is not here yet, so ask for it and fly when it lands. */
export function useFlyWhenLoaded(flyToLayer: (id: LayerId) => void, data: Record<StartupLayer, unknown>) {
  const pending = useRef<LayerId | null>(null);
  const latest = useRef(data);
  latest.current = data;
  const fly = useCallback((id: LayerId) => {
    pending.current = null;
    if (isStartupLayer(id) && !latest.current[id]) { pending.current = id; wantLayerData(id); return; }
    flyToLayer(id);
  }, [flyToLayer]);
  // `flyToLayer` changes whenever a dataset lands, so this runs at the right moment.
  useEffect(() => { if (pending.current && latest.current[pending.current as StartupLayer]) fly(pending.current); }, [fly]);
  return fly;
}
