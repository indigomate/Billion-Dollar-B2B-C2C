# How HIDI pulls jobs for each account

HIDI does **not** call Arbeitnow/Remotive/etc once per user. Render holds one job table. GitHub Actions wake the API on a daily clock. Each signed-in seeker then gets a **filtered slice** of that table (board + digest email).

```
06:00 UTC  GitHub → POST hidi-api /api/internal/cron/sync-jobs
           Render pulls public boards into Neon `job_opportunities`
07:00 UTC  GitHub → POST hidi-api /api/internal/cron/job-digest
           Render ranks due seekers and emails matches
Anytime    Seeker opens Jobs → GET /api/jobs (same filter as the email)
```

## 1. Shared ingest (not per account)

Workflow: `.github/workflows/sync-jobs.yml`  
Route: `POST /api/internal/cron/sync-jobs` (Bearer `CRON_SECRET`)  
Code: `src/server/lib/job-ingestion.ts`

Each run fetches up to a few hundred rows from:

| Source | Typical location field | Remote? |
| --- | --- | --- |
| Arbeitnow | city / country | flag from API |
| Remotive | `candidate_required_location` (Worldwide, USA, UK, …) | always remote |
| Jobicy | `jobGeo` | always remote |
| RemoteOK | location string | always remote |
| Adzuna (optional) | city, country (`ADZUNA_APP_ID` / `ADZUNA_APP_KEY`) | title contains “remote” |

Rows upsert on `(source, external_id)` with an occupation family. Cap is 800 listings per run. If the table is empty or older than 24 hours, a seeker hitting Jobs may wait up to 4 seconds for a refresh (`maybeRefreshStaleJobs`), with a 15-minute cooldown after a failed/empty attempt.

## 2. Per-account pull (board + Render digest)

Same function for both surfaces: `jobFitsSeekerAccount`.

1. **Industry** from onboarding / Settings (`industry_track`). Adjacent industries do not leak.
2. **Presence**, after industry:
   - **On-site / hybrid** — destination country only (Lincoln and Cambridge still count as UK).
   - **Open remote** — listing does not require the seeker to already live in a country (`Worldwide`, `Anywhere`, bare `Remote`). These appear even when the destination is never named.
   - **Country-locked remote** — “Remote UK only”, “must reside in the United States”. Shown only if that lock is the seeker’s destination.

SQL prefetches **two slices** so worldwide remotes cannot bury destination on-site roles: industry + destination place, and industry + open-remote locations. The JS filter is the absolute gate. Changing industry or destination in Settings is what the next `GET /api/jobs` and the next digest use.

Digest details: `docs/JOB_DIGEST.md`. Cadence is at most once every 3 days per seeker, 400 seekers per run, already-sent job ids stored in `job_digest_sends`.

## 3. Apply through HIDI

Email and Jobs deep-link to `/dashboard/opportunities?job=<id>&panel=report`. Token spend on Render:

| Action | Tokens |
| --- | --- |
| Deep report | 10 |
| Industry CV | 20 |
| Application package | 30 |
| Apply via HIDI | 40 |

Public `GET /api/jobs/public` stays unfiltered (no account). Signed-in `scope=all` is ignored.
