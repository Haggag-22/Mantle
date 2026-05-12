"""Honeytoken generation and tracking.

Honeytokens are decoy credentials silently appended to an employee's
prompt when they override a warning. If the decoy ever appears in a
breach corpus or monitoring service, we know which session leaked it.

This module generates the tokens and persists them so the dashboard can
display "armed" honeytokens and the operations team can rotate them.
"""

from __future__ import annotations

import secrets
import string
import uuid
from datetime import datetime, timezone
from typing import Optional

from pydantic import BaseModel

ALPHABET = string.ascii_letters + string.digits
HEX = string.hexdigits.lower()


class Honeytoken(BaseModel):
    id: str
    org_id: str
    user_id: Optional[str] = None
    token_type: str
    token_value: str
    alert_event_id: Optional[str] = None
    created_at: datetime


def _rand(n: int, alphabet: str = ALPHABET) -> str:
    return "".join(secrets.choice(alphabet) for _ in range(n))


def generate(token_type: str, org_id: str, user_id: Optional[str] = None) -> Honeytoken:
    if token_type == "aws_key":
        value = f"AKIAFAKECANARY{_rand(6, string.ascii_uppercase + string.digits)}"
    elif token_type == "github_token":
        value = f"ghp_CANARY{_rand(30)}"
    elif token_type == "stripe_key":
        value = f"sk_live_canary{_rand(20)}"
    elif token_type == "openai_key":
        value = f"sk-canary{_rand(40)}"
    elif token_type == "slack_token":
        value = f"xoxb-canary-{_rand(10, string.digits)}-{_rand(24)}"
    else:
        value = f"canary_{_rand(32)}"

    return Honeytoken(
        id=str(uuid.uuid4()),
        org_id=org_id,
        user_id=user_id,
        token_type=token_type,
        token_value=value,
        created_at=datetime.now(timezone.utc),
    )
