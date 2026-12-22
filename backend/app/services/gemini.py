"""Google Gemini REST client (generateContent).

- Structured JSON via ``responseMimeType: application/json`` plus a
  ``responseSchema`` when the caller supplies one; if the API rejects the
  schema (HTTP 400) the request is retried prompt-enforced-JSON only.
- Model fallback chain on 429/404/503 (and timeouts/network errors).
- The API key travels in the ``x-goog-api-key`` header and is never logged.
"""

from __future__ import annotations

import base64
import json
import logging
import re

import httpx

from app.core.config import settings

logger = logging.getLogger("veritasai.gemini")

_API_BASE = "https://generativelanguage.googleapis.com/v1beta/models"
_FALLBACK_STATUSES = {404, 429, 503}


class GeminiError(Exception):
    """Raised when every model in the chain fails or no key is configured."""

    def __init__(self, message: str, status_code: int | None = None):
        super().__init__(message)
        self.status_code = status_code


class GeminiParseError(GeminiError):
    """The model replied, but the reply was not usable JSON."""


def _extract_json(text: str) -> dict:
    cleaned = text.strip()
    cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned)
    cleaned = re.sub(r"\s*```$", "", cleaned)
    try:
        parsed = json.loads(cleaned)
    except json.JSONDecodeError:
        start, end = cleaned.find("{"), cleaned.rfind("}")
        if start == -1 or end <= start:
            raise GeminiParseError("Model response did not contain JSON.")
        try:
            parsed = json.loads(cleaned[start : end + 1])
        except json.JSONDecodeError as exc:
            raise GeminiParseError("Model response was not valid JSON.") from exc
    if not isinstance(parsed, dict):
        raise GeminiParseError("Model response JSON was not an object.")
    return parsed


def _response_text(payload: dict) -> str:
    candidates = payload.get("candidates") or []
    if not candidates:
        raise GeminiParseError("Model returned no candidates.")
    parts = (candidates[0].get("content") or {}).get("parts") or []
    text = "".join(part.get("text", "") for part in parts if isinstance(part, dict))
    if not text.strip():
        raise GeminiParseError("Model returned an empty response.")
    return text


async def generate_json(
    prompt: str,
    *,
    response_schema: dict | None = None,
    image_bytes: bytes | None = None,
    image_mime_type: str | None = None,
) -> dict:
    """Ask Gemini for a JSON object, walking the model fallback chain."""
    api_key = settings.gemini_api_key
    if not api_key:
        raise GeminiError("Gemini API key is not configured.")

    parts: list[dict] = [{"text": prompt}]
    if image_bytes is not None and image_mime_type:
        parts.append(
            {
                "inline_data": {
                    "mime_type": image_mime_type,
                    "data": base64.b64encode(image_bytes).decode("ascii"),
                }
            }
        )

    last_error: GeminiError | None = None
    async with httpx.AsyncClient(timeout=settings.gemini_timeout_seconds, trust_env=False) as client:
        for model in settings.gemini_models:
            schema = response_schema
            # At most two attempts per model: with schema, then without it
            # if the API rejects the schema itself.
            for _attempt in range(2):
                generation_config: dict = {
                    "responseMimeType": "application/json",
                    "temperature": 0.2,
                }
                if schema is not None:
                    generation_config["responseSchema"] = schema
                body = {
                    "contents": [{"parts": parts}],
                    "generationConfig": generation_config,
                }
                try:
                    response = await client.post(
                        f"{_API_BASE}/{model}:generateContent",
                        json=body,
                        headers={
                            "x-goog-api-key": api_key,
                            "Content-Type": "application/json",
                        },
                    )
                except (httpx.TimeoutException, httpx.TransportError) as exc:
                    logger.warning(
                        "Gemini model %s unreachable (%s); trying next model",
                        model,
                        type(exc).__name__,
                    )
                    last_error = GeminiError(
                        "Verification service is temporarily unreachable."
                    )
                    break  # next model

                if response.status_code == 200:
                    try:
                        payload = response.json()
                    except ValueError as exc:
                        raise GeminiParseError(
                            "Model response was not valid JSON."
                        ) from exc
                    return _extract_json(_response_text(payload))

                logger.warning(
                    "Gemini model %s returned HTTP %s",
                    model,
                    response.status_code,
                )
                if response.status_code == 400 and schema is not None:
                    schema = None
                    continue  # retry this model without responseSchema
                last_error = GeminiError(
                    "Verification service returned an error.",
                    status_code=response.status_code,
                )
                if response.status_code in _FALLBACK_STATUSES:
                    break  # next model
                raise last_error

    raise last_error or GeminiError("Verification service is unavailable.")


# Gemini responseSchema for the AIAnalysis contract (uppercase type names
# per the Gemini API).  Evidence/sources are deliberately absent.
VERIFICATION_RESPONSE_SCHEMA: dict = {
    "type": "OBJECT",
    "properties": {
        "verdict": {
            "type": "STRING",
            "enum": ["TRUE", "FALSE", "MISLEADING", "PARTIALLY_TRUE", "UNVERIFIED"],
        },
        "confidence": {"type": "NUMBER"},
        "credibility_score": {"type": "NUMBER"},
        "summary": {"type": "STRING"},
        "claims": {
            "type": "ARRAY",
            "items": {
                "type": "OBJECT",
                "properties": {
                    "claim": {"type": "STRING"},
                    "verdict": {
                        "type": "STRING",
                        "enum": [
                            "TRUE",
                            "FALSE",
                            "MISLEADING",
                            "PARTIALLY_TRUE",
                            "UNVERIFIED",
                        ],
                    },
                    "confidence": {"type": "NUMBER"},
                    "evidence": {"type": "STRING"},
                    "supporting_sources": {"type": "ARRAY", "items": {"type": "STRING"}},
                    "contradicting_sources": {
                        "type": "ARRAY",
                        "items": {"type": "STRING"},
                    },
                    "explanation": {"type": "STRING"},
                },
                "required": ["claim", "verdict", "confidence", "explanation"],
            },
        },
        "risk_factors": {"type": "ARRAY", "items": {"type": "STRING"}},
        "reasoning": {"type": "ARRAY", "items": {"type": "STRING"}},
        "score_breakdown": {
            "type": "OBJECT",
            "properties": {
                "evidence_quality": {"type": "NUMBER"},
                "source_reliability": {"type": "NUMBER"},
                "claim_consistency": {"type": "NUMBER"},
                "context_completeness": {"type": "NUMBER"},
            },
        },
        "image_analysis": {
            "type": "OBJECT",
            "properties": {
                "ocr_text": {"type": "STRING"},
                "detected_claims": {"type": "ARRAY", "items": {"type": "STRING"}},
                "context_analysis": {"type": "STRING"},
                "potential_risk": {
                    "type": "STRING",
                    "enum": ["low", "medium", "high", "unknown"],
                },
                "confidence": {"type": "NUMBER"},
            },
        },
        "recommendation": {"type": "STRING"},
    },
    "required": ["verdict", "confidence", "credibility_score", "summary", "claims"],
}

CLAIMS_RESPONSE_SCHEMA: dict = {
    "type": "OBJECT",
    "properties": {
        "claims": {"type": "ARRAY", "items": {"type": "STRING"}},
    },
    "required": ["claims"],
}
