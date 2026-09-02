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
6. HIDI Pro checkout at $24.99 sets `plus_subscriber`
7. Pro users skip token debits on job actions

## Pricing summary

- **HIDI Pro:** $24.99/mo — unlimited blueprints, jobs, no token spend
- **Token packs:** $5 (200), $15 (650), $25 (1100), $50 (2400)
- **Blueprint unlock:** 600 tokens (~$15)
- **Job deep report:** 10 tokens | **Tailored CV:** 20 | **Apply via HIDI:** 100
