# VeritasAI — Frontend

React + TypeScript + Vite + Tailwind CSS (v3) + lucide-react + Recharts.
Dark-first premium SaaS UI with a light-mode toggle. **Verify Before You Trust.**

## Run

```bash
npm install
npm run dev      # http://localhost:5173 — proxies /api -> http://localhost:8000
npm run build    # tsc -b && vite build
npm run preview
```

## API contract

Base path `/api` (Vite dev proxy to the FastAPI backend on `:8000`):

- `POST /api/verify/text` `{ text }`
- `POST /api/verify/url` `{ url }`
- `POST /api/verify/image` multipart, file field `file` (+ optional `text`)
- `GET /api/history`, `GET /api/history/{id}`, `DELETE /api/history/{id}`
- `GET /api/intelligence/stats`
- `GET /api/health` → `{ status, gemini_configured, database_configured, demo_mode }`

Live verification is the default. Only if the API is unreachable, or the offline-fallback toggle is turned on in Settings, does the UI fall
back to clearly-labeled **Demo Analysis** sample data (never presented as real).
Demo history is kept in `localStorage`.

## Notes

- No API keys in the frontend. The Gemini key is backend-only and is never
  entered in the UI.
- Single-page app with client-side view switching (Landing, Verify, History,
  Intelligence, About, Settings, Admin) — no router dependency.
- Sign-in modal and Admin view are structural: auth/OAuth and admin route
  protection must be enforced server-side before production use.
- Confidence / credibility values may arrive as 0–1 or 0–100; the UI
  normalises both.
