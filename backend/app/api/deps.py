"""Shared FastAPI dependencies (optional/required Bearer auth)."""

from __future__ import annotations

from fastapi import Header, HTTPException

from app.core.security import decode_access_token


def optional_user_id(authorization: str | None = Header(default=None)) -> str | None:
    """User id from a valid Bearer token, else None (anonymous).

    An invalid/expired token is treated as anonymous for history scoping
    rather than an error, so demo usage keeps working.
    """
    if not authorization or not authorization.lower().startswith("bearer "):
        return None
    claims = decode_access_token(authorization[7:].strip())
    return str(claims["sub"]) if claims and claims.get("sub") else None


def required_claims(authorization: str | None = Header(default=None)) -> dict:
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(status_code=401, detail="Authentication required.")
    claims = decode_access_token(authorization[7:].strip())
    if not claims or not claims.get("sub"):
        raise HTTPException(
            status_code=401, detail="Invalid or expired access token."
        )
    return claims
