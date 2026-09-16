# Job pipeline launch checklist

## Render environment (hidi-api)

| Variable | Purpose |
|----------|---------|
| `CRON_SECRET` | Bearer token for `POST /api/internal/cron/sync-jobs` |
| `STRIPE_WEBHOOK_SECRET` | Required for token pack + Pro subscription grants |
| `DATABASE_URL` | Neon Postgres (migrations run on deploy) |

## Render Cron Job

- **Schedule:** `0 6 * * *` (06:00 UTC daily)
- **Method:** POST
- **URL:** `https://hidi-api.onrender.com/api/internal/cron/sync-jobs`
- **Header:** `Authorization: Bearer <CRON_SECRET>`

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
- **Job deep report:** 10 tokens | **Tailored CV:** 20 | **Application package:** 80 (CV + cover letter) | **Apply via HIDI:** 100
- **Sources:** Arbeitnow, Remotive, Jobicy, RemoteOK; optional Adzuna (`ADZUNA_APP_ID` / `ADZUNA_APP_KEY`)
