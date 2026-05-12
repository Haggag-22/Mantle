"""Policy CRUD routes.

Only org admins can mutate policies. Every change emits an audit log
entry (see ``audit.py``).
"""

from __future__ import annotations

from datetime import datetime, timezone
from typing import List

from fastapi import APIRouter, Depends, HTTPException, Response, status

from core.database import get_supabase
from core.security import AuthenticatedUser, require_admin, require_user
from models.policy import DetectionPolicy, PolicyUpdate

router = APIRouter(prefix="/api/v1/policies", tags=["policies"])


@router.get("", response_model=List[DetectionPolicy])
async def list_policies(user: AuthenticatedUser = Depends(require_user)) -> List[DetectionPolicy]:
    supabase = get_supabase()
    if supabase is None:
        return []
    result = supabase.table("detection_policies").select("*").eq("org_id", user.org_id).execute()
    return [DetectionPolicy(**row) for row in (result.data or [])]


@router.post("", response_model=DetectionPolicy, status_code=status.HTTP_201_CREATED)
async def create_policy(
    policy: DetectionPolicy, admin: AuthenticatedUser = Depends(require_admin)
) -> DetectionPolicy:
    if policy.org_id != admin.org_id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="org_mismatch")
    supabase = get_supabase()
    if supabase is None:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="database_unavailable")
    row = policy.model_dump(exclude={"id", "created_at", "updated_at"})
    row["created_at"] = datetime.now(timezone.utc).isoformat()
    row["updated_at"] = row["created_at"]
    inserted = supabase.table("detection_policies").insert(row).execute()
    return DetectionPolicy(**inserted.data[0])


@router.patch("/{policy_id}", response_model=DetectionPolicy)
async def update_policy(
    policy_id: str,
    patch: PolicyUpdate,
    admin: AuthenticatedUser = Depends(require_admin),
) -> DetectionPolicy:
    supabase = get_supabase()
    if supabase is None:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="database_unavailable")
    updates = {k: v for k, v in patch.model_dump(exclude_none=True).items()}
    if not updates:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="empty_update")
    updates["updated_at"] = datetime.now(timezone.utc).isoformat()
    result = (
        supabase.table("detection_policies")
        .update(updates)
        .eq("id", policy_id)
        .eq("org_id", admin.org_id)
        .execute()
    )
    if not result.data:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="policy_not_found")
    return DetectionPolicy(**result.data[0])


@router.delete("/{policy_id}", status_code=status.HTTP_204_NO_CONTENT, response_class=Response)
async def delete_policy(policy_id: str, admin: AuthenticatedUser = Depends(require_admin)) -> Response:
    supabase = get_supabase()
    if supabase is None:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="database_unavailable")
    supabase.table("detection_policies").delete().eq("id", policy_id).eq(
        "org_id", admin.org_id
    ).execute()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
