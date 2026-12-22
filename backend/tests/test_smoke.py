"""Smoke tests: demo mode, no API key, temporary history file."""

import os
import tempfile

# Must be set before importing the app.
os.environ.pop("GEMINI_API_KEY", None)
os.environ.pop("DATABASE_URL", None)
os.environ.pop("GOOGLE_CLIENT_ID", None)
os.environ["DEMO_MODE"] = "true"
os.environ["JWT_SECRET"] = "test-secret-not-for-production-0123456789"
os.environ["RATE_LIMIT_PER_MINUTE"] = "1000"
os.environ["HISTORY_FILE"] = os.path.join(
    tempfile.mkdtemp(prefix="veritasai-test-"), "history.json"
)

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402

client = TestClient(app)

PNG_BYTES = b"\x89PNG\r\n\x1a\n" + b"\x00" * 64


def test_health():
    response = client.get("/api/health")
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    assert body["gemini_configured"] is False
    assert body["database_configured"] is False
    assert body["demo_mode"] is True
    assert body["model"]


def test_verify_text_demo_and_history_roundtrip():
    response = client.post(
        "/api/verify/text",
        json={"text": "Scientists confirm the Earth orbits the Sun every year."},
    )
    assert response.status_code == 200
    body = response.json()
    assert body["demo"] is True
    assert body["verdict"] in {
        "TRUE", "FALSE", "MISLEADING", "PARTIALLY_TRUE", "UNVERIFIED",
    }
    assert body["evidence"] == []
    assert body["sources"] == []
    assert body["evidence_configured"] is False
    assert "demo" in body["summary"].lower()
    assert body["claims"]
    assert set(body["score_breakdown"]) == {
        "evidence_quality",
        "source_reliability",
        "claim_consistency",
        "context_completeness",
    }

    listing = client.get("/api/history")
    assert listing.status_code == 200
    items = listing.json()["items"]
    assert any(item["id"] == body["id"] for item in items)

    fetched = client.get(f"/api/history/{body['id']}")
    assert fetched.status_code == 200
    assert fetched.json()["id"] == body["id"]

    deleted = client.delete(f"/api/history/{body['id']}")
    assert deleted.status_code == 200
    assert client.get(f"/api/history/{body['id']}").status_code == 404


def test_verify_text_validation():
    assert client.post("/api/verify/text", json={"text": "short"}).status_code == 422


def test_invalid_url_rejected():
    for url in ("not-a-url", "ftp://example.com/x", "http://127.0.0.1/admin"):
        response = client.post("/api/verify/url", json={"url": url})
        assert response.status_code in (400, 422), url
        assert response.json()["detail"]


def test_claims_extraction_demo():
    response = client.post(
        "/api/claims",
        json={
            "text": "The city council approved the new budget on Tuesday. "
            "Officials said the plan will create many local jobs."
        },
    )
    assert response.status_code == 200
    claims = response.json()["claims"]
    assert len(claims) >= 1
    assert all(isinstance(claim, str) for claim in claims)


def test_verify_image_demo_and_type_validation():
    response = client.post(
        "/api/verify/image",
        files={"file": ("sample.png", PNG_BYTES, "image/png")},
        data={"text": "Shocking secret miracle cure they don't want you to know!"},
    )
    assert response.status_code == 200
    body = response.json()
    assert body["input_type"] == "image"
    assert body["demo"] is True
    assert body["image_analysis"] is not None
    assert body["article"] is None

    bad = client.post(
        "/api/verify/image",
        files={"file": ("fake.png", b"not really a png", "image/png")},
    )
    assert bad.status_code == 415


def test_intelligence_stats_shape():
    client.post(
        "/api/verify/text",
        json={"text": "A completely ordinary statement about local weather today."},
    )
    response = client.get("/api/intelligence/stats")
    assert response.status_code == 200
    body = response.json()
    for key in (
        "total", "true_count", "false_count", "misleading_count",
        "partially_true_count", "unverified_count", "average_credibility",
        "high_risk_count", "verdict_distribution", "credibility_trend",
        "risk_categories", "source_reliability", "signals",
    ):
        assert key in body
    assert body["total"] >= 1
    assert len(body["verdict_distribution"]) == 5


def test_auth_flow_and_admin_guard():
    register = client.post(
        "/api/auth/register",
        json={"email": "user@example.com", "password": "correct horse battery"},
    )
    assert register.status_code == 201
    token = register.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    duplicate = client.post(
        "/api/auth/register",
        json={"email": "user@example.com", "password": "correct horse battery"},
    )
    assert duplicate.status_code == 409

    login = client.post(
        "/api/auth/login",
        json={"email": "user@example.com", "password": "correct horse battery"},
    )
    assert login.status_code == 200

    wrong = client.post(
        "/api/auth/login",
        json={"email": "user@example.com", "password": "wrong password here"},
    )
    assert wrong.status_code == 401

    me = client.get("/api/auth/me", headers=headers)
    assert me.status_code == 200
    assert me.json()["email"] == "user@example.com"
    assert me.json()["role"] == "user"

    assert client.get("/api/auth/me").status_code == 401
    assert client.get("/api/admin/stats", headers=headers).status_code == 403
    assert client.get("/api/auth/google").status_code == 501
