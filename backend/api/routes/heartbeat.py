"""Heartbeat endpoint.

The extension's background service worker pings this every 30 minutes so
the dashboard can show "X agents online" without keeping a websocket
open.
"""

from __future__ import annotations

from datetime import datetime, timezone

from fastapi import APIRouter, Depends
from pydantic import BaseModel

from core.database import get_supabase
from core.security import AuthenticatedUser, require_user

router = APIRouter(prefix="/api/v1", tags=["heartbeat"])


class HeartbeatPayload(BaseModel):
    source: str
    timestamp: datetime


@router.post("/heartbeat")
async def heartbeat(payload: HeartbeatPayload, user: AuthenticatedUser = Depends(require_user)) -> dict:
    supabase = get_supabase()
    if supabase is None:
        return {"ok": True}
    supabase.table("users").update({"last_heartbeat": datetime.now(timezone.utc).isoformat()}).eq(
        "id", user.user_id
    ).execute()
    return {"ok": True}
