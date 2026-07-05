# HIDI Launch & Marketing Strategy

This document outlines the required steps to successfully onboard users and the marketing copy for your 14-day waitlist campaign.

## 1. Onboarding Checklist (Remaining Tasks)
To ensure the user flow works "perfectly" once doors open, complete these steps:
- [ ] **Payment Integration**: Connect Stripe to handle "Blueprint" purchases and "Earner" payouts.
- [ ] **Email Automation**: Set up SendGrid or Postmark to automatically email users when they join the waitlist and when the site launches.
- [ ] **Real Document Storage**: Ensure `blueprint_document_url` in Supabase points to a real storage bucket (Supabase Storage) where experts can upload PDFs.
- [ ] **Profile Verification Logic**: Implement the manual or automated review process to give Earners their "Verified" badge.
- [ ] **Notifications**: Add a real-time notification system (using Supabase Realtime) for when a seeker books a session or a blueprint is sold.

---

## 2. 14-Day Waitlist Campaign Posts

Use these templates for your LinkedIn, X (Twitter), and Instagram posts to drive traffic to `your-app-url.com/waitlist`.

### Post 1: The Problem (Day 14)
**Headline: Stop guessing your way into global roles.**
"I've seen too many brilliant engineers and leads fail the intake process not because of skill, but because they didn't have the 'Insider Blueprint'.
In 14 days, HIDI changes that. We're launching the first marketplace where you can copy the exact CVs and prep strategies used by insiders at Google, Meta, and Stripe.
Join the priority list now: [Your Link]/waitlist"

### Post 2: The Earner Value (Day 10)
**Headline: Monetize your career success.**
"You've successfully navigated the global job market. Your CV is a proven asset. Your prep notes are gold.
HIDI allows you to turn those 'Blueprints' into passive income while helping the next generation follow your path. We're opening in 10 days.
Early contributors get the 'Founding Earner' badge. Secure your spot: [Your Link]/waitlist?role=earner"

### Post 3: The Countdown (Day 3)
**Headline: 72 Hours until the HIDI Network Opens.**
"Thousands have already joined the waitlist. CV Blueprints are being scrubbed and verified as we speak.
If you're serious about your next global move, you can't afford to be at the back of the line.
[Your Link]/waitlist"

---

## 3. Waitlist Page Strategy
The waitlist page has been designed to:
1. **Capture Intent**: Separate forms for Seekers and Earners to segment your email list.
2. **Social Proof**: Real-time activity tickers (simulated for now) to create FOMO.
3. **Value Clarity**: Bullet points explaining exactly what 'priority access' means.
4. **Viral Loop**: A "Share on X" button immediately after signing up to encourage social spread.

---

## 4. Technical Connection
- All waitlist signups are stored in the `waitlist` table in **Supabase**.
- The **RLS Policies** allow anyone to join but only you (admins) to see the full list.
- The **Countdown Timer** is set to 14 days from the moment the user lands, creating a dynamic sense of urgency.
