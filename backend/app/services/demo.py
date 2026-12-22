"""Deterministic demo-mode analyses.

Used when no Gemini key is configured or DEMO_MODE=true.  Every result is
labelled ``demo: true``, carries no evidence/sources, and states plainly in
the summary that it is a sample analysis, not a real fact-check.  Verdicts
come from a few canned known examples plus simple sensational-language
heuristics; anything else is honestly UNVERIFIED.
"""

from __future__ import annotations

from app.schemas.verification import (
    AIAnalysis,
    ClaimResult,
    ImageAnalysis,
    ScoreBreakdown,
    Verdict,
)
from app.services.text_utils import extract_claims_heuristic

_DEMO_NOTE = (
    "Demo mode: this is a sample analysis generated without a live AI "
    "model or evidence search, so it is not a real fact-check."
)

# Canned, well-established examples so the demo can show TRUE/FALSE states.
_CANNED: list[tuple[tuple[str, ...], Verdict, float, float, str]] = [
    (
        ("earth is flat", "flat earth"),
        Verdict.FALSE,
        92,
        8,
        "The Earth is an oblate spheroid; the flat-Earth claim contradicts "
        "basic, well-established evidence.",
    ),
    (
        ("earth orbits the sun", "earth revolves around the sun"),
        Verdict.TRUE,
        95,
        96,
        "The Earth orbits the Sun — a well-established astronomical fact.",
    ),
    (
        ("water boils at 100", "water boils at 100°c", "water boils at 100 degrees"),
        Verdict.TRUE,
        90,
        92,
        "At standard atmospheric pressure, water boils at 100°C.",
    ),
    (
        ("vaccines cause autism", "vaccine causes autism"),
        Verdict.FALSE,
        90,
        10,
        "Large studies have found no causal link between vaccines and autism.",
    ),
    (
        ("5g causes covid", "5g spreads coronavirus", "5g causes coronavirus"),
        Verdict.FALSE,
        92,
        6,
        "Viruses are not transmitted by radio waves; this claim is false.",
    ),
]

_SENSATIONAL = [
    "100% guaranteed",
    "guaranteed",
    "miracle",
    "secret",
    "shocking",
    "they don't want you to know",
    "they dont want you to know",
    "cure all",
    "cures all",
    "free money",
    "act now",
    "limited time",
    "breaking!!!",
    "unbelievable",
    "doctors hate",
    "one weird trick",
    "earn money fast",
    "double your money",
]

_ABSOLUTE = ["always", "never", "everyone", "nobody", "all ", "none ", "proven fact"]


def _signals(text: str) -> tuple[list[str], int]:
    lowered = text.lower()
    risk: list[str] = []
    score = 0
    hits = [phrase for phrase in _SENSATIONAL if phrase in lowered]
    if hits:
        risk.append("Sensational or promotional language")
        score += len(hits)
    if any(word in lowered for word in _ABSOLUTE):
        risk.append("Absolute claims without qualification")
        score += 1
    letters = [c for c in text if c.isalpha()]
    if letters and sum(c.isupper() for c in letters) / len(letters) > 0.5 and len(letters) > 20:
        risk.append("Excessive capitalisation")
        score += 1
    if text.count("!") >= 3:
        risk.append("Excessive exclamation")
        score += 1
    if "http://" not in lowered and "https://" not in lowered:
        risk.append("No sources cited in the content")
    return risk, score


def demo_analysis(text: str, *, input_type: str = "text") -> AIAnalysis:
    lowered = text.lower()
    risk_factors, sensational_score = _signals(text)
    claim_texts = extract_claims_heuristic(text)

    verdict = Verdict.UNVERIFIED
    confidence, credibility = 35.0, 50.0
    explanation = (
        "No live model or evidence search is available in demo mode, so "
        "this content could not be verified."
    )
    for phrases, canned_verdict, canned_conf, canned_cred, canned_why in _CANNED:
        if any(phrase in lowered for phrase in phrases):
            verdict, confidence, credibility = canned_verdict, canned_conf, canned_cred
            explanation = canned_why
            break
    else:
        if sensational_score >= 2:
            verdict = Verdict.MISLEADING
            confidence, credibility = 62.0, 34.0
            explanation = (
                "The content uses sensational or absolute language typical "
                "of misleading posts; treat its claims with caution."
            )
        elif sensational_score == 1:
            verdict = Verdict.PARTIALLY_TRUE
            confidence, credibility = 48.0, 55.0
            explanation = (
                "Some phrasing suggests exaggeration; parts may be true "
                "but the framing is not fully reliable."
            )

    claims = [
        ClaimResult(
            claim=claim,
            verdict=verdict,
            confidence=confidence,
            evidence="",
            supporting_sources=[],
            contradicting_sources=[],
            explanation=f"{explanation} (Demo assessment.)",
        )
        for claim in claim_texts
    ]
    return AIAnalysis(
        verdict=verdict,
        confidence=confidence,
        credibility_score=credibility,
        summary=f"{explanation} {_DEMO_NOTE}",
        claims=claims,
        risk_factors=risk_factors,
        reasoning=[
            "Demo heuristic analysis only — no evidence was retrieved.",
            f"Detected {len(claim_texts)} claim(s) by sentence splitting.",
            *([f"Risk signals: {', '.join(risk_factors)}."] if risk_factors else []),
        ],
        score_breakdown=ScoreBreakdown(
            evidence_quality=10,
            source_reliability=10,
            claim_consistency=round(credibility * 0.8, 1),
            context_completeness=30 if input_type == "url" else 20,
        ),
        recommendation=(
            "Configure a Gemini API key for a real analysis, and cross-check "
            "important claims with trusted sources before sharing."
        ),
    )


def demo_image_analysis(optional_text: str | None) -> AIAnalysis:
    """Demo sample for image uploads (no OCR/vision is performed)."""
    text = (optional_text or "").strip()
    base = demo_analysis(text, input_type="image") if text else None
    risk = "unknown"
    if base is not None and base.verdict in (Verdict.MISLEADING, Verdict.FALSE):
        risk = "high"
    elif base is not None and base.verdict == Verdict.PARTIALLY_TRUE:
        risk = "medium"
    image_analysis = ImageAnalysis(
        ocr_text="",
        detected_claims=extract_claims_heuristic(text) if text else [],
        context_analysis=(
            "Demo mode: the image was not actually analysed (no vision "
            "model configured), so nothing can be said about its content "
            "or authenticity."
        ),
        potential_risk=risk,
        confidence=20,
    )
    if base is None:
        base = AIAnalysis(
            verdict=Verdict.UNVERIFIED,
            confidence=20,
            credibility_score=50,
            summary=(
                "The image could not be assessed in demo mode. " + _DEMO_NOTE
            ),
            claims=[],
            risk_factors=["Image content not analysed in demo mode"],
            reasoning=["No vision model is configured in demo mode."],
            score_breakdown=ScoreBreakdown(
                evidence_quality=5,
                source_reliability=5,
                claim_consistency=20,
                context_completeness=10,
            ),
            recommendation=(
                "Configure a Gemini API key for image analysis, and check "
                "the image's original source before sharing."
            ),
        )
    base.image_analysis = image_analysis
    return base

