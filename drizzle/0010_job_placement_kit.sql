-- Placement kit: saved deep reports, tailored CVs, application tracking extras
CREATE TABLE IF NOT EXISTS "job_reports" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "seeker_id" text NOT NULL REFERENCES "profiles"("id") ON DELETE CASCADE,
  "job_id" uuid NOT NULL REFERENCES "job_opportunities"("id") ON DELETE CASCADE,
  "match_score" integer,
  "verdict" text DEFAULT 'maybe' NOT NULL,
  "payload" jsonb DEFAULT '{}'::jsonb NOT NULL,
  "markdown" text DEFAULT '' NOT NULL,
  "created_at" timestamp with time zone DEFAULT now(),
  "updated_at" timestamp with time zone DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS "job_reports_seeker_job_uidx" ON "job_reports" ("seeker_id", "job_id");
CREATE INDEX IF NOT EXISTS "job_reports_seeker_id_idx" ON "job_reports" ("seeker_id");

CREATE TABLE IF NOT EXISTS "job_cvs" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "seeker_id" text NOT NULL REFERENCES "profiles"("id") ON DELETE CASCADE,
  "job_id" uuid NOT NULL REFERENCES "job_opportunities"("id") ON DELETE CASCADE,
  "source_text" text DEFAULT '' NOT NULL,
  "parsed" jsonb DEFAULT '{}'::jsonb,
  "document" jsonb DEFAULT '{}'::jsonb NOT NULL,
  "markdown" text DEFAULT '' NOT NULL,
  "created_at" timestamp with time zone DEFAULT now(),
  "updated_at" timestamp with time zone DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS "job_cvs_seeker_job_uidx" ON "job_cvs" ("seeker_id", "job_id");
CREATE INDEX IF NOT EXISTS "job_cvs_seeker_id_idx" ON "job_cvs" ("seeker_id");

CREATE TABLE IF NOT EXISTS "seeker_cv_vault" (
  "seeker_id" text PRIMARY KEY REFERENCES "profiles"("id") ON DELETE CASCADE,
  "source_text" text NOT NULL,
  "parsed" jsonb DEFAULT '{}'::jsonb,
  "updated_at" timestamp with time zone DEFAULT now()
);

ALTER TABLE "job_applications" ADD COLUMN IF NOT EXISTS "report_id" uuid REFERENCES "job_reports"("id");
ALTER TABLE "job_applications" ADD COLUMN IF NOT EXISTS "cv_id" uuid REFERENCES "job_cvs"("id");
ALTER TABLE "job_applications" ADD COLUMN IF NOT EXISTS "apply_url" text;
ALTER TABLE "job_applications" ADD COLUMN IF NOT EXISTS "notes" text;
ALTER TABLE "job_applications" ADD COLUMN IF NOT EXISTS "updated_at" timestamp with time zone DEFAULT now();
