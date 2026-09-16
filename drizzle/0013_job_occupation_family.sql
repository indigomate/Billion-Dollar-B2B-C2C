-- Occupation family on listings + cover letter on applications
ALTER TABLE "job_opportunities" ADD COLUMN IF NOT EXISTS "occupation_family" text;
CREATE INDEX IF NOT EXISTS "job_opportunities_family_idx" ON "job_opportunities" ("occupation_family");

ALTER TABLE "job_applications" ADD COLUMN IF NOT EXISTS "cover_letter" text;
