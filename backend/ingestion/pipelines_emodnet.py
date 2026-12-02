# SPDX-License-Identifier: AGPL-3.0-or-later
"""EMODnet Human Activities pipelines (WFS emodnet:pipelines). CC BY 4.0.

The layer carries the UK and Norway, which NSTA and Sodir cover from the
authorities themselves: those rows are dropped here (and counted). The layer's
own `id` is NOT unique, so source_id is the WFS feature id and `id` goes to
source_ref. `size_in` is a string and its unit (inch) is declared in the field name."""
from __future__ import annotations

import json
import logging
import re

import httpx

from ingestion.pipelines_common import TIMEOUT_S, clean, status_class

log = logging.getLogger(__name__)
SOURCE = "emodnet"
ENDPOINT = "https://ows.emodnet-humanactivities.eu/wfs"
TYPE_NAME = "emodnet:pipelines"
DROP_COUNTRY_CODES = {"UK", "NO"}
_BASE = {"service": "WFS", "version": "2.0.0", "request": "GetFeature", "typeName": TYPE_NAME}


def row(f: dict) -> dict | None:
    p, g = f.get("properties") or {}, f.get("geometry") or {}
    coords = g.get("coordinates")
    if g.get("type") != "MultiLineString" or not coords or not f.get("id"):
        return None
    ln = clean(p.get("length_m"))
    try:
        length = float(ln) if ln is not None else None
    except ValueError:
        length = None
    return {
        "source": SOURCE, "source_id": str(f["id"]), "source_ref": clean(p.get("id")),
        "feature_type": "PIPELINE", "name": clean(p.get("name")),
        "operator": clean(p.get("operator")), "medium": clean(p.get("medium")),
        "country": clean(p.get("country")), "from_loc": clean(p.get("from_loc")),
        "to_loc": clean(p.get("to_loc")),
        "status_raw": clean(p.get("status")),
        "status_class": status_class(SOURCE, p.get("status")),
        "diameter_raw": clean(p.get("size_in")),
        "diameter_unit": "inch" if clean(p.get("size_in")) else None,
        "length_m": length, "year_raw": clean(p.get("year")), "source_updated": None,
        "geom": json.dumps(g, allow_nan=False),
    }


async def fetch() -> tuple[list[dict], int]:
    """Return (rows kept, rows dropped as UK/NO). Raises unless the whole layer arrived."""
    async with httpx.AsyncClient(timeout=TIMEOUT_S, follow_redirects=True) as client:
        h = await client.get(ENDPOINT, params={**_BASE, "resultType": "hits"})
        h.raise_for_status()
        m = re.search(r'numberMatched="(\d+)"', h.text)
        if not m:
            raise RuntimeError("emodnet: no numberMatched in hits response")
        expected = int(m.group(1))
        r = await client.get(ENDPOINT, params={
            **_BASE, "outputFormat": "application/json", "SRSName": "EPSG:4326"})
        r.raise_for_status()
        feats = r.json().get("features") or []
    if len(feats) != expected:
        raise RuntimeError(f"emodnet: got {len(feats)} of {expected} features")
    out, dropped, bad = [], 0, 0
    for f in feats:
        if (f.get("properties") or {}).get("country_co") in DROP_COUNTRY_CODES:
            dropped += 1
            continue
        r_ = row(f)
        if r_ is None:
            bad += 1
        else:
            out.append(r_)
    if bad:
        raise RuntimeError(f"emodnet: {bad} features without usable geometry or id")
    log.info("pipelines-emodnet: kept %d, dropped %d UK/NO rows", len(out), dropped)
    return out, dropped
