# SPDX-License-Identifier: AGPL-3.0-or-later
# Based on Abyssal Claims — © 2026 Michal Mazurowski — https://something-rare.com

"""BGC-Argo rules for the variables beside DOXY (stage 2a) — pure, no I/O.

One stored row per (profile, variable), read from the SAME GDAC <WMO>_Sprof.nc the oxygen loader opens. The level
rules are the oxygen ones, reused rather than copied (`argo_doxy_rules.build_profile`): pressure (PRES_ADJUSTED
where present, PRES_QC/PRES_ADJUSTED_QC 3/4 dropped, -5..7000 dbar), UNESCO 1983 depth, fill 99999 -> None, the
<= 150-level thinning and the window picks at the 8 display depths. "Good" = the variable's PARAMETER_DATA_MODE is
A or D AND <VAR>_ADJUSTED_QC in BGC_GOOD_QC {1, 2, 5, 8} (Argo User's Manual: 5 = value changed, e.g. the CHLA
non-photochemical-quenching correction near the surface; 8 = estimated); raw values are stored, never drawn.
Units are NOT written here: the loader stores the netCDF `units` attribute it read from each file.
⛔ Changing anything here that alters stored rows bumps BGC_RULES_VERSION (never the oxygen RULES_VERSION)."""
from __future__ import annotations

from datetime import datetime
from typing import NamedTuple

from ingestion.argo_doxy_rules import (INDEX_COLUMNS, IndexRow, _FILE_RE, build_profile, parse_gdac_time,
                                       profile_key)

SOURCE = "argo-bgc"                         # sync_log.source of the BGC pass (the oxygen import stays argo-doxy)
# Trimmed by the 2026-12-11 VPS sample (35 floats, 4,654 CHLA profiles): CDOM dropped, 0 of 3,952 profiles in mode
# A/D, so nothing would ever be drawn. Re-measure before adding a variable back.
VARIABLES = ("CHLA", "BBP700", "NITRATE", "PH_IN_SITU_TOTAL", "DOWNWELLING_PAR", "DOWN_IRRADIANCE490")
# Argo User's Manual: adjusted BGC flags 1, 2, 5 and 8 are good. Oxygen keeps {1, 2} (argo_doxy_rules.GOOD_ADJ_QC).
BGC_GOOD_QC = frozenset({1, 2, 5, 8})
# Bump on ANY change to how a Sprof profile becomes a stored BGC row. The BGC pass re-reads every float whose
# cursor row carries another version (spread over runs by the budget). Independent of the oxygen RULES_VERSION.
BGC_RULES_VERSION = 1

PROFILE_COLUMNS = (
    "profile_key", "variable", "dac", "platform_number", "cycle_number", "direction", "gdac_file",
    "gdac_date_update", "profile_time", "juld_qc", "year", "lat", "lon", "position_qc", "mode", "units",
    "pres_source", "n_levels_source", "n_good", "n_levels", "pres_dbar", "depth_m", "adj", "adj_qc", "raw",
    "raw_qc", "at_depth", "at_depth_m", "drawable", "rules_version")

# build_profile output key -> stored column (the oxygen rule names its value arrays doxy_*)
_RENAME = {"doxy_mode": "mode", "doxy_adj": "adj", "doxy_adj_qc": "adj_qc", "doxy_raw": "raw",
           "doxy_raw_qc": "raw_qc"}


class FloatPlan(NamedTuple):
    """One float the BGC pass must (re)read: every index row listing at least one of VARIABLES."""
    dac: str
    wmo: str
    rows: dict                              # (cycle, descending) -> IndexRow
    index_update: datetime                  # newest date_update among those rows


def parse_bgc_index_line(line: str) -> "tuple[IndexRow, tuple[str, ...]] | None":
    """(IndexRow, the VARIABLES the line lists) or None (no BGC variable of ours, or a line we cannot trust —
    the oxygen loader already counts malformed lines; a BGC-only line we cannot parse is simply not planned)."""
    parts = line.rstrip("\r\n").split(",")
    if len(parts) != len(INDEX_COLUMNS):
        return None
    params = parts[7].split()
    present = tuple(v for v in VARIABLES if v in params)
    if not present:
        return None
    m = _FILE_RE.match(parts[0])
    upd = parse_gdac_time(parts[9])
    if not m or m.group(2) != m.group(4) or upd is None:
        return None
    dac, wmo, cycle, desc = m.group(1), m.group(2), int(m.group(5)), m.group(6) == "D"
    # IndexRow.doxy_mode is unused by build_profile's BGC path (the mode comes from the Sprof itself)
    return IndexRow(profile_key(dac, wmo, cycle, desc), dac, wmo, cycle, desc, parts[0], upd, " "), present


def plan_bgc_floats(lines, done: dict) -> list[FloatPlan]:
    """Floats to read, oldest-never-read first. `done` maps (dac, wmo) -> (rules_version, sprof_date_update) from
    the cursor table. A float is due when it was never read, was read under another BGC_RULES_VERSION, or the
    index lists a BGC line newer than the Sprof stamp we stored (a Sprof lagging its index is retried)."""
    floats: dict[tuple[str, str], dict] = {}
    newest: dict[tuple[str, str], datetime] = {}
    for line in lines:
        got = parse_bgc_index_line(line)
        if got is None:
            continue
        row = got[0]
        fk = (row.dac, row.wmo)
        floats.setdefault(fk, {})[(row.cycle, row.descending)] = row
        if fk not in newest or row.date_update > newest[fk]:
            newest[fk] = row.date_update
    due = []
    for fk, rows in floats.items():
        ver, stamp = done.get(fk, (None, None))
        if ver == BGC_RULES_VERSION and stamp is not None and stamp >= newest[fk]:
            continue
        due.append((fk not in done, FloatPlan(fk[0], fk[1], rows, newest[fk])))
    # never-read floats first, then the rest; inside each group a stable order (dac, wmo) so reruns resume
    due.sort(key=lambda t: (not t[0], t[1].dac, t[1].wmo))
    return [p for _, p in due]


def build_bgc_rows(raw: dict, row: IndexRow, sprof_update: datetime | None, units: dict) -> list[dict]:
    """Stored rows (keys = PROFILE_COLUMNS) for every VARIABLES entry the Sprof profile carries a value of."""
    out = []
    for var, vals in raw["vars"].items():
        one = {k: raw[k] for k in ("juld", "juld_qc", "lat", "lon", "position_qc", "pres", "pres_adj", "pres_qc",
                                   "pres_adj_qc")}
        one.update(doxy_mode=vals["mode"], doxy=vals["raw"], doxy_qc=vals["raw_qc"], doxy_adj=vals["adj"],
                   doxy_adj_qc=vals["adj_qc"])
        built = build_profile(one, row, sprof_update, good_qc=BGC_GOOD_QC)
        if built is None:
            continue
        rec = {_RENAME.get(k, k): v for k, v in built.items() if k != "argo_profile_id"}
        rec.update(variable=var, units=units.get(var), rules_version=BGC_RULES_VERSION)
        out.append(rec)
    return out
