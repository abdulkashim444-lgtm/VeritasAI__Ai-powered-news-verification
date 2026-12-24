"""Same-question answer cache.

Asking the same question again returns the stored answer instead of a
fresh Gemini call: faster, cheaper, and consistent (an LLM does not
answer identically twice).

Semantics:
- Key: sha256 of the verification type plus the normalised input.
  Text claims are normalised (Unicode NFKC, lowercased, punctuation
  removed, whitespace collapsed) so trivial rewordings of casing or
  punctuation hit the same entry. URLs are normalised (scheme/host
  lowercased, default ports and fragments dropped, trailing slash
  removed, query parameters sorted). Images are keyed by the sha256 of
  the image bytes plus any accompanying text.
- TTL: ``CACHE_TTL_DAYS`` (default 7). Expired entries are re-verified
  fresh and replaced, so a stored answer cannot silently go stale.
- Exclusions: demo-fallback results and UNVERIFIED verdicts are never
  cached. Caching an abstention would freeze it — a claim the system
  could not settle today should get a fresh attempt next time, not a
  week of replayed "cannot verify". Errors never reach the cache.
- Storage reuses the history store backends (PostgreSQL when
  ``DATABASE_URL`` is set, else a JSON file, else in-memory). On the
  current Vercel deployment there is no database, so the cache is
  per-instance in-memory and resets on cold start; it becomes
  persistent automatically once ``DATABASE_URL`` is configured.
- Cached responses are flagged ``cached: true`` with ``cached_at`` so
  a stored answer is never presented as a fresh live analysis.
  Callers can pass ``force_refresh`` to bypass the cache (the labelled
  evaluation must do this, or it would measure replayed answers).
"""

from __future__ import annotations

import hashlib
import re
import unicodedata
from datetime import datetime, timedelta, timezone
from urllib.parse import parse_qsl, urlencode, urlparse, urlunparse

from app.core.config import settings
from app.services import store

_NON_WORD = re.compile(r"[^\w\s]", re.UNICODE)
_WHITESPACE = re.compile(r"\s+")


def normalise_text(text: str) -> str:
    """Canonical form of a claim for cache-key purposes."""
    folded = unicodedata.normalize("NFKC", text).lower()
    without_punctuation = _NON_WORD.sub(" ", folded)
    return _WHITESPACE.sub(" ", without_punctuation).strip()


def normalise_url(url: str) -> str:
    """Canonical form of a URL for cache-key purposes."""
    parsed = urlparse(url.strip())
    scheme = (parsed.scheme or "https").lower()
    host = (parsed.hostname or "").lower()
    port = parsed.port
    if port and not (
        (scheme == "https" and port == 443) or (scheme == "http" and port == 80)
    ):
        host = f"{host}:{port}"
    path = parsed.path.rstrip("/") or "/"
    query = urlencode(sorted(parse_qsl(parsed.query, keep_blank_values=True)))
    return urlunparse((scheme, host, path, "", query, ""))


def cache_key(
    input_type: str,
    *,
    content: str = "",
    input_url: str | None = None,
    image_bytes: bytes | None = None,
    accompanying_text: str | None = None,
) -> str:
    """Stable sha256 key scoped by verification type."""
    if input_type == "url" and input_url:
        material = normalise_url(input_url)
    elif input_type == "image" and image_bytes is not None:
        digest = hashlib.sha256(image_bytes).hexdigest()
        material = f"{digest}:{normalise_text(accompanying_text or '')}"
    else:
        material = normalise_text(content)
    return hashlib.sha256(f"{input_type}\n{material}".encode("utf-8")).hexdigest()


def is_cacheable(payload: dict) -> bool:
    """Only committed live verdicts are stored (see module docstring)."""
    if payload.get("demo"):
        return False
    return payload.get("verdict") not in (None, "UNVERIFIED")


def _parse_iso(value: str) -> datetime | None:
    try:
        parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
    except (ValueError, AttributeError):
        return None
    return parsed if parsed.tzinfo else parsed.replace(tzinfo=timezone.utc)


def lookup(key: str) -> dict | None:
    """Return the stored payload if present and within TTL, else None.

    Expired entries are deleted so the fresh result replaces them.
    """
    entry = store.get_cache_entry(key)
    if entry is None:
        return None
    cached_at = _parse_iso(str(entry.get("cached_at", "")))
    ttl = timedelta(days=settings.cache_ttl_days)
    if cached_at is None or datetime.now(timezone.utc) - cached_at > ttl:
        store.delete_cache_entry(key)
        return None
    payload = entry.get("payload")
    if not isinstance(payload, dict) or not is_cacheable(payload):
        store.delete_cache_entry(key)
        return None
    return {**payload, "cached": True, "cached_at": entry["cached_at"]}


def remember(key: str, payload: dict) -> None:
    """Store a fresh result if it is cacheable."""
    if not is_cacheable(payload):
        return
    stored = {**payload, "cached": False, "cached_at": None}
    store.put_cache_entry(
        key, {"payload": stored, "cached_at": store.utc_now_iso()}
    )
