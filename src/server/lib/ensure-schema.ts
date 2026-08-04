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
