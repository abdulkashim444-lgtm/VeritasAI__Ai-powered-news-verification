"""All VeritasAI API endpoints."""

from __future__ import annotations

import logging
from collections import Counter, defaultdict
from urllib.parse import urlencode

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile

from app.api.deps import optional_user_id, required_claims
from app.core.config import settings
from app.core.security import (
    DUMMY_HASH,
    create_access_token,
    hash_password,
    verify_password,
)
from app.schemas.auth import AuthResponse, LoginRequest, RegisterRequest, UserOut
from app.schemas.verification import (
    TEXT_MAX_LENGTH,
    ClaimsRequest,
    TextVerifyRequest,
    UrlVerifyRequest,
    VerificationResponse,
)
from app.services import store
from app.services.image_service import ImageValidationError, validate_image
from app.services.url_service import UrlFetchError, fetch_article
from app.services.verification import (
    VerificationUnavailable,
    extract_claims,
    run_verification,
)

logger = logging.getLogger("veritasai.api")
router = APIRouter(prefix="/api")

_VERDICTS = ["TRUE", "FALSE", "MISLEADING", "PARTIALLY_TRUE", "UNVERIFIED"]


# -- Health ------------------------------------------------------------------

@router.get("/health")
async def health() -> dict:
    return {
        "status": "ok",
        "gemini_configured": settings.gemini_api_key is not None,
        "database_configured": settings.database_url is not None,
        "demo_mode": settings.demo_mode,
        "model": settings.gemini_model,
    }


# -- Verification --------------------------------------------------------------

@router.post("/verify/text", response_model=VerificationResponse)
async def verify_text(
    body: TextVerifyRequest, user_id: str | None = Depends(optional_user_id)
) -> VerificationResponse:
    try:
        return await run_verification(
            "text",
            body.text,
            title=body.text,
            user_id=user_id,
            force_refresh=body.force_refresh,
        )
    except VerificationUnavailable as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc


@router.post("/verify/url", response_model=VerificationResponse)
async def verify_url(
    body: UrlVerifyRequest, user_id: str | None = Depends(optional_user_id)
) -> VerificationResponse:
    try:
        article = await fetch_article(body.url)
    except UrlFetchError as exc:
        raise HTTPException(status_code=exc.status_code, detail=str(exc)) from exc
    metadata = article.metadata
    extra_context = (
        f"Article title: {metadata.title or 'unknown'}\n"
        f"Publisher/domain: {metadata.publisher or metadata.domain}\n"
        f"Author: {metadata.author or 'unknown'}\n"
        f"Published: {metadata.published_at or 'unknown'}\n"
        "Analyse the article text below. Do not treat the publisher name "
        "alone as proof of truth or falsehood."
    )
    try:
        return await run_verification(
            "url",
            article.text[:TEXT_MAX_LENGTH],
            title=metadata.title or article.final_url,
            user_id=user_id,
            article=metadata,
            input_url=article.final_url,
            extra_context=extra_context,
            force_refresh=body.force_refresh,
        )
    except VerificationUnavailable as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc


@router.post("/verify/image", response_model=VerificationResponse)
async def verify_image(
    file: UploadFile = File(...),
    text: str | None = Form(default=None),
    force_refresh: bool = Form(default=False),
    user_id: str | None = Depends(optional_user_id),
) -> VerificationResponse:
    # Read at most limit+1 bytes so oversized uploads are rejected cheaply.
    data = await file.read(settings.max_upload_bytes + 1)
    try:
        mime = validate_image(data, file.content_type)
    except ImageValidationError as exc:
        raise HTTPException(status_code=exc.status_code, detail=str(exc)) from exc
    optional_text = (text or "").strip()[:TEXT_MAX_LENGTH] or None
    content = (
        "Analyse the attached image for misinformation risk. Read any text "
        "visible in it, extract its claims, and assess them."
    )
    if optional_text:
        content += f"\n\nAccompanying text supplied by the user:\n{optional_text}"
    try:
        return await run_verification(
            "image",
            content,
            title=optional_text or file.filename or "Image verification",
            user_id=user_id,
            image_bytes=data,
            image_mime_type=mime,
            image_meta={
                "filename": file.filename,
                "content_type": mime,
                "size_bytes": len(data),
            },
            demo_text=optional_text,
            force_refresh=force_refresh,
        )
    except VerificationUnavailable as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc


@router.post("/claims")
async def claims(body: ClaimsRequest) -> dict:
    try:
        return {"claims": await extract_claims(body.text)}
    except VerificationUnavailable as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc


# -- History -------------------------------------------------------------------

@router.get("/history")
async def history(user_id: str | None = Depends(optional_user_id)) -> dict:
    items = [
        {
            "id": payload["id"],
            "created_at": payload["created_at"],
            "input_type": payload["input_type"],
            "title": payload.get("title", ""),
            "verdict": payload["verdict"],
            "confidence": payload.get("confidence", 0),
            "credibility_score": payload.get("credibility_score", 0),
        }
        for payload in store.list_verifications(user_id)
    ]
    return {"items": items}


@router.get("/history/{verification_id}")
async def history_item(
    verification_id: str, user_id: str | None = Depends(optional_user_id)
) -> dict:
    payload = store.get_verification(verification_id, user_id)
    if payload is None:
        raise HTTPException(status_code=404, detail="Verification not found.")
    return payload


@router.delete("/history/{verification_id}")
async def delete_history_item(
    verification_id: str, user_id: str | None = Depends(optional_user_id)
) -> dict:
    if not store.delete_verification(verification_id, user_id):
        raise HTTPException(status_code=404, detail="Verification not found.")
    return {"deleted": True, "id": verification_id}


# -- Intelligence --------------------------------------------------------------

def _intelligence(payloads: list[dict]) -> dict:
    counts = Counter(p.get("verdict", "UNVERIFIED") for p in payloads)
    total = len(payloads)
    credibility = [float(p.get("credibility_score", 0)) for p in payloads]
    average = round(sum(credibility) / total, 1) if total else 0
    high_risk = sum(1 for score in credibility if score < 40)

    by_date: dict[str, list[float]] = defaultdict(list)
    for payload in payloads:
        date = str(payload.get("created_at", ""))[:10]
        if date:
            by_date[date].append(float(payload.get("credibility_score", 0)))
    trend = [
        {"date": date, "score": round(sum(scores) / len(scores), 1)}
        for date, scores in sorted(by_date.items())
    ]

    risk_counter: Counter[str] = Counter()
    for payload in payloads:
        for factor in payload.get("risk_factors", []) or []:
            if isinstance(factor, str) and factor.strip():
                risk_counter[factor.strip()] += 1

    reliability_by_domain: dict[str, list[float]] = defaultdict(list)
    for payload in payloads:
        for item in payload.get("evidence", []) or []:
            domain = item.get("domain") or ""
            if domain:
                reliability_by_domain[domain].append(
                    float(item.get("reliability", 0))
                )

    return {
        "total": total,
        "true_count": counts.get("TRUE", 0),
        "false_count": counts.get("FALSE", 0),
        "misleading_count": counts.get("MISLEADING", 0),
        "partially_true_count": counts.get("PARTIALLY_TRUE", 0),
        "unverified_count": counts.get("UNVERIFIED", 0),
        "average_credibility": average,
        "high_risk_count": high_risk,
        "verdict_distribution": [
            {"name": verdict, "value": counts.get(verdict, 0)}
            for verdict in _VERDICTS
        ],
        "credibility_trend": trend,
        "risk_categories": [
            {"name": name, "value": value}
            for name, value in risk_counter.most_common(10)
        ],
        "source_reliability": [
            {"name": domain, "value": round(sum(values) / len(values), 1)}
            for domain, values in sorted(reliability_by_domain.items())
        ],
        "signals": [
            {"name": name, "count": count}
            for name, count in risk_counter.most_common(10)
        ],
    }


@router.get("/intelligence/stats")
async def intelligence_stats(
    user_id: str | None = Depends(optional_user_id),
) -> dict:
    return _intelligence(store.list_verifications(user_id))


# -- Auth ----------------------------------------------------------------------

def _public_user(user: dict) -> UserOut:
    return UserOut(
        id=user["id"],
        email=user["email"],
        name=user.get("name"),
        role=user.get("role", "user"),
        created_at=user["created_at"],
    )


@router.post("/auth/register", response_model=AuthResponse, status_code=201)
async def register(body: RegisterRequest) -> AuthResponse:
    email = str(body.email).lower()
    role = "admin" if email in settings.admin_emails else "user"
    user = {
        "id": store.new_id(),
        "email": email,
        "name": body.name,
        "password_hash": hash_password(body.password),
        "role": role,
        "created_at": store.utc_now_iso(),
    }
    created = store.create_user(user)
    if created is None:
        raise HTTPException(
            status_code=409,
            detail="An account with this email already exists.",
        )
    return AuthResponse(access_token=create_access_token(created), user=_public_user(created))


@router.post("/auth/login", response_model=AuthResponse)
async def login(body: LoginRequest) -> AuthResponse:
    user = store.get_user_by_email(str(body.email).lower())
    password_hash = user["password_hash"] if user else DUMMY_HASH
    if not verify_password(body.password, password_hash) or user is None:
        raise HTTPException(status_code=401, detail="Invalid email or password.")
    return AuthResponse(access_token=create_access_token(user), user=_public_user(user))


@router.get("/auth/me", response_model=UserOut)
async def me(claims: dict = Depends(required_claims)) -> UserOut:
    user = store.get_user_by_id(str(claims["sub"]))
    if user is None:
        raise HTTPException(status_code=401, detail="Account no longer exists.")
    return _public_user(user)


@router.get("/auth/google")
async def google_auth() -> dict:
    """Structure only: real OAuth callback handling is not implemented."""
    client_id = settings.google_client_id
    if not client_id:
        raise HTTPException(
            status_code=501,
            detail=(
                "Google sign-in is not configured on this server. "
                "Use email and password instead."
            ),
        )
    result: dict = {
        "configured": True,
        "provider": "google",
        "message": (
            "Google OAuth is configured but the callback flow is not "
            "implemented yet; use email and password."
        ),
    }
    if settings.google_redirect_uri:
        params = urlencode(
            {
                "client_id": client_id,
                "redirect_uri": settings.google_redirect_uri,
                "response_type": "code",
                "scope": "openid email profile",
            }
        )
        result["auth_url"] = f"https://accounts.google.com/o/oauth2/v2/auth?{params}"
    return result


# -- Admin ---------------------------------------------------------------------

@router.get("/admin/stats")
async def admin_stats(claims: dict = Depends(required_claims)) -> dict:
    if claims.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Admin access required.")
    payloads = store.list_all_verifications()
    stats = _intelligence(payloads)
    return {
        "total_users": store.count_users(),
        "total_verifications": stats["total"],
        "demo_count": sum(1 for p in payloads if p.get("demo")),
        "average_credibility": stats["average_credibility"],
        "high_risk_count": stats["high_risk_count"],
        "verdict_distribution": stats["verdict_distribution"],
        "input_type_distribution": [
            {"name": name, "value": value}
            for name, value in Counter(
                p.get("input_type", "text") for p in payloads
            ).most_common()
        ],
        "gemini_configured": settings.gemini_api_key is not None,
        "database_configured": settings.database_url is not None,
        "demo_mode": settings.demo_mode,
    }
