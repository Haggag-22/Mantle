from __future__ import annotations


def test_classify_requires_auth(client):
    res = client.post("/api/v1/classify", json={"content": "test"})
    assert res.status_code == 401


def test_classify_returns_safe_when_disabled(client, auth_headers):
    res = client.post(
        "/api/v1/classify",
        json={"content": "Some ambiguous content to classify", "org_id": "org-abc"},
        headers=auth_headers,
    )
    assert res.status_code == 200, res.text
    body = res.json()
    assert "is_sensitive" in body
    assert "confidence" in body
    assert body["category"] == "safe"
    assert body["severity"] == "low"


def test_classify_blocks_oversize_input(client, auth_headers):
    res = client.post(
        "/api/v1/classify",
        json={"content": "x" * 5000, "org_id": "org-abc"},
        headers=auth_headers,
    )
    assert res.status_code == 422


def test_classify_rejects_org_mismatch(client, auth_headers):
    res = client.post(
        "/api/v1/classify",
        json={"content": "test", "org_id": "different-org"},
        headers=auth_headers,
    )
    assert res.status_code == 403
