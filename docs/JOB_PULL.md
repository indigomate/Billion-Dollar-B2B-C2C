# How HIDI pulls jobs for each account

HIDI keeps one job table on Render/Neon. Searching Jobs pulls **Arbeitnow and Remotive live** for that query. A daily cron backfills the other boards. Each signed-in seeker then gets a **filtered slice** (industry + on-site vs open remote).

```
06:00 UTC  GitHub → POST hidi-api /api/internal/cron/sync-jobs
           Render pulls public boards into Neon `job_opportunities`
Anytime    Seeker searches Jobs → GET /api/jobs
           Render pulls **Arbeitnow + Remotive live** for that query (8 min cache),
           upserts, then filters by industry + presence
07:00 UTC  GitHub → POST hidi-api /api/internal/cron/job-digest
           Render ranks due seekers and emails matches
```

## 1. Shared ingest (daily + live search)

Workflow: `.github/workflows/sync-jobs.yml`  
Route: `POST /api/internal/cron/sync-jobs` (Bearer `CRON_SECRET`)  
Code: `src/server/lib/job-ingestion.ts`, `src/server/lib/job-live-search.ts`

**Live search:** each `GET /api/jobs` (typed query, tag, or opening the board) asks Arbeitnow and Remotive now. Remotive gets `?search=`; Arbeitnow is filtered on the API after the live dump. Results upsert into the same Neon table, then the seeker lane runs. The same query+industry is not refetched for 8 minutes, and in-flight pulls are shared. The request waits at most 6 seconds; upsert can finish in the background.

**Daily cron** still fills Jobicy, RemoteOK, and optional Adzuna, and backfills Arbeitnow/Remotive overnight.

Each run fetches up to a few hundred rows from:

| Source | Typical location field | Remote? |
| --- | --- | --- |
| Arbeitnow | city / country | flag from API |
| Remotive | `candidate_required_location` (Worldwide, USA, UK, …) | always remote |
| Jobicy | `jobGeo` | always remote |
| RemoteOK | location string | always remote |
| Adzuna (optional) | city, country (`ADZUNA_APP_ID` / `ADZUNA_APP_KEY`) | title contains “remote” |

Rows upsert on `(source, external_id)` with an occupation family. Cron cap is 800 listings per run. Live search upserts up to 80 matching rows and does not block the board more than 6 seconds.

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
