"""Simple in-memory token-bucket rate limiter, keyed by client IP.

Applied to the expensive/abusable endpoints (verify, claims, auth).
Note: state is per-process, so on multi-instance/serverless deployments
this is a best-effort guard, not a global quota.
"""

from __future__ import annotations

import time

from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import JSONResponse

from app.core.config import settings

_LIMITED_PREFIXES = ("/api/verify", "/api/claims", "/api/auth/login", "/api/auth/register")


class RateLimitMiddleware(BaseHTTPMiddleware):
    def __init__(self, app):
        super().__init__(app)
        # ip -> (tokens, last_refill_monotonic)
        self._buckets: dict[str, tuple[float, float]] = {}

    def _allow(self, ip: str) -> bool:
        limit = settings.rate_limit_per_minute
        capacity = float(limit)
        refill_per_second = limit / 60.0
        now = time.monotonic()
        tokens, last = self._buckets.get(ip, (capacity, now))
        tokens = min(capacity, tokens + (now - last) * refill_per_second)
        if tokens < 1.0:
            self._buckets[ip] = (tokens, now)
            return False
        self._buckets[ip] = (tokens - 1.0, now)
        # Opportunistic cleanup so the dict cannot grow without bound.
        if len(self._buckets) > 10_000:
            self._buckets = {
                key: value
                for key, value in self._buckets.items()
                if now - value[1] < 600
            }
        return True

    async def dispatch(self, request: Request, call_next):
        if request.method != "OPTIONS" and request.url.path.startswith(
            _LIMITED_PREFIXES
        ):
            client_ip = request.client.host if request.client else "unknown"
            # Behind a trusted proxy the platform sets X-Forwarded-For; we
            # use only the first hop as a bucket key (spoofable, hence the
            # per-process best-effort caveat above).
            forwarded = request.headers.get("x-forwarded-for")
            if forwarded:
                client_ip = forwarded.split(",")[0].strip() or client_ip
            if not self._allow(client_ip):
                return JSONResponse(
                    status_code=429,
                    content={
                        "detail": "Rate limit exceeded. Please wait a moment and try again."
                    },
                    headers={"Retry-After": "60"},
                )
        return await call_next(request)
