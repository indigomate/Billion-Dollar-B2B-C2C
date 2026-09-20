-- Corridor visa + job-procedure briefs: knowledge tables, send log, opt-out
ALTER TABLE "profiles" ADD COLUMN IF NOT EXISTS "education_opt_out" boolean NOT NULL DEFAULT false;
ALTER TABLE "profiles" ADD COLUMN IF NOT EXISTS "last_education_at" timestamptz;

CREATE TABLE IF NOT EXISTS "education_guides" (
  "id" text PRIMARY KEY,
  "slug" text NOT NULL,
  "origin" text NOT NULL,
  "destination" text NOT NULL,
  "visa_route" text NOT NULL,
  "track" text NOT NULL,
  "title" text NOT NULL,
  "h1" text NOT NULL,
  "description" text NOT NULL,
  "last_checked" text NOT NULL,
  "faqs" jsonb NOT NULL DEFAULT '[]'::jsonb,
  "related_playbook_slugs" jsonb NOT NULL DEFAULT '[]'::jsonb,
  "updated_at" timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "education_modules" (
  "id" text PRIMARY KEY,
  "guide_id" text NOT NULL REFERENCES "education_guides"("id") ON DELETE CASCADE,
  "series" text NOT NULL,
  "kind" text NOT NULL,
  "step" integer NOT NULL,
  "min_plan" text NOT NULL,
  "subject" text NOT NULL,
  "headline" text NOT NULL,
  "teaser" text NOT NULL,
  "body" text NOT NULL,
  "procedure" text NOT NULL DEFAULT '',
  "cta_label" text NOT NULL,
  "cta_path" text NOT NULL,
  "sources" jsonb NOT NULL DEFAULT '[]'::jsonb
);

CREATE TABLE IF NOT EXISTS "education_sends" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "seeker_id" text NOT NULL REFERENCES "profiles"("id") ON DELETE CASCADE,
  "module_id" text NOT NULL,
  "sent_at" timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "education_change_events" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "guide_id" text NOT NULL REFERENCES "education_guides"("id") ON DELETE CASCADE,
  "headline" text NOT NULL,
  "body" text NOT NULL,
  "source_url" text,
  "detected_at" timestamptz DEFAULT now(),
  "emailed_at" timestamptz
);

CREATE UNIQUE INDEX IF NOT EXISTS "education_guides_slug_uidx" ON "education_guides" ("slug");
CREATE INDEX IF NOT EXISTS "education_guides_corridor_idx" ON "education_guides" ("origin", "destination", "track");
CREATE INDEX IF NOT EXISTS "education_modules_guide_step_idx" ON "education_modules" ("guide_id", "series", "step");
CREATE UNIQUE INDEX IF NOT EXISTS "education_sends_seeker_module_uidx" ON "education_sends" ("seeker_id", "module_id");
CREATE INDEX IF NOT EXISTS "education_sends_seeker_sent_idx" ON "education_sends" ("seeker_id", "sent_at");
CREATE INDEX IF NOT EXISTS "education_change_events_guide_idx" ON "education_change_events" ("guide_id", "detected_at");
CREATE INDEX IF NOT EXISTS "profiles_education_due_idx" ON "profiles" ("account_type", "is_first_time_onboarding", "education_opt_out", "last_education_at");
