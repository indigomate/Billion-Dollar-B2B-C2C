-- Monthly included-token meter on the existing subscription usage row.
ALTER TABLE "subscription_usage" ADD COLUMN IF NOT EXISTS "tokens_used" integer DEFAULT 0 NOT NULL;
