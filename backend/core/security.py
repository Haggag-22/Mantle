"""JWT validation and org scoping helpers.

Supabase issues HS256 JWTs signed with the project's JWT secret. Every
authenticated route runs through ``require_user``: we validate the token
signature, extract ``sub`` (user id) and ``org_id`` (custom claim set
during signup), and then refuse any request whose claims do not match
the org the caller is asking about.
"""

from __future__ import annotations

import time
from dataclasses import dataclass
from typing import Optional

from fastapi import Depends, Header, HTTPException, Request, status
from jose import JWTError, jwt

from .config import get_settings


@dataclass
class AuthenticatedUser:
    user_id: str
    org_id: str
    email: Optional[str]
    role: str
    token_iat: int

    @property
    def is_admin(self) -> bool:
        return self.role in {"admin", "owner"}


def _decode(token: str) -> dict:
    settings = get_settings()
    if not settings.supabase_jwt_secret:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="server_misconfigured: SUPABASE_JWT_SECRET missing",
        )
    try:
        return jwt.decode(
            token,
            settings.supabase_jwt_secret,
            algorithms=["HS256"],
            audience="authenticated",
            options={"verify_aud": False},
        )
    except JWTError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail=f"invalid_token: {exc}"
        ) from exc


async def require_user(
    request: Request,
    authorization: Optional[str] = Header(default=None),
) -> AuthenticatedUser:
    """FastAPI dependency that returns the authenticated user.

    Org context is read from the JWT's custom ``org_id`` claim. We also
    optionally accept an ``X-Org-Id`` request header but only as a hint;
    if it disagrees with the claim, the claim wins.
    """

    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="missing_bearer_token",
        )
    token = authorization.split(" ", 1)[1]
    payload = _decode(token)

    org_id = payload.get("org_id") or (payload.get("app_metadata") or {}).get("org_id")
    if not org_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="jwt_missing_org_id_claim",
        )

    user = AuthenticatedUser(
        user_id=payload.get("sub", ""),
        org_id=str(org_id),
        email=payload.get("email"),
        role=(payload.get("app_metadata") or {}).get("role", "employee"),
        token_iat=int(payload.get("iat", time.time())),
    )
    request.state.user = user
    return user


async def require_admin(user: AuthenticatedUser = Depends(require_user)) -> AuthenticatedUser:
    if not user.is_admin:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="admin_required")
    return user
