import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  ACCOUNT_DELETE_PROFILE_FK_STEPS,
  PROFILE_FK_ON_DELETE_CASCADE_SQL,
  listSchemaProfileForeignKeys,
} from "./account-delete-plan";

describe("account delete FK coverage", () => {
  it("lists every schema FK that points at profiles", () => {
    const fks = listSchemaProfileForeignKeys();
    assert.ok(fks.length >= 15, `expected many profile FKs, got ${fks.length}`);
    const tables = fks.map((f) => f.table);
    assert.ok(tables.includes("notifications"));
    assert.ok(tables.includes("subscription_usage"));
    assert.ok(tables.includes("job_applications"));
    assert.ok(tables.includes("seeker_referrals"));
  });

  it("has a delete step for every profiles.id FK column", () => {
    const planned = new Map(
      ACCOUNT_DELETE_PROFILE_FK_STEPS.map((s) => [s.table, new Set(s.columns)])
    );
    const missing: string[] = [];
    for (const fk of listSchemaProfileForeignKeys()) {
      const cols = planned.get(fk.table);
      if (!cols) {
        missing.push(`${fk.table} (${fk.columns.join(", ")})`);
        continue;
      }
      for (const col of fk.columns) {
        if (!cols.has(col)) missing.push(`${fk.table}.${col}`);
      }
    }
    assert.deepEqual(missing, [], `delete plan missing profile FKs: ${missing.join("; ")}`);
  });

  it("rewrites leftover profile FKs to ON DELETE CASCADE", () => {
    assert.match(PROFILE_FK_ON_DELETE_CASCADE_SQL, /ON DELETE CASCADE/i);
    assert.match(PROFILE_FK_ON_DELETE_CASCADE_SQL, /public\.profiles/i);
    assert.match(PROFILE_FK_ON_DELETE_CASCADE_SQL, /DROP CONSTRAINT/i);
  });
});
