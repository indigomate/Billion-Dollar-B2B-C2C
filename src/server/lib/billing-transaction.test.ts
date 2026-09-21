import assert from "node:assert/strict";
import { it, mock } from "node:test";
import { db, inTransaction } from "../../db/index";
import { processBillingOnce, withBillingLock } from "./billing-transaction";

// A transactional store fixture: no connections to a local or production database.
it("billing receipts and effects commit together, roll back on errors, and serialize retries", async () => {
  let committed = new Map<string, any>();
  let tail = Promise.resolve();
  let failInsert = false;
  let transactions = 0;
  const replacement = mock.method(db, "transaction", async (callback: (tx: any) => Promise<any>) => {
    const previous = tail;
    let release!: () => void;
    tail = new Promise<void>(resolve => { release = resolve; });
    await previous;
    transactions++;
    const draft = new Map(committed);
    const tx = {
      insert: () => ({ values: (row: any) => ({ onConflictDoNothing: () => ({
        returning: async () => {
          if (failInsert) throw new Error("database unavailable");
          if (draft.has(row.id)) return [];
          draft.set(row.id, row);
          return [{ id: row.id }];
        },
      }) }) }),
      execute: async () => [],
    };
    try {
      const result = await callback(tx);
      committed = draft;
      return result;
    } finally { release(); }
  });
  const effect = async () => {
    await db.insert({} as any).values({ id: "access" } as any).onConflictDoNothing().returning();
  };
  try {
    await assert.rejects(processBillingOnce("evt_retry", "test", async () => {
      await effect();
      throw new Error("grant failed");
    }), /grant failed/);
    assert.equal(committed.size, 0, "neither receipt nor partial grant survives failure");

    assert.equal(await processBillingOnce("evt_retry", "test", effect), true);
    assert.ok(committed.has("access"));
    assert.ok(committed.has("evt_retry"));
    assert.equal(await processBillingOnce("evt_retry", "test", async () => assert.fail("duplicate grant")), false);

    failInsert = true;
    await assert.rejects(processBillingOnce("evt_db_failure", "test", effect), /database unavailable/);
    assert.equal(committed.has("evt_db_failure"), false);
    failInsert = false;

    let grants = 0;
    const deliver = () => processBillingOnce("evt_concurrent", "test", async () => { grants++; });
    assert.deepEqual(await Promise.all([deliver(), deliver()]), [true, false]);
    assert.equal(grants, 1);

    const before = transactions;
    await withBillingLock("user", () => processBillingOnce("evt_nested", "test", effect));
    assert.equal(transactions, before + 1, "nested helpers use the same database transaction");

    await assert.rejects(inTransaction(async () => {
      await processBillingOnce("evt_outer_failure", "test", effect);
      throw new Error("outer failure");
    }), /outer failure/);
    assert.equal(committed.has("evt_outer_failure"), false);
  } finally {
    replacement.mock.restore();
  }
});
