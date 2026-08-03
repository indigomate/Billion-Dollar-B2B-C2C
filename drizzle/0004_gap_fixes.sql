-- Gap fixes: invite codes on waitlist + verification review index
ALTER TABLE "waitlist" ADD COLUMN IF NOT EXISTS "status" text DEFAULT 'pending' NOT NULL;
ALTER TABLE "waitlist" ADD COLUMN IF NOT EXISTS "invite_code" text;
ALTER TABLE "waitlist" ADD COLUMN IF NOT EXISTS "invited_at" timestamptz;
CREATE UNIQUE INDEX IF NOT EXISTS "waitlist_invite_code_uidx" ON "waitlist" ("invite_code") WHERE "invite_code" IS NOT NULL;
CREATE INDEX IF NOT EXISTS "verification_submissions_status_idx" ON "verification_submissions" ("status");
