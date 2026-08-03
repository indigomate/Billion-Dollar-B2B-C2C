ALTER TABLE "engagements" ADD COLUMN IF NOT EXISTS "pipeline_stage" text DEFAULT 'corridor_match';-->statement-breakpoint
CREATE TABLE IF NOT EXISTS "saved_blueprints" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"seeker_id" text NOT NULL,
	"blueprint_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now()
);
-->statement-breakpoint
CREATE TABLE IF NOT EXISTS "wallet_ledger" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"seeker_id" text NOT NULL,
	"entry_type" text NOT NULL,
	"amount_cents" integer NOT NULL,
	"currency" text DEFAULT 'USD',
	"description" text,
	"reference_type" text,
	"reference_id" text,
	"created_at" timestamp with time zone DEFAULT now()
);
-->statement-breakpoint
CREATE TABLE IF NOT EXISTS "payout_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"earner_id" text NOT NULL,
	"amount_cents" integer NOT NULL,
	"currency" text DEFAULT 'USD',
	"status" text DEFAULT 'pending' NOT NULL,
	"stripe_account_ref" text,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now(),
	"processed_at" timestamp with time zone
);
-->statement-breakpoint
CREATE TABLE IF NOT EXISTS "lawyer_inquiries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"seeker_id" text NOT NULL,
	"lawyer_id" text,
	"corridor" text,
	"subject" text,
	"message" text NOT NULL,
	"status" text DEFAULT 'open' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now(),
	"updated_at" timestamp with time zone DEFAULT now()
);
-->statement-breakpoint
CREATE TABLE IF NOT EXISTS "verification_submissions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"earner_id" text NOT NULL,
	"linkedin_url" text,
	"cv_document_url" text,
	"calendly_url" text,
	"bio" text,
	"document_urls" jsonb,
	"status" text DEFAULT 'pending' NOT NULL,
	"reviewer_notes" text,
	"created_at" timestamp with time zone DEFAULT now(),
	"updated_at" timestamp with time zone DEFAULT now()
);
-->statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "saved_blueprints" ADD CONSTRAINT "saved_blueprints_seeker_id_profiles_id_fk" FOREIGN KEY ("seeker_id") REFERENCES "public"."profiles"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
-->statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "wallet_ledger" ADD CONSTRAINT "wallet_ledger_seeker_id_profiles_id_fk" FOREIGN KEY ("seeker_id") REFERENCES "public"."profiles"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
-->statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "payout_requests" ADD CONSTRAINT "payout_requests_earner_id_profiles_id_fk" FOREIGN KEY ("earner_id") REFERENCES "public"."profiles"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
-->statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "lawyer_inquiries" ADD CONSTRAINT "lawyer_inquiries_seeker_id_profiles_id_fk" FOREIGN KEY ("seeker_id") REFERENCES "public"."profiles"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
-->statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "lawyer_inquiries" ADD CONSTRAINT "lawyer_inquiries_lawyer_id_profiles_id_fk" FOREIGN KEY ("lawyer_id") REFERENCES "public"."profiles"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
-->statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "verification_submissions" ADD CONSTRAINT "verification_submissions_earner_id_profiles_id_fk" FOREIGN KEY ("earner_id") REFERENCES "public"."profiles"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
-->statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "saved_blueprints_seeker_blueprint_uidx" ON "saved_blueprints" USING btree ("seeker_id","blueprint_id");-->statement-breakpoint
CREATE INDEX IF NOT EXISTS "saved_blueprints_seeker_id_idx" ON "saved_blueprints" USING btree ("seeker_id");-->statement-breakpoint
CREATE INDEX IF NOT EXISTS "wallet_ledger_seeker_id_idx" ON "wallet_ledger" USING btree ("seeker_id");-->statement-breakpoint
CREATE INDEX IF NOT EXISTS "payout_requests_earner_id_idx" ON "payout_requests" USING btree ("earner_id");-->statement-breakpoint
CREATE INDEX IF NOT EXISTS "lawyer_inquiries_lawyer_id_idx" ON "lawyer_inquiries" USING btree ("lawyer_id");-->statement-breakpoint
CREATE INDEX IF NOT EXISTS "lawyer_inquiries_seeker_id_idx" ON "lawyer_inquiries" USING btree ("seeker_id");-->statement-breakpoint
CREATE INDEX IF NOT EXISTS "verification_submissions_earner_id_idx" ON "verification_submissions" USING btree ("earner_id");
