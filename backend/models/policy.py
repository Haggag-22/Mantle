"""Detection policy model.

A policy is org-scoped configuration that the dashboard surfaces to
security admins. It controls which detection tiers are active, which
categories block vs warn, and whether employees can override.
"""

from __future__ import annotations

from datetime import datetime
from typing import List, Literal, Optional

from pydantic import BaseModel, Field

ActionType = Literal["block", "warn", "log", "allow"]


class DetectionPolicy(BaseModel):
    id: Optional[str] = None
    org_id: str
    name: str = Field(..., max_length=128)
    description: Optional[str] = Field(default=None, max_length=512)
    is_active: bool = True
    tier1_enabled: bool = True
    tier2_enabled: bool = True
    tier3_enabled: bool = True
    categories_blocked: List[str] = Field(
        default_factory=lambda: [
            "cloud_credential",
            "database_credential",
            "cryptographic_key",
            "pii_financial",
            "pii_identity",
        ]
    )
    categories_warned: List[str] = Field(
        default_factory=lambda: ["source_code", "internal_network", "business_sensitive"]
    )
    action_on_critical: ActionType = "block"
    action_on_high: ActionType = "block"
    action_on_medium: ActionType = "warn"
    action_on_low: ActionType = "log"
    allow_employee_override: bool = False
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None


class PolicyUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    is_active: Optional[bool] = None
    tier1_enabled: Optional[bool] = None
    tier2_enabled: Optional[bool] = None
    tier3_enabled: Optional[bool] = None
    categories_blocked: Optional[List[str]] = None
    categories_warned: Optional[List[str]] = None
    action_on_critical: Optional[ActionType] = None
    action_on_high: Optional[ActionType] = None
    action_on_medium: Optional[ActionType] = None
    action_on_low: Optional[ActionType] = None
    allow_employee_override: Optional[bool] = None
