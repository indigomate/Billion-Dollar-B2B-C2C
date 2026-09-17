# Launch readiness

Status of the production stack (web on Vercel at hidijobs.com, API on Render
at hidi-api.onrender.com, Postgres on Neon, identity on Firebase Auth) as of
the pre-launch audit. Items marked **operator** need a change in a dashboard
that code cannot make.

## Verified in production

| Area | Check | Result |
|------|-------|--------|
| Sign-up | Open to everyone; no invite code; `/waitlist` → `/signup` | OK |
| Auth | Email/password, Google, password reset, admin console login | OK |
| Onboarding | Seeker (2 steps), earner (1 step), lawyer (1 step) → dashboard; role carried from CTA; back/forward keeps data; profile saved server-side before completion is recorded | OK |
| Dashboard | Every seeker and earner page renders with no error banners, no console errors, no failing API calls | OK |
| Route matching | Seekers see only their route by default; "All routes" labels off-route cards | OK |
| Public pages | Landing anchors, blueprints hub, blog, lawyers, pricing, legal sections, 404 page | OK |
| API | `/api/health` (process) and `/api/ready` (DB `select 1`, 503 when unreachable); unknown `/api/*` → JSON 404 | OK |
| Security headers | API: helmet CSP, HSTS, nosniff, SAMEORIGIN. Web: nosniff, SAMEORIGIN, Referrer-Policy, Permissions-Policy, HSTS preload | OK |
| Caching | `/assets/*` immutable 1y; images/fonts 1w; HTML `max-age=0, must-revalidate` | OK |
| Rate limits | Reads 1500 / writes 300 per 15 min, keyed by bearer token for signed-in users; health probes exempt | OK |
| Job board | List path does not ingest per request; counts cached ~90s; card JSON is excerpted | OK |
| Wallet / chat | Balance is a SQL sum; conversation list batches counterpart profiles | OK |
| Gemini | 45s timeout; in-process worker can be disabled with `WORKER_ENABLED=false` | OK |
| Admin sessions | Forged tokens signed with the dev fallback or the public Firebase key are rejected (a real `ADMIN_SESSION_SECRET` is set) | OK |
| Migrations | Run on boot after the port binds; idempotent schema patches with a 20s cap | OK |
| SEO | `robots.txt`, `sitemap.xml`, per-route SEO HTML stamping; auth/dashboard noindexed | OK |

## Operator checklist before announcing

1. **Render plan (recommended: Starter or above).** Free instances spin down
   after 15 minutes idle and take 30–60 s to wake — the "dashboard hangs"
   symptom. `.github/workflows/keep-warm.yml` pings `/api/ready` every
   10 minutes as a stopgap and doubles as an uptime check (the workflow run
   goes red when the API or DB is down). It is not a substitute for a
   paid instance under real traffic.
2. **Render health check path** → set to `/api/ready` so a booted instance
   without a database is never put into rotation.
3. **Neon**: use the pooled connection string for `DATABASE_URL`; keep
   `replicas × DB_POOL_MAX` under the plan's `max_connections`. Confirm the
   project is not on a plan that suspends compute.
4. **Secrets present on Render** (`.env.example` lists all): `DATABASE_URL`,
   `FIREBASE_SERVICE_ACCOUNT_JSON`, `ADMIN_SESSION_SECRET`, `CRON_SECRET`,
   `STRIPE_SECRET_KEY` + `STRIPE_WEBHOOK_SECRET` + price IDs,
   `GEMINI_API_KEY`, `REDIS_URL` (shared rate limits + queue; required before 10k users),
   `ADZUNA_APP_ID`/`ADZUNA_APP_KEY`, an email provider
   (`SENDGRID_API_KEY` or `POSTMARK_SERVER_TOKEN`) with `FROM_EMAIL`.
   Optional: `WORKER_ENABLED=false` on API replicas that should not consume Gemini jobs.
5. **Stripe**: webhook endpoint `https://hidi-api.onrender.com/api/billing/stripe-webhook`
   subscribed to checkout/session, payment_intent and account events;
   Connect Express enabled for earner payouts; `ALLOW_SANDBOX_CHECKOUT`
   unset in production.
6. **Firebase Auth**: `hidijobs.com` and `www.hidijobs.com` in authorised
   domains. Paste HIDI templates from `src/lib/hidi-email.ts` (see
   `docs/FIREBASE_AUTH_EMAILS.md`): sender **HIDI**, from
   `noreply@hidijobs.com`, reply-to `support@hidijobs.com`, action URL
   `https://hidijobs.com/auth/action`, custom SMTP via SendGrid/Postmark.
7. **GitHub repository secrets**: `CRON_SECRET` (for the daily job sync
   workflow). The keep-warm workflow needs none.
8. **Error monitoring**: none is wired in. Adding Sentry (or Render log
   alerts on `[CRITICAL ALERT]` / `[API] Unhandled error`) is the biggest
   remaining observability gap.
9. **Existing waitlist members** are still in the `waitlist` table. If you
   want to invite them, export the emails and send a launch email — sign-up
   is open, no codes needed.

## Test accounts created during the audit

Delete when convenient (Firebase Auth + `profiles` row):

- `hidi.qa.audit.903374@example.com` (seeker, Zimbabwe → United Kingdom · Software & IT)
- `hidi.qa.earner.332880@example.com` and `hidi.qa.earner.914034@example.com` (earners, Zimbabwe → United Kingdom · Software & IT)

Both use the password `QaAudit!2026`.
