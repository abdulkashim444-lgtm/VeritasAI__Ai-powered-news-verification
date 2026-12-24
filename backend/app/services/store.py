"""History + user storage.

Backends, in priority order:
1. PostgreSQL via psycopg when ``DATABASE_URL`` is set (tables are created
   if missing, using the same DDL as ``database/schema.sql``).
2. A local JSON file (``HISTORY_FILE``, default ``backend/data/history.json``).
3. In-memory only, when the filesystem is read-only (serverless) — data
   then lasts only for the life of the process.

If PostgreSQL is configured but unreachable, operations fall back to the
JSON/in-memory backend and a warning is logged (without the URL/secret).
"""

from __future__ import annotations

import json
import logging
import threading
import uuid
from copy import deepcopy
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from app.core.config import settings
from app.models.records import SQL_SCHEMA

logger = logging.getLogger("veritasai.store")

_lock = threading.Lock()
_memory_state: dict[str, Any] | None = None
_memory_only = False
_pg_schema_ready = False
_pg_failed = False


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def new_id() -> str:
    return str(uuid.uuid4())


# --------------------------------------------------------------------------
# PostgreSQL backend
# --------------------------------------------------------------------------

def _pg_connect():
    import psycopg  # imported lazily so JSON mode needs no driver

    url = settings.database_url or ""
    if url.startswith("postgres://"):
        url = "postgresql://" + url[len("postgres://"):]
    return psycopg.connect(url, connect_timeout=10)


def _pg_ensure_schema(conn) -> None:
    global _pg_schema_ready
    if _pg_schema_ready:
        return
    with conn.cursor() as cur:
        cur.execute(SQL_SCHEMA)
    conn.commit()
    _pg_schema_ready = True


def _pg_available() -> bool:
    return bool(settings.database_url) and not _pg_failed


def _pg_run(operation):
    """Run ``operation(conn)``; on failure fall back to the file backend."""
    global _pg_failed
    try:
        with _pg_connect() as conn:
            _pg_ensure_schema(conn)
            result = operation(conn)
            conn.commit()
            return True, result
    except Exception as exc:  # driver missing, DB down, bad URL, ...
        _pg_failed = True
        logger.warning(
            "PostgreSQL unavailable (%s); falling back to local storage.",
            type(exc).__name__,
        )
        return False, None


def _pg_save_verification(record: dict[str, Any]) -> None:
    payload = record["payload"]

    def op(conn) -> None:
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO verifications (
                    id, user_id, input_type, title, input_text, input_url,
                    verdict, confidence, credibility_score, summary,
                    recommendation, risk_factors, reasoning, score_breakdown,
                    article, image_analysis, demo, evidence_configured,
                    payload, created_at
                ) VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s::jsonb,%s::jsonb,
                          %s::jsonb,%s::jsonb,%s::jsonb,%s,%s,%s::jsonb,%s)
                ON CONFLICT (id) DO NOTHING
                """,
                (
                    payload["id"],
                    record.get("user_id"),
                    payload["input_type"],
                    payload.get("title", ""),
                    record.get("input_text"),
                    record.get("input_url"),
                    payload["verdict"],
                    payload.get("confidence", 0),
                    payload.get("credibility_score", 0),
                    payload.get("summary", ""),
                    payload.get("recommendation", ""),
                    json.dumps(payload.get("risk_factors", [])),
                    json.dumps(payload.get("reasoning", [])),
                    json.dumps(payload.get("score_breakdown", {})),
                    json.dumps(payload["article"]) if payload.get("article") else None,
                    json.dumps(payload["image_analysis"])
                    if payload.get("image_analysis")
                    else None,
                    bool(payload.get("demo")),
                    bool(payload.get("evidence_configured")),
                    json.dumps(payload),
                    payload["created_at"],
                ),
            )
            for position, claim in enumerate(payload.get("claims", [])):
                cur.execute(
                    """
                    INSERT INTO claims (
                        id, verification_id, claim, verdict, confidence,
                        evidence, explanation, supporting_sources,
                        contradicting_sources, position
                    ) VALUES (%s,%s,%s,%s,%s,%s,%s,%s::jsonb,%s::jsonb,%s)
                    """,
                    (
                        new_id(),
                        payload["id"],
                        claim.get("claim", ""),
                        claim.get("verdict", "UNVERIFIED"),
                        claim.get("confidence", 0),
                        claim.get("evidence", ""),
                        claim.get("explanation", ""),
                        json.dumps(claim.get("supporting_sources", [])),
                        json.dumps(claim.get("contradicting_sources", [])),
                        position,
                    ),
                )
            for item in payload.get("evidence", []):
                cur.execute(
                    """
                    INSERT INTO evidence (
                        id, verification_id, title, domain, source_type, url,
                        published_at, stance, reliability
                    ) VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s)
                    """,
                    (
                        new_id(),
                        payload["id"],
                        item.get("title", ""),
                        item.get("domain", ""),
                        item.get("source_type", "web"),
                        item.get("url", ""),
                        item.get("published_at"),
                        item.get("stance", "neutral"),
                        item.get("reliability", 0),
                    ),
                )
            image_meta = record.get("image_meta")
            if image_meta:
                analysis = payload.get("image_analysis") or {}
                cur.execute(
                    """
                    INSERT INTO images (
                        id, verification_id, user_id, filename, content_type,
                        size_bytes, ocr_text, detected_claims,
                        context_analysis, potential_risk, confidence
                    ) VALUES (%s,%s,%s,%s,%s,%s,%s,%s::jsonb,%s,%s,%s)
                    """,
                    (
                        new_id(),
                        payload["id"],
                        record.get("user_id"),
                        image_meta.get("filename"),
                        image_meta.get("content_type", "application/octet-stream"),
                        image_meta.get("size_bytes", 0),
                        analysis.get("ocr_text", ""),
                        json.dumps(analysis.get("detected_claims", [])),
                        analysis.get("context_analysis", ""),
                        analysis.get("potential_risk", "unknown"),
                        analysis.get("confidence", 0),
                    ),
                )
            cur.execute(
                """
                INSERT INTO analysis_events (id, verification_id, user_id,
                                             event_type, metadata)
                VALUES (%s,%s,%s,%s,%s::jsonb)
                """,
                (
                    new_id(),
                    payload["id"],
                    record.get("user_id"),
                    "verification_created",
                    json.dumps(
                        {
                            "input_type": payload["input_type"],
                            "verdict": payload["verdict"],
                            "demo": bool(payload.get("demo")),
                        }
                    ),
                ),
            )

    ok, _ = _pg_run(op)
    if not ok:
        _file_save_verification(record)


# --------------------------------------------------------------------------
# JSON file / in-memory backend
# --------------------------------------------------------------------------

def _empty_state() -> dict[str, Any]:
    return {"users": [], "verifications": [], "answer_cache": {}}


def _load_state() -> dict[str, Any]:
    global _memory_state
    if _memory_state is not None:
        return _memory_state
    path: Path = settings.history_file
    try:
        if path.exists():
            data = json.loads(path.read_text(encoding="utf-8"))
            if isinstance(data, dict):
                data.setdefault("users", [])
                data.setdefault("verifications", [])
                data.setdefault("answer_cache", {})
                _memory_state = data
                return _memory_state
    except (OSError, ValueError) as exc:
        logger.warning("Could not read history file (%s); using memory.", type(exc).__name__)
    _memory_state = _empty_state()
    return _memory_state


def _persist_state() -> None:
    global _memory_only
    if _memory_only or _memory_state is None:
        return
    path: Path = settings.history_file
    try:
        path.parent.mkdir(parents=True, exist_ok=True)
        tmp = path.with_suffix(path.suffix + ".tmp")
        tmp.write_text(json.dumps(_memory_state), encoding="utf-8")
        tmp.replace(path)
    except OSError as exc:
        _memory_only = True
        logger.warning(
            "History file not writable (%s); keeping history in memory only.",
            type(exc).__name__,
        )


def _file_save_verification(record: dict[str, Any]) -> None:
    with _lock:
        state = _load_state()
        state["verifications"] = [
            r for r in state["verifications"] if r["payload"]["id"] != record["payload"]["id"]
        ]
        state["verifications"].append(deepcopy(record))
        _persist_state()


# --------------------------------------------------------------------------
# Public API
# --------------------------------------------------------------------------

def save_verification(
    payload: dict[str, Any],
    *,
    user_id: str | None = None,
    input_text: str | None = None,
    input_url: str | None = None,
    image_meta: dict[str, Any] | None = None,
) -> None:
    record = {
        "payload": payload,
        "user_id": user_id,
        "input_text": input_text,
        "input_url": input_url,
        "image_meta": image_meta,
    }
    if _pg_available():
        _pg_save_verification(record)
    else:
        _file_save_verification(record)


def _scoped(record_user_id: str | None, user_id: str | None) -> bool:
    """Anonymous callers see anonymous records; users see only their own."""
    return record_user_id == user_id


def list_verifications(user_id: str | None = None) -> list[dict[str, Any]]:
    """Full payloads for the scope, newest first."""
    if _pg_available():
        def op(conn):
            with conn.cursor() as cur:
                if user_id is None:
                    cur.execute(
                        "SELECT payload FROM verifications "
                        "WHERE user_id IS NULL ORDER BY created_at DESC"
                    )
                else:
                    cur.execute(
                        "SELECT payload FROM verifications "
                        "WHERE user_id = %s ORDER BY created_at DESC",
                        (user_id,),
                    )
                return [row[0] for row in cur.fetchall()]

        ok, result = _pg_run(op)
        if ok:
            return result
    with _lock:
        state = _load_state()
        records = [
            r for r in state["verifications"] if _scoped(r.get("user_id"), user_id)
        ]
    payloads = [deepcopy(r["payload"]) for r in records]
    payloads.sort(key=lambda p: p.get("created_at", ""), reverse=True)
    return payloads


def list_all_verifications() -> list[dict[str, Any]]:
    """Every payload regardless of owner (admin stats)."""
    if _pg_available():
        def op(conn):
            with conn.cursor() as cur:
                cur.execute(
                    "SELECT payload FROM verifications ORDER BY created_at DESC"
                )
                return [row[0] for row in cur.fetchall()]

        ok, result = _pg_run(op)
        if ok:
            return result
    with _lock:
        state = _load_state()
        payloads = [deepcopy(r["payload"]) for r in state["verifications"]]
    payloads.sort(key=lambda p: p.get("created_at", ""), reverse=True)
    return payloads


def get_verification(
    verification_id: str, user_id: str | None = None
) -> dict[str, Any] | None:
    for payload in list_verifications(user_id):
        if payload.get("id") == verification_id:
            return payload
    return None


def delete_verification(verification_id: str, user_id: str | None = None) -> bool:
    if _pg_available():
        def op(conn):
            with conn.cursor() as cur:
                if user_id is None:
                    cur.execute(
                        "DELETE FROM verifications WHERE id = %s AND user_id IS NULL",
                        (verification_id,),
                    )
                else:
                    cur.execute(
                        "DELETE FROM verifications WHERE id = %s AND user_id = %s",
                        (verification_id, user_id),
                    )
                return cur.rowcount > 0

        ok, result = _pg_run(op)
        if ok:
            return bool(result)
    with _lock:
        state = _load_state()
        before = len(state["verifications"])
        state["verifications"] = [
            r
            for r in state["verifications"]
            if not (
                r["payload"].get("id") == verification_id
                and _scoped(r.get("user_id"), user_id)
            )
        ]
        deleted = len(state["verifications"]) < before
        if deleted:
            _persist_state()
        return deleted


# -- Users ------------------------------------------------------------------

def create_user(user: dict[str, Any]) -> dict[str, Any] | None:
    """Insert a user; returns None if the email is already registered."""
    if _pg_available():
        def op(conn):
            with conn.cursor() as cur:
                cur.execute(
                    "SELECT id FROM users WHERE lower(email) = lower(%s)",
                    (user["email"],),
                )
                if cur.fetchone():
                    return None
                cur.execute(
                    """
                    INSERT INTO users (id, email, name, password_hash, role,
                                       created_at, updated_at)
                    VALUES (%s,%s,%s,%s,%s,%s,%s)
                    """,
                    (
                        user["id"],
                        user["email"],
                        user.get("name"),
                        user["password_hash"],
                        user.get("role", "user"),
                        user["created_at"],
                        user["created_at"],
                    ),
                )
                return user

        ok, result = _pg_run(op)
        if ok:
            return result
    with _lock:
        state = _load_state()
        if any(u["email"].lower() == user["email"].lower() for u in state["users"]):
            return None
        state["users"].append(deepcopy(user))
        _persist_state()
        return user


def _row_to_user(row: tuple) -> dict[str, Any]:
    created = row[5]
    return {
        "id": str(row[0]),
        "email": row[1],
        "name": row[2],
        "password_hash": row[3],
        "role": row[4],
        "created_at": created.isoformat() if hasattr(created, "isoformat") else str(created),
    }


def get_user_by_email(email: str) -> dict[str, Any] | None:
    if _pg_available():
        def op(conn):
            with conn.cursor() as cur:
                cur.execute(
                    "SELECT id, email, name, password_hash, role, created_at "
                    "FROM users WHERE lower(email) = lower(%s)",
                    (email,),
                )
                row = cur.fetchone()
                return _row_to_user(row) if row else None

        ok, result = _pg_run(op)
        if ok:
            return result
    with _lock:
        state = _load_state()
        for user in state["users"]:
            if user["email"].lower() == email.lower():
                return deepcopy(user)
    return None


def get_user_by_id(user_id: str) -> dict[str, Any] | None:
    if _pg_available():
        def op(conn):
            with conn.cursor() as cur:
                cur.execute(
                    "SELECT id, email, name, password_hash, role, created_at "
                    "FROM users WHERE id = %s",
                    (user_id,),
                )
                row = cur.fetchone()
                return _row_to_user(row) if row else None

        ok, result = _pg_run(op)
        if ok:
            return result
    with _lock:
        state = _load_state()
        for user in state["users"]:
            if user["id"] == user_id:
                return deepcopy(user)
    return None


def count_users() -> int:
    if _pg_available():
        def op(conn):
            with conn.cursor() as cur:
                cur.execute("SELECT count(*) FROM users")
                return int(cur.fetchone()[0])

        ok, result = _pg_run(op)
        if ok:
            return result
    with _lock:
        return len(_load_state()["users"])


# -- Same-question answer cache ---------------------------------------------
# Entries are {"payload": <VerificationResponse dict>, "cached_at": iso}.
# Same backend priority as history: PostgreSQL, JSON file, in-memory.
# Without DATABASE_URL (current Vercel deployment) this is per-instance
# in-memory and resets on cold start.

def get_cache_entry(key: str) -> dict[str, Any] | None:
    if _pg_available():
        def op(conn):
            with conn.cursor() as cur:
                cur.execute(
                    "SELECT payload, cached_at FROM answer_cache "
                    "WHERE cache_key = %s",
                    (key,),
                )
                row = cur.fetchone()
                if row is None:
                    return None
                cached_at = row[1]
                return {
                    "payload": row[0],
                    "cached_at": cached_at.isoformat()
                    if hasattr(cached_at, "isoformat")
                    else str(cached_at),
                }

        ok, result = _pg_run(op)
        if ok:
            return result
    with _lock:
        entry = _load_state().setdefault("answer_cache", {}).get(key)
    return deepcopy(entry) if entry else None


def put_cache_entry(key: str, entry: dict[str, Any]) -> None:
    if _pg_available():
        def op(conn) -> None:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    INSERT INTO answer_cache (cache_key, payload, cached_at)
                    VALUES (%s, %s::jsonb, %s)
                    ON CONFLICT (cache_key) DO UPDATE
                    SET payload = EXCLUDED.payload,
                        cached_at = EXCLUDED.cached_at
                    """,
                    (key, json.dumps(entry["payload"]), entry["cached_at"]),
                )

        ok, _ = _pg_run(op)
        if ok:
            return
    with _lock:
        _load_state().setdefault("answer_cache", {})[key] = deepcopy(entry)
        _persist_state()


def delete_cache_entry(key: str) -> None:
    if _pg_available():
        def op(conn) -> None:
            with conn.cursor() as cur:
                cur.execute(
                    "DELETE FROM answer_cache WHERE cache_key = %s", (key,)
                )

        ok, _ = _pg_run(op)
        if ok:
            return
    with _lock:
        cache = _load_state().setdefault("answer_cache", {})
        if cache.pop(key, None) is not None:
            _persist_state()
