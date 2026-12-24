"""Verification orchestration: prompt, Gemini/demo analysis, assembly.

Design decisions:
- The model is never trusted with sources: evidence/sources and per-claim
  supporting/contradicting source lists are forced empty unless a real
  evidence provider returned them (see services/evidence.py).
- A malformed/unvalidatable model response degrades to an honest
  UNVERIFIED result explaining what happened, instead of an error page.
- A transport failure across the whole model chain is a 502 (raised as
  ``VerificationUnavailable``), because no analysis happened at all.
"""

from __future__ import annotations

import logging
from datetime import datetime, timezone

from pydantic import ValidationError

from app.core.config import settings
from app.schemas.verification import (
    AIAnalysis,
    ArticleMetadata,
    ClaimResult,
    ImageAnalysis,
    ScoreBreakdown,
    Verdict,
    VerificationResponse,
)
from app.services import cache as answer_cache
from app.services import demo as demo_service
from app.services.evidence import fetch_evidence
from app.services.gemini import (
    CLAIMS_RESPONSE_SCHEMA,
    VERIFICATION_RESPONSE_SCHEMA,
    GeminiError,
    GeminiParseError,
    generate_json,
)
from app.services.store import new_id, save_verification, utc_now_iso
from app.services.text_utils import extract_claims_heuristic, make_title

logger = logging.getLogger("veritasai.verification")


class VerificationUnavailable(Exception):
    """No analysis could be produced (e.g. model chain unreachable)."""


_SYSTEM_RULES = """You are VeritasAI, a careful misinformation-analysis assistant.
Analyse the content and return ONLY a JSON object matching the requested schema.

Hard rules:
- "verdict" must be exactly one of: TRUE, FALSE, MISLEADING, PARTIALLY_TRUE, UNVERIFIED.
- NEVER fabricate sources, URLs, publication dates, statistics, quotes, or evidence.
  You have no browsing access in this task: leave every supporting_sources and
  contradicting_sources list empty, and do not cite any source by name or URL.
- Base the verdict only on the content itself and well-established knowledge.
- Verdict meanings — judge the CORE assertion of the claim:
  TRUE: the core assertion is accurate (minor imprecision does not change this).
  FALSE: the core assertion is contradicted by established facts, even if a
    minor detail in it happens to be true.
  PARTIALLY_TRUE: substantial parts are both accurate and inaccurate, or the
    claim holds only under conditions it does not state.
  MISLEADING: the literal wording is defensible, but framing, omission, or
    cherry-picking creates a false impression.
  Do not pick PARTIALLY_TRUE or MISLEADING merely to be safe: if the core
  assertion is false, say FALSE; if it is accurate, say TRUE.
- Commit to a verdict. A claim being specific, numeric, dated, or impossible
  to browse-check is NOT by itself a reason for UNVERIFIED: use your best
  judgement from well-established knowledge, plausibility, and the content's
  internal consistency, and express uncertainty through a lower "confidence"
  and an honest "summary" instead of abstaining. Reserve UNVERIFIED for
  content with no checkable factual assertion (pure opinion, prediction, or
  value judgement), claims about private matters that cannot be known, or
  content too vague to identify what is being claimed — and say which.
- If a claim appears to come from an earlier period, judge it by the facts of
  that period when you can infer it. If it is time-sensitive and the period is
  unclear, say so in "summary" and lower the confidence rather than silently
  applying today's facts.
- For attributed claims ("X said ...", "Says X ..."), judge the accuracy of
  the underlying assertion; note attribution uncertainty in "summary" instead
  of abstaining over it.
- Communicate uncertainty honestly in "summary" and per-claim "explanation".
- "confidence" and "credibility_score" are numbers from 0 to 100.
  credibility_score reflects how trustworthy the content appears overall.
  Calibrate "confidence": 90-100 only for settled, widely documented facts;
  70-89 for a strong judgement; 55-69 for leaning one way; 40-54 for a
  genuinely uncertain best judgement. Never give 90+ to a specific statistic,
  quote, or date you cannot recall exactly. Confidence below 40 belongs only
  with UNVERIFIED.
- Extract the main factual claims (at most 6) into "claims", each with its own
  verdict, confidence, evidence (a short note on what supports/refutes it, or
  why it cannot be checked — never an invented citation), and explanation.
- "risk_factors": short labels for manipulation/misleading signals present
  (e.g. "Sensational language", "No sources cited", "Out-of-context framing").
  Use an empty list if none are present.
- "reasoning": short bullet-style strings explaining how you reached the verdict.
- "score_breakdown": evidence_quality, source_reliability, claim_consistency,
  context_completeness, each 0-100. With no retrieved evidence, evidence_quality
  and source_reliability should be low.
- "recommendation": one or two sentences telling the reader what to do next.
- For images: fill "image_analysis" with ocr_text (text actually visible,
  verbatim), detected_claims, context_analysis, potential_risk
  (low/medium/high/unknown) and confidence. Never claim an image is
  manipulated, AI-generated, or authentic based on uncertainty alone; if you
  cannot tell, say so and use potential_risk "unknown".
- For non-image content, set "image_analysis" to null.
"""


def _build_prompt(input_type: str, content: str, extra_context: str = "") -> str:
    today = datetime.now(timezone.utc).date().isoformat()
    return (
        f"{_SYSTEM_RULES}\nToday's date (UTC) is {today}. Do not invent "
        f"events or dates after your knowledge.\n\n"
        f"Input type: {input_type}\n{extra_context}\n"
        f"--- CONTENT START ---\n{content}\n--- CONTENT END ---\n"
        "Return only the JSON object."
    )


def _unverified_fallback(reason: str, content: str) -> AIAnalysis:
    claim_texts = extract_claims_heuristic(content)
    return AIAnalysis(
        verdict=Verdict.UNVERIFIED,
        confidence=20,
        credibility_score=50,
        summary=(
            "This content could not be verified automatically. "
            f"{reason} Treat the claims as unconfirmed until you can check "
            "them against trusted sources."
        ),
        claims=[
            ClaimResult(
                claim=claim,
                verdict=Verdict.UNVERIFIED,
                confidence=20,
                evidence="",
                supporting_sources=[],
                contradicting_sources=[],
                explanation="Not assessed: the automated analysis was inconclusive.",
            )
            for claim in claim_texts
        ],
        risk_factors=["Automated analysis inconclusive"],
        reasoning=[reason],
        score_breakdown=ScoreBreakdown(
            evidence_quality=5,
            source_reliability=5,
            claim_consistency=20,
            context_completeness=20,
        ),
        recommendation=(
            "Cross-check these claims with trusted news outlets or official "
            "sources before believing or sharing them."
        ),
    )


async def _analyse(
    input_type: str,
    content: str,
    *,
    extra_context: str = "",
    image_bytes: bytes | None = None,
    image_mime_type: str | None = None,
    demo_text: str | None = None,
) -> tuple[AIAnalysis, bool]:
    """Return (analysis, is_demo)."""
    if settings.demo_mode:
        if input_type == "image":
            return demo_service.demo_image_analysis(demo_text), True
        return demo_service.demo_analysis(content, input_type=input_type), True

    if not settings.gemini_api_key:
        raise VerificationUnavailable(
            "Verification is not configured: no Gemini API key is set and "
            "demo mode is disabled."
        )

    prompt = _build_prompt(input_type, content, extra_context)
    try:
        raw = await generate_json(
            prompt,
            response_schema=VERIFICATION_RESPONSE_SCHEMA,
            image_bytes=image_bytes,
            image_mime_type=image_mime_type,
        )
    except GeminiParseError:
        logger.warning("Gemini returned unparseable JSON; using UNVERIFIED fallback")
        return (
            _unverified_fallback(
                "The AI model returned a response that could not be parsed.",
                demo_text or content,
            ),
            False,
        )
    except GeminiError as exc:
        raise VerificationUnavailable(
            "The verification service is temporarily unavailable. "
            "Please try again in a moment."
        ) from exc

    try:
        analysis = AIAnalysis.model_validate(raw)
    except ValidationError:
        logger.warning("Gemini JSON failed schema validation; using fallback")
        return (
            _unverified_fallback(
                "The AI model's response did not match the expected format.",
                demo_text or content,
            ),
            False,
        )
    if not analysis.summary.strip():
        analysis.summary = (
            "The analysis completed but produced no summary; treat the "
            "verdict with caution."
        )
    return analysis, False


async def run_verification(
    input_type: str,
    content: str,
    *,
    title: str,
    user_id: str | None = None,
    article: ArticleMetadata | None = None,
    input_url: str | None = None,
    image_bytes: bytes | None = None,
    image_mime_type: str | None = None,
    image_meta: dict | None = None,
    extra_context: str = "",
    demo_text: str | None = None,
    force_refresh: bool = False,
) -> VerificationResponse:
    # Same-question cache: a repeat question replays the stored answer
    # (flagged cached=true) instead of a fresh Gemini call. Demo mode
    # never reads or writes the cache, and force_refresh bypasses it
    # (the labelled evaluation must, or it measures replayed answers).
    key = answer_cache.cache_key(
        input_type,
        content=content,
        input_url=input_url,
        image_bytes=image_bytes,
        accompanying_text=demo_text,
    )
    if not force_refresh and not settings.demo_mode:
        hit = answer_cache.lookup(key)
        if hit is not None:
            # Fresh id/timestamp for this request's history entry; the
            # verdict content is the stored answer, flagged as cached.
            hit["id"] = new_id()
            hit["created_at"] = utc_now_iso()
            response = VerificationResponse.model_validate(hit)
            save_verification(
                response.model_dump(mode="json"),
                user_id=user_id,
                input_text=content if input_type == "text" else demo_text,
                input_url=input_url,
                image_meta=image_meta,
            )
            return response

    analysis, is_demo = await _analyse(
        input_type,
        content,
        extra_context=extra_context,
        image_bytes=image_bytes,
        image_mime_type=image_mime_type,
        demo_text=demo_text,
    )

    # Evidence only ever comes from a real provider, never from the model.
    claim_texts = [claim.claim for claim in analysis.claims]
    if is_demo:
        evidence, evidence_configured = [], False
    else:
        evidence, evidence_configured = await fetch_evidence(claim_texts)
    if not evidence:
        for claim in analysis.claims:
            claim.supporting_sources = []
            claim.contradicting_sources = []

    image_analysis: ImageAnalysis | None = None
    if input_type == "image":
        image_analysis = analysis.image_analysis or ImageAnalysis(
            ocr_text="",
            detected_claims=claim_texts,
            context_analysis=(
                "No detailed image context was returned by the analysis."
            ),
            potential_risk="unknown",
            confidence=analysis.confidence,
        )

    response = VerificationResponse(
        id=new_id(),
        created_at=utc_now_iso(),
        input_type=input_type,
        title=make_title(title),
        verdict=analysis.verdict,
        confidence=analysis.confidence,
        credibility_score=analysis.credibility_score,
        summary=analysis.summary,
        claims=analysis.claims,
        evidence=evidence,
        sources=evidence,
        risk_factors=analysis.risk_factors,
        reasoning=analysis.reasoning,
        score_breakdown=analysis.score_breakdown,
        image_analysis=image_analysis,
        article=article,
        recommendation=analysis.recommendation,
        demo=is_demo,
        evidence_configured=evidence_configured,
    )
    payload = response.model_dump(mode="json")
    # remember() itself excludes demo and UNVERIFIED results.
    answer_cache.remember(key, payload)
    save_verification(
        payload,
        user_id=user_id,
        input_text=content if input_type == "text" else demo_text,
        input_url=input_url,
        image_meta=image_meta,
    )
    return response


async def extract_claims(text: str) -> list[str]:
    """Claim extraction only (demo/heuristic when no live model)."""
    if settings.demo_mode or not settings.gemini_api_key:
        if settings.demo_mode:
            return extract_claims_heuristic(text)
        raise VerificationUnavailable(
            "Claim extraction is not configured: no Gemini API key is set "
            "and demo mode is disabled."
        )
    prompt = (
        "Extract the main factual claims from the content below. Return "
        'ONLY JSON: {"claims": ["...", "..."]} with at most 8 claims, each '
        "a single self-contained sentence. Do not add claims that are not "
        f"in the content.\n\n--- CONTENT START ---\n{text}\n--- CONTENT END ---"
    )
    try:
        raw = await generate_json(prompt, response_schema=CLAIMS_RESPONSE_SCHEMA)
    except GeminiParseError:
        return extract_claims_heuristic(text)
    except GeminiError as exc:
        raise VerificationUnavailable(
            "The verification service is temporarily unavailable. "
            "Please try again in a moment."
        ) from exc
    claims = raw.get("claims")
    if not isinstance(claims, list):
        return extract_claims_heuristic(text)
    cleaned = [str(c).strip()[:500] for c in claims if str(c).strip()]
    return cleaned[:8] or extract_claims_heuristic(text)
