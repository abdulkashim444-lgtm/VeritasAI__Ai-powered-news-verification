<div align="center">

# 🔍 VeritasAI

### Verify Before You Trust.

**AI-Powered News Verification, Credibility Analysis & Misinformation Intelligence Platform**

Paste a real article, drop a news URL, or upload a screenshot — VeritasAI
analyses the claims inside live, weighs the evidence, and returns a clear
verdict with a credibility score, so you can tell what's real before you
share it. The hero on the landing page is a working live check: paste any
headline, claim, or article link and it runs the real verification
pipeline immediately.

**🚀 Live app: https://veritasai-alpha-teal.vercel.app** — live Gemini
verification is configured in production; demo samples appear only as a
clearly badged offline fallback. A production database is **not yet
configured**, so history/accounts on the live deployment are not durable
(see [Honest Limitations](#honest-limitations)).

![React](https://img.shields.io/badge/React-18-61dafb?logo=react)
![FastAPI](https://img.shields.io/badge/FastAPI-Python%203.12-009688?logo=fastapi)
![Gemini](https://img.shields.io/badge/Google%20Gemini-AI%20engine-8e75b2?logo=google)
![Vercel](https://img.shields.io/badge/deployed%20on-Vercel-black?logo=vercel)

</div>

---

## Overview

Misinformation spreads faster than corrections. VeritasAI is a full-stack
platform that checks news content — **text, article URLs, and images** —
claim by claim. For each submission it extracts the verifiable claims,
assesses evidence for and against them, and produces one of five verdicts
(**TRUE · PARTIALLY_TRUE · MISLEADING · FALSE · UNVERIFIED**) with a
credibility score, confidence level, and a readable explanation.

Checks are recorded in history and feed an **intelligence dashboard**
showing verdict distribution, trending topics, and verification volume.
History is durable only when PostgreSQL is configured (`DATABASE_URL`);
without it a local/ephemeral fallback store is used — which is the current
state of the live Vercel deployment, so live history and accounts do not
survive reliably there yet.

> **Live first.** With `GEMINI_API_KEY` set on the backend, every check —
> hero, Verify dashboard, URL, text, and image — is a real verification of
> real content. If the API or Gemini is unavailable, VeritasAI falls back
> to clearly-labelled sample analyses (badged **Demo Analysis**) so the UI
> never breaks and nothing simulated is ever mistaken for a real verdict.

## Features

- **Live check from the hero** — paste a claim or article URL on the
  landing page and get a real verdict without leaving the page.
- **Three ways to verify** — paste text, submit an article URL (content is
  fetched and extracted), or upload an image/screenshot for analysis.
- **Five-way verdicts** — TRUE, PARTIALLY_TRUE, MISLEADING, FALSE,
  UNVERIFIED, each with a 0–100 credibility score and confidence rating.
- **Same-question answer cache** — asking the same question again
  returns the stored answer (flagged `cached: true` in the API and
  shown as a "Cached result" chip) instead of a fresh Gemini call:
  faster, cheaper, consistent. Entries expire after `CACHE_TTL_DAYS`
  (default 7) and are then re-verified. Demo results and UNVERIFIED
  verdicts are never cached, so an abstention is never frozen.
  `force_refresh: true` bypasses the cache (the labelled evaluation
  uses this). Storage reuses the history backends, so on the current
  Vercel deployment (no database configured) the cache is
  per-instance in-memory and resets on cold start; it becomes
  persistent automatically once `DATABASE_URL` is set.
- **Claim-level breakdown** — individual claims extracted from the content,
  each assessed separately with supporting/contradicting evidence.
- **Intelligence dashboard** — verdict distribution, topic trends, and
  aggregate statistics across all verifications.
- **History** — every check persisted and searchable (PostgreSQL when
  configured, local fallback otherwise).
- **Accounts & auth** — email/password registration with JWT sessions;
  Google OAuth structure in place; admin role with platform statistics.
- **Honest offline fallback** — if the API/Gemini is unavailable, results
  are simulated samples, always badged **Demo Analysis** so nothing is
  mistaken for a real verdict. It is off by default whenever the live API
  is reachable.
- **Resilient AI calls** — automatic model fallback when Gemini returns
  404 (model renamed/unavailable) or 503 (overloaded).
- **Rate limiting & upload guards** — per-client request budget and
  configurable image size limits.

## Architecture

```mermaid
flowchart LR
    subgraph Client
        SPA["React + TypeScript SPA<br/>(Vite + Tailwind)"]
    end
    subgraph API["FastAPI backend (/api)"]
        V["Verify<br/>text · url · image"]
        C["Claims & History"]
        I["Intelligence stats"]
        A["Auth (JWT)"]
    end
    G["Google Gemini<br/>gemini-3.5-flash-lite<br/>+ fallbacks"]
    DB[("PostgreSQL<br/>(Neon / Supabase / Docker)")]
    R[("Redis<br/>optional cache")]

    SPA -->|"same-origin /api"| API
    V --> G
    API --> DB
    API -.-> R
```

The same FastAPI app runs in three shapes without code changes:

| Environment | Frontend | API | Routing |
|---|---|---|---|
| Local dev | Vite dev server `:5173` | uvicorn `:8000` | Vite proxy `/api → :8000` |
| Docker | nginx `:8080` (built SPA) | uvicorn `:8000` | nginx proxy `/api → backend:8000` |
| Vercel | Static `frontend/dist` | Python serverless fn `api/index.py` | `vercel.json` rewrites `/api/*` → function |

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18, TypeScript, Vite, Tailwind CSS |
| Backend | Python 3.12, FastAPI, Pydantic, uvicorn |
| AI engine | Google Gemini (`gemini-3.5-flash-lite`, configurable + fallbacks) |
| Database | PostgreSQL 16 (`database/schema.sql`); local-file fallback |
| Cache | Redis 7 (optional) |
| Auth | JWT (PyJWT), bcrypt password hashing, Google OAuth (optional) |
| Deployment | Vercel (static + Python serverless), Docker / Docker Compose, nginx |

## Project Structure

```
veritasai/
├── frontend/               # React + TS + Vite + Tailwind SPA
│   ├── src/
│   └── .env.example        # VITE_API_BASE_URL (usually unset)
├── backend/                # FastAPI application
│   ├── app/                #   importable as `from app.main import app`
│   └── requirements.txt
├── api/                    # Vercel serverless entry point
│   ├── index.py            #   adds backend/ to sys.path, exposes `app`
│   └── requirements.txt    #   ⚠ keep in sync with backend/requirements.txt
├── database/
│   └── schema.sql          # PostgreSQL schema
├── docker/
│   ├── Dockerfile.frontend # node build → nginx
│   ├── Dockerfile.backend  # python:3.12-slim, non-root, healthcheck
│   ├── docker-compose.yml  # frontend + backend + postgres + redis (+proxy profile)
│   ├── nginx.conf          # SPA serving + /api proxy (frontend image)
│   └── nginx-proxy.conf    # optional standalone reverse proxy
├── vercel.json             # build, function config, rewrites
├── .env.example            # every environment variable, documented
└── README.md
```

## Local Development

**Prerequisites:** Node.js 20+, Python 3.12+.

```bash
# 1. Configure for live verification
cp .env.example .env        # add GEMINI_API_KEY (backend-only) for real verdicts

# 2. Backend  →  http://localhost:8000
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000

# 3. Frontend  →  http://localhost:5173   (new terminal)
cd frontend
npm install
npm run dev                 # proxies /api to localhost:8000
```

Verify the API is up: `curl http://localhost:8000/api/health`

## Tests

Backend smoke tests (health, demo-mode verification, history round-trip,
image validation, intelligence stats, auth flow) run offline — no Gemini
key or database needed:

```bash
cd backend
pip install -r requirements.txt   # includes pytest
python -m pytest tests -q
```

The frontend has no test or lint script yet; `npm run build` in
`frontend/` runs the TypeScript compiler (`tsc -b`) before the Vite
build, so it doubles as the typecheck.

## Evaluation

VeritasAI was measured against a labelled benchmark, not just demo
examples: a stratified 200-claim sample (seed 42) from the LIAR
dataset's official test split (PolitiFact labels), sent claim-text only
— no speaker/party metadata — to the live production API.

- **Macro-F1 0.60, accuracy 0.61** on committed verdicts
  (majority-class baseline: 0.36)
- **Coverage only 52%** — the system abstained (`UNVERIFIED`) on
  95 of 199 valid claims; counting abstentions as wrong, accuracy
  is 0.32. The abstention rate and middle-verdict hedging are the
  top failure modes found.
- Limitation: LIAR claims are short, context-free political
  statements, so this measures claim-only verdict quality rather
  than the full article-verification experience.

Full methodology, per-class metrics, confusion matrix and error
analysis: [`eval/REPORT.md`](eval/REPORT.md). Eval set, raw results
and reproducible scripts are in [`eval/`](eval/).

**After-fix re-measurement (2026-12-24).** The abstention failure was
traced to the prompt (a rule told the model to answer `UNVERIFIED` for
specific claims it could not confirm, and with no browsing that became
a blanket refusal). After fixing the prompt (commit-don't-abstain,
uncertainty expressed via confidence), the same 200 claims were
re-measured on the live API with cache bypassed:

- **Coverage 52.3% → 72.5%** (abstentions 95/199 → 55/200)
- **Committed-verdict macro-F1 0.603 → 0.451** — the honest trade-off:
  committing on harder claims lowered precision; accuracy counting
  abstentions as wrong barely moved (0.317 → 0.325)
- A fresh 150-claim holdout confirmed the coverage gain generalizes:
  **69.3% coverage, macro-F1 0.510**

Before/after methodology, per-class metrics and error analysis:
[`eval/REPORT-after-fix.md`](eval/REPORT-after-fix.md).

## Run with Docker

```bash
cp .env.example .env        # optional; add GEMINI_API_KEY / JWT_SECRET
docker compose -f docker/docker-compose.yml up --build
```

Open **http://localhost:8080**. This starts the frontend (nginx), backend
(uvicorn), PostgreSQL 16 (schema auto-applied on first boot, data in a
named volume), and Redis. The API is also published on
`http://localhost:8000` for debugging. An optional standalone reverse
proxy is available with `--profile proxy` (listens on port 80).

## Live Verification & Offline Fallback

VeritasAI is a real verification product: with the backend running and
`GEMINI_API_KEY` set, the hero live check and the Verify dashboard
(article URL, text/claim, image) analyse real news and claims through
Gemini and return real verdicts.

The fallback exists only so the product degrades honestly:

- **No `GEMINI_API_KEY`, or API unreachable** → verification returns
  simulated sample analyses, badged **Demo Analysis** in the UI. Nothing
  simulated is ever presented as a real fact-check.
- **No `DATABASE_URL`** → history uses a local fallback store instead of
  PostgreSQL. Fine locally; on Vercel the filesystem is ephemeral, so use
  hosted Postgres for persistence (see below).
- `DEMO_MODE=true` forces the fallback even when a key is present — only
  for offline UI previews. Leave it `false` in production.
- The frontend's Settings toggle ("Offline fallback") is **off by
  default**; live verification is the default whenever the API answers.

## API Reference

All endpoints are under `/api`. Authenticated endpoints expect
`Authorization: Bearer <JWT>`.

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/health` | Service health + live/fallback status |
| POST | `/api/verify/text` | Verify pasted text / article body |
| POST | `/api/verify/url` | Fetch and verify an article URL |
| POST | `/api/verify/image` | Verify an uploaded image (multipart) |
| POST | `/api/claims` | Extract claims from submitted text |
| GET | `/api/history` | Past verifications (paginated) |
| GET | `/api/intelligence/stats` | Dashboard aggregates: verdicts, topics, volume |
| POST | `/api/auth/register` | Create an account |
| POST | `/api/auth/login` | Log in, receive a JWT |
| GET | `/api/auth/me` | Current user profile |
| GET | `/api/admin/stats` | Platform statistics (admin role) |

## Environment Variables

See [`.env.example`](.env.example) for the annotated template. Summary:

| Variable | Required | Default | Purpose |
|---|---|---|---|
| `GEMINI_API_KEY` | For real verdicts | — | Google Gemini API key ([get one](https://aistudio.google.com/apikey)) |
| `CACHE_TTL_DAYS` | No | `7` | Same-question answer cache lifetime in days |
| `GEMINI_MODEL` | No | `gemini-3.5-flash-lite` | Primary verification model |
| `GEMINI_FALLBACK_MODELS` | No | — | Comma-separated fallbacks on 404/503 |
| `DATABASE_URL` | For persistent history | local fallback | PostgreSQL connection string |
| `JWT_SECRET` | For real accounts | — | JWT signing secret (generate a long random value) |
| `JWT_EXPIRE_MINUTES` | No | `1440` | Access-token lifetime |
| `CORS_ORIGINS` | No | localhost dev origins | Comma-separated allowed origins |
| `DEMO_MODE` | No | `false` | Force offline fallback samples (leave `false` for live) |
| `MAX_UPLOAD_MB` | No | `10` | Image upload size limit |
| `RATE_LIMIT_PER_MINUTE` | No | `30` | Per-client verification budget |
| `EVIDENCE_SEARCH_API_KEY` | No | — | Optional evidence/web search provider |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | No | — | Google OAuth |
| `VITE_API_BASE_URL` | No | same-origin `/api` | Only if the API is hosted on another origin |

## Deploying to Vercel

VeritasAI deploys as **one Vercel project**: the Vite SPA is served as
static files and the FastAPI app runs as a Python serverless function
(`api/index.py`). All build/routing settings live in
[`vercel.json`](vercel.json), so the dashboard needs almost no manual
configuration.

> ⚠️ **Rewrite order matters.** In `vercel.json`, `/api/(.*)` →
> `/api/index.py` must come **before** the SPA fallback `/(.*)` →
> `/index.html`. Vercel serves real static files from `frontend/dist`
> first (filesystem handling), then applies rewrites in order — so API
> calls reach FastAPI, asset requests hit real files, and everything
> else renders the SPA. Reordering breaks the API.

### Steps

1. **Push the repo to GitHub** (make sure `.env` is not committed —
   `.gitignore` already excludes it).
2. In [Vercel](https://vercel.com/new), **Add New → Project** and import
   the repository.
3. **Root Directory:** leave as the repository root (`./`) — *not*
   `frontend/`. The root `vercel.json` drives everything.
4. **Framework Preset:** choose **Other**. (If Vercel auto-detects Vite,
   that's fine too — `vercel.json`'s explicit `installCommand`,
   `buildCommand` and `outputDirectory` take precedence. Just don't
   override them in the dashboard.)
   - Install: `cd frontend && npm install`
   - Build: `cd frontend && npm run build`
   - Output: `frontend/dist`
   - Function: `api/index.py`, `maxDuration: 60` (Gemini calls need the
     headroom; requires a plan that allows 60s functions).
5. **Environment Variables** — add the following in the import screen or
   later under Project → Settings → Environment Variables:

   | Variable | Required? | Value |
   |---|---|---|
   | `GEMINI_API_KEY` | **Yes**, for real verdicts | Your Gemini key (omit → offline fallback samples only) |
   | `GEMINI_MODEL` | Optional | `gemini-3.5-flash-lite` (default) |
   | `GEMINI_FALLBACK_MODELS` | Optional | Comma-separated fallback models |
   | `DATABASE_URL` | **Yes**, for persistent history | Neon/Supabase Postgres URL (see below) |
   | `JWT_SECRET` | **Yes**, for accounts | Long random secret |
   | `JWT_EXPIRE_MINUTES` | Optional | `1440` |
   | `CORS_ORIGINS` | Optional | Your production domain |
   | `DEMO_MODE` | Optional | `false` |
   | `MAX_UPLOAD_MB`, `RATE_LIMIT_PER_MINUTE` | Optional | `10`, `30` |
   | `EVIDENCE_SEARCH_API_KEY`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Optional | Only if enabling those features |

   Do **not** set `VITE_API_BASE_URL` — the SPA calls same-origin `/api`,
   which the rewrite routes to the function.
6. Click **Deploy**.
7. **Verify:** open `https://<your-project>.vercel.app/api/health` — it
   should return a healthy status (and report whether live Gemini
   analysis or the offline fallback is active). Then load the homepage
   and run a live verification from the hero.

### PostgreSQL on Vercel

Vercel functions have an **ephemeral filesystem**: the local history
fallback will not survive between invocations. For persistent history and
accounts, create a free hosted Postgres — [Neon](https://neon.tech) or
[Supabase](https://supabase.com) both work — apply
[`database/schema.sql`](database/schema.sql), and set its connection
string as `DATABASE_URL` (use the pooled connection string if offered).
Redeploy after changing environment variables.

### Keeping dependencies in sync

Vercel installs Python dependencies from `api/requirements.txt`, while
local/Docker runs use `backend/requirements.txt`. **When you change one,
change the other** — otherwise the deployed function can fail at import
while everything works locally.

## Security Notes

- Secrets live only in environment variables; `.env*` is git-ignored
  (except the examples, which contain no real values).
- Passwords are hashed with bcrypt; sessions are short-lived JWTs signed
  with `JWT_SECRET` — use a long random secret in production and rotate
  it if exposed.
- Verification endpoints are rate-limited per client; image uploads are
  size-capped (`MAX_UPLOAD_MB`) and validated before processing.
- API responses are sent with `Cache-Control: no-store`; hashed static
  assets are cached immutably.
- The backend container runs as a non-root user.
- URL verification fetches user-supplied links server-side — treat
  fetched content as untrusted input (it is never executed or rendered
  as HTML).

## Honest Limitations

- **Production database is not configured yet.** The live Vercel
  deployment runs live Gemini verification, but without `DATABASE_URL`
  history/accounts use the ephemeral local fallback and are not durable
  there. Redis is likewise not used in production. Wiring hosted
  PostgreSQL (see [PostgreSQL on Vercel](#postgresql-on-vercel)) is the
  main remaining production step.

- **Evidence search is not configured by default.** Without
  `EVIDENCE_SEARCH_API_KEY`, evidence assessment relies on the model's
  knowledge and is labelled accordingly; verdicts are an aid to judgement,
  not a substitute for primary sources.
- **Google OAuth is structural** — the flow is scaffolded but needs real
  `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET` credentials and redirect URIs
  configured in Google Cloud Console to go live.
- **Redis is an optional cache**, not a hard dependency; the API runs
  correctly without it, and it isn't used on Vercel.
- **Admin access** is role-based via the user record; there's no
  self-service way to become admin — promote a user directly in the
  database.
- **Serverless limits apply on Vercel**: 60s function budget, cold
  starts, and ephemeral storage (hence hosted Postgres above).
- AI verdicts can be wrong, especially on breaking news newer than the
  model's knowledge. Always check primary sources for high-stakes claims.

## Roadmap

- [ ] Live evidence retrieval with cited sources by default
- [ ] Browser extension for one-click verification while reading
- [ ] Multi-language verification (starting with Hindi)
- [ ] Public API keys + usage quotas for third-party integrations
- [ ] Claim clustering to track how a story mutates as it spreads
- [ ] Team workspaces for newsrooms and classrooms

## License

No `LICENSE` file has been added yet, so default copyright applies
until one is chosen.

---

<div align="center">

**VeritasAI — Verify Before You Trust.**

</div>
