-- Corridor job digest: opt-out + last send + jobs already emailed
ALTER TABLE "profiles" ADD COLUMN IF NOT EXISTS "job_digest_opt_out" boolean NOT NULL DEFAULT false;
ALTER TABLE "profiles" ADD COLUMN IF NOT EXISTS "last_job_digest_at" timestamptz;

CREATE TABLE IF NOT EXISTS "job_digest_sends" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "seeker_id" text NOT NULL REFERENCES "profiles"("id") ON DELETE CASCADE,
  "job_id" uuid NOT NULL REFERENCES "job_opportunities"("id") ON DELETE CASCADE,
  "sent_at" timestamptz DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS "job_digest_sends_seeker_job_uidx" ON "job_digest_sends" ("seeker_id", "job_id");
CREATE INDEX IF NOT EXISTS "job_digest_sends_seeker_sent_idx" ON "job_digest_sends" ("seeker_id", "sent_at");
CREATE INDEX IF NOT EXISTS "profiles_job_digest_due_idx" ON "profiles" ("account_type", "is_first_time_onboarding", "job_digest_opt_out", "last_job_digest_at");
