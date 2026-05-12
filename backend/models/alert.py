"""Alert event model.

This is the canonical shape of a detection event flowing from the
Chrome extension (and later: desktop agent, network proxy, etc.) into
the backend. Privacy contract:

* ``content_hash`` is a SHA-256 of the *original* text. Used for dedup
  and incident grouping. Never reversible.
* ``content_snippet`` is the *redacted* version capped at 200 chars.
  Sensitive substrings have been replaced with ``[REDACTED: TYPE]``
  placeholders. Safe to display in the dashboard.
* ``content_length`` is the size of the original. Helps the security
  team triage (a 12kb paste of source code is worth a closer look).
"""

from __future__ import annotations

from datetime import datetime
from typing import Literal, Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator

ActionTaken = Literal["blocked", "warned", "redacted", "override", "allowed"]
Severity = Literal["critical", "high", "medium", "low"]


class AlertEvent(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    org_id: str
    user_id: str
    device_fingerprint: str

    event_id: str = Field(..., min_length=8, max_length=64)
    timestamp: datetime
    session_id: str

    ai_tool: str = Field(..., min_length=1, max_length=64)
    ai_tool_url: str = Field(..., max_length=2048)

    detection_tier: int = Field(..., ge=0, le=3)
    detection_category: str = Field(..., max_length=64)
    severity: Severity
    confidence: float = Field(..., ge=0.0, le=1.0)

    action_taken: ActionTaken
    employee_override: bool = False

    content_hash: Optional[str] = Field(default=None, max_length=128)
    content_snippet: str = Field(default="", max_length=400)
    content_length: int = Field(default=0, ge=0)

    honeytoken_id: Optional[str] = None

    @field_validator("content_snippet")
    @classmethod
    def reject_raw_secrets(cls, v: str) -> str:
        """Defensive check: refuse snippets that look like raw credentials.

        The extension is responsible for redaction. This is a server-side
        belt-and-suspenders so a misbehaving client can't poison the
        dashboard with plaintext secrets.
        """

        import re

        raw_patterns = [
            r"AKIA[0-9A-Z]{16}",
            r"ghp_[A-Za-z0-9]{36}",
            r"sk-ant-[A-Za-z0-9_-]{20,}",
            r"sk-[A-Za-z0-9]{40,}",
            r"-----BEGIN .*PRIVATE KEY-----",
        ]
        for pat in raw_patterns:
            if re.search(pat, v):
                raise ValueError(
                    "content_snippet appears to contain a raw credential - "
                    "client redaction failed; dropping event"
                )
        return v


class AlertIngestResponse(BaseModel):
    ok: bool
    event_id: str
    deduped: bool = False
