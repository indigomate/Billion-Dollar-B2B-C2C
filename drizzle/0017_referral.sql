-- Corridor referral: codes on profiles, credit rows on first paid Starter+
ALTER TABLE "profiles" ADD COLUMN IF NOT EXISTS "referral_code" text;
ALTER TABLE "profiles" ADD COLUMN IF NOT EXISTS "referred_by_user_id" text;

CREATE UNIQUE INDEX IF NOT EXISTS "profiles_referral_code_uidx" ON "profiles" ("referral_code");
CREATE INDEX IF NOT EXISTS "profiles_referred_by_idx" ON "profiles" ("referred_by_user_id");

CREATE TABLE IF NOT EXISTS "seeker_referrals" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "referrer_id" text NOT NULL REFERENCES "profiles"("id") ON DELETE CASCADE,
  "referee_id" text NOT NULL REFERENCES "profiles"("id") ON DELETE CASCADE,
  "plan_id" text NOT NULL,
  "referrer_credited" boolean NOT NULL DEFAULT false,
  "referee_credited" boolean NOT NULL DEFAULT true,
  "credited_at" timestamptz DEFAULT now(),
  "created_at" timestamptz DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS "seeker_referrals_referee_uidx" ON "seeker_referrals" ("referee_id");
CREATE INDEX IF NOT EXISTS "seeker_referrals_referrer_credited_idx" ON "seeker_referrals" ("referrer_id", "referrer_credited", "credited_at");
