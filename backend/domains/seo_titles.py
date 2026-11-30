# SPDX-License-Identifier: AGPL-3.0-or-later
# Based on Abyssal Claims — © 2026 Michal Mazurowski — https://something-rare.com

"""Search-result titles and descriptions for ISA concession, contractor and ONC pages.

Why this module exists (2026-11-30, Search Console, 28 days): `/concession` had 130
impressions at average position 21.6 and 0 clicks; Google shows these pages for
contractor NAMES ("nauru ocean resources inc", "comra china"), `/contractor` sits at
10.2, and `/onc` had 2 clicks from 193 impressions at position 6.8 (1 %) against 4 % for
`/vent` at 7.7. Position is fine; what a person sees in the result is not.

Rules carried over from `domains/seo.py`:

* ⛔ No verdict words in a title or description. `is_high_risk` is a spatial fact, and
  "High-Risk" is our word for it, not ISA's. It stays out of here.
* ⛔ Nothing is written that the data does not hold. Contractor aliases and the country
  are PARSED from the contractor name string itself (an abbreviation in parentheses, a
  "/"-separated co-name, a trailing ", Country"). There is no sponsoring-state or
  parent-company column in `mining_contracts`; none is invented here.
* The region is the ocean basin derived from the centroid by `ocean_basin.basin_for`,
  which abstains (returns None) where it would be a guess; then no region is written.
* Important words first: the description is cut at 160 characters.
"""

from __future__ import annotations

import json
import re
from typing import Optional

import ocean_basin

TITLE_BRAND = " | Abyssal Claims"
TITLE_BUDGET = 90          # generous: Google truncates visually, the lead words matter
DESCRIPTION_BUDGET = 160

_PAREN = re.compile(r"\(([^()]{2,12})\)")
# A trailing ", Country" is accepted only when it is a plain capitalised word group:
# no digits, no full stop (so "Co., Ltd." and "Inc." never pass), no parentheses.
_TAIL_COUNTRY = re.compile(r"^[A-Z][A-Za-z]+(?: [A-Za-z]+){0,2}$")
_NOT_A_COUNTRY = {"Ltd", "Inc", "Corp", "Co", "Pte", "NV", "SA"}


def parse_contractor_name(name: str) -> dict:
    """Aliases and country read out of the contractor's own name string.

    Returns {"aliases": [...], "country": str | None}. Both are exactly substrings
    of `name`; nothing is looked up or remembered.
    """
    aliases: list[str] = []
    for abbr in _PAREN.findall(name):
        if abbr.isalpha() and abbr.isupper():
            aliases.append(abbr)
    if " / " in name:
        # the first part is the name itself (the page title already carries it)
        for part in (p.strip() for p in name.split(" / ")[1:]):
            if part and part != name and part not in aliases:
                aliases.append(part)
    country = None
    head, sep, tail = name.rpartition(", ")
    tail = tail.strip()
    if sep and _TAIL_COUNTRY.match(tail) and tail.split()[0] not in _NOT_A_COUNTRY:
        country = tail
    return {"aliases": aliases, "country": country}


def _fit_tail(core: str, optional: list[str], budget: int) -> str:
    """core + as many of `optional` (in order) as fit whole."""
    out = core
    for extra in optional:
        if extra and len(out) + len(extra) <= budget:
            out += extra
    return out


def _cut(text: str, budget: int) -> str:
    if len(text) <= budget:
        return text
    cut = text[: budget - 1].rsplit(" ", 1)[0].rstrip(" ,;:—-")
    return cut + "…"


def basin_of(lat: Optional[float], lon: Optional[float]) -> Optional[str]:
    if lat is None or lon is None:
        return None
    return ocean_basin.basin_for(lat, lon)


def concession_title(contractor: str, isa_id: str, resource: str, basin: Optional[str]) -> str:
    # Many concessions share one contractor (COMRA has 194), so the id must stay in the
    # title or the pages collapse into duplicates. Brand and basin are what gets dropped.
    # A long legal name pushes the id and region past the visible ~60 characters; when
    # the name carries its own abbreviation in parentheses, lead with that (the full name
    # stays in the description and on the page).
    # Searches use the plain company name ("nauru ocean resources inc", "global sea
    # mineral resources"), so the lead is the name without its "(ABBR)" and "/ co-name"
    # parts; only when that is still long does the abbreviation take its place.
    lead = contractor
    primary = re.split(r" \(| / ", contractor, maxsplit=1)[0].strip()
    abbr = parse_contractor_name(contractor)["aliases"]
    if len(contractor) > 40:
        if len(primary) <= 34:
            lead = primary
        elif abbr and len(abbr[0]) <= 8:
            lead = abbr[0]
    core = f"{lead} — {resource} Concession {isa_id}"
    if basin and len(core) + len(f", {basin}") <= TITLE_BUDGET:
        core += f", {basin}"
    if len(core) + len(TITLE_BRAND) <= TITLE_BUDGET:
        core += TITLE_BRAND
    return core


def concession_description(contractor: str, isa_id: str, resource: str,
                           area: Optional[float], basin: Optional[str],
                           vents: int, species: int) -> str:
    where = f" in the {basin}" if basin else ""
    core = f"{contractor}: ISA exploration contract area {isa_id} for {resource}{where}"
    if area:
        core += f", {area:,.0f} km²"
    core += "."
    optional = [
        " Map with nearby hydrothermal vents, species records and ocean monitoring stations.",
        f" {vents} vents and {species:,} OBIS records within 50 km." if species or vents else "",
    ]
    # the first optional sentence is the page-type promise ("a map with data"), keep it
    # ahead of the counts; counts only if they still fit whole.
    return _cut(_fit_tail(core, optional, DESCRIPTION_BUDGET), DESCRIPTION_BUDGET)


def contractor_title(name: str, claim_count: int) -> str:
    # claim_count counts ROWS of mining_contracts, i.e. contract areas (blocks): NORI has
    # one contract with areas A–D. The number of contracts is not stated: the id prefix
    # is not a reliable contract key (Russia MNR has both RUSMNCRFC1X and RUSMNRCRFC1X).
    noun = "Contract Area" if claim_count == 1 else "Contract Areas"
    core = f"{name} — {claim_count} ISA {noun}, Map"
    if len(core) + len(TITLE_BRAND) <= TITLE_BUDGET:
        core += TITLE_BRAND
    return core


def contractor_description(name: str, claim_count: int, area: Optional[float],
                           resource_types: list[str], aliases: list[str]) -> str:
    plural = "s" if claim_count != 1 else ""
    resources = " and ".join(resource_types) if resource_types else "deep-sea minerals"
    core = f"{name}: {claim_count} ISA exploration contract area{plural} for {resources}"
    if area:
        core += f", {area:,.0f} km² in total"
    core += "."
    optional = [
        f" Also listed as {', '.join(aliases)}." if aliases else "",
        " Every concession on a map, with nearby vents and species records.",
    ]
    return _cut(_fit_tail(core, optional, DESCRIPTION_BUDGET), DESCRIPTION_BUDGET)


def sensor_labels(latest_sensors) -> list[str]:
    """Distinct measured-quantity labels from `onc_locations.latest_sensors`, in the
    order ONC delivered them. Empty when the column is NULL or not a mapping."""
    if isinstance(latest_sensors, (str, bytes)):   # asyncpg returns JSONB as str
        try:
            latest_sensors = json.loads(latest_sensors)
        except ValueError:
            return []
    if not isinstance(latest_sensors, dict):
        return []
    seen: list[str] = []
    for v in latest_sensors.values():
        label = v.get("label") if isinstance(v, dict) else None
        if label and label not in seen:
            seen.append(label)
    return seen


def onc_title(name: str, code: str) -> str:
    # Place name first, then what the page is (observatory + map + data). The station
    # code goes in only when the name does not already contain it.
    core = f"{name} — ONC Seafloor Observatory: Map & Data"
    if code and code.lower() not in name.lower() and len(core) + len(f" ({code})") <= 60:
        core = f"{name} ({code}) — ONC Seafloor Observatory: Map & Data"
    if len(core) + len(TITLE_BRAND) <= TITLE_BUDGET - 15:
        core += TITLE_BRAND
    return core


def onc_description(name: str, code: str, depth_m: Optional[float], basin: Optional[str],
                    sensors: list[str], n_conc: int) -> str:
    bits = [b for b in (f"{depth_m:,.0f} m deep" if depth_m else "", f"{basin}" if basin else "") if b]
    place = f", {', '.join(bits)}" if bits else ""
    core = f"{name} ({code}): Ocean Networks Canada seafloor observatory{place}."
    tail = " Map and data page."
    conc = (f" {n_conc} ISA concession{'s' if n_conc != 1 else ''} within 200 km."
            if n_conc else "")
    # measured quantities are the strongest "what is here" signal: keep as many as fit
    # whole next to the page-type promise, drop the concession count first.
    for k in range(min(len(sensors), 6), 0, -1):
        readings = f" Measures {', '.join(x.lower() for x in sensors[:k])}."
        if len(core + readings + tail) <= DESCRIPTION_BUDGET:
            return _fit_tail(core + readings + tail, [conc], DESCRIPTION_BUDGET)
    optional = [tail, conc]
    return _cut(_fit_tail(core, optional, DESCRIPTION_BUDGET), DESCRIPTION_BUDGET)
