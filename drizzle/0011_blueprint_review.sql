-- Manual review gate for earner blueprints: structured submission + reviewer decision
ALTER TABLE "intake_blueprints" ADD COLUMN IF NOT EXISTS "submission" jsonb DEFAULT '{}'::jsonb;
ALTER TABLE "intake_blueprints" ADD COLUMN IF NOT EXISTS "reviewer_notes" text;
ALTER TABLE "intake_blueprints" ADD COLUMN IF NOT EXISTS "submitted_at" timestamp with time zone DEFAULT now();
ALTER TABLE "intake_blueprints" ADD COLUMN IF NOT EXISTS "reviewed_at" timestamp with time zone;
ALTER TABLE "intake_blueprints" ALTER COLUMN "status" SET DEFAULT 'pending';
