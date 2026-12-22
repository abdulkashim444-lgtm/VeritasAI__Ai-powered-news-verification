"""Small deterministic text helpers shared by demo mode and fallbacks."""

from __future__ import annotations

import re

_SENTENCE_SPLIT = re.compile(r"(?<=[.!?।])\s+|\n+")


def split_sentences(text: str) -> list[str]:
    parts = [part.strip(" \t-•*") for part in _SENTENCE_SPLIT.split(text.strip())]
    return [part for part in parts if len(part) >= 12]


def extract_claims_heuristic(text: str, limit: int = 5) -> list[str]:
    """Sentence-split claim extraction (demo mode / AI fallback)."""
    sentences = split_sentences(text)
    if not sentences and text.strip():
        sentences = [text.strip()]
    # Prefer declarative-looking sentences; keep original order.
    declarative = [s for s in sentences if not s.endswith("?")]
    chosen = declarative or sentences
    return [s[:500] for s in chosen[:limit]]


def make_title(text: str, fallback: str = "Verification") -> str:
    cleaned = " ".join(text.strip().split())
    if not cleaned:
        return fallback
    if len(cleaned) <= 90:
        return cleaned
    return cleaned[:87].rstrip() + "…"
