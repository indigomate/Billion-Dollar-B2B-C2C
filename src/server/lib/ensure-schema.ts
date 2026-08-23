import { queryClient } from "../../db";

/**
 * Idempotent additive schema patches for production Neon.
 * Prefer real migrations long-term; this prevents silent 500s when code ships ahead of DDL.
 */
export async function ensureSchemaPatches(): Promise<void> {
  const statements = [
    `ALTER TABLE waitlist ADD COLUMN IF NOT EXISTS corridor_id text`,
    `ALTER TABLE waitlist ADD COLUMN IF NOT EXISTS origin_country text`,
    `ALTER TABLE waitlist ADD COLUMN IF NOT EXISTS destination_country text`,
    `ALTER TABLE waitlist ADD COLUMN IF NOT EXISTS visa_category text`,
    `ALTER TABLE waitlist ADD COLUMN IF NOT EXISTS firm_name text`,
    `ALTER TABLE waitlist ADD COLUMN IF NOT EXISTS bar_number text`,
    `ALTER TABLE waitlist ADD COLUMN IF NOT EXISTS jurisdiction text`,
    `ALTER TABLE waitlist ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'pending'`,
    `ALTER TABLE waitlist ADD COLUMN IF NOT EXISTS invite_code text`,
    `ALTER TABLE waitlist ADD COLUMN IF NOT EXISTS invited_at timestamptz`,
    `CREATE UNIQUE INDEX IF NOT EXISTS waitlist_invite_code_uidx ON waitlist (invite_code) WHERE invite_code IS NOT NULL`,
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
  ];

  for (const sql of statements) {
    try {
      await queryClient.unsafe(sql);
    } catch (err) {
      console.error("[SCHEMA] patch failed:", sql, err);
      throw err;
    }
  }
  console.log("[SCHEMA] waitlist/profile patches applied (idempotent)");
}
