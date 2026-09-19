import { getTableConfig } from "drizzle-orm/pg-core";
import { getTableName, isTable } from "drizzle-orm";
import * as schema from "../../db/schema";

export type AccountDeleteChildStep = {
  table: string;
  columns: string[];
};

/**
 * Child tables/columns that reference profiles.id (or must be cleared before the profile row).
 * Keep in sync with src/db/schema.ts FKs — unit tests assert coverage.
 */
export const ACCOUNT_DELETE_PROFILE_FK_STEPS: AccountDeleteChildStep[] = [
  { table: "chat_messages", columns: ["sender_id"] },
  { table: "conversations", columns: ["participant_a", "participant_b"] },
  { table: "job_applications", columns: ["seeker_id"] },
  { table: "job_reports", columns: ["seeker_id"] },
  { table: "job_cvs", columns: ["seeker_id"] },
  { table: "seeker_cv_vault", columns: ["seeker_id"] },
  { table: "job_digest_sends", columns: ["seeker_id"] },
  { table: "education_sends", columns: ["seeker_id"] },
  { table: "seeker_referrals", columns: ["referrer_id", "referee_id"] },
  { table: "notifications", columns: ["user_id"] },
  { table: "subscription_usage", columns: ["user_id"] },
  { table: "earner_payout_ledger", columns: ["earner_id"] },
  { table: "wallet_ledger", columns: ["seeker_id"] },
  { table: "saved_blueprints", columns: ["seeker_id"] },
  { table: "payout_requests", columns: ["earner_id"] },
  { table: "verification_submissions", columns: ["earner_id"] },
  { table: "lawyer_inquiries", columns: ["seeker_id", "lawyer_id"] },
  { table: "entitlements", columns: ["seeker_id"] },
  { table: "blueprint_workspaces", columns: ["seeker_id"] },
  { table: "engagements", columns: ["seeker_id", "earner_id"] },
  { table: "sales", columns: ["seeker_id"] },
  { table: "intake_blueprints", columns: ["earner_id"] },
];

/** Idempotent: rewrite every FK pointing at profiles(id) to ON DELETE CASCADE. */
export const PROFILE_FK_ON_DELETE_CASCADE_SQL = `
DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN
    SELECT
      con.conname,
      con.conrelid::regclass AS tbl,
      (
        SELECT string_agg(quote_ident(att.attname), ', ' ORDER BY u.ord)
        FROM unnest(con.conkey) WITH ORDINALITY AS u(attnum, ord)
        JOIN pg_attribute att
          ON att.attrelid = con.conrelid AND att.attnum = u.attnum
      ) AS cols
    FROM pg_constraint con
    WHERE con.contype = 'f'
      AND con.confrelid = 'public.profiles'::regclass
      AND pg_get_constraintdef(con.oid) NOT ILIKE '%ON DELETE CASCADE%'
  LOOP
    EXECUTE format('ALTER TABLE %s DROP CONSTRAINT %I', r.tbl, r.conname);
    EXECUTE format(
      'ALTER TABLE %s ADD CONSTRAINT %I FOREIGN KEY (%s) REFERENCES public.profiles(id) ON DELETE CASCADE',
      r.tbl, r.conname, r.cols
    );
  END LOOP;
END $$;
`.trim();

export function listSchemaProfileForeignKeys(): AccountDeleteChildStep[] {
  const byTable = new Map<string, Set<string>>();
  for (const value of Object.values(schema)) {
    if (!isTable(value)) continue;
    const tableName = getTableName(value);
    if (tableName === "profiles") continue;
    const cfg = getTableConfig(value);
    for (const fk of cfg.foreignKeys || []) {
      const ref = fk.reference();
      if (getTableName(ref.foreignTable) !== "profiles") continue;
      let bucket = byTable.get(tableName);
      if (!bucket) {
        bucket = new Set();
        byTable.set(tableName, bucket);
      }
      for (const col of ref.columns) {
        bucket.add(col.name);
      }
    }
  }
  return [...byTable.entries()]
    .map(([table, columns]) => ({ table, columns: [...columns].sort() }))
    .sort((a, b) => a.table.localeCompare(b.table));
}
