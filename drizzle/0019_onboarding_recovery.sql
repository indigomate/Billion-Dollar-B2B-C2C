-- One-shot apology mail for seekers whose corridor never persisted
ALTER TABLE "profiles" ADD COLUMN IF NOT EXISTS "onboarding_recovery_sent_at" timestamptz;
CREATE INDEX IF NOT EXISTS "profiles_onboarding_recovery_idx" ON "profiles" ("account_type", "is_first_time_onboarding", "onboarding_recovery_sent_at");
