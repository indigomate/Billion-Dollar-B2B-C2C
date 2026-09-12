# Scale deploy notes (Phases 2–3)

## System of record

- **Postgres** (Drizzle) owns waitlist, profiles, blueprints, engagements, sales, entitlements, escrow, webhook idempotency.
- **Firebase Auth** owns identity only.
- Deploy updated `firestore.rules` so clients cannot write marketplace data.

## Environment

| Variable | Purpose |
|----------|---------|
| `DATABASE_URL` | Postgres connection string. Prefer a **pooled** URL (PgBouncer / Neon pooler) in production. |
| `DB_POOL_MAX` | Per-process pool size (default 10). Keep `replicas × DB_POOL_MAX` under DB `max_connections`. |
| `REDIS_URL` | Remotive cache, BullMQ workers, **and shared API rate limits** across replicas. |
| `API_ONLY=true` | API process does not serve the Vite SPA (use with a separate static host). |
| `STATIC_SITE_URL` | Origin of the static SPA (added to CORS allowlist). |
| `VITE_API_URL` | Frontend build-time API origin when web and API are split. Leave empty for same-origin. |

## Process split

1. **API service (`hidi-api`)** — `npm run build && npm run start:api` with `API_ONLY=true`, `DATABASE_URL`, `REDIS_URL`.
2. **Web (`hidi-web` static)** — `npm ci && npm run build:web`, publish `dist/`, build env `VITE_API_URL=https://hidi-api.onrender.com`.
3. **Dev** — `npm run dev` still colocates Vite + API.

SPA client routes need `public/_redirects` (`/* /index.html 200`) for Render static.

BullMQ workers and Redis rate-limit store start inside the API process when `REDIS_URL` is set.

## Matching

`POST /api/jobs/match` scores the authenticated seeker profile against active Postgres blueprints (corridor, role, company, industry, guide quality) and returns ranked matches — not a hardcoded stub.

## Migrations

`npm start` / `start:api` bind PORT immediately, then run `db:migrate` and schema patches in the background so Render health checks and dashboard fetches are not blocked. Migration `0001_scale_data_plane` expands waitlist and adds marketplace tables. `npm run db:migrate` remains available as a manual CLI.
