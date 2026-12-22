# VeritasAI backend

Python FastAPI service for news verification. Run from this directory:

```bash
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

`from app.main import app` works with `backend/` on `sys.path`.

## Environment variables

| Variable | Default | Purpose |
|---|---|---|
| `GEMINI_API_KEY` | — | Google Gemini API key (never logged). Absent ⇒ offline fallback samples, badged as demo. |
| `GEMINI_MODEL` | `gemini-3.5-flash-lite` | Primary model. |
| `GEMINI_FALLBACK_MODELS` | `gemini-3.5-flash,gemini-3.1-flash-lite` | Comma list tried on 429/404/503. |
| `DATABASE_URL` | — | PostgreSQL URL; absent ⇒ JSON file history. |
| `HISTORY_FILE` | `backend/data/history.json` | JSON fallback path (in-memory if read-only). |
| `JWT_SECRET` | ephemeral per process | Set in production or tokens die on restart. |
| `JWT_EXPIRE_MINUTES` | `1440` | Token lifetime. |
| `ADMIN_EMAILS` | — | Comma list; these emails register with role `admin`. |
| `DEMO_MODE` | auto | `true`/`false`; auto = demo when no Gemini key. |
| `CORS_ORIGINS` | `*` | Comma list of allowed origins. |
| `RATE_LIMIT_PER_MINUTE` | `30` | Per-IP token bucket on verify/claims/auth. |
| `MAX_UPLOAD_MB` | `8` | Image upload size limit. |
| `EVIDENCE_SEARCH_API_KEY` | — | Reserved for a future evidence provider. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_REDIRECT_URI` | — | Google OAuth structure only. |

## Behaviour notes

- Five verdicts: `TRUE`, `FALSE`, `MISLEADING`, `PARTIALLY_TRUE`,
  `UNVERIFIED`. All scores are 0–100.
- The model is never trusted with sources: `evidence`/`sources` and
  per-claim source lists stay empty unless a real evidence provider
  returns them (`evidence_configured` reports whether one is set up).
- Malformed model JSON degrades to an honest `UNVERIFIED` result with an
  explanation; a full model-chain outage returns HTTP 502.
- Demo mode returns clearly labelled (`demo: true`) deterministic sample
  analyses. URL verification still fetches the real page (SSRF-guarded);
  a fetch failure is an error, never a fabricated article.
- History is scoped: anonymous callers see anonymous records, a Bearer
  token scopes reads/writes to that user. `GET /api/admin/stats`
  requires a JWT with `role=admin`.

## Endpoints

`GET /api/health`, `POST /api/verify/text|url|image`, `POST /api/claims`,
`GET /api/history`, `GET|DELETE /api/history/{id}`,
`GET /api/intelligence/stats`, `POST /api/auth/register|login`,
`GET /api/auth/me`, `GET /api/auth/google`, `GET /api/admin/stats`.

## Tests

```bash
cd backend && python -m pytest tests -q
```

Tests run against the offline fallback with no API key and a temporary history file.
