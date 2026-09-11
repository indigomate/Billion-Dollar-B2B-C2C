CREATE TABLE IF NOT EXISTS "career_journeys" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "seeker_id" text NOT NULL REFERENCES "profiles"("id"),
  "mode" text DEFAULT 'job_search' NOT NULL,
  "phase" text DEFAULT 'audit' NOT NULL,
  "started_at" timestamptz DEFAULT now() NOT NULL,
  "phase_started_at" timestamptz DEFAULT now() NOT NULL,
  "landed_at" timestamptz,
  "landed_role_title" text,
  "landed_company" text,
  "market_value_score" integer,
  "completed_milestones" text[] DEFAULT '{}'::text[],
  "origin_country" text,
  "destination_country" text,
  "status" text DEFAULT 'active' NOT NULL,
  "created_at" timestamptz DEFAULT now(),
  "updated_at" timestamptz DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS "career_journeys_seeker_uidx" ON "career_journeys" ("seeker_id");
CREATE INDEX IF NOT EXISTS "career_journeys_seeker_id_idx" ON "career_journeys" ("seeker_id");

CREATE TABLE IF NOT EXISTS "career_vault_artifacts" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "seeker_id" text NOT NULL REFERENCES "profiles"("id"),
  "journey_id" uuid REFERENCES "career_journeys"("id"),
  "kind" text NOT NULL,
  "title" text NOT NULL,
  "body" text NOT NULL,
  "source_type" text,
  "source_id" text,
  "token_cost" integer DEFAULT 0 NOT NULL,
  "metadata" jsonb DEFAULT '{}'::jsonb,
  "created_at" timestamptz DEFAULT now()
);
CREATE INDEX IF NOT EXISTS "career_vault_seeker_id_idx" ON "career_vault_artifacts" ("seeker_id");
CREATE INDEX IF NOT EXISTS "career_vault_journey_id_idx" ON "career_vault_artifacts" ("journey_id");
CREATE INDEX IF NOT EXISTS "career_vault_created_at_idx" ON "career_vault_artifacts" ("created_at");
