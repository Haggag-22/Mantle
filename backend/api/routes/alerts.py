"""Alert ingestion route.

The extension POSTs sanitized alert events here. The endpoint:

* Validates the JWT and asserts that ``alert.org_id`` matches the
  authenticated user's org claim.
* Re-validates the alert shape via the Pydantic model (which also
  refuses raw secrets in ``content_snippet``).
* Inserts the event into ``alert_events``.
* De-duplicates same-content events from the same user within a short
  window using ``content_hash`` + ``user_id``.
"""

from __future__ import annotations

from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Request, status

from core.database import get_supabase
from core.logging import get_logger
from core.security import AuthenticatedUser, require_user
from models.alert import AlertEvent, AlertIngestResponse

log = get_logger(__name__)
router = APIRouter(prefix="/api/v1", tags=["alerts"])


DEDUP_WINDOW = timedelta(seconds=60)


@router.post("/alerts", response_model=AlertIngestResponse)
async def ingest_alert(
    alert: AlertEvent,
    request: Request,
    user: AuthenticatedUser = Depends(require_user),
) -> AlertIngestResponse:
    if alert.org_id != user.org_id:
        log.warning(
            "alert_org_mismatch",
            jwt_org=user.org_id,
            payload_org=alert.org_id,
            user_id=user.user_id,
        )
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="org_mismatch",
        )

    supabase = get_supabase()
    if supabase is None:
        log.warning("supabase_unavailable_alert_dropped")
        return AlertIngestResponse(ok=True, event_id=alert.event_id, deduped=False)

    cutoff = (datetime.now(timezone.utc) - DEDUP_WINDOW).isoformat()
    if alert.content_hash:
        existing = (
            supabase.table("alert_events")
            .select("id")
            .eq("org_id", alert.org_id)
            .eq("user_id", alert.user_id)
            .eq("content_hash", alert.content_hash)
            .gte("event_timestamp", cutoff)
            .limit(1)
            .execute()
        )
        if existing.data:
            return AlertIngestResponse(ok=True, event_id=alert.event_id, deduped=True)

    row = {
        "id": alert.event_id,
        "org_id": alert.org_id,
        "user_id": alert.user_id,
        "device_fingerprint": alert.device_fingerprint,
        "event_timestamp": alert.timestamp.isoformat(),
        "ai_tool": alert.ai_tool,
        "ai_tool_url": alert.ai_tool_url,
        "session_id": alert.session_id,
        "detection_tier": alert.detection_tier,
        "detection_category": alert.detection_category,
        "severity": alert.severity,
        "confidence": alert.confidence,
        "action_taken": alert.action_taken,
        "employee_override": alert.employee_override,
        "content_hash": alert.content_hash,
        "content_snippet": alert.content_snippet,
        "content_length": alert.content_length,
        "honeytoken_id": alert.honeytoken_id,
    }
    supabase.table("alert_events").insert(row).execute()

    return AlertIngestResponse(ok=True, event_id=alert.event_id, deduped=False)
