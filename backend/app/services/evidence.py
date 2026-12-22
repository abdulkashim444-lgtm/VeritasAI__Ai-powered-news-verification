"""Evidence retrieval hook.

No search provider is wired up yet.  Until ``EVIDENCE_SEARCH_API_KEY`` is
configured *and* a provider is implemented here, evidence is always an
empty list with ``evidence_configured=False`` — VeritasAI never invents
sources, URLs, or dates.

To add a provider later: implement ``_search_provider`` to call the real
search API with the configured key and map results to ``EvidenceItem``
(title/domain/source_type/published_at/stance/reliability/url) using only
values returned by that API.
"""

from __future__ import annotations

import logging

from app.core.config import settings
from app.schemas.verification import EvidenceItem

logger = logging.getLogger("veritasai.evidence")


async def _search_provider(claims: list[str]) -> list[EvidenceItem]:
    """STUB: no provider implemented yet; returns no evidence."""
    logger.info(
        "Evidence search key is set but no provider is implemented; "
        "returning no evidence rather than fabricating any."
    )
    return []


async def fetch_evidence(claims: list[str]) -> tuple[list[EvidenceItem], bool]:
    """Return (evidence, evidence_configured)."""
    if not settings.evidence_configured:
        return [], False
    return await _search_provider(claims), True
