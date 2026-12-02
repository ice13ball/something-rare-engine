# SPDX-License-Identifier: AGPL-3.0-or-later
"""Dependency for routes that only the BFF may call (map-only layers).

Allowed: a key record with is_internal, or the ABYSSAL_API_KEY env key (hmac
compare, so it also works when the DB-backed cache is down or the key row is not
internal). Everything else (no key, external key, revoked, expired, over quota)
answers 404 "Not Found", the body FastAPI gives an unknown route, so the route
does not reveal itself.
"""
from __future__ import annotations

import hmac
import os

from fastapi import HTTPException, Request, Security
from fastapi.security.api_key import APIKeyHeader

from .auth import AccessDecision, KeyRecord, resolve_and_check

_header = APIKeyHeader(name="X-API-Key", auto_error=False)


def internal_access_allowed(
    raw: str | None,
    decision: AccessDecision | None,
    record: KeyRecord | None,
    env_key: str | None,
) -> bool:
    """Pure rule, see module docstring."""
    if not raw:
        return False
    if env_key and hmac.compare_digest(raw.encode(), env_key.encode()):
        return True
    return bool(decision is not None and decision.allowed and record is not None and record.is_internal)


async def require_internal(request: Request, key: str | None = Security(_header)) -> None:
    decision, record = (None, None)
    if key:
        decision, record = await resolve_and_check(key)
    if not internal_access_allowed(key, decision, record, os.getenv("ABYSSAL_API_KEY")):
        raise HTTPException(status_code=404, detail="Not Found")
    request.state.api_key_id = record.id if record else None
    request.state.api_org_id = record.org_id if record else None
