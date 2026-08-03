import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema';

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

export const db = drizzle(queryClient, { schema });
