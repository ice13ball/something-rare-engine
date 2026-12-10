"""Argo BGC sensor values for one profile, read from `argo_profile_values` on a click.

The sync (`domains.sensors.extract_argo_long_form`) stores every ArgoVis parameter in long form at two
levels only: `surface` = the shallowest level at or above 50 dbar, `deep` = the deepest level with a valid
pressure. This module serves the biogeochemical ones the panel does not already show (temperature,
salinity, oxygen and pH come from `argo_profiles`).

⛔ Units are copied from ArgoVis `data_info`, verified per parameter on a real profile (see BGC_UNITS).
A parameter whose unit was not read from the source does not belong in the whitelist.
⛔ These values are NOT part of `/v1/map/argo`: the map document must not grow; the panel fetches them
by id after a float is clicked.
"""
from __future__ import annotations

import json
import logging
import math
import re

from fastapi import APIRouter, Depends, HTTPException, Response

import db
from auth import get_api_key

log = logging.getLogger(__name__)
router = APIRouter()

# ArgoVis profile id: WMO platform number, underscore, cycle number, optional D (descending profile).
PROFILE_ID_RE = re.compile(r"^[0-9]{5,8}_[0-9]{3,4}D?$")

# param -> unit, exactly as ArgoVis `data_info` names it. Display order = insertion order.
# Verified 2026-12-10 on profile 6903825_295 (base set); optional ones on the profile named beside them.
BGC_UNITS: dict[str, str] = {
    "chla": "mg/m3",
    "nitrate": "micromole/kg",
    "bbp470": "m-1",  # 7900918_014
    "bbp532": "m-1",  # 7901001_075
    "bbp700": "m-1",
    "turbidity": "ntu",  # 6902931_030
    "cp660": "m-1",  # 7901124_197
    "bisulfide": "micromole/kg",  # 7901124_002
    "cdom": "ppb",
    "downwelling_par": "microMoleQuanta/m^2/sec",
    "down_irradiance380": "W/m^2/nm",
    "down_irradiance412": "W/m^2/nm",
    "down_irradiance443": "W/m^2/nm",  # 7902387_070
    "down_irradiance490": "W/m^2/nm",
    "down_irradiance555": "W/m^2/nm",  # 7902387_070
    "down_irradiance665": "W/m^2/nm",  # 4902437_289
    "down_irradiance670": "W/m^2/nm",  # 6903570_196
    "up_radiance412": "W/m^2/nm/sr",  # 5905397_096
    "up_radiance443": "W/m^2/nm/sr",  # 5905397_096
    "up_radiance490": "W/m^2/nm/sr",  # 5905397_096
    "up_radiance555": "W/m^2/nm/sr",  # 5905397_096
}
_PARAMS = list(BGC_UNITS)
LEVELS_NOTE = "surface and deepest level only"
_RETRY_AFTER = {"Retry-After": "60"}


def _num(v):
    """NaN / inf -> None: a missing sample is null, never a number."""
    if v is None:
        return None
    f = float(v)
    return f if math.isfinite(f) else None


def build_payload(profile_id: str, rows) -> dict:
    order = {p: i for i, p in enumerate(_PARAMS)}
    values = [
        {"param": r["param"], "level": r["level"], "value": _num(r["value"]),
         "qc": r["qc"], "unit": BGC_UNITS[r["param"]]}
        for r in rows if r["param"] in BGC_UNITS
    ]
    values.sort(key=lambda v: (order[v["param"]], 0 if v["level"] == "surface" else 1))
    return {"profile_id": profile_id, "levels_note": LEVELS_NOTE, "values": values}


@router.get("/v1/argo/profile/{profile_id}/bgc", dependencies=[Depends(get_api_key)])
async def argo_profile_bgc(profile_id: str):
    """BGC values (surface + deepest level) for one Argo profile. A float without BGC sensors is normal:
    200 with an empty list. A malformed id is 404."""
    if not PROFILE_ID_RE.match(profile_id):
        raise HTTPException(404, "profile not found")
    try:
        async with db.pool.acquire() as conn:
            rows = await conn.fetch(
                "SELECT level, param, value, qc FROM argo_profile_values"
                " WHERE profile_id = $1 AND param = ANY($2::text[])",
                profile_id, _PARAMS,
            )
        body = json.dumps(build_payload(profile_id, rows), allow_nan=False)
    except Exception:
        log.exception("argo bgc values %s", profile_id)
        raise HTTPException(503, "Argo BGC values temporarily unavailable", headers=_RETRY_AFTER)
    return Response(content=body, media_type="application/json",
                    headers={"Cache-Control": "public, max-age=3600"})
