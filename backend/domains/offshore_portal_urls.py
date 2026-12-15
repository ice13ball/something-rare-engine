# SPDX-License-Identifier: AGPL-3.0-or-later
# Based on Abyssal Claims — © 2026 Michal Mazurowski — https://something-rare.com

"""Per-record source links that come from a third-party feed.

Such a value ends up in an href in the detail panel, so it is accepted only when
it points at the expected register; anything else (another host, another scheme
such as javascript:) falls back to the register's home page.
"""
from __future__ import annotations

NEATS_PREFIX = "https://public.neats.nopta.gov.au/"


def neats_link(raw) -> str:
    """NOPTA title page in the NEATS public register, or the register's home page."""
    if isinstance(raw, str) and raw.startswith(NEATS_PREFIX):
        return raw
    return NEATS_PREFIX
