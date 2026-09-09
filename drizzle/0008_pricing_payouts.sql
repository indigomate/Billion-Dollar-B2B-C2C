-- HIDI pricing, usage allotments, Core Earner guarantee, payout ledger
ALTER TABLE "profiles" ADD COLUMN IF NOT EXISTS "subscription_period_start" timestamptz;
ALTER TABLE "profiles" ADD COLUMN IF NOT EXISTS "subscription_plan" text DEFAULT 'free';
ALTER TABLE "profiles" ADD COLUMN IF NOT EXISTS "cancel_at_period_end" boolean DEFAULT false;
ALTER TABLE "profiles" ADD COLUMN IF NOT EXISTS "is_core_earner" boolean DEFAULT false;
ALTER TABLE "profiles" ADD COLUMN IF NOT EXISTS "monthly_guarantee_amount_cents" integer;

UPDATE "profiles"
SET "subscription_plan" = 'pro'
WHERE "subscription_status" = 'plus_subscriber'
  AND ("subscription_plan" IS NULL OR "subscription_plan" = 'free');

CREATE TABLE IF NOT EXISTS "subscription_usage" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" text NOT NULL REFERENCES "profiles"("id"),
  "period_start" timestamptz NOT NULL,
  "period_end" timestamptz NOT NULL,
  "blueprint_unlocks_used" integer DEFAULT 0 NOT NULL,
  "insider_sessions_used" integer DEFAULT 0 NOT NULL,
  "created_at" timestamptz DEFAULT now(),
  "updated_at" timestamptz DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS "subscription_usage_user_period_uidx"
  ON "subscription_usage" ("user_id", "period_start");
CREATE INDEX IF NOT EXISTS "subscription_usage_user_id_idx"
  ON "subscription_usage" ("user_id");

CREATE TABLE IF NOT EXISTS "earner_payout_ledger" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "earner_id" text NOT NULL REFERENCES "profiles"("id"),
  "source_type" text NOT NULL,
  "source_id" text,
  "sale_id" uuid REFERENCES "sales"("id"),
  "charged_cents" integer DEFAULT 0 NOT NULL,
  "earner_rate_bps" integer NOT NULL,
  "earner_amount_cents" integer NOT NULL,
  "month_transaction_number" integer NOT NULL,
  "calendar_month" text NOT NULL,
  "eligible_at" timestamptz NOT NULL,
  "stripe_transfer_id" text,
  "status" text DEFAULT 'pending_hold' NOT NULL,
  "created_at" timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS "earner_payout_ledger_earner_id_idx"
  ON "earner_payout_ledger" ("earner_id");
CREATE INDEX IF NOT EXISTS "earner_payout_ledger_month_idx"
  ON "earner_payout_ledger" ("earner_id", "calendar_month");
CREATE INDEX IF NOT EXISTS "earner_payout_ledger_status_idx"
  ON "earner_payout_ledger" ("status");
