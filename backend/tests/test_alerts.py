from __future__ import annotations

import uuid
from datetime import datetime, timezone

import pytest


def make_event(org_id: str = "org-abc", **overrides) -> dict:
    base = {
        "org_id": org_id,
        "user_id": "user-123",
        "device_fingerprint": "fp-abc",
        "event_id": str(uuid.uuid4()),
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "session_id": "session-xyz",
        "ai_tool": "ChatGPT",
        "ai_tool_url": "https://chatgpt.com",
        "detection_tier": 1,
        "detection_category": "cloud_credential",
        "severity": "critical",
        "confidence": 1.0,
        "action_taken": "blocked",
        "employee_override": False,
        "content_hash": "abc123",
        "content_snippet": "Can you help with [REDACTED: AWS_ACCESS_KEY_ID]",
        "content_length": 42,
        "honeytoken_id": None,
    }
    base.update(overrides)
    return base


def test_alert_requires_auth(client):
    res = client.post("/api/v1/alerts", json=make_event())
    assert res.status_code == 401


def test_alert_accepts_redacted_event(client, auth_headers):
    res = client.post("/api/v1/alerts", json=make_event(), headers=auth_headers)
    assert res.status_code == 200, res.text
    body = res.json()
    assert body["ok"] is True


def test_alert_refuses_org_mismatch(client, auth_headers):
    payload = make_event(org_id="some-other-org")
    res = client.post("/api/v1/alerts", json=payload, headers=auth_headers)
    assert res.status_code == 403


def test_alert_rejects_raw_secret_in_snippet(client, auth_headers):
    payload = make_event(content_snippet="my key is AKIAIOSFODNN7EXAMPLE")
    res = client.post("/api/v1/alerts", json=payload, headers=auth_headers)
    assert res.status_code == 422


@pytest.mark.parametrize("severity", ["critical", "high", "medium", "low"])
def test_alert_accepts_all_severities(client, auth_headers, severity):
    res = client.post(
        "/api/v1/alerts",
        json=make_event(severity=severity),
        headers=auth_headers,
    )
    assert res.status_code == 200, res.text
