-- Job pipeline + token ledger unit
CREATE TABLE IF NOT EXISTS "job_opportunities" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "source" text NOT NULL,
  "external_id" text NOT NULL,
  "title" text NOT NULL,
  "company" text,
  "location" text,
  "remote_flag" boolean DEFAULT false NOT NULL,
  "apply_url" text NOT NULL,
  "description" text,
  "tags" text[] DEFAULT '{}',
  "posted_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS "job_opportunities_source_external_uidx"
  ON "job_opportunities" ("source", "external_id");
CREATE INDEX IF NOT EXISTS "job_opportunities_location_idx" ON "job_opportunities" ("location");
CREATE INDEX IF NOT EXISTS "job_opportunities_posted_idx" ON "job_opportunities" ("posted_at" DESC);
CREATE INDEX IF NOT EXISTS "job_opportunities_tags_gin_idx" ON "job_opportunities" USING gin ("tags");

CREATE TABLE IF NOT EXISTS "job_applications" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "seeker_id" text NOT NULL REFERENCES "profiles"("id") ON DELETE CASCADE,
  "job_id" uuid NOT NULL REFERENCES "job_opportunities"("id") ON DELETE CASCADE,
  "status" text DEFAULT 'submitted' NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS "job_applications_seeker_job_uidx"
  ON "job_applications" ("seeker_id", "job_id");
CREATE INDEX IF NOT EXISTS "job_applications_seeker_id_idx" ON "job_applications" ("seeker_id");

ALTER TABLE "wallet_ledger" ADD COLUMN IF NOT EXISTS "ledger_unit" text;

UPDATE "wallet_ledger" SET "ledger_unit" = 'usd_legacy' WHERE "ledger_unit" IS NULL;

ALTER TABLE "wallet_ledger" ALTER COLUMN "ledger_unit" SET DEFAULT 'tokens';
