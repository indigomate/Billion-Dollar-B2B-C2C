import { queryClient } from "../../db";
import { PROFILE_FK_ON_DELETE_CASCADE_SQL } from "./account-delete-plan";

/**
 * Idempotent additive schema patches for production Neon.
 * Prefer real migrations long-term; this prevents silent 500s when code ships ahead of DDL.
 */
export async function ensureSchemaPatches(): Promise<void> {
  const statements = [
    `ALTER TABLE profiles ADD COLUMN IF NOT EXISTS stripe_connect_account_id text`,
    `ALTER TABLE profiles ADD COLUMN IF NOT EXISTS consultation_rate_cents integer`,
    `ALTER TABLE profiles ADD COLUMN IF NOT EXISTS scheduling_url text`,
    `CREATE TABLE IF NOT EXISTS email_logs (
      id text PRIMARY KEY,
      email text NOT NULL,
      full_name text,
      type text,
      status text,
      subject text,
      invited_by text,
      sent_at timestamptz,
      created_at timestamptz DEFAULT now()
    )`,
    `CREATE TABLE IF NOT EXISTS blueprint_workspaces (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      seeker_id text NOT NULL REFERENCES profiles(id),
      blueprint_id text NOT NULL,
      notes text,
      checklist jsonb DEFAULT '[]'::jsonb,
      ai_summary text,
      ai_chat jsonb DEFAULT '[]'::jsonb,
      folder_label text,
      extras jsonb DEFAULT '{}'::jsonb,
      updated_at timestamptz DEFAULT now(),
      created_at timestamptz DEFAULT now()
    )`,
    `CREATE UNIQUE INDEX IF NOT EXISTS blueprint_workspaces_seeker_blueprint_uidx ON blueprint_workspaces (seeker_id, blueprint_id)`,
    `CREATE INDEX IF NOT EXISTS blueprint_workspaces_seeker_id_idx ON blueprint_workspaces (seeker_id)`,
    `ALTER TABLE blueprint_workspaces ADD COLUMN IF NOT EXISTS extras jsonb DEFAULT '{}'::jsonb`,
    `ALTER TABLE intake_blueprints ADD COLUMN IF NOT EXISTS playbook_sections jsonb DEFAULT '[]'::jsonb`,
    `ALTER TABLE intake_blueprints ADD COLUMN IF NOT EXISTS document_text text`,
    `ALTER TABLE conversations ADD COLUMN IF NOT EXISTS blueprint_id uuid REFERENCES intake_blueprints(id)`,
    `ALTER TABLE conversations ADD COLUMN IF NOT EXISTS context_label text`,
    `CREATE INDEX IF NOT EXISTS conversations_blueprint_id_idx ON conversations (blueprint_id)`,
    `ALTER TABLE profiles ADD COLUMN IF NOT EXISTS stripe_customer_id text`,
    `ALTER TABLE profiles ADD COLUMN IF NOT EXISTS stripe_subscription_id text`,
    `ALTER TABLE profiles ADD COLUMN IF NOT EXISTS subscription_period_end timestamptz`,
    `ALTER TABLE profiles ADD COLUMN IF NOT EXISTS subscription_period_start timestamptz`,
    `ALTER TABLE profiles ADD COLUMN IF NOT EXISTS subscription_plan text DEFAULT 'free'`,
    `ALTER TABLE profiles ADD COLUMN IF NOT EXISTS cancel_at_period_end boolean DEFAULT false`,
    `ALTER TABLE profiles ADD COLUMN IF NOT EXISTS is_core_earner boolean DEFAULT false`,
    `ALTER TABLE profiles ADD COLUMN IF NOT EXISTS monthly_guarantee_amount_cents integer`,
    `CREATE TABLE IF NOT EXISTS subscription_usage (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id text NOT NULL REFERENCES profiles(id),
      period_start timestamptz NOT NULL,
      period_end timestamptz NOT NULL,
      blueprint_unlocks_used integer NOT NULL DEFAULT 0,
      insider_sessions_used integer NOT NULL DEFAULT 0,
      created_at timestamptz DEFAULT now(),
      updated_at timestamptz DEFAULT now()
    )`,
    `ALTER TABLE subscription_usage ADD COLUMN IF NOT EXISTS tokens_used integer NOT NULL DEFAULT 0`,
    `CREATE UNIQUE INDEX IF NOT EXISTS subscription_usage_user_period_uidx ON subscription_usage (user_id, period_start)`,
    `CREATE INDEX IF NOT EXISTS subscription_usage_user_id_idx ON subscription_usage (user_id)`,
    `CREATE TABLE IF NOT EXISTS earner_payout_ledger (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      earner_id text NOT NULL REFERENCES profiles(id),
      source_type text NOT NULL,
      source_id text,
      sale_id uuid REFERENCES sales(id),
      charged_cents integer NOT NULL DEFAULT 0,
      earner_rate_bps integer NOT NULL,
      earner_amount_cents integer NOT NULL,
      month_transaction_number integer NOT NULL,
      calendar_month text NOT NULL,
      eligible_at timestamptz NOT NULL,
      stripe_transfer_id text,
      status text NOT NULL DEFAULT 'pending_hold',
      created_at timestamptz DEFAULT now()
    )`,
    `CREATE INDEX IF NOT EXISTS earner_payout_ledger_earner_id_idx ON earner_payout_ledger (earner_id)`,
    `CREATE INDEX IF NOT EXISTS earner_payout_ledger_month_idx ON earner_payout_ledger (earner_id, calendar_month)`,
    `CREATE INDEX IF NOT EXISTS earner_payout_ledger_status_idx ON earner_payout_ledger (status)`,
    `ALTER TABLE profiles ADD COLUMN IF NOT EXISTS consultation_rate_cents integer`,
    `ALTER TABLE profiles ADD COLUMN IF NOT EXISTS scheduling_url text`,
    `ALTER TABLE engagements ADD COLUMN IF NOT EXISTS sale_id uuid REFERENCES sales(id)`,
    `ALTER TABLE engagements ADD COLUMN IF NOT EXISTS action_plan text`,
    `CREATE TABLE IF NOT EXISTS admin_audit_log (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      actor_email text NOT NULL,
      action text NOT NULL,
      target_type text,
      target_id text,
      metadata jsonb DEFAULT '{}'::jsonb,
      created_at timestamptz DEFAULT now()
    )`,
    `CREATE INDEX IF NOT EXISTS admin_audit_log_created_at_idx ON admin_audit_log (created_at)`,
    `CREATE TABLE IF NOT EXISTS notifications (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id text NOT NULL REFERENCES profiles(id),
      type text NOT NULL,
      title text NOT NULL,
      body text,
      read boolean DEFAULT false,
      metadata jsonb DEFAULT '{}'::jsonb,
      created_at timestamptz DEFAULT now()
    )`,
    `CREATE INDEX IF NOT EXISTS notifications_user_id_idx ON notifications (user_id)`,
    `CREATE TABLE IF NOT EXISTS job_reports (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      seeker_id text NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      job_id uuid NOT NULL REFERENCES job_opportunities(id) ON DELETE CASCADE,
      match_score integer,
      verdict text NOT NULL DEFAULT 'maybe',
      payload jsonb NOT NULL DEFAULT '{}'::jsonb,
      markdown text NOT NULL DEFAULT '',
      created_at timestamptz DEFAULT now(),
      updated_at timestamptz DEFAULT now()
    )`,
    `CREATE UNIQUE INDEX IF NOT EXISTS job_reports_seeker_job_uidx ON job_reports (seeker_id, job_id)`,
    `CREATE INDEX IF NOT EXISTS job_reports_seeker_id_idx ON job_reports (seeker_id)`,
    `CREATE TABLE IF NOT EXISTS job_cvs (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      seeker_id text NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      job_id uuid NOT NULL REFERENCES job_opportunities(id) ON DELETE CASCADE,
      source_text text NOT NULL DEFAULT '',
      parsed jsonb DEFAULT '{}'::jsonb,
      document jsonb NOT NULL DEFAULT '{}'::jsonb,
      markdown text NOT NULL DEFAULT '',
      created_at timestamptz DEFAULT now(),
      updated_at timestamptz DEFAULT now()
    )`,
    `CREATE UNIQUE INDEX IF NOT EXISTS job_cvs_seeker_job_uidx ON job_cvs (seeker_id, job_id)`,
    `CREATE INDEX IF NOT EXISTS job_cvs_seeker_id_idx ON job_cvs (seeker_id)`,
    `CREATE TABLE IF NOT EXISTS seeker_cv_vault (
      seeker_id text PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE,
      source_text text NOT NULL,
      parsed jsonb DEFAULT '{}'::jsonb,
      updated_at timestamptz DEFAULT now()
    )`,
    `ALTER TABLE job_applications ADD COLUMN IF NOT EXISTS report_id uuid REFERENCES job_reports(id)`,
    `ALTER TABLE job_applications ADD COLUMN IF NOT EXISTS cv_id uuid REFERENCES job_cvs(id)`,
    `ALTER TABLE job_applications ADD COLUMN IF NOT EXISTS apply_url text`,
    `ALTER TABLE job_applications ADD COLUMN IF NOT EXISTS notes text`,
    `ALTER TABLE job_applications ADD COLUMN IF NOT EXISTS updated_at timestamptz DEFAULT now()`,
    `ALTER TABLE intake_blueprints ADD COLUMN IF NOT EXISTS submission jsonb DEFAULT '{}'::jsonb`,
    `ALTER TABLE intake_blueprints ADD COLUMN IF NOT EXISTS reviewer_notes text`,
    `ALTER TABLE intake_blueprints ADD COLUMN IF NOT EXISTS submitted_at timestamptz DEFAULT now()`,
    `ALTER TABLE intake_blueprints ADD COLUMN IF NOT EXISTS reviewed_at timestamptz`,
    `ALTER TABLE intake_blueprints ALTER COLUMN status SET DEFAULT 'pending'`,
    `ALTER TABLE intake_blueprints ADD COLUMN IF NOT EXISTS view_count integer NOT NULL DEFAULT 0`,
    `ALTER TABLE profiles ADD COLUMN IF NOT EXISTS accepting_bookings boolean NOT NULL DEFAULT true`,
    // CV tool: master CV document, upload metadata, health score, version
    `ALTER TABLE seeker_cv_vault ADD COLUMN IF NOT EXISTS document jsonb DEFAULT '{}'::jsonb`,
    `ALTER TABLE seeker_cv_vault ADD COLUMN IF NOT EXISTS file_name text`,
    `ALTER TABLE seeker_cv_vault ADD COLUMN IF NOT EXISTS file_type text`,
    `ALTER TABLE seeker_cv_vault ADD COLUMN IF NOT EXISTS file_size integer`,
    `ALTER TABLE seeker_cv_vault ADD COLUMN IF NOT EXISTS health jsonb DEFAULT '{}'::jsonb`,
    `ALTER TABLE seeker_cv_vault ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1`,
    `CREATE INDEX IF NOT EXISTS notifications_user_unread_idx ON notifications (user_id, read, created_at)`,
    `ALTER TABLE job_opportunities ADD COLUMN IF NOT EXISTS occupation_family text`,
    `CREATE INDEX IF NOT EXISTS job_opportunities_family_idx ON job_opportunities (occupation_family)`,
    `ALTER TABLE job_applications ADD COLUMN IF NOT EXISTS cover_letter text`,
    `CREATE INDEX IF NOT EXISTS sales_earner_id_idx ON sales (earner_id)`,
    `CREATE INDEX IF NOT EXISTS wallet_ledger_seeker_ref_idx ON wallet_ledger (seeker_id, reference_type, reference_id)`,
    `CREATE INDEX IF NOT EXISTS profiles_stripe_customer_idx ON profiles (stripe_customer_id)`,
    `CREATE INDEX IF NOT EXISTS profiles_stripe_subscription_idx ON profiles (stripe_subscription_id)`,
    `CREATE INDEX IF NOT EXISTS blueprints_status_created_idx ON intake_blueprints (status, created_at)`,
    `CREATE INDEX IF NOT EXISTS job_opportunities_posted_created_idx ON job_opportunities (posted_at, created_at)`,
    `ALTER TABLE profiles ADD COLUMN IF NOT EXISTS job_digest_opt_out boolean NOT NULL DEFAULT false`,
    `ALTER TABLE profiles ADD COLUMN IF NOT EXISTS last_job_digest_at timestamptz`,
    `CREATE TABLE IF NOT EXISTS job_digest_sends (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      seeker_id text NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      job_id uuid NOT NULL REFERENCES job_opportunities(id) ON DELETE CASCADE,
      sent_at timestamptz DEFAULT now()
    )`,
    `CREATE UNIQUE INDEX IF NOT EXISTS job_digest_sends_seeker_job_uidx ON job_digest_sends (seeker_id, job_id)`,
    `CREATE INDEX IF NOT EXISTS job_digest_sends_seeker_sent_idx ON job_digest_sends (seeker_id, sent_at)`,
    `CREATE INDEX IF NOT EXISTS profiles_job_digest_due_idx ON profiles (account_type, is_first_time_onboarding, job_digest_opt_out, last_job_digest_at)`,
    `ALTER TABLE profiles ADD COLUMN IF NOT EXISTS referral_code text`,
    `ALTER TABLE profiles ADD COLUMN IF NOT EXISTS referred_by_user_id text`,
    `CREATE UNIQUE INDEX IF NOT EXISTS profiles_referral_code_uidx ON profiles (referral_code)`,
    `CREATE INDEX IF NOT EXISTS profiles_referred_by_idx ON profiles (referred_by_user_id)`,
    `CREATE TABLE IF NOT EXISTS seeker_referrals (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      referrer_id text NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      referee_id text NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      plan_id text NOT NULL,
      referrer_credited boolean NOT NULL DEFAULT false,
      referee_credited boolean NOT NULL DEFAULT true,
      credited_at timestamptz DEFAULT now(),
      created_at timestamptz DEFAULT now()
    )`,
    `CREATE UNIQUE INDEX IF NOT EXISTS seeker_referrals_referee_uidx ON seeker_referrals (referee_id)`,
    `CREATE INDEX IF NOT EXISTS seeker_referrals_referrer_credited_idx ON seeker_referrals (referrer_id, referrer_credited, credited_at)`,
    `ALTER TABLE profiles ADD COLUMN IF NOT EXISTS education_opt_out boolean NOT NULL DEFAULT false`,
    `ALTER TABLE profiles ADD COLUMN IF NOT EXISTS last_education_at timestamptz`,
    `CREATE TABLE IF NOT EXISTS education_guides (
      id text PRIMARY KEY,
      slug text NOT NULL,
      origin text NOT NULL,
      destination text NOT NULL,
      visa_route text NOT NULL,
      track text NOT NULL,
      title text NOT NULL,
      h1 text NOT NULL,
      description text NOT NULL,
      last_checked text NOT NULL,
      faqs jsonb NOT NULL DEFAULT '[]'::jsonb,
      related_playbook_slugs jsonb NOT NULL DEFAULT '[]'::jsonb,
      updated_at timestamptz DEFAULT now()
    )`,
    `CREATE TABLE IF NOT EXISTS education_modules (
      id text PRIMARY KEY,
      guide_id text NOT NULL REFERENCES education_guides(id) ON DELETE CASCADE,
      series text NOT NULL,
      kind text NOT NULL,
      step integer NOT NULL,
      min_plan text NOT NULL,
      subject text NOT NULL,
      headline text NOT NULL,
      teaser text NOT NULL,
      body text NOT NULL,
      procedure text NOT NULL DEFAULT '',
      cta_label text NOT NULL,
      cta_path text NOT NULL,
      sources jsonb NOT NULL DEFAULT '[]'::jsonb
    )`,
    `CREATE TABLE IF NOT EXISTS education_sends (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      seeker_id text NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      module_id text NOT NULL,
      sent_at timestamptz DEFAULT now()
    )`,
    `CREATE TABLE IF NOT EXISTS education_change_events (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      guide_id text NOT NULL REFERENCES education_guides(id) ON DELETE CASCADE,
      headline text NOT NULL,
      body text NOT NULL,
      source_url text,
      detected_at timestamptz DEFAULT now(),
      emailed_at timestamptz
    )`,
    `CREATE UNIQUE INDEX IF NOT EXISTS education_guides_slug_uidx ON education_guides (slug)`,
    `CREATE INDEX IF NOT EXISTS education_guides_corridor_idx ON education_guides (origin, destination, track)`,
    `CREATE INDEX IF NOT EXISTS education_modules_guide_step_idx ON education_modules (guide_id, series, step)`,
    `CREATE UNIQUE INDEX IF NOT EXISTS education_sends_seeker_module_uidx ON education_sends (seeker_id, module_id)`,
    `CREATE INDEX IF NOT EXISTS education_sends_seeker_sent_idx ON education_sends (seeker_id, sent_at)`,
    `CREATE INDEX IF NOT EXISTS education_change_events_guide_idx ON education_change_events (guide_id, detected_at)`,
    `CREATE INDEX IF NOT EXISTS profiles_education_due_idx ON profiles (account_type, is_first_time_onboarding, education_opt_out, last_education_at)`,
    `ALTER TABLE profiles ADD COLUMN IF NOT EXISTS onboarding_recovery_sent_at timestamptz`,
    `CREATE INDEX IF NOT EXISTS profiles_onboarding_recovery_idx ON profiles (account_type, is_first_time_onboarding, onboarding_recovery_sent_at)`,
    // Account delete: existing FKs were created without ON DELETE CASCADE, so
    // DELETE FROM profiles 500s when notifications/usage/jobs/etc. still point at the uid.
    PROFILE_FK_ON_DELETE_CASCADE_SQL,
  ];

  for (const sql of statements) {
    try {
      await queryClient.unsafe(sql);
    } catch (err) {
      console.error("[SCHEMA] patch failed:", sql, err);
      throw err;
    }
  }
  console.log("[SCHEMA] profile/marketplace patches applied (idempotent)");
}
