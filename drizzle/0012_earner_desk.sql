-- Earner desk: blueprint view counts, booking availability, notification lookups
ALTER TABLE "intake_blueprints" ADD COLUMN IF NOT EXISTS "view_count" integer NOT NULL DEFAULT 0;
ALTER TABLE "profiles" ADD COLUMN IF NOT EXISTS "accepting_bookings" boolean NOT NULL DEFAULT true;
-- notifications is created by ensure-schema at boot, so a fresh database may not have it yet
DO $$
BEGIN
  IF to_regclass('notifications') IS NOT NULL THEN
    CREATE INDEX IF NOT EXISTS "notifications_user_unread_idx" ON "notifications" ("user_id", "read", "created_at");
  END IF;
END $$;
