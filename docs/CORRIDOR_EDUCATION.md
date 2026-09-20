# Corridor visa + job-procedure briefs

HIDI explains **how a corridor move actually works** (sponsor, licence, salary floor) and **how hiring works on that path** (the 90-second visa line, documents, apply order). It is **not a lawyer** and does not file visas.

Canonical copy lives in `src/data/corridor-education.ts` (tests and SEO work without Neon). Postgres mirrors the same rows (`education_guides`, `education_modules`) plus send logs.

## Cadence (not daily)

Same GitHub Action as the job digest (`.github/workflows/job-digest.yml` → `POST /api/internal/cron/job-digest`).

1. **Welcome 3-pack** (days 0 / 2 / 5): standalone only when there is no job digest that morning.
2. **3-day job digest**: always attaches the next unread visa/procedure teaser when a seeker has a matched guide.
3. **Change alerts**: table exists (`education_change_events`); the scanner is a no-op until we watch official sources daily.

Max ~two HIDI mails a week. Combining digest + brief avoids two emails the same morning.

## Unlock

`educationScope` on seeker plans (already priced):

- Free — welcome series only
- Starter — intro library
- Pro — full matched corridor
- Premium — all guides

## Opt-out

Settings → “Email me corridor visa briefs”. Footer + `List-Unsubscribe` on standalone briefs (`purpose=education`). Digest unsubscribe still only stops job emails.

## Surfaces

- Learn tab: `/dashboard/learn`
- Public SEO: `/guides` and `/guides/{slug}`
- Deep-report visa bullets: matched guide copy instead of a generic H-1B line
- Home: corridor brief card when a seed guide matches

## Seed corridors

Nigeria → UK healthcare, Kenya → Germany software/IT, Ghana → Canada healthcare.
