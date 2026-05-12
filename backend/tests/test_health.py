from __future__ import annotations


def test_health_open(client):
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json()["ok"] is True


def test_health_deep_requires_auth(client):
    res = client.get("/health/deep")
    assert res.status_code == 401


def test_health_deep_with_auth(client, auth_headers):
    res = client.get("/health/deep", headers=auth_headers)
    assert res.status_code == 200
    body = res.json()
    assert body["ok"] is True
    assert body["supabase"] is False
