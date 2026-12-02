# SPDX-License-Identifier: AGPL-3.0-or-later
"""BOEM/BSEE OCS oil & gas pipelines (US Gulf of America + Pacific). US federal
data, public domain. Two services, one table: GOA_Layers/2 (Gulf, thin field set)
and POC_Layers/2 (Pacific, full set). Source SR is NAD83 (4269): outSR=4326 is
requested. PPL_SIZE_CODE is a code, not a declared unit, so diameter_unit stays NULL."""
from __future__ import annotations

import logging

from ingestion.pipelines_common import (arcgis_walk, clean, ms_to_date,
                                        paths_to_multilinestring, status_class)

log = logging.getLogger(__name__)
SOURCE = "boem"
BASE = "https://gis.boem.gov/arcgis/rest/services/BOEM_BSEE"
LAYERS = (  # (tag used in source_id, url, extra fields)
    ("goa", f"{BASE}/GOA_Layers/FeatureServer/2", ""),
    ("poc", f"{BASE}/POC_Layers/FeatureServer/2", ",DEST_ID_NAME,LAST_REV_DATE"),
)
BASE_FIELDS = ("SEGMENT_NUM,ORIG_ID_NAME,STATUS_CODE,PPL_SIZE_CODE,PROD_CODE,"
               "SDE_COMPANY_DESG")


def row(tag: str, f: dict) -> dict | None:
    a = f["attributes"]
    geom = paths_to_multilinestring((f.get("geometry") or {}).get("paths"))
    if geom is None or a.get("SEGMENT_NUM") is None:
        return None
    return {
        "source": SOURCE, "source_id": f"{tag}:{a['SEGMENT_NUM']}", "source_ref": None,
        "feature_type": "PIPELINE", "name": clean(a.get("ORIG_ID_NAME")),
        "operator": clean(a.get("SDE_COMPANY_DESG")), "medium": clean(a.get("PROD_CODE")),
        "country": "United States", "from_loc": None,
        "to_loc": clean(a.get("DEST_ID_NAME")),
        "status_raw": clean(a.get("STATUS_CODE")),
        "status_class": status_class(SOURCE, a.get("STATUS_CODE")),
        "diameter_raw": clean(a.get("PPL_SIZE_CODE")), "diameter_unit": None,
        "length_m": None, "year_raw": None,
        "source_updated": ms_to_date(a.get("LAST_REV_DATE")), "geom": geom,
    }


async def fetch() -> list[dict]:
    out, seen, skipped = [], set(), 0
    for tag, url, extra in LAYERS:
        async for f in arcgis_walk(url, BASE_FIELDS + extra, 5000):
            r = row(tag, f)
            if r is None:
                skipped += 1
            elif r["source_id"] in seen:
                raise RuntimeError(f"boem: duplicate source_id {r['source_id']}")
            else:
                seen.add(r["source_id"])
                out.append(r)
    if skipped:
        # GOA_Layers/2 carries 243 records with empty `paths` (2026-12-02): nothing to draw,
        # and geom is NOT NULL. Counted and left out; the walk itself was complete.
        log.warning("boem: %d features without geometry or SEGMENT_NUM left out", skipped)
    return out
