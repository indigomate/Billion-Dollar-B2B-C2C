# Job pipeline launch checklist

## Render environment (hidi-api)

| Variable | Purpose |
|----------|---------|
| `CRON_SECRET` | Bearer token for `POST /api/internal/cron/sync-jobs` |
| `STRIPE_WEBHOOK_SECRET` | Required for token pack + Pro subscription grants |
| `DATABASE_URL` | Neon Postgres (migrations run on deploy) |

## Daily sync (GitHub Actions)

Repo workflow `.github/workflows/sync-jobs.yml` POSTs the cron route at **06:00 UTC** and can be run from **Actions → Sync live jobs → Run workflow**.

Set GitHub Actions secret `CRON_SECRET` to the same value as Render `hidi-api` (`Settings → Secrets and variables → Actions`).

Optional Render Cron Job (same contract):

- **Schedule:** `0 6 * * *` (06:00 UTC daily)
- **Method:** POST
- **URL:** `https://hidi-api.onrender.com/api/internal/cron/sync-jobs`
- **Header:** `Authorization: Bearer <CRON_SECRET>`

Job emails (see `docs/JOB_DIGEST.md`) run at **07:00 UTC** via `.github/workflows/job-digest.yml`. How ingest, per-account filtering, and apply spend fit together: `docs/JOB_PULL.md`.

## Manual first sync (after deploy)

```bash
curl -X POST "https://hidi-api.onrender.com/api/internal/cron/sync-jobs" \
  -H "Authorization: Bearer YOUR_CRON_SECRET"
```

## Smoke tests

1. Cron returns `{ ingested, sources, durationMs }`
2. `GET /api/jobs/public` returns job rows
3. Logged-in seeker sees match % on `/dashboard/opportunities`
4. Token pack checkout credits tokens (not USD)
5. Blueprint unlock debits 600 tokens
6. HIDI Pro checkout at $24.99 grants the Pro monthly token allotment (not unlimited / token-exempt)
7. Pro users still spend tokens on job actions; blueprint unlocks use the included allotment first

## Pricing summary

- **HIDI Pro:** $24.99/mo — 1,200 monthly tokens for job tools plus 3 blueprint unlocks (tokens still meter reports, CVs, and applies)
- **Token packs:** legacy leftover balances only; new tokens come from the plan grant
- **Blueprint unlock:** included allotment on Pro/Premium, otherwise member price at checkout
- **Job deep report:** 10 tokens | **Tailored CV:** 20 | **Application package:** 30 (CV + cover letter) | **Apply via HIDI:** 40
- **Sources:** Arbeitnow, Remotive, Jobicy, RemoteOK; optional Adzuna (`ADZUNA_APP_ID` / `ADZUNA_APP_KEY`)
