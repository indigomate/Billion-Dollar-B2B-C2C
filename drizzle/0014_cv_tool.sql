-- CV tool: the seeker's master CV becomes an editable, scored, versioned document
ALTER TABLE "seeker_cv_vault" ADD COLUMN IF NOT EXISTS "document" jsonb DEFAULT '{}'::jsonb;
ALTER TABLE "seeker_cv_vault" ADD COLUMN IF NOT EXISTS "file_name" text;
ALTER TABLE "seeker_cv_vault" ADD COLUMN IF NOT EXISTS "file_type" text;
ALTER TABLE "seeker_cv_vault" ADD COLUMN IF NOT EXISTS "file_size" integer;
ALTER TABLE "seeker_cv_vault" ADD COLUMN IF NOT EXISTS "health" jsonb DEFAULT '{}'::jsonb;
ALTER TABLE "seeker_cv_vault" ADD COLUMN IF NOT EXISTS "version" integer NOT NULL DEFAULT 1;
