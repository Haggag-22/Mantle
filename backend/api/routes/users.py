"""User and organization management routes.

Authenticated users can read their own record. Admins can list every
user in their org. New users join via Supabase Auth signup, then this
endpoint promotes them into the ``users`` table with an ``org_id``.
"""

from __future__ import annotations

from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel

from core.database import get_supabase
from core.security import AuthenticatedUser, require_admin, require_user

router = APIRouter(prefix="/api/v1/users", tags=["users"])


class UserOut(BaseModel):
    id: str
    org_id: str
    email: str
    role: str = "employee"
    display_name: Optional[str] = None
    department: Optional[str] = None
    is_active: bool = True


class UserUpdate(BaseModel):
    role: Optional[str] = None
    display_name: Optional[str] = None
    department: Optional[str] = None
    is_active: Optional[bool] = None


@router.get("/me", response_model=UserOut)
async def me(user: AuthenticatedUser = Depends(require_user)) -> UserOut:
    supabase = get_supabase()
    if supabase is None:
        return UserOut(id=user.user_id, org_id=user.org_id, email=user.email or "", role=user.role)
    result = supabase.table("users").select("*").eq("id", user.user_id).limit(1).execute()
    if not result.data:
        return UserOut(id=user.user_id, org_id=user.org_id, email=user.email or "", role=user.role)
    return UserOut(**result.data[0])


@router.get("", response_model=List[UserOut])
async def list_users(admin: AuthenticatedUser = Depends(require_admin)) -> List[UserOut]:
    supabase = get_supabase()
    if supabase is None:
        return []
    result = supabase.table("users").select("*").eq("org_id", admin.org_id).execute()
    return [UserOut(**row) for row in (result.data or [])]


@router.patch("/{user_id}", response_model=UserOut)
async def update_user(
    user_id: str,
    patch: UserUpdate,
    admin: AuthenticatedUser = Depends(require_admin),
) -> UserOut:
    supabase = get_supabase()
    if supabase is None:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="database_unavailable")
    updates = {k: v for k, v in patch.model_dump(exclude_none=True).items()}
    if not updates:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="empty_update")
    result = (
        supabase.table("users").update(updates).eq("id", user_id).eq("org_id", admin.org_id).execute()
    )
    if not result.data:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="user_not_found")
    return UserOut(**result.data[0])
