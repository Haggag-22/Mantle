"""Unit tests for the Tier 3 classifier service.

We don't make real Anthropic calls in CI. Instead we monkeypatch the
async client to return a canned response and verify the parser handles
both well-formed JSON and "model wrapped in fences" responses.
"""

from __future__ import annotations

from types import SimpleNamespace

import pytest

from models.classification import ClassificationRequest
from services import classifier


class _FakeMessages:
    def __init__(self, text: str):
        self._text = text

    async def create(self, **_kwargs):
        return SimpleNamespace(content=[SimpleNamespace(type="text", text=self._text)])


class _FakeClient:
    def __init__(self, text: str):
        self.messages = _FakeMessages(text)


@pytest.mark.asyncio
async def test_classifier_parses_clean_json(monkeypatch):
    fake = _FakeClient(
        '{"is_sensitive": true, "confidence": 0.91, "category": "credential", '
        '"severity": "critical", "reasoning": "API key detected.", '
        '"suggested_redaction": "Use [REDACTED: API_KEY]"}'
    )
    monkeypatch.setattr(classifier, "_get_client", lambda: fake)
    res = await classifier.classify(
        ClassificationRequest(content="some thing", org_id="org-abc")
    )
    assert res.is_sensitive is True
    assert res.severity == "critical"
    assert res.category == "credential"
    assert res.suggested_redaction == "Use [REDACTED: API_KEY]"


@pytest.mark.asyncio
async def test_classifier_handles_fenced_json(monkeypatch):
    body = (
        "Here is the classification:\n\n```json\n"
        '{"is_sensitive": false, "confidence": 0.2, "category": "safe", '
        '"severity": "low", "reasoning": "Safe code snippet."}'
        "\n```"
    )
    monkeypatch.setattr(classifier, "_get_client", lambda: _FakeClient(body))
    res = await classifier.classify(ClassificationRequest(content="def add(a,b): return a+b"))
    assert res.is_sensitive is False
    assert res.category == "safe"


@pytest.mark.asyncio
async def test_classifier_falls_back_on_garbage(monkeypatch):
    monkeypatch.setattr(classifier, "_get_client", lambda: _FakeClient("definitely not json"))
    res = await classifier.classify(ClassificationRequest(content="abc"))
    assert res.is_sensitive is False
    assert res.category == "safe"


@pytest.mark.asyncio
async def test_classifier_returns_fallback_when_no_key():
    res = await classifier.classify(ClassificationRequest(content="abc"))
    assert res.is_sensitive is False
    assert res.reasoning == "server_tier3_disabled_or_unavailable"
