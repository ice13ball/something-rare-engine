# SPDX-License-Identifier: AGPL-3.0-or-later
# Based on Abyssal Claims — © 2026 Michal Mazurowski — https://something-rare.com

"""SIOS Core Data from the SIOS dataset catalogue (CSW, ISO 19139).

Replaces the REST feed sios-svalbard.org/rest/stations/data.json, removed by the
provider about 2026-11-24. MET Norway confirmed on 2026-12-15 that
sios.csw.met.no stays at this address. Scope (Michal, 2026-12-15): core data only.

Each ISO record is turned into a row with the OLD feed's keys, so the rules in
`sios_ingest.parse_record` (in situ, open, a Svalbard point) stay in one place.

Three things the catalogue gets wrong or leaves out:
- The 25 Hornsund records of IG PAS (`IG_PAS_SIOS_SCD_*`) lost their SIOSCD tag
  in the provider's September 2026 reload, so they need a query of their own.
- MET Norway's stations say `conditionsUnknown` for access although the data are
  CC BY (MET Norway by e-mail, 2026-12-15). Only MET gets this exception.
- `activity_type`, and for IG PAS also the platform name and link, are not in the
  output. Both queries below were checked on 2026-12-15 to be land-based
  stations; the caller keeps the platform values it already has.
"""
from __future__ import annotations

import re
import xml.etree.ElementTree as ET
from urllib.parse import urlsplit

CSW_URL = "https://sios.csw.met.no/csw"
PAGE_SIZE = 10  # hard cap on the server, larger values are ignored

# name -> CQL. Both must return everything they announce, or the sync stops.
QUERIES: dict[str, str] = {
    "core-data": "csw:AnyText LIKE '%SIOSCD%' AND apiso:ParentIdentifier IS NULL",
    "ig-pas-hornsund": "csw:AnyText LIKE '%IG_PAS_SIOS_SCD%'",
}

_ACTIVITY = "In Situ Land-based station"
_IG_PAS_PREFIX = "IG_PAS_SIOS_SCD_"
_MET = "Norwegian Meteorological Institute"
# No NC or ND licence, and no record without a stated licence.
_OPEN_LICENCES = {"CC0-1.0", "CC-BY-4.0", "CC-BY-SA-4.0"}

# The sync itself downloads from the OPeNDAP link, so only the data owners' hosts.
_OPENDAP_HOSTS = {"hyrax.igf.edu.pl", "thredds.met.no"}

_GMD = "{http://www.isotc211.org/2005/gmd}"
_CSW = "{http://www.opengis.net/cat/csw/2.0.2}"
_HREF = "{http://www.w3.org/1999/xlink}href"


def request_params(cql: str, start: int) -> dict[str, str]:
    return {
        "service": "CSW", "version": "2.0.2", "request": "GetRecords",
        "typeNames": "gmd:MD_Metadata", "ElementSetName": "full",
        "outputSchema": "http://www.isotc211.org/2005/gmd",
        "resultType": "results", "maxRecords": str(PAGE_SIZE),
        "startPosition": str(start), "sortby": "apiso:Identifier:A",
        "constraintLanguage": "CQL_TEXT", "constraint_language_version": "1.1.0",
        "constraint": cql,
    }


def parse_page(xml: bytes) -> tuple[int, list[ET.Element]]:
    """(total matches announced by the server, records on this page)."""
    root = ET.fromstring(xml)
    results = root.find(f"{_CSW}SearchResults")
    if results is None:  # an ows:ExceptionReport also arrives with HTTP 200
        raise ValueError("no SearchResults in the CSW answer")
    return int(results.attrib["numberOfRecordsMatched"]), results.findall(f"{_GMD}MD_Metadata")


def _web_url(url: str | None) -> str | None:
    """The link if it is plain http(s), else None: it ends up in an href."""
    try:
        parts = urlsplit(url or "")
        ok = parts.scheme in ("http", "https") and parts.hostname and "@" not in parts.netloc
    except ValueError:
        return None
    return url if ok else None


def _href(el: ET.Element) -> str | None:
    return next((u for e in el.iter() if (u := _web_url(e.get(_HREF)))), None)


def _opendap_url(url: str) -> bool:
    parts = urlsplit(url)
    return (parts.scheme == "https" and parts.netloc in _OPENDAP_HOSTS
            and not parts.query and not parts.fragment)


def _text(el: ET.Element | None) -> str | None:
    if el is None:
        return None
    return re.sub(r"\s+", " ", "".join(el.itertext())).strip() or None


def _first(el: ET.Element, *path: str) -> str | None:
    return _text(el.find(".//" + "/".join(_GMD + p for p in path)))


def record_id(rec: ET.Element) -> str:
    return _first(rec, "fileIdentifier") or ""


def _constraint(rec: ET.Element, kind: str) -> tuple[str | None, str | None]:
    """(text, link) of the legal constraint that carries `kind`."""
    for legal in rec.iter(f"{_GMD}MD_LegalConstraints"):
        if legal.find(f"{_GMD}{kind}") is None:
            continue
        other = legal.find(f"{_GMD}otherConstraints")
        if other is not None:
            return _text(other), _href(other)
    return None, None


def _keywords(rec: ET.Element, kind: str) -> list[tuple[str, str | None]]:
    out: list[tuple[str, str | None]] = []
    for block in rec.iter(f"{_GMD}MD_Keywords"):
        code = block.find(f"{_GMD}type/{_GMD}MD_KeywordTypeCode")
        if code is None or code.get("codeListValue") != kind:
            continue
        for kw in block.findall(f"{_GMD}keyword"):
            text = _text(kw)
            if text:
                out.append((text, _href(kw)))
    return out


def _investigator(rec: ET.Element) -> str | None:
    for party in rec.iter(f"{_GMD}CI_ResponsibleParty"):
        code = party.find(f"{_GMD}role/{_GMD}CI_RoleCode")
        if code is not None and code.get("codeListValue") == "principalInvestigator":
            return _text(party.find(f"{_GMD}individualName"))
    return None


def _links(rec: ET.Element) -> dict[str, str]:
    out: dict[str, str] = {}
    for res in rec.iterfind(f".//{_GMD}transferOptions//{_GMD}CI_OnlineResource"):
        url = _web_url(_text(res.find(f"{_GMD}linkage/{_GMD}URL")))
        proto = (_text(res.find(f"{_GMD}protocol")) or "").upper()
        name = (_text(res.find(f"{_GMD}name")) or "").lower()
        if not url:
            continue
        if "OPENDAP" in proto:
            if not _opendap_url(url):
                continue
            key = "data_access_url_opendap"
        elif "WMS" in proto:
            key = "data_access_url_ogc_wms"
        elif "DOWNLOAD" in proto:
            key = "data_access_url_http"
        elif "landing page" in name:
            key = "related_url_landing_page"
        else:
            continue
        out.setdefault(key, url)
    return out


def _time(rec: ET.Element, tag: str) -> str | None:
    # The gml namespace differs between records, so match on the local name.
    return next((_text(e) for e in rec.iter() if e.tag.endswith("}" + tag)), None)


def to_row(rec: ET.Element) -> dict | None:
    """ISO record -> row with the old feed's keys, or None when it is not
    openly licensed SIOS core data."""
    ident = _first(rec, "fileIdentifier")
    if not ident:
        return None
    projects = {text for text, _ in _keywords(rec, "project")}
    if not (ident.startswith(_IG_PAS_PREFIX) or "SIOS Core Data" in projects):
        return None  # AnyText also hits records that only contain the letters
    licence, licence_url = _constraint(rec, "useConstraints")
    if licence not in _OPEN_LICENCES:
        return None

    institution = _first(rec, "distributorContact", "CI_ResponsibleParty", "organisationName")
    access, _ = _constraint(rec, "accessConstraints")
    is_open = access == "Open data" or (
        access == "conditionsUnknown" and (institution or "").startswith(_MET))

    platform, platform_url = next(iter(_keywords(rec, "platform")), (None, None))
    # "Weather station BJØRNØYA (SN99710)" -> "BJØRNØYA". The title comes first
    # because the platform keyword ("WIGOS Station: BJORNOYA (0-...)") is ASCII.
    m = re.match(r"Weather station (.+?) \(SN\d+\)$", _first(rec, "title") or "")
    if m:
        platform = m.group(1)

    science = [t for t, _ in _keywords(rec, "theme") if t.startswith("EARTH SCIENCE")]
    return {
        "metadata_identifier": ident,
        "title": _first(rec, "title"),
        "abstract": _first(rec, "abstract"),
        "collection": "SIOSCD",
        "activity_type": _ACTIVITY,
        "access_constraint": "Open" if is_open else access,
        "iso_topic_category": _first(rec, "MD_TopicCategoryCode"),
        "keywords_keyword": ",".join(dict.fromkeys(science)),
        "platform_short_name": platform,
        "platform_long_name": platform,
        "platform_resource": platform_url,
        "data_center_long_name": institution,
        "personnel_investigator_name": _investigator(rec),
        "temporal_extent_start_date": _time(rec, "beginPosition"),
        "temporal_extent_end_date": _time(rec, "endPosition"),
        "use_constraint_identifier": licence,
        "use_constraint_resource": licence_url,
        "geographic_extent_rectangle_north": _first(rec, "northBoundLatitude"),
        "geographic_extent_rectangle_south": _first(rec, "southBoundLatitude"),
        "geographic_extent_rectangle_west": _first(rec, "westBoundLongitude"),
        "geographic_extent_rectangle_east": _first(rec, "eastBoundLongitude"),
        **_links(rec),
    }


# What the catalogue does not publish for every record, and the chart, which is
# fetched from the data owner's own server and can be unreachable for weeks.
_KEEP_IF_MISSING = ("platform_short", "platform_long", "platform_url")
_SERIES = ("series", "series_var", "series_units", "series_long_name")


def keep_known_values(rec: dict, old: dict | None) -> None:
    """Fill gaps in a fresh record from the row we already serve."""
    if not old:
        return
    for key in _KEEP_IF_MISSING:
        if not rec.get(key):
            rec[key] = old[key]
    rec["collections"] = sorted(set(rec["collections"]) | set(old["collections"] or []))
    if not rec.get("series"):
        for key in _SERIES:
            rec[key] = old[key]
