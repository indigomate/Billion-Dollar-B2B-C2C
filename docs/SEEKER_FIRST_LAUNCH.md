# Seeker-first launch

Public product is **seekers only**. The earner and legal sides are **not deleted** — they stay in the app, **temporarily locked** for public signup until HIDI onboards those people itself. Existing logged-in earners and legal partners keep their dashboards.

## Goals

1. Sign in and sign up are email + password. Google is gone from the whole auth flow. Users type their own details (name, corridor, industry, target role) during onboarding and settings.
2. Earner and legal public onboarding is **Temporarily locked** until HIDI onboards those people. Existing logged-in earners and legal partners keep their dashboards. The desks, routes, and `/for-lawyers` page stay.
3. The seeker loop works: onboarding → home → jobs/blueprints on their route. Changing settings (especially origin, destination, **industry track**, target role, skills) updates the homepage corridor bar, copy, and job feed.
4. Admin Users groups people by role and lets ops filter by signup date so they can see how many they have.

## Auth

- Remove the Google sign-in/up entry points (`auth-google`, Google mark, leftover comments). Calendar/Meet/Drive OAuth for earners who already use those tools is unchanged.
- Signup always creates a **seeker**. `?role=earner` and `?role=legal_partner` are ignored.
- New accounts confirm email (`/confirm-email`) before onboarding. The API will not mark setup complete until Firebase `email_verified` is true.
- Server `PATCH /me` will not elevate a seeker to earner or legal partner. Existing earners/legal can keep their `account_type`.

## Onboarding and marketing

- Role picker: Job Seeker is the only live path. Earner and Licensed Lawyer cards show **Temporarily locked** and do not start those flows.
- Exception: if the signed-in profile is already `earner` or `legal_partner` and still in first-time onboarding, they finish the matching step (so current earners are not locked out).
- Hero, Features, Pricing, For Lawyers, legal directory CTAs that used to open `/signup?role=earner|legal_partner` become Temporarily locked, except a logged-in earner still goes to `/dashboard`.

## Settings → homepage

One onboarding blob, written the same way from onboarding and settings:

- `origin_country`, `destination_country`, `industry_track` **and** `track`, `target_role`, `skills`, `visa_route`

Job matching and the homepage job strip read `industry_track` (they previously missed it, so changing industry in settings did not change jobs). The overview reloads when origin, destination, or track changes.

## Admin users

- Counts by role (seeker / earner / legal) plus signups today / 7d / 30d.
- Filters: role, created-from, created-to, onboarding complete vs still in setup, text search.
- Each row shows created date and corridor (origin → destination · track) so grouping is visible without opening a profile.
