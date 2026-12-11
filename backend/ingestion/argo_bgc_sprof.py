# SPDX-License-Identifier: AGPL-3.0-or-later
# Based on Abyssal Claims — © 2026 Michal Mazurowski — https://something-rare.com

"""Read the BGC variables (argo_bgc_rules.VARIABLES) of one GDAC <WMO>_Sprof.nc, one profile at a time.

Unlike the oxygen reader this one does not require DOXY: a float may carry CHLA or NITRATE without oxygen. A profile
is yielded only when its STATION_PARAMETERS lists at least one of our variables, and only those variables are read.
Each variable's `units` attribute is read from the file (`<VAR>_ADJUSTED`'s, else `<VAR>`'s) and returned per file;
a unit is never supplied from memory. ⛔ Never imported by the API process."""
from __future__ import annotations

import contextlib
import pathlib
from collections.abc import Container, Iterator
from datetime import datetime

import netCDF4

from ingestion.argo_bgc_rules import VARIABLES
from ingestion.argo_doxy_rules import FILL, parse_gdac_time
from ingestion.argo_doxy_sprof import SprofSchemaError, _chars

REQUIRED_VARS = ("CYCLE_NUMBER", "DIRECTION", "JULD", "JULD_QC", "LATITUDE", "LONGITUDE", "POSITION_QC",
                 "STATION_PARAMETERS", "PARAMETER_DATA_MODE", "PRES")


def _units(ds, var: str) -> str | None:
    for name in (f"{var}_ADJUSTED", var):
        if name in ds.variables:
            u = getattr(ds[name], "units", None)
            if isinstance(u, str) and u.strip():
                return u.strip()
    return None


def _fill(ds, name: str) -> float | None:
    v = getattr(ds[name], "_FillValue", None) if name in ds.variables else None
    return None if v is None else float(v)


@contextlib.contextmanager
def open_bgc_sprof(path: "str | pathlib.Path", want: "Container[tuple[int, bool]] | None" = None):
    """Context manager -> (DATE_UPDATE or None, {var: units}, iterator of raw profile dicts).

    Each raw dict carries the profile's position/time/pressure fields (the oxygen reader's names) plus
    `vars` = {VAR: {mode, raw, raw_qc, adj, adj_qc}} for the VARIABLES the profile lists. A variable whose value
    array uses a fill other than 99999 raises SprofSchemaError (the rules' fill test would keep it as a value)."""
    with netCDF4.Dataset(str(path)) as ds:
        ds.set_auto_mask(False)
        missing = [v for v in REQUIRED_VARS if v not in ds.variables]
        if missing:
            raise SprofSchemaError(f"missing variables {missing}")
        here = [v for v in VARIABLES if v in ds.variables and f"{v}_QC" in ds.variables]
        for v in here:
            for name in (v, f"{v}_ADJUSTED"):
                f = _fill(ds, name)
                if f is not None and f != FILL:
                    raise SprofSchemaError(f"{name} _FillValue {f} is not {FILL}")
        upd = parse_gdac_time(_chars(ds["DATE_UPDATE"][:])) if "DATE_UPDATE" in ds.variables else None
        yield upd, {v: _units(ds, v) for v in here}, _profiles(ds, want, here)


def _profiles(ds, want, here: list[str]) -> Iterator[dict]:
    n = len(ds.dimensions["N_PROF"])
    cyc = ds["CYCLE_NUMBER"][:]
    dirn = _chars(ds["DIRECTION"][:])
    jq, pq = _chars(ds["JULD_QC"][:]), _chars(ds["POSITION_QC"][:])
    juld, lat, lon = ds["JULD"][:], ds["LATITUDE"][:], ds["LONGITUDE"][:]
    sp, pdm = ds["STATION_PARAMETERS"][:], ds["PARAMETER_DATA_MODE"][:]
    has_padj = "PRES_ADJUSTED" in ds.variables
    has_pq, has_paq = "PRES_QC" in ds.variables, "PRES_ADJUSTED_QC" in ds.variables
    adj_ok = {v: f"{v}_ADJUSTED" in ds.variables and f"{v}_ADJUSTED_QC" in ds.variables for v in here}
    for i in range(n):
        if want is not None and (int(cyc[i]), dirn[i] == "D") not in want:
            continue
        names = [_chars(x).strip() for x in sp[i]]
        listed = [v for v in here if v in names]
        if not listed:
            continue
        modes = _chars(pdm[i])
        pres = ds["PRES"][i].tolist()
        nlev = len(pres)
        vars_ = {}
        for v in listed:
            k = names.index(v)
            vars_[v] = {
                "mode": modes[k] if k < len(modes) else " ",
                "raw": ds[v][i].tolist(), "raw_qc": _chars(ds[f"{v}_QC"][i]),
                "adj": ds[f"{v}_ADJUSTED"][i].tolist() if adj_ok[v] else [FILL] * nlev,
                "adj_qc": _chars(ds[f"{v}_ADJUSTED_QC"][i]) if adj_ok[v] else " " * nlev,
            }
        yield {
            "cycle": int(cyc[i]), "descending": dirn[i] == "D",
            "juld": float(juld[i]), "juld_qc": jq[i], "lat": float(lat[i]), "lon": float(lon[i]),
            "position_qc": pq[i], "pres": pres,
            "pres_adj": ds["PRES_ADJUSTED"][i].tolist() if has_padj else [FILL] * nlev,
            "pres_qc": _chars(ds["PRES_QC"][i]) if has_pq else " " * nlev,
            "pres_adj_qc": _chars(ds["PRES_ADJUSTED_QC"][i]) if has_paq else " " * nlev,
            "vars": vars_,
        }


def read_bgc_sprof(path: "str | pathlib.Path") -> tuple[datetime | None, dict, list[dict]]:
    """The whole float as a list (measurement, small callers). The loader uses open_bgc_sprof."""
    with open_bgc_sprof(path) as (upd, units, profiles):
        return upd, units, list(profiles)
