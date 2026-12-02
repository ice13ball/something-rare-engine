# SPDX-License-Identifier: AGPL-3.0-or-later
"""NSTA (UK North Sea Transition Authority) offshore pipelines — layer 1 of the
UKCS offshore infrastructure FeatureServer. Licence: NSTA open data, NON-COMMERCIAL.
Units are declared in the field aliases: Diameter (mm), Length (m)."""
from __future__ import annotations

import hashlib

from ingestion.pipelines_common import (arcgis_walk, clean, ms_to_date,
                                        paths_to_multilinestring, status_class)

SOURCE = "nsta"
URL = ("https://services-eu1.arcgis.com/OZMfUznmLTnWccBc/arcgis/rest/services/"
       "UKCS_offshore_infrastructure_pipeline_linear_(WGS84)/FeatureServer/1")
FIELDS = ("FEATURE_ID,NSTAPIPNO,PIPE_NAME,INF_TYPE,REP_GROUP,FLUID,STATUS,"
          "DIAMETERMM,LENGTH_M,START_DATE,UPD_DATE")


def row(f: dict) -> dict | None:
    a = f["attributes"]
    geom = paths_to_multilinestring((f.get("geometry") or {}).get("paths"))
    if geom is None or not clean(a.get("FEATURE_ID")):
        return None
    start = ms_to_date(a.get("START_DATE"))
    # NSTA writes 0 where a value was never recorded (2026-12-02: 2,988 diameters and 1,515
    # lengths are 0, e.g. "Madoes 129mm production umbilical" is 0 mm / 0 m but ~19.9 km long).
    # No pipeline is 0 mm wide or 0 m long, so 0 is a fill value: store it as missing.
    d = _missing_if_zero(a.get("DIAMETERMM"))
    return {
        "source": SOURCE, "source_id": str(a["FEATURE_ID"]),
        "source_ref": clean(a.get("NSTAPIPNO")),
        "feature_type": clean(a.get("INF_TYPE")), "name": clean(a.get("PIPE_NAME")),
        "operator": clean(a.get("REP_GROUP")), "medium": clean(a.get("FLUID")),
        "country": "United Kingdom", "from_loc": None, "to_loc": None,
        "status_raw": clean(a.get("STATUS")),
        "status_class": status_class(SOURCE, a.get("STATUS")),
        "diameter_raw": None if d is None else str(d),
        "diameter_unit": None if d is None else "mm",
        "length_m": _missing_if_zero(a.get("LENGTH_M")),
        "year_raw": str(start.year) if start else None,
        "source_updated": ms_to_date(a.get("UPD_DATE")), "geom": geom,
    }


def _missing_if_zero(v):
    return None if v is None or v == 0 else v


async def fetch() -> list[dict]:
    out, skipped = [], 0
    async for f in arcgis_walk(URL, FIELDS, 2000):
        r = row(f)
        if r is None:
            skipped += 1
        else:
            out.append(r)
    if skipped:
        raise RuntimeError(f"nsta: {skipped} features without geometry or FEATURE_ID")
    return _disambiguate(out)


def _disambiguate(rows: list[dict]) -> list[dict]:
    """FEATURE_ID is NOT unique in the source (3 ids on 2026-12-02: one exact duplicate,
    two ids shared by different pipelines). A repeated id gets a suffix from name and
    pipeline number; a row identical in all of those is a true duplicate and is dropped."""
    seen: dict[str, int] = {}
    for r in rows:
        seen[r["source_id"]] = seen.get(r["source_id"], 0) + 1
    out, keys = [], set()
    for r in rows:
        if seen[r["source_id"]] > 1:
            tag = hashlib.md5(f"{r['name']}|{r['source_ref']}".encode()).hexdigest()[:8]
            r["source_id"] = f"{r['source_id']}:{tag}"
        if r["source_id"] in keys:
            continue
        keys.add(r["source_id"])
        out.append(r)
    return out
