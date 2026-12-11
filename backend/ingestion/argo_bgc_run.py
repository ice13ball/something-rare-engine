# SPDX-License-Identifier: AGPL-3.0-or-later
# Based on Abyssal Claims — © 2026 Michal Mazurowski — https://something-rare.com

"""Glue between the oxygen import and the BGC import (stage 2a). Two entry points, both under lock 4242001:

- `sync_with_bgc()`  the argo-doxy worker's default sync: the oxygen import with the BGC hook active (BGC rows are
  read from the Sprofs oxygen downloads anyway), then the BGC pass for the floats still due, inside the SAME run
  budget (counted from the start of the oxygen import). Returns the oxygen outcome dict unchanged, plus `bgc`.
- `backfill()`       the operator command (argo_bgc_backfill.py): the BGC pass alone, for the first fill.
⛔ The BGC pass never changes the oxygen outcome, the oxygen rows or the oxygen RULES_VERSION."""
from __future__ import annotations

import time

from ingestion import argo_bgc, argo_doxy
from ingestion.argo_doxy_rules import FAILED_OUTCOMES
from sync_log import log_sync_skipped


async def _bgc_pass(run: argo_bgc.BgcRun, budget_s: float, fetch_index=None) -> dict:
    return await argo_bgc.run_pass(run, fetch_sprof=argo_doxy.fetch_sprof, scratch=argo_doxy.SCRATCH_DIR,
                                   budget_s=budget_s, disk_used=argo_doxy._disk_used_fraction,
                                   disk_stop=argo_doxy.DISK_STOP, is_network_failure=argo_doxy.is_network_failure,
                                   fetch_index=fetch_index)


async def sync_with_bgc(*, budget_s: float = argo_doxy.RUN_BUDGET_S, clock=time.monotonic) -> dict:
    run = argo_bgc.BgcRun(clock)
    with argo_bgc.active(run):
        out = await argo_doxy.sync_argo_doxy(fetch_index=run.caching_fetch_index(argo_doxy.fetch_index),
                                             budget_s=budget_s, clock=clock)
    if out.get("outcome") in FAILED_OUTCOMES or out.get("outcome") == "index failed":
        try:
            await log_sync_skipped(argo_bgc.SOURCE, f"oxygen import {out.get('outcome')}: BGC pass not run")
        except Exception:
            pass
        out["bgc"] = {"outcome": "skipped", **run.stats}
        return out
    argo_doxy._clear_scratch()                           # sync_argo_doxy already cleared it; the pass reuses it
    try:
        out["bgc"] = await _bgc_pass(run, budget_s)
    finally:
        argo_doxy._clear_scratch()
    return out


async def backfill(*, budget_s: float = argo_doxy.RUN_BUDGET_S) -> dict:
    """The BGC pass alone (no oxygen work). The caller holds lock 4242001."""
    run = argo_bgc.BgcRun()
    argo_doxy._clear_scratch()
    try:
        return await _bgc_pass(run, budget_s, fetch_index=argo_doxy.fetch_index)
    finally:
        argo_doxy._clear_scratch()
