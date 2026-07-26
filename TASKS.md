# HIDI - Roadmap & Tasks

A streamlined list of remaining tasks focused strictly on crafting the ultimate premium UI and interactive user experience.

## 🎯 High-Impact UX Tasks
- [x] **Interactive Onboarding**: Connect, sanitize, and polish the multi-step onboarding wizard with glowing progress indicators and real-time database live sync status loaders.
- [x] **Premium Blueprint Purchase Flow**: Build a polished, high-fidelity secure checkout modal with credit card details animation (for simulated blueprint purchases).
- [x] **Verified Badging System**: Add a visual badge verification request/approval element inside the Earner dashboard so guides can request HIDI Vetted status.
- [x] **Interactive Pathway Configurator**: Add direct interactivity to the interactive pathway builder on the landing page, allowing users to customize years of experience and instantly see live-matched blueprints.

## 🔧 Backend & Production Integrations
- [x] **Live Payment Gateway Webhooks**: Paddle/Stripe checkout session create + webhook handlers (`/api/billing/checkout`, `/api/webhooks/paddle`, `/api/webhooks/stripe`). Falls back to sandbox entitlement when keys are unset.
- [x] **Real Document Storage**: Blueprint + verification proof uploads via Firebase Storage (`src/lib/storage.ts`).
- [x] **Automated Email Notifications**: SendGrid/Postmark dispatch from waitlist welcome + session confirmation routes (logs when ESP keys are missing).
- [x] **Real-Time Event Listeners**: Firestore `onSnapshot` for earner bookings/sales + Calendly webhook endpoint.
