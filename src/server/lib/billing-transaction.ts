import { sql } from "drizzle-orm";
import { db, inTransaction } from "../../db/index";
import { processedWebhookEvents } from "../../db/schema";

export async function withBillingLock<T>(key: string, work: () => Promise<T>): Promise<T> {
  return inTransaction(async () => {
    await db.execute(sql`select pg_advisory_xact_lock(hashtextextended(${`billing:${key}`}, 0))`);
    return work();
  });
}

/** The receipt and every database side effect commit together, or all roll back. */
export async function processBillingOnce(key: string, type: string, work: () => Promise<void>) {
  return inTransaction(async () => {
    const inserted = await db.insert(processedWebhookEvents)
      .values({ id: key, provider: "stripe", eventType: type })
      .onConflictDoNothing().returning({ id: processedWebhookEvents.id });
    if (!inserted.length) return false;
    await work();
    // Detect an aborted transaction even if an older helper swallowed a database error.
    await db.execute(sql`select 1`);
    return true;
  });
}
