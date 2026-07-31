CREATE TYPE "public"."sub_status" AS ENUM('free', 'plus_subscriber');--> statement-breakpoint
CREATE TABLE "engagements" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"seeker_id" text NOT NULL,
	"earner_id" text NOT NULL,
	"blueprint_id" uuid,
	"status" text DEFAULT 'pending',
	"escrow_amount" numeric(10, 2) DEFAULT '0.00',
	"review_stars" integer,
	"review_text_feedback" text,
	"gross_booking" numeric(10, 2) DEFAULT '0.00',
	"transaction_fee" numeric(10, 2) DEFAULT '0.00',
	"platform_take_rate" numeric(10, 2) DEFAULT '0.00',
	"created_at" timestamp with time zone DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "intake_blueprints" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"earner_id" text NOT NULL,
	"title" text NOT NULL,
	"description_text" text,
	"industry_track" text NOT NULL,
	"target_country" text NOT NULL,
	"sponsorship_required" boolean DEFAULT false,
	"document_url" text,
	"is_anonymized" boolean DEFAULT true,
	"token_price" numeric(10, 2) DEFAULT '0.00',
	"created_at" timestamp with time zone DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "profiles" (
	"id" text PRIMARY KEY NOT NULL,
	"created_at" timestamp with time zone DEFAULT now(),
	"email" text NOT NULL,
	"full_name" text NOT NULL,
	"account_type" text NOT NULL,
	"current_company" text,
	"profile_verified" boolean DEFAULT false,
	"success_score" integer DEFAULT 100,
	"subscription_status" "sub_status" DEFAULT 'free',
	"badge_visible" boolean DEFAULT false,
	"maximum_video_bytes" bigint DEFAULT 52428800,
	"char_limit_multiplier" integer DEFAULT 1,
	CONSTRAINT "profiles_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "waitlist" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" text NOT NULL,
	"full_name" text,
	"role" text NOT NULL,
	"target_role" text,
	"target_company" text,
	"created_at" timestamp with time zone DEFAULT now(),
	CONSTRAINT "waitlist_email_unique" UNIQUE("email")
);
--> statement-breakpoint
ALTER TABLE "engagements" ADD CONSTRAINT "engagements_seeker_id_profiles_id_fk" FOREIGN KEY ("seeker_id") REFERENCES "public"."profiles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "engagements" ADD CONSTRAINT "engagements_earner_id_profiles_id_fk" FOREIGN KEY ("earner_id") REFERENCES "public"."profiles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "engagements" ADD CONSTRAINT "engagements_blueprint_id_intake_blueprints_id_fk" FOREIGN KEY ("blueprint_id") REFERENCES "public"."intake_blueprints"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "intake_blueprints" ADD CONSTRAINT "intake_blueprints_earner_id_profiles_id_fk" FOREIGN KEY ("earner_id") REFERENCES "public"."profiles"("id") ON DELETE no action ON UPDATE no action;