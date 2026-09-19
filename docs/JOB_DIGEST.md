# Job-to-email campaign

HIDI emails onboarded seekers **at most once every 3 days** with live jobs matched to their corridor. The mail is the top of the paid loop: open a listing → 10-token report → CV → apply → upgrade when the grant is gone. Shared ingest vs per-account filter: `docs/JOB_PULL.md`.

## Cadence

- GitHub Action `.github/workflows/job-digest.yml` POSTs `/api/internal/cron/job-digest` at **07:00 UTC** (one hour after job ingest). The same cron attaches a corridor visa/procedure teaser and may send a standalone welcome brief when there are no jobs — see `docs/CORRIDOR_EDUCATION.md`.
- Each seeker is skipped if they were emailed in the last 72 hours, opted out, still in first-time onboarding, or have a stub `@hidijobs.local` address.
- Already-sent job ids are stored in `job_digest_sends` so the same listing is not re-emailed.

## Conversion path

1. Email deep-links to `/dashboard/opportunities?job=<id>&panel=report&from=digest`.
2. Jobs opens the match report (10 tokens) instead of a blank CV panel.
3. When remaining tokens cannot cover an apply, the email CTA and the home next-step both point at Starter on `/dashboard/wallet`.

## Opt-out

- Footer + `List-Unsubscribe` header.
- `GET`/`POST` `/api/email/unsubscribe?token=…`
- Settings → “Email me matching jobs every 3 days” (`job_digest_opt_out` on `profiles`).

## Manual run

```bash
curl -X POST "https://hidi-api.onrender.com/api/internal/cron/job-digest" \
  -H "Authorization: Bearer $CRON_SECRET" \
  -H "Content-Type: application/json" \
  -d '{"limit":400}'
```
