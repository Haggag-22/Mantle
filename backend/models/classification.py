"""Tier 3 classification request/response models."""

from __future__ import annotations

from typing import Literal, Optional

from pydantic import BaseModel, Field

ClassificationCategory = Literal[
    "credential",
    "pii",
    "phi",
    "financial",
    "source_code",
    "internal_infra",
    "business_sensitive",
    "customer_data",
    "safe",
]
ClassificationSeverity = Literal["critical", "high", "medium", "low"]


class ClassificationRequest(BaseModel):
    content: str = Field(..., min_length=1, max_length=4000)
    org_id: Optional[str] = None
    context: Optional[str] = Field(default=None, max_length=256)


class ClassificationResponse(BaseModel):
    is_sensitive: bool
    confidence: float = Field(..., ge=0.0, le=1.0)
    category: ClassificationCategory
    severity: ClassificationSeverity
    reasoning: str = Field(..., max_length=600)
    suggested_redaction: Optional[str] = Field(default=None, max_length=4000)
    processing_time_ms: int = Field(..., ge=0)
