from __future__ import annotations

import time

import pytest
from jose import jwt

from tests.conftest import TEST_JWT_SECRET, make_token


def test_jwt_with_no_org_id_is_rejected(client):
    payload = {
        "sub": "user-123",
        "iat": int(time.time()),
        "exp": int(time.time()) + 3600,
        "aud": "authenticated",
    }
    token = jwt.encode(payload, TEST_JWT_SECRET, algorithm="HS256")
    res = client.get("/health/deep", headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 403


def test_jwt_signed_with_wrong_secret_rejected(client):
    payload = {
        "sub": "user-123",
        "org_id": "org-abc",
        "iat": int(time.time()),
        "exp": int(time.time()) + 3600,
    }
    token = jwt.encode(payload, "wrong-secret", algorithm="HS256")
    res = client.get("/health/deep", headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 401


def test_request_id_header_returned(client, auth_headers):
    res = client.get("/health/deep", headers=auth_headers)
    assert res.status_code == 200
    assert res.headers.get("x-request-id")


def test_admin_only_endpoint_blocks_employee(client, auth_headers):
    res = client.get("/api/v1/users", headers=auth_headers)
    assert res.status_code == 403


def test_admin_only_endpoint_allows_admin(client, admin_headers):
    res = client.get("/api/v1/users", headers=admin_headers)
    assert res.status_code == 200
