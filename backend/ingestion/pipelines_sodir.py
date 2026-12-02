# SPDX-License-Identifier: AGPL-3.0-or-later
"""Sodir (Norwegian Offshore Directorate) FactMaps pipelines, layer 311. Licence NLOD.
Units are declared in the alias: 'Dimension [inch]'. The layer has no length field."""
from __future__ import annotations

import logging

from ingestion.pipelines_common import (arcgis_walk, clean, ms_to_date,
                                        paths_to_multilinestring, status_class)

log = logging.getLogger(__name__)
SOURCE = "sodir"
URL = "https://factmaps.sodir.no/api/rest/services/Factmaps/FactMapsWGS84/FeatureServer/311"
FIELDS = ("pplName,pplNpdidPipeline,cmpLongName,pplCurrentPhase,fclNameFrom,"
          "fclNameTo,pplDimension,pplMedium,pplDateUpdated")


def row(f: dict) -> dict | None:
    a = f["attributes"]
    geom = paths_to_multilinestring((f.get("geometry") or {}).get("paths"))
    if geom is None or a.get("pplNpdidPipeline") is None:
        return None
    d = a.get("pplDimension")
    return {
        "source": SOURCE, "source_id": str(a["pplNpdidPipeline"]), "source_ref": None,
        "feature_type": "PIPELINE", "name": clean(a.get("pplName")),
        "operator": clean(a.get("cmpLongName")), "medium": clean(a.get("pplMedium")),
        "country": "Norway", "from_loc": clean(a.get("fclNameFrom")),
        "to_loc": clean(a.get("fclNameTo")),
        "status_raw": clean(a.get("pplCurrentPhase")),
        "status_class": status_class(SOURCE, a.get("pplCurrentPhase")),
        "diameter_raw": None if d is None else str(d),
        "diameter_unit": None if d is None else "inch",
        "length_m": None, "year_raw": None,
        "source_updated": ms_to_date(a.get("pplDateUpdated")), "geom": geom,
    }


async def fetch() -> list[dict]:
    out, skipped = [], 0
    async for f in arcgis_walk(URL, FIELDS, 1000):
        r = row(f)
        if r is None:
            skipped += 1
        else:
            out.append(r)
    if skipped:
        # The source itself publishes a few pipelines with null geometry (6 on 2026-12-02);
        # nothing to draw, and geom is NOT NULL, so they are counted and left out.
        log.warning("sodir: %d features without geometry or id left out", skipped)
    return out
