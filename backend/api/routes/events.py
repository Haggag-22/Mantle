"""Events feed for the dashboard.

Returns paginated, filterable alert events for the caller's org. The
dashboard subscribes to ``alert_events`` over Supabase Realtime for the
live stream; this endpoint is used for historical scrolls and exports.
"""

from __future__ import annotations

from datetime import datetime
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel

from core.database import get_supabase
from core.security import AuthenticatedUser, require_user

router = APIRouter(prefix="/api/v1", tags=["events"])


class EventListResponse(BaseModel):
    items: List[dict]
    total: int
    limit: int
    offset: int


@router.get("/events", response_model=EventListResponse)
async def list_events(
    user: AuthenticatedUser = Depends(require_user),
    limit: int = Query(50, ge=1, le=500),
    offset: int = Query(0, ge=0),
    severity: Optional[str] = None,
    ai_tool: Optional[str] = None,
    action: Optional[str] = None,
    user_id: Optional[str] = None,
    date_from: Optional[datetime] = None,
    date_to: Optional[datetime] = None,
) -> EventListResponse:
    supabase = get_supabase()
    if supabase is None:
        return EventListResponse(items=[], total=0, limit=limit, offset=offset)

    query = (
        supabase.table("alert_events")
        .select("*", count="exact")
        .eq("org_id", user.org_id)
        .order("event_timestamp", desc=True)
    )

    if severity:
        query = query.eq("severity", severity)
    if ai_tool:
        query = query.eq("ai_tool", ai_tool)
    if action:
        query = query.eq("action_taken", action)
    if user_id:
        query = query.eq("user_id", user_id)
    if date_from:
        query = query.gte("event_timestamp", date_from.isoformat())
    if date_to:
        query = query.lte("event_timestamp", date_to.isoformat())

    result = query.range(offset, offset + limit - 1).execute()
    return EventListResponse(
        items=result.data or [],
        total=result.count or 0,
        limit=limit,
        offset=offset,
    )


@router.get("/events/{event_id}")
async def get_event(event_id: str, user: AuthenticatedUser = Depends(require_user)) -> dict:
    supabase = get_supabase()
    if supabase is None:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="database_unavailable")
    result = (
        supabase.table("alert_events")
        .select("*")
        .eq("org_id", user.org_id)
        .eq("id", event_id)
        .limit(1)
        .execute()
    )
    if not result.data:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="event_not_found")
    return result.data[0]
