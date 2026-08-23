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
