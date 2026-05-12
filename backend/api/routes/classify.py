"""Tier 3 server-side classification endpoint.

Receives ambiguous content from the extension and returns a structured
``ClassificationResponse``. The endpoint is rate limited per org and per
user (see ``main.py``).
"""

from __future__ import annotations

import time

from fastapi import APIRouter, Depends, HTTPException, status

from core.security import AuthenticatedUser, require_user
from models.classification import ClassificationRequest, ClassificationResponse
from services import classifier

router = APIRouter(prefix="/api/v1", tags=["classify"])


@router.post("/classify", response_model=ClassificationResponse)
async def classify(
    req: ClassificationRequest,
    user: AuthenticatedUser = Depends(require_user),
) -> ClassificationResponse:
    if req.org_id and req.org_id != user.org_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="org_mismatch",
        )

    started = time.monotonic()
    response = await classifier.classify(req)
    if not response.processing_time_ms:
        response.processing_time_ms = int((time.monotonic() - started) * 1000)
    return response
