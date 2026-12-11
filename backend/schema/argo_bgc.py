# SPDX-License-Identifier: AGPL-3.0-or-later
# Based on Abyssal Claims — © 2026 Michal Mazurowski — https://something-rare.com

"""Re-export: the BGC-Argo (non-oxygen) DDL lives in ingestion/argo_bgc_ddl.py (a leaf module, so the worker does not
import the API stack through schema/__init__). ensure_schema() calls ensure_argo_bgc and ensure_argo_bgc_tiles from here."""
from ingestion.argo_bgc_ddl import ensure_argo_bgc  # noqa: F401
from ingestion.argo_bgc_tile_ddl import ensure_argo_bgc_tiles  # noqa: F401
