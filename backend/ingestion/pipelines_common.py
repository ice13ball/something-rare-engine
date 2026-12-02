# SPDX-License-Identifier: AGPL-3.0-or-later
"""Shared helpers for the four offshore-pipelines sources (NSTA, Sodir, BOEM, EMODnet).

The ONE status table lives here: each source's own status words, mapped to the
closed `status_class` vocabulary of `offshore_pipelines`. A word that is not
in the table maps to 'unknown' — never guessed. The raw word is always kept
in `status_raw`.
"""
from __future__ import annotations

import json
from datetime import datetime, timezone
from typing import Any, AsyncIterator

import httpx

TIMEOUT_S = 90
PAGE_RETRIES = 3

# source -> {source's own status word -> status_class}
STATUS_MAP: dict[str, dict[str, str]] = {
    "nsta": {
        "ACTIVE": "active", "NOT IN USE": "inactive", "ABANDONED": "abandoned",
        "REMOVED": "removed", "PROPOSED": "planned", "PRECOMMISSIONED": "planned",
    },
    # DECOMMISSIONED: Sodir's own name for a line taken out of service and
    # disconnected (seen: "36in Gas Disconnected, EKOFISK S"); it is not said to be removed.
    "sodir": {
        "IN SERVICE": "active", "DECOMMISSIONED": "inactive",
        "ABANDONED IN PLACE": "abandoned", "INSTALLATION": "planned",
    },
    # BOEM STATUS_CODE (definitions from the service metadata). PABN (propose
    # abandonment), PREM (propose removal), CNCL and COMB are not a state we can
    # name from the code alone: they stay 'unknown'.
    "boem": {
        "ACT": "active", "OUT": "inactive", "ABN": "abandoned", "A/C": "abandoned",
        "REM": "removed", "PROP": "planned",
    },
    "emodnet": {
        "Active": "active", "Not in use": "inactive", "Abandoned": "abandoned",
        "Pre-commissioning": "planned", "Proposed": "planned", "Planned": "planned",
        "Under construction": "planned", "Application submitted": "planned",
    },
}


def status_class(source: str, raw: str | None) -> str:
    return STATUS_MAP[source].get((raw or "").strip(), "unknown")


def clean(v: Any) -> str | None:
    """Text value or None. Empty, '<Null>' and 'n/a' placeholders are NULL."""
    if v is None:
        return None
    s = str(v).strip()
    if not s or s.lower() in ("<null>", "n/a", "null", "none"):
        return None
    return s


def ms_to_date(v: Any):
    """ArcGIS epoch milliseconds -> date (UTC), or None."""
    if v is None:
        return None
    return datetime.fromtimestamp(int(v) / 1000, tz=timezone.utc).date()


def paths_to_multilinestring(paths: list | None) -> str | None:
    """ArcGIS polyline `paths` -> GeoJSON MultiLineString text, or None if empty."""
    lines = [p for p in (paths or []) if p and len(p) >= 2]
    if not lines:
        return None
    return json.dumps({"type": "MultiLineString",
                       "coordinates": [[[c[0], c[1]] for c in ln] for ln in lines]},
                      allow_nan=False)


async def _get_json(client: httpx.AsyncClient, url: str, params: dict) -> dict:
    last: Exception | None = None
    for _ in range(PAGE_RETRIES):
        try:
            r = await client.get(url, params=params)
            r.raise_for_status()
            d = r.json()
            if "error" in d:
                raise RuntimeError(f"ArcGIS error: {d['error'].get('message')}")
            return d
        except (httpx.HTTPError, ValueError, RuntimeError) as exc:
            last = exc
    raise RuntimeError(f"request failed after {PAGE_RETRIES} tries: {type(last).__name__}")


async def arcgis_walk(layer_url: str, out_fields: str, page: int) -> AsyncIterator[dict]:
    """Yield every feature of an ArcGIS layer, paged by OBJECTID.

    Raises when the number of features walked differs from the service's own
    count: an incomplete walk must never reach the database.
    """
    async with httpx.AsyncClient(timeout=TIMEOUT_S, follow_redirects=True) as client:
        total = (await _get_json(client, f"{layer_url}/query",
                 {"where": "1=1", "returnCountOnly": "true", "f": "json"}))["count"]
        got = 0
        while got < total:
            d = await _get_json(client, f"{layer_url}/query", {
                "where": "1=1", "outFields": out_fields, "outSR": 4326,
                "orderByFields": "OBJECTID", "resultOffset": got,
                "resultRecordCount": page, "f": "json"})
            feats = d.get("features") or []
            if not feats:
                break
            got += len(feats)
            for f in feats:
                yield f
        if got != total:
            raise RuntimeError(f"incomplete walk of {layer_url}: {got} of {total}")
