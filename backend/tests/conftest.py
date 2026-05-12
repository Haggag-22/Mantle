"""Shared pytest fixtures for the Mantle backend.

Strategy: tests run with no real Supabase or Anthropic credentials.
``core.database.get_supabase`` returns ``None`` when env vars are unset
so endpoints degrade gracefully. JWT validation is mocked via a known
HS256 secret that the test JWTs are minted with.
"""

from __future__ import annotations

import os
import sys
import time
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from jose import jwt


PROJECT_ROOT = Path(__file__).resolve().parents[1]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))


TEST_JWT_SECRET = "test-jwt-secret-do-not-use-in-prod"


@pytest.fixture(autouse=True)
def _isolate_env(monkeypatch):
    monkeypatch.setenv("SUPABASE_JWT_SECRET", TEST_JWT_SECRET)
    monkeypatch.setenv("SUPABASE_URL", "")
    monkeypatch.setenv("SUPABASE_SERVICE_ROLE_KEY", "")
    monkeypatch.setenv("ANTHROPIC_API_KEY", "")
    monkeypatch.setenv("ALLOWED_ORIGINS", "http://localhost:3000")
    monkeypatch.setenv("ENVIRONMENT", "development")

    from core.config import get_settings

    get_settings.cache_clear()
    yield
    get_settings.cache_clear()


@pytest.fixture
def app():
    from main import create_app

    return create_app()


@pytest.fixture
def client(app):
    return TestClient(app)


def make_token(
    user_id: str = "user-123",
    org_id: str = "org-abc",
    email: str = "alice@example.com",
    role: str = "employee",
) -> str:
    payload = {
        "sub": user_id,
        "email": email,
        "org_id": org_id,
        "app_metadata": {"role": role, "org_id": org_id},
        "iat": int(time.time()),
        "exp": int(time.time()) + 3600,
        "aud": "authenticated",
    }
    return jwt.encode(payload, TEST_JWT_SECRET, algorithm="HS256")


@pytest.fixture
def auth_headers():
    return {"Authorization": f"Bearer {make_token()}"}


@pytest.fixture
def admin_headers():
    return {"Authorization": f"Bearer {make_token(role='admin')}"}
