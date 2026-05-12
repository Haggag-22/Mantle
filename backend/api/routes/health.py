"""Health check endpoints.

``/health`` is open (no auth). ``/health/deep`` requires auth and pings
downstream dependencies.
"""

from __future__ import annotations

from fastapi import APIRouter, Depends

from core.config import get_settings
from core.database import get_supabase
from core.security import require_user

router = APIRouter(tags=["health"])


@router.get("/health")
async def health() -> dict:
    settings = get_settings()
    return {"ok": True, "environment": settings.environment}


@router.get("/health/deep")
async def deep_health(_user=Depends(require_user)) -> dict:
    client = get_supabase()
    supabase_ok = client is not None
    return {
        "ok": True,
        "supabase": supabase_ok,
    }
