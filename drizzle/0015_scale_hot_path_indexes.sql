-- Hot-path indexes for ~10k concurrent users (job board, wallet, billing lookups)
CREATE INDEX IF NOT EXISTS "sales_earner_id_idx" ON "sales" ("earner_id");
CREATE INDEX IF NOT EXISTS "wallet_ledger_seeker_ref_idx" ON "wallet_ledger" ("seeker_id", "reference_type", "reference_id");
CREATE INDEX IF NOT EXISTS "profiles_stripe_customer_idx" ON "profiles" ("stripe_customer_id");
CREATE INDEX IF NOT EXISTS "profiles_stripe_subscription_idx" ON "profiles" ("stripe_subscription_id");
CREATE INDEX IF NOT EXISTS "blueprints_status_created_idx" ON "intake_blueprints" ("status", "created_at");
CREATE INDEX IF NOT EXISTS "job_opportunities_posted_created_idx" ON "job_opportunities" ("posted_at", "created_at");
