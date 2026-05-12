"""Shadow AI discovery routes.

The extension reports every visit to a known AI tool. This gives security
teams their first real inventory of AI usage across the organization.
Admins can mark each discovered tool as ``authorized``, ``under_review``,
or ``blocked``.
"""

from __future__ import annotations

from datetime import datetime, timezone
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Response, status
from pydantic import BaseModel, Field

from core.database import get_supabase
from core.security import AuthenticatedUser, require_admin, require_user

router = APIRouter(prefix="/api/v1/shadow-ai", tags=["shadow-ai"])


class ShadowAiVisit(BaseModel):
    org_id: str
    site_url: str = Field(..., max_length=512)
    site_name: Optional[str] = Field(default=None, max_length=128)
    vendor: Optional[str] = Field(default=None, max_length=128)
    timestamp: Optional[datetime] = None


class ShadowAiSite(BaseModel):
    id: str
    org_id: str
    user_id: Optional[str]
    site_url: str
    site_name: Optional[str]
    is_authorized: Optional[bool]
    visit_count: int
    first_seen: datetime
    last_seen: datetime


class ShadowAiUpdate(BaseModel):
    is_authorized: Optional[bool] = None


@router.post("", status_code=status.HTTP_204_NO_CONTENT, response_class=Response)
async def record_visit(visit: ShadowAiVisit, user: AuthenticatedUser = Depends(require_user)) -> Response:
    if visit.org_id != user.org_id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="org_mismatch")
    supabase = get_supabase()
    if supabase is None:
        return Response(status_code=status.HTTP_204_NO_CONTENT)

    now = (visit.timestamp or datetime.now(timezone.utc)).isoformat()
    existing = (
        supabase.table("shadow_ai_visits")
        .select("*")
        .eq("org_id", user.org_id)
        .eq("user_id", user.user_id)
        .eq("site_url", visit.site_url)
        .limit(1)
        .execute()
    )
    if existing.data:
        row = existing.data[0]
        supabase.table("shadow_ai_visits").update(
            {"last_seen": now, "visit_count": (row.get("visit_count") or 0) + 1}
        ).eq("id", row["id"]).execute()
    else:
        supabase.table("shadow_ai_visits").insert(
            {
                "org_id": user.org_id,
                "user_id": user.user_id,
                "site_url": visit.site_url,
                "site_name": visit.site_name,
                "vendor": visit.vendor,
                "is_authorized": None,
                "visit_count": 1,
                "first_seen": now,
                "last_seen": now,
            }
        ).execute()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("", response_model=List[ShadowAiSite])
async def list_sites(user: AuthenticatedUser = Depends(require_user)) -> List[ShadowAiSite]:
    supabase = get_supabase()
    if supabase is None:
        return []
    result = (
        supabase.table("shadow_ai_visits")
        .select("*")
        .eq("org_id", user.org_id)
        .order("last_seen", desc=True)
        .execute()
    )
    return [ShadowAiSite(**row) for row in (result.data or [])]


@router.patch("/{site_id}", response_model=ShadowAiSite)
async def update_site(
    site_id: str,
    patch: ShadowAiUpdate,
    admin: AuthenticatedUser = Depends(require_admin),
) -> ShadowAiSite:
    supabase = get_supabase()
    if supabase is None:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="database_unavailable")
    result = (
        supabase.table("shadow_ai_visits")
        .update(patch.model_dump(exclude_none=True))
        .eq("id", site_id)
        .eq("org_id", admin.org_id)
        .execute()
    )
    if not result.data:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="site_not_found")
    return ShadowAiSite(**result.data[0])
