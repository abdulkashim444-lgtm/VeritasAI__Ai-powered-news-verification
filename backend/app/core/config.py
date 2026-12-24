"""Environment-driven configuration.

Settings are read from ``os.environ`` on every access (via properties) so
that tests and serverless cold starts can set environment variables without
import-order surprises.  Secret values are never logged anywhere.
"""

from __future__ import annotations

import os
import secrets
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parents[2]

_TRUE = {"1", "true", "yes", "on"}
_FALSE = {"0", "false", "no", "off"}

# Ephemeral fallback used only when JWT_SECRET is unset: tokens simply stop
# being valid after a restart.  Set JWT_SECRET in any real deployment.
_EPHEMERAL_JWT_SECRET = secrets.token_urlsafe(48)


def _parse_bool(raw: str | None) -> bool | None:
    if raw is None:
        return None
    value = raw.strip().lower()
    if value in _TRUE:
        return True
    if value in _FALSE:
        return False
    return None


def _parse_int(raw: str | None, default: int) -> int:
    try:
        return int(raw) if raw is not None and raw.strip() else default
    except ValueError:
        return default


def _parse_float(raw: str | None, default: float) -> float:
    try:
        return float(raw) if raw is not None and raw.strip() else default
    except ValueError:
        return default


class Settings:
    """Live view over environment variables."""

    # -- Gemini ---------------------------------------------------------
    @property
    def gemini_api_key(self) -> str | None:
        value = os.environ.get("GEMINI_API_KEY", "").strip()
        return value or None

    @property
    def gemini_model(self) -> str:
        return os.environ.get("GEMINI_MODEL", "").strip() or "gemini-3.5-flash-lite"

    @property
    def gemini_fallback_models(self) -> list[str]:
        raw = os.environ.get(
            "GEMINI_FALLBACK_MODELS", "gemini-3.5-flash,gemini-3.1-flash-lite"
        )
        return [m.strip() for m in raw.split(",") if m.strip()]

    @property
    def gemini_models(self) -> list[str]:
        """Primary model followed by de-duplicated fallbacks."""
        seen: list[str] = []
        for model in [self.gemini_model, *self.gemini_fallback_models]:
            if model not in seen:
                seen.append(model)
        return seen

    @property
    def gemini_timeout_seconds(self) -> float:
        return _parse_float(os.environ.get("GEMINI_TIMEOUT_SECONDS"), 45.0)

    # -- Storage --------------------------------------------------------
    @property
    def database_url(self) -> str | None:
        value = os.environ.get("DATABASE_URL", "").strip()
        return value or None

    @property
    def cache_ttl_days(self) -> float:
        """Same-question answer cache lifetime (CACHE_TTL_DAYS, default 7)."""
        return max(0.0, _parse_float(os.environ.get("CACHE_TTL_DAYS"), 7.0))

    @property
    def history_file(self) -> Path:
        raw = os.environ.get("HISTORY_FILE", "").strip()
        if not raw:
            return BACKEND_DIR / "data" / "history.json"
        path = Path(raw)
        return path if path.is_absolute() else BACKEND_DIR / path

    # -- Auth -----------------------------------------------------------
    @property
    def jwt_secret(self) -> str:
        return os.environ.get("JWT_SECRET", "").strip() or _EPHEMERAL_JWT_SECRET

    @property
    def jwt_secret_configured(self) -> bool:
        return bool(os.environ.get("JWT_SECRET", "").strip())

    @property
    def jwt_expire_minutes(self) -> int:
        return _parse_int(os.environ.get("JWT_EXPIRE_MINUTES"), 60 * 24)

    @property
    def admin_emails(self) -> set[str]:
        raw = os.environ.get("ADMIN_EMAILS", "")
        return {e.strip().lower() for e in raw.split(",") if e.strip()}

    @property
    def google_client_id(self) -> str | None:
        value = os.environ.get("GOOGLE_CLIENT_ID", "").strip()
        return value or None

    @property
    def google_redirect_uri(self) -> str | None:
        value = os.environ.get("GOOGLE_REDIRECT_URI", "").strip()
        return value or None

    # -- Behaviour ------------------------------------------------------
    @property
    def demo_mode(self) -> bool:
        """DEMO_MODE env wins; otherwise demo when no Gemini key is set."""
        parsed = _parse_bool(os.environ.get("DEMO_MODE"))
        if parsed is not None:
            return parsed
        return self.gemini_api_key is None

    @property
    def cors_origins(self) -> list[str]:
        raw = os.environ.get("CORS_ORIGINS", "*").strip()
        origins = [o.strip() for o in raw.split(",") if o.strip()]
        return origins or ["*"]

    @property
    def rate_limit_per_minute(self) -> int:
        return max(1, _parse_int(os.environ.get("RATE_LIMIT_PER_MINUTE"), 30))

    @property
    def max_upload_mb(self) -> float:
        return _parse_float(os.environ.get("MAX_UPLOAD_MB"), 8.0)

    @property
    def max_upload_bytes(self) -> int:
        return int(self.max_upload_mb * 1024 * 1024)

    @property
    def evidence_search_api_key(self) -> str | None:
        value = os.environ.get("EVIDENCE_SEARCH_API_KEY", "").strip()
        return value or None

    @property
    def evidence_configured(self) -> bool:
        return self.evidence_search_api_key is not None


settings = Settings()
