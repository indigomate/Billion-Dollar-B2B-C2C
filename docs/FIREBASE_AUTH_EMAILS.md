# HIDI Firebase Auth emails

Firebase Console → Authentication → Templates cannot be updated from git.
Use this page while looking at that screen. HIDI still sends password-reset
and signup-confirm through `hidi-api` (SendGrid/Postmark, `noreply@hidijobs.com`)
when those secrets are set. Console templates cover the emails Firebase itself
sends (MFA enrolment, email-address change, and the fallback if the API cannot send).

## Shared identity

| Field | Value |
| --- | --- |
| Sender name | HIDI |
| From | noreply@hidijobs.com |
| Reply to | support@hidijobs.com |
| Customize action URL | https://hidijobs.com/auth/action |

Do not leave From as `noreply@hidi-career-market.firebaseapp.com`. The API maps leftover
`donotreply@hidijobs.com` onto `noreply@hidijobs.com`. SendGrid click tracking is off so
links stay on `https://hidijobs.com`, not `urlNNNN.hidijobs.com` (that host has no SSL cert).

New signups land on `/confirm-email` until they tap Confirm email. Onboarding cannot finish until the address is verified.

## SMTP settings

Use the same provider as the API (`SENDGRID_API_KEY` or Postmark):

- Host `smtp.sendgrid.net`, port `587`, TLS
- Username `apikey`
- Password = SendGrid API key
- Sender `noreply@hidijobs.com` (authenticated hidijobs.com domain)

## Templates

Copy HTML from `src/lib/hidi-email.ts` → `FIREBASE_AUTH_EMAILS`, or print:

```
npx tsx scripts/print-firebase-emails.ts
```

| Console item | Subject | Required placeholders |
| --- | --- | --- |
| Email address verification | Confirm your HIDI email | `%DISPLAY_NAME%` `%LINK%` |
| Password reset | Reset your HIDI password | `%DISPLAY_NAME%` `%EMAIL%` `%LINK%` |
| Email address change | Confirm your new HIDI email | `%DISPLAY_NAME%` `%NEW_EMAIL%` `%LINK%` |
| Multi-factor enrolment | 2-step verification added on HIDI | `%DISPLAY_NAME%` `%SECOND_FACTOR%` `%LINK%` |
| SMS verification | — | `HIDI code: %LOGIN_CODE%. Do not share this code. It expires shortly.` |

Keep `%LINK%` in every email body. Firebase will not send the template without it.

## What HIDI hosts

`https://hidijobs.com/auth/action` handles reset password, verify email,
recover/change email, and remove 2-step verification. Seekers stay on HIDI
instead of `firebaseapp.com`.
