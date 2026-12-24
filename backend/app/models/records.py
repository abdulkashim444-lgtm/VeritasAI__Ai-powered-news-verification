"""Record dataclasses and the PostgreSQL DDL.

``SQL_SCHEMA`` mirrors ``database/schema.sql`` (keep the two in sync); the
store executes it with ``IF NOT EXISTS`` guards so a fresh database works
without a separate migration step.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any

SQL_SCHEMA = """
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY,
    email TEXT NOT NULL,
    name TEXT,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
    google_id TEXT UNIQUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email_lower ON users (lower(email));

CREATE TABLE IF NOT EXISTS verifications (
    id UUID PRIMARY KEY,
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    input_type TEXT NOT NULL CHECK (input_type IN ('text', 'url', 'image')),
    title TEXT NOT NULL DEFAULT '',
    input_text TEXT,
    input_url TEXT,
    verdict TEXT NOT NULL CHECK (verdict IN
        ('TRUE', 'FALSE', 'MISLEADING', 'PARTIALLY_TRUE', 'UNVERIFIED')),
    confidence DOUBLE PRECISION NOT NULL DEFAULT 0
        CHECK (confidence >= 0 AND confidence <= 100),
    credibility_score DOUBLE PRECISION NOT NULL DEFAULT 0
        CHECK (credibility_score >= 0 AND credibility_score <= 100),
    summary TEXT NOT NULL DEFAULT '',
    recommendation TEXT NOT NULL DEFAULT '',
    risk_factors JSONB NOT NULL DEFAULT '[]'::jsonb,
    reasoning JSONB NOT NULL DEFAULT '[]'::jsonb,
    score_breakdown JSONB NOT NULL DEFAULT '{}'::jsonb,
    article JSONB,
    image_analysis JSONB,
    demo BOOLEAN NOT NULL DEFAULT FALSE,
    evidence_configured BOOLEAN NOT NULL DEFAULT FALSE,
    payload JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_verifications_user_created
    ON verifications (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_verifications_created
    ON verifications (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_verifications_verdict
    ON verifications (verdict);

CREATE TABLE IF NOT EXISTS claims (
    id UUID PRIMARY KEY,
    verification_id UUID NOT NULL REFERENCES verifications(id) ON DELETE CASCADE,
    claim TEXT NOT NULL,
    verdict TEXT NOT NULL CHECK (verdict IN
        ('TRUE', 'FALSE', 'MISLEADING', 'PARTIALLY_TRUE', 'UNVERIFIED')),
    confidence DOUBLE PRECISION NOT NULL DEFAULT 0
        CHECK (confidence >= 0 AND confidence <= 100),
    evidence TEXT NOT NULL DEFAULT '',
    explanation TEXT NOT NULL DEFAULT '',
    supporting_sources JSONB NOT NULL DEFAULT '[]'::jsonb,
    contradicting_sources JSONB NOT NULL DEFAULT '[]'::jsonb,
    position INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_claims_verification ON claims (verification_id);

CREATE TABLE IF NOT EXISTS sources (
    id UUID PRIMARY KEY,
    domain TEXT NOT NULL,
    name TEXT,
    source_type TEXT NOT NULL DEFAULT 'web',
    reliability DOUBLE PRECISION CHECK (reliability >= 0 AND reliability <= 100),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_sources_domain ON sources (lower(domain));

CREATE TABLE IF NOT EXISTS evidence (
    id UUID PRIMARY KEY,
    verification_id UUID NOT NULL REFERENCES verifications(id) ON DELETE CASCADE,
    source_id UUID REFERENCES sources(id) ON DELETE SET NULL,
    title TEXT NOT NULL DEFAULT '',
    domain TEXT NOT NULL DEFAULT '',
    source_type TEXT NOT NULL DEFAULT 'web',
    url TEXT NOT NULL DEFAULT '',
    published_at TIMESTAMPTZ,
    stance TEXT NOT NULL DEFAULT 'neutral'
        CHECK (stance IN ('supporting', 'contradicting', 'neutral')),
    reliability DOUBLE PRECISION NOT NULL DEFAULT 0
        CHECK (reliability >= 0 AND reliability <= 100),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_evidence_verification ON evidence (verification_id);

CREATE TABLE IF NOT EXISTS verification_sources (
    verification_id UUID NOT NULL REFERENCES verifications(id) ON DELETE CASCADE,
    source_id UUID NOT NULL REFERENCES sources(id) ON DELETE CASCADE,
    stance TEXT NOT NULL DEFAULT 'neutral'
        CHECK (stance IN ('supporting', 'contradicting', 'neutral')),
    PRIMARY KEY (verification_id, source_id, stance)
);

CREATE TABLE IF NOT EXISTS images (
    id UUID PRIMARY KEY,
    verification_id UUID REFERENCES verifications(id) ON DELETE CASCADE,
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    filename TEXT,
    content_type TEXT NOT NULL,
    size_bytes INTEGER NOT NULL DEFAULT 0,
    ocr_text TEXT NOT NULL DEFAULT '',
    detected_claims JSONB NOT NULL DEFAULT '[]'::jsonb,
    context_analysis TEXT NOT NULL DEFAULT '',
    potential_risk TEXT NOT NULL DEFAULT 'unknown',
    confidence DOUBLE PRECISION NOT NULL DEFAULT 0
        CHECK (confidence >= 0 AND confidence <= 100),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_images_verification ON images (verification_id);

CREATE TABLE IF NOT EXISTS analysis_events (
    id UUID PRIMARY KEY,
    verification_id UUID REFERENCES verifications(id) ON DELETE CASCADE,
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    event_type TEXT NOT NULL,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_analysis_events_verification
    ON analysis_events (verification_id);
CREATE INDEX IF NOT EXISTS idx_analysis_events_created

CREATE TABLE IF NOT EXISTS answer_cache (
    cache_key TEXT PRIMARY KEY,
    payload JSONB NOT NULL,
    cached_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
    ON analysis_events (created_at DESC);
"""


@dataclass
class UserRecord:
    id: str
    email: str
    password_hash: str
    name: str | None = None
    role: str = "user"
    created_at: str = ""

    def public(self) -> dict[str, Any]:
        return {
            "id": self.id,
            "email": self.email,
            "name": self.name,
            "role": self.role,
            "created_at": self.created_at,
        }


@dataclass
class VerificationRecord:
    """A stored verification: full response payload plus ownership."""

    payload: dict[str, Any]
    user_id: str | None = None
    input_text: str | None = None
    input_url: str | None = None
    image_meta: dict[str, Any] | None = field(default=None)
