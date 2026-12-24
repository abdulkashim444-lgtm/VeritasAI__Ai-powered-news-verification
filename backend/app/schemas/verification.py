"""Verification response contract and request schemas.

All scores (confidence, credibility_score, score_breakdown, reliability)
are on a 0-100 scale.  Values arriving in a 0-1 range from the model are
normalised to 0-100.
"""

from __future__ import annotations

from enum import Enum
from typing import Any

from pydantic import BaseModel, ConfigDict, Field, field_validator

TEXT_MIN_LENGTH = 10
TEXT_MAX_LENGTH = 20_000


class Verdict(str, Enum):
    TRUE = "TRUE"
    FALSE = "FALSE"
    MISLEADING = "MISLEADING"
    PARTIALLY_TRUE = "PARTIALLY_TRUE"
    UNVERIFIED = "UNVERIFIED"


def _normalise_score(value: Any) -> float:
    try:
        number = float(value)
    except (TypeError, ValueError):
        return 0.0
    if 0 < number <= 1:
        number *= 100
    return round(max(0.0, min(100.0, number)), 1)


class _ScoreModel(BaseModel):
    model_config = ConfigDict(extra="ignore")


class ClaimResult(_ScoreModel):
    claim: str = ""
    verdict: Verdict = Verdict.UNVERIFIED
    confidence: float = 0.0
    evidence: str = ""
    supporting_sources: list[str] = Field(default_factory=list)
    contradicting_sources: list[str] = Field(default_factory=list)
    explanation: str = ""

    @field_validator("confidence", mode="before")
    @classmethod
    def _confidence(cls, value: Any) -> float:
        return _normalise_score(value)

    @field_validator("verdict", mode="before")
    @classmethod
    def _verdict(cls, value: Any) -> Any:
        if isinstance(value, str):
            normalised = value.strip().upper().replace(" ", "_").replace("-", "_")
            aliases = {
                "PARTIALLYTRUE": "PARTIALLY_TRUE",
                "PARTIAL": "PARTIALLY_TRUE",
                "MOSTLY_TRUE": "PARTIALLY_TRUE",
                "MOSTLY_FALSE": "MISLEADING",
                "UNKNOWN": "UNVERIFIED",
                "UNVERIFIABLE": "UNVERIFIED",
            }
            normalised = aliases.get(normalised, normalised)
            if normalised in Verdict.__members__:
                return normalised
            return Verdict.UNVERIFIED
        return value


class EvidenceItem(_ScoreModel):
    title: str = ""
    domain: str = ""
    source_type: str = "web"
    published_at: str | None = None
    stance: str = "neutral"  # supporting | contradicting | neutral
    reliability: float = 0.0
    url: str = ""

    @field_validator("reliability", mode="before")
    @classmethod
    def _reliability(cls, value: Any) -> float:
        return _normalise_score(value)


class ScoreBreakdown(_ScoreModel):
    evidence_quality: float = 0.0
    source_reliability: float = 0.0
    claim_consistency: float = 0.0
    context_completeness: float = 0.0

    @field_validator(
        "evidence_quality",
        "source_reliability",
        "claim_consistency",
        "context_completeness",
        mode="before",
    )
    @classmethod
    def _scores(cls, value: Any) -> float:
        return _normalise_score(value)


class ImageAnalysis(_ScoreModel):
    ocr_text: str = ""
    detected_claims: list[str] = Field(default_factory=list)
    context_analysis: str = ""
    potential_risk: str = "unknown"  # low | medium | high | unknown
    confidence: float = 0.0

    @field_validator("confidence", mode="before")
    @classmethod
    def _confidence(cls, value: Any) -> float:
        return _normalise_score(value)


class ArticleMetadata(_ScoreModel):
    title: str | None = None
    publisher: str | None = None
    domain: str = ""
    author: str | None = None
    published_at: str | None = None
    length: int = 0
    claims_detected: int = 0


class VerificationResponse(_ScoreModel):
    id: str
    created_at: str
    input_type: str  # text | url | image
    title: str
    verdict: Verdict
    confidence: float
    credibility_score: float
    summary: str
    claims: list[ClaimResult] = Field(default_factory=list)
    evidence: list[EvidenceItem] = Field(default_factory=list)
    sources: list[EvidenceItem] = Field(default_factory=list)
    risk_factors: list[str] = Field(default_factory=list)
    reasoning: list[str] = Field(default_factory=list)
    score_breakdown: ScoreBreakdown = Field(default_factory=ScoreBreakdown)
    image_analysis: ImageAnalysis | None = None
    article: ArticleMetadata | None = None
    recommendation: str = ""
    demo: bool = False
    evidence_configured: bool = False
    # True when this is a stored answer replayed from the same-question
    # cache instead of a fresh analysis; cached_at is when it was stored.
    cached: bool = False
    cached_at: str | None = None

    @field_validator("confidence", "credibility_score", mode="before")
    @classmethod
    def _scores(cls, value: Any) -> float:
        return _normalise_score(value)

    @field_validator("verdict", mode="before")
    @classmethod
    def _verdict(cls, value: Any) -> Any:
        return ClaimResult._verdict(value)


class AIAnalysis(_ScoreModel):
    """The subset of fields the model is asked to produce.

    ``evidence`` / ``sources`` are intentionally absent: the model must
    never invent them, and the service strips them even if returned.
    """

    verdict: Verdict = Verdict.UNVERIFIED
    confidence: float = 0.0
    credibility_score: float = 50.0
    summary: str = ""
    claims: list[ClaimResult] = Field(default_factory=list)
    risk_factors: list[str] = Field(default_factory=list)
    reasoning: list[str] = Field(default_factory=list)
    score_breakdown: ScoreBreakdown = Field(default_factory=ScoreBreakdown)
    image_analysis: ImageAnalysis | None = None
    recommendation: str = ""

    @field_validator("confidence", "credibility_score", mode="before")
    @classmethod
    def _scores(cls, value: Any) -> float:
        return _normalise_score(value)

    @field_validator("verdict", mode="before")
    @classmethod
    def _verdict(cls, value: Any) -> Any:
        return ClaimResult._verdict(value)


# -- Requests ------------------------------------------------------------

class TextVerifyRequest(BaseModel):
    text: str = Field(min_length=TEXT_MIN_LENGTH, max_length=TEXT_MAX_LENGTH)
    # Bypass the same-question answer cache and analyse fresh. The
    # labelled evaluation must set this, or it measures replayed answers.
    force_refresh: bool = False

    @field_validator("text", mode="before")
    @classmethod
    def _strip(cls, value: Any) -> Any:
        return value.strip() if isinstance(value, str) else value


class UrlVerifyRequest(BaseModel):
    url: str = Field(min_length=4, max_length=2048)
    force_refresh: bool = False

    @field_validator("url", mode="before")
    @classmethod
    def _strip(cls, value: Any) -> Any:
        return value.strip() if isinstance(value, str) else value


class ClaimsRequest(TextVerifyRequest):
    pass
