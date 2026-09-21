import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema';
import { AsyncLocalStorage } from 'node:async_hooks';

const connectionString = process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/hidi_db';

/** Pool size — keep modest behind PgBouncer; raise only if API replicas × max stays under DB max_connections. */
const poolMax = Math.min(
  30,
  Math.max(2, parseInt(process.env.DB_POOL_MAX || '10', 10) || 10)
);

export const queryClient = postgres(connectionString, {
  max: poolMax,
  idle_timeout: 20,
  connect_timeout: 10,
});

const rootDb = drizzle(queryClient, { schema });
type Transaction = Parameters<Parameters<typeof rootDb.transaction>[0]>[0];
const transactionContext = new AsyncLocalStorage<Transaction>();

// Billing helpers share a transaction without threading it through every data service.
// Requests outside this context continue to use the normal pool.
export const db = new Proxy(rootDb, {
  get(target, property) {
    const connection = transactionContext.getStore() ?? target;
    const value = Reflect.get(connection, property);
    return typeof value === 'function' ? value.bind(connection) : value;
  },
});

export async function inTransaction<T>(work: () => Promise<T>): Promise<T> {
  if (transactionContext.getStore()) return work();
  return rootDb.transaction((tx) => transactionContext.run(tx, work));
}
