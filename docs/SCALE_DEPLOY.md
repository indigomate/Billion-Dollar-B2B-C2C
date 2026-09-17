# Scale deploy notes (Phases 2–3)

## System of record

- **Postgres** (Drizzle) owns profiles, blueprints, engagements, sales, entitlements, escrow, webhook idempotency.
- **Firebase Auth** owns identity only.
- Deploy updated `firestore.rules` so clients cannot write marketplace data.

## Environment

| Variable | Purpose |
|----------|---------|
| `DATABASE_URL` | Postgres connection string. Prefer a **pooled** URL (PgBouncer / Neon pooler) in production. |
| `REDIS_URL` | Remotive cache, BullMQ workers, **and shared API rate limits** across replicas. Required before 10k users. |
| `DB_POOL_MAX` | Per-process pool size (default 10). Keep `replicas × DB_POOL_MAX` under DB `max_connections`. |
| `WORKER_ENABLED=false` | Skip the in-process BullMQ Gemini worker on API replicas (jobs stay queued). |
| `API_ONLY=true` | API process does not serve the Vite SPA (use with a separate static host). |
| `STATIC_SITE_URL` | Origin of the static SPA (added to CORS allowlist). |
| `VITE_API_URL` | Frontend build-time API origin when web and API are split. Leave empty for same-origin. |

## Process split

1. **API service (`hidi-api`)** — `npm run build && npm run start:api` with `API_ONLY=true`, `DATABASE_URL`, `REDIS_URL`.
2. **Web (`hidi-web` static)** — `npm ci && npm run build:web`, publish `dist/`, build env `VITE_API_URL=https://hidi-api.onrender.com`.
3. **Dev** — `npm run dev` still colocates Vite + API.

SPA client routes need `public/_redirects` (`/* /index.html 200`) for Render static.

BullMQ workers and Redis rate-limit store start inside the API process when `REDIS_URL` is set. Set `WORKER_ENABLED=false` if a replica should only enqueue Gemini work.

Job ingest is cron-owned (`POST /api/internal/cron/sync-jobs`, 24h stale window). The public job list does not refresh sources on every request; it only waits up to 4s when the table is empty, with a 15-minute cooldown after a failed/empty attempt. Job counts are cached ~90s.

## ~10k users

10k monthly users is a connection and payload problem more than a raw user-count problem:

- Use Neon **pooled** `DATABASE_URL` and a paid Render instance that does not spin down.
- Keep `DB_POOL_MAX` at 10 unless you have measured headroom (`replicas × pool` < Neon `max_connections`).
- Point Render health checks at `/api/ready` (DB ping, 3s cache so keep-warm does not stampede).
- Job cards return a 280-character excerpt; detail still loads the full description.
- Wallet balances are a SQL aggregate; chat conversation lists batch profiles (no N+1).
- Gemini calls time out after 45s so a hung model cannot pin HTTP workers.

## Matching

`POST /api/jobs/match` scores the authenticated seeker profile against active Postgres blueprints (corridor, role, company, industry, guide quality) and returns ranked matches — not a hardcoded stub.

## Migrations

`npm start` / `start:api` bind PORT immediately, then run `db:migrate` and schema patches in the background so Render health checks and dashboard fetches are not blocked. Migration `0001_scale_data_plane` expands waitlist and adds marketplace tables. `npm run db:migrate` remains available as a manual CLI.
