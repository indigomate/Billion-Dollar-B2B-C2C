ALTER TABLE "profiles" ADD COLUMN IF NOT EXISTS "is_first_time_onboarding" boolean DEFAULT true;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN IF NOT EXISTS "onboarding_data" jsonb;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN IF NOT EXISTS "updated_at" timestamp with time zone DEFAULT now();--> statement-breakpoint
ALTER TABLE "intake_blueprints" ADD COLUMN IF NOT EXISTS "company_name" text;--> statement-breakpoint
ALTER TABLE "intake_blueprints" ADD COLUMN IF NOT EXISTS "role_title" text;--> statement-breakpoint
ALTER TABLE "intake_blueprints" ALTER COLUMN "industry_track" SET DEFAULT 'general';--> statement-breakpoint
ALTER TABLE "intake_blueprints" ALTER COLUMN "target_country" SET DEFAULT 'global';--> statement-breakpoint
ALTER TABLE "intake_blueprints" ADD COLUMN IF NOT EXISTS "status" text DEFAULT 'active' NOT NULL;--> statement-breakpoint
ALTER TABLE "engagements" ADD COLUMN IF NOT EXISTS "scheduling_url" text;--> statement-breakpoint
ALTER TABLE "engagements" ADD COLUMN IF NOT EXISTS "booking_type" text;--> statement-breakpoint
ALTER TABLE "engagements" ADD COLUMN IF NOT EXISTS "milestone_status" text DEFAULT 'application_submitted';--> statement-breakpoint
ALTER TABLE "waitlist" ADD COLUMN IF NOT EXISTS "corridor_id" text;--> statement-breakpoint
ALTER TABLE "waitlist" ADD COLUMN IF NOT EXISTS "origin_country" text;--> statement-breakpoint
ALTER TABLE "waitlist" ADD COLUMN IF NOT EXISTS "destination_country" text;--> statement-breakpoint
ALTER TABLE "waitlist" ADD COLUMN IF NOT EXISTS "visa_category" text;--> statement-breakpoint
ALTER TABLE "waitlist" ADD COLUMN IF NOT EXISTS "firm_name" text;--> statement-breakpoint
ALTER TABLE "waitlist" ADD COLUMN IF NOT EXISTS "bar_number" text;--> statement-breakpoint
ALTER TABLE "waitlist" ADD COLUMN IF NOT EXISTS "jurisdiction" text;--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "sales" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"seeker_id" text NOT NULL,
	"earner_id" text,
	"blueprint_id" text NOT NULL,
	"blueprint_title" text,
	"amount" numeric(10, 2) DEFAULT '0.00' NOT NULL,
	"currency" text DEFAULT 'USD',
	"provider" text NOT NULL,
	"provider_transaction_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now()
);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "entitlements" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"seeker_id" text NOT NULL,
	"blueprint_id" text NOT NULL,
	"sale_id" uuid,
	"created_at" timestamp with time zone DEFAULT now()
);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "escrow" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"public_id" text NOT NULL,
	"guide_id" text NOT NULL,
	"seeker_id" text NOT NULL,
	"amount_cents" integer NOT NULL,
	"earner_payout_cents" integer NOT NULL,
	"platform_fee_cents" integer NOT NULL,
	"status" text DEFAULT 'held_in_escrow' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now(),
	"released_at" timestamp with time zone,
	CONSTRAINT "escrow_public_id_unique" UNIQUE("public_id")
);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "processed_webhook_events" (
	"id" text PRIMARY KEY NOT NULL,
	"provider" text NOT NULL,
	"event_type" text,
	"processed_at" timestamp with time zone DEFAULT now()
);--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "sales" ADD CONSTRAINT "sales_seeker_id_profiles_id_fk" FOREIGN KEY ("seeker_id") REFERENCES "public"."profiles"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "entitlements" ADD CONSTRAINT "entitlements_seeker_id_profiles_id_fk" FOREIGN KEY ("seeker_id") REFERENCES "public"."profiles"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "entitlements" ADD CONSTRAINT "entitlements_sale_id_sales_id_fk" FOREIGN KEY ("sale_id") REFERENCES "public"."sales"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "profiles_account_type_idx" ON "profiles" USING btree ("account_type");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "blueprints_earner_id_idx" ON "intake_blueprints" USING btree ("earner_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "blueprints_status_idx" ON "intake_blueprints" USING btree ("status");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "engagements_seeker_id_idx" ON "engagements" USING btree ("seeker_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "engagements_earner_id_idx" ON "engagements" USING btree ("earner_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "waitlist_role_idx" ON "waitlist" USING btree ("role");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "waitlist_created_at_idx" ON "waitlist" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "sales_seeker_id_idx" ON "sales" USING btree ("seeker_id");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "sales_provider_tx_uidx" ON "sales" USING btree ("provider","provider_transaction_id");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "entitlements_seeker_blueprint_uidx" ON "entitlements" USING btree ("seeker_id","blueprint_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "escrow_seeker_id_idx" ON "escrow" USING btree ("seeker_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "escrow_guide_id_idx" ON "escrow" USING btree ("guide_id");
