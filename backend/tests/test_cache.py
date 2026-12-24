"""Same-question answer cache tests.

The Gemini provider is mocked: these tests prove the second identical
question is answered from the store without a provider call, that
normalisation makes trivial variants hit, that TTL expiry forces a
fresh analysis, and that UNVERIFIED/demo results are never cached.
"""

import asyncio
import os
import tempfile
from datetime import datetime, timedelta, timezone

# Must be set before importing the app. Settings read env live, so each
# test also pins DEMO_MODE/GEMINI_API_KEY explicitly.
os.environ.pop("DATABASE_URL", None)
os.environ["DEMO_MODE"] = "false"
os.environ["GEMINI_API_KEY"] = "test-key-not-real"
os.environ["JWT_SECRET"] = "test-secret-not-for-production-0123456789"
os.environ["RATE_LIMIT_PER_MINUTE"] = "1000"
os.environ["HISTORY_FILE"] = os.path.join(
    tempfile.mkdtemp(prefix="veritasai-cache-test-"), "history.json"
)

import pytest  # noqa: E402

from app.services import cache as answer_cache  # noqa: E402
from app.services import store, verification  # noqa: E402

CALLS = {"count": 0}
VERDICT = {"value": "FALSE"}


async def fake_generate_json(prompt, **kwargs):
    CALLS["count"] += 1
    return {
        "verdict": VERDICT["value"],
        "confidence": 80,
        "credibility_score": 20,
        "summary": "Mocked analysis.",
        "claims": [],
        "risk_factors": [],
        "reasoning": ["mock"],
        "score_breakdown": {},
        "image_analysis": None,
        "recommendation": "Check primary sources.",
    }


@pytest.fixture(autouse=True)
def mock_provider(monkeypatch):
    monkeypatch.setenv("DEMO_MODE", "false")
    monkeypatch.setenv("GEMINI_API_KEY", "test-key-not-real")
    monkeypatch.setattr(verification, "generate_json", fake_generate_json)
    CALLS["count"] = 0
    VERDICT["value"] = "FALSE"
    yield


def run(text, **kwargs):
    return asyncio.run(
        verification.run_verification("text", text, title=text, **kwargs)
    )


def test_second_identical_question_hits_cache_without_provider_call():
    claim = "The moon is made entirely of green cheese, scientists say."
    first = run(claim)
    assert first.cached is False
    assert CALLS["count"] == 1

    second = run(claim)
    assert second.cached is True
    assert second.cached_at
    assert second.verdict == first.verdict
    assert second.id != first.id  # own history entry per request
    assert CALLS["count"] == 1  # no second provider call


def test_normalisation_variants_hit_same_entry():
    run("Water boils at 100 degrees Celsius at sea level!")
    variant = run("  water   BOILS at 100 degrees celsius at sea level ")
    assert variant.cached is True
    assert CALLS["count"] == 1
    assert answer_cache.normalise_text("Hello,  WORLD!") == "hello world"
    assert answer_cache.cache_key(
        "url", input_url="HTTPS://Example.com:443/news/?b=2&a=1#top"
    ) == answer_cache.cache_key(
        "url", input_url="https://example.com/news?a=1&b=2"
    )


def test_force_refresh_bypasses_cache():
    claim = "A unique claim about purple elephants in orbit today."
    run(claim)
    refreshed = run(claim, force_refresh=True)
    assert refreshed.cached is False
    assert CALLS["count"] == 2


def test_ttl_expiry_reverifies_and_replaces():
    claim = "An expiring claim about invisible trains under the ocean."
    run(claim)
    key = answer_cache.cache_key("text", content=claim)
    entry = store.get_cache_entry(key)
    assert entry is not None
    entry["cached_at"] = (
        datetime.now(timezone.utc) - timedelta(days=8)
    ).isoformat()
    store.put_cache_entry(key, entry)

    again = run(claim)
    assert again.cached is False
    assert CALLS["count"] == 2
    # Replaced with a fresh entry: next ask hits again.
    assert run(claim).cached is True
    assert CALLS["count"] == 2


def test_unverified_and_demo_results_are_not_cached():
    VERDICT["value"] = "UNVERIFIED"
    claim = "Some vague claim that cannot be settled either way here."
    first = run(claim)
    assert first.verdict.value == "UNVERIFIED"
    second = run(claim)
    assert second.cached is False
    assert CALLS["count"] == 2  # abstention was not frozen in cache

    assert answer_cache.is_cacheable({"verdict": "TRUE", "demo": True}) is False
    assert answer_cache.is_cacheable({"verdict": "UNVERIFIED"}) is False
    assert answer_cache.is_cacheable({"verdict": "TRUE", "demo": False}) is True
