# Onboarding corridor recovery

A verify-token cache bug dropped the destination seekers picked during setup.
`PATCH /api/account/me` saw a stale Firebase JWT (`email_verified: false`),
returned 403 before writing the corridor, and the confirm-email screen sent
verified users back to step 1. That looked like a full page reload.

## Fix (this deploy)

- Refresh the ID token when the Firebase client is verified but the cached JWT is not.
- Persist corridor drafts even when completing onboarding is blocked.
- Keep `/onboarding` mounted across auth refreshes and restore the last draft.

## Apology email

Seekers who still have no destination (or never finished setup) get one apology
from `noreply@hidijobs.com`. They already have a Firebase account — the CTA is
**sign in and finish corridor setup**, not a second signup.

```
POST https://hidi-api.onrender.com/api/internal/cron/onboarding-recovery
Authorization: Bearer $CRON_SECRET
{"limit":400,"dryRun":false}
```

Or GitHub → Actions → **Onboarding recovery emails** → Run workflow.
Use `dryRun: true` first to see the inbox list in the JSON (`emails`).

Each delivered send stamps `profiles.onboarding_recovery_sent_at` so a seeker
is emailed once. Re-run until `considered` is 0.
