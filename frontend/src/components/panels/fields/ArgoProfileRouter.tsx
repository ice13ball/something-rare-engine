// SPDX-License-Identifier: AGPL-3.0-or-later
// Based on Abyssal Claims — © 2026 Michal Mazurowski — https://something-rare.com

import { useMapStore } from "../../../store/mapStore";
import { isArgoBgcVariable } from "../../../utils/argoBgc";
import { ArgoBgcProfilePanel } from "./ArgoBgcProfilePanel";
import { ArgoOxygenProfilePanel } from "./ArgoOxygenProfilePanel";

/** One layer id (`argo-oxygen-points`), two panels: the map's variable decides. Oxygen stays the default and the old links' path. */
export function ArgoProfileRouter({ id }: { id: string }) {
  const variable = useMapStore((s) => s.argoBgcVariable);
  return isArgoBgcVariable(variable) ? <ArgoBgcProfilePanel id={id} /> : <ArgoOxygenProfilePanel id={id} />;
}
