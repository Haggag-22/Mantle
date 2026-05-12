"""Tier 3 LLM classifier service.

Uses Anthropic Claude Haiku to make a structured classification call
on content the client-side Tier 2 flagged as ambiguous (cosine
similarity between 0.72 and 0.85). The response is enforced to be a
strict JSON object matching ``ClassificationResponse``.

Reasoning for Haiku over GPT-4o-mini:
* Sub-200ms typical latency.
* Cheap per token.
* Anthropic publishes a clear data usage policy that satisfies most
  enterprise privacy reviews.
* The irony of sending leaked data to an AI for classification is
  managed by only invoking Tier 3 on content Tier 2 marked ambiguous
  (no confirmed sensitive values).
"""

from __future__ import annotations

import json
import time
from typing import Optional

from anthropic import APIError, AsyncAnthropic

from core.config import get_settings
from core.logging import get_logger
from models.classification import ClassificationRequest, ClassificationResponse

log = get_logger(__name__)


TIER3_SYSTEM_PROMPT = """You are a data security classifier for an enterprise AI security platform.
Your job is to determine if a given text snippet contains sensitive information that an employee
should not be sharing with external AI tools like ChatGPT, Claude, or Gemini.

Sensitive information includes:
- Credentials of any kind (API keys, tokens, passwords, secrets) in any format
- Personal Identifiable Information (PII): names + addresses, SSNs, passport numbers, dates of birth
- Protected Health Information (PHI): medical records, diagnoses, patient identifiers
- Financial data: account numbers, card numbers, transaction details
- Source code containing secrets, internal logic, or proprietary algorithms
- Internal infrastructure details: hostnames, IP ranges, network topology, system architecture
- Business-sensitive content: M&A discussions, unreleased products, NDA-protected agreements, strategic plans
- Customer data of any kind

Respond ONLY with a valid JSON object. No preamble. No explanation outside the JSON.

{
  "is_sensitive": true | false,
  "confidence": 0.0 to 1.0,
  "category": "credential" | "pii" | "phi" | "financial" | "source_code" | "internal_infra" | "business_sensitive" | "customer_data" | "safe",
  "severity": "critical" | "high" | "medium" | "low",
  "reasoning": "one sentence explanation",
  "suggested_redaction": "a safe version of the prompt with sensitive parts replaced by [REDACTED: TYPE] placeholders, or null if not applicable"
}"""


_client: Optional[AsyncAnthropic] = None


def _get_client() -> Optional[AsyncAnthropic]:
    global _client
    if _client is not None:
        return _client
    settings = get_settings()
    if not settings.anthropic_api_key:
        return None
    _client = AsyncAnthropic(api_key=settings.anthropic_api_key, timeout=15.0)
    return _client


def _heuristic_fallback(content: str) -> ClassificationResponse:
    """Used when the Anthropic API key is not configured (dev / tests).

    Conservative: returns ``is_sensitive=False`` so the extension's
    soft-warn pathway is invoked rather than a hard block.
    """

    return ClassificationResponse(
        is_sensitive=False,
        confidence=0.0,
        category="safe",
        severity="low",
        reasoning="server_tier3_disabled_or_unavailable",
        suggested_redaction=None,
        processing_time_ms=0,
    )


async def classify(req: ClassificationRequest) -> ClassificationResponse:
    """Run a single Tier 3 classification."""

    started = time.monotonic()
    client = _get_client()
    if client is None:
        return _heuristic_fallback(req.content)

    settings = get_settings()
    user_prompt = (
        "Classify the following text. Respond with a single JSON object only.\n\n"
        f"Context (AI tool): {req.context or 'unknown'}\n"
        f"Text:\n<<<\n{req.content}\n>>>"
    )

    try:
        message = await client.messages.create(
            model=settings.anthropic_model,
            max_tokens=600,
            system=TIER3_SYSTEM_PROMPT,
            messages=[{"role": "user", "content": user_prompt}],
        )
    except APIError as exc:
        log.warning("anthropic_api_error", error=str(exc))
        fallback = _heuristic_fallback(req.content)
        fallback.processing_time_ms = int((time.monotonic() - started) * 1000)
        return fallback

    raw_text = "".join(block.text for block in message.content if getattr(block, "type", None) == "text")
    payload = _parse_strict_json(raw_text)

    if not payload:
        log.warning("anthropic_unparseable_response", body=raw_text[:400])
        fallback = _heuristic_fallback(req.content)
        fallback.processing_time_ms = int((time.monotonic() - started) * 1000)
        return fallback

    payload.setdefault("processing_time_ms", int((time.monotonic() - started) * 1000))
    try:
        return ClassificationResponse(**payload)
    except Exception as exc:  # noqa: BLE001 - structlog + fallback
        log.warning("anthropic_invalid_schema", error=str(exc), payload=payload)
        fallback = _heuristic_fallback(req.content)
        fallback.processing_time_ms = int((time.monotonic() - started) * 1000)
        return fallback


def _parse_strict_json(raw_text: str) -> Optional[dict]:
    """Tolerant JSON extraction from a Claude response.

    Even with strict system prompts, models occasionally wrap their JSON
    in fences. We try a plain ``json.loads`` first, then a bracketed
    fallback before giving up.
    """

    raw_text = raw_text.strip()
    if not raw_text:
        return None
    for candidate in (raw_text, _between_braces(raw_text)):
        if not candidate:
            continue
        try:
            return json.loads(candidate)
        except json.JSONDecodeError:
            continue
    return None


def _between_braces(text: str) -> Optional[str]:
    start = text.find("{")
    end = text.rfind("}")
    if start == -1 or end == -1 or end <= start:
        return None
    return text[start : end + 1]
