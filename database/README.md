# VeritasAI database

PostgreSQL schema for VeritasAI. Tables: `users`, `verifications`,
`claims`, `evidence`, `sources`, `verification_sources`, `images`,
`analysis_events`.

## Usage

Set `DATABASE_URL` (e.g. `postgresql://user:pass@host:5432/veritasai`)
for the backend. On first use the backend creates any missing tables
automatically (`CREATE TABLE IF NOT EXISTS`, same DDL as `schema.sql`),
so no migration step is required for a fresh database.

To apply manually instead:

```bash
psql "$DATABASE_URL" -f database/schema.sql
```

Without `DATABASE_URL`, the backend falls back to a local JSON history
file (`backend/data/history.json`, override with `HISTORY_FILE`), and to
in-memory storage when the filesystem is read-only (serverless).

Notes:

- `verifications.payload` stores the exact API response JSON so history
  reads round-trip losslessly; the scalar columns exist for filtering
  and statistics.
- `claims`, `evidence`, `images`, and an `analysis_events` row are
  written alongside each verification.
- `evidence`/`sources` stay empty until a real evidence-search provider
  is configured — VeritasAI never fabricates sources.
- Passwords are stored only as bcrypt hashes in `users.password_hash`.
