import { migrate } from 'drizzle-orm/postgres-js/migrator';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import path from 'path';
import fs from 'fs';
import dotenv from 'dotenv';

dotenv.config();

const MIGRATE_TIMEOUT_MS = 25_000;

export async function runMigrations(): Promise<void> {
  const connectionString = process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/hidi_db';
  console.log('[MIGRATION] Starting database migrations check...');

  const migrationsFolder = path.resolve(process.cwd(), 'drizzle');

  if (!fs.existsSync(migrationsFolder)) {
    console.warn(
      `[MIGRATION WARN] Migration folder at ${migrationsFolder} does not exist yet. Skipping automatic migrations.`
    );
    return;
  }

  const sql = postgres(connectionString, { max: 1, connect_timeout: 10, idle_timeout: 20 });
  const db = drizzle(sql);

  try {
    console.log(`[MIGRATION] Checking folder: ${migrationsFolder}`);
    await Promise.race([
      migrate(db, { migrationsFolder }),
      new Promise<never>((_, reject) => {
        setTimeout(() => reject(new Error(`Timed out after ${MIGRATE_TIMEOUT_MS}ms`)), MIGRATE_TIMEOUT_MS);
      }),
    ]);
    console.log('[MIGRATION] Database migrations applied successfully.');
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    console.error('[MIGRATION ERROR] Failed to apply database migrations:', message);
  } finally {
    try {
      await Promise.race([
        sql.end({ timeout: 5 }),
        new Promise<void>((resolve) => {
          setTimeout(resolve, 6_000);
        }),
      ]);
    } catch (endErr) {
      console.warn('[MIGRATION] sql.end failed:', endErr);
    }
  }
}

const invokedAsCli = /migrate\.(ts|js|cjs|mjs)$/.test(process.argv[1] || '');
if (invokedAsCli) {
  runMigrations()
    .then(() => process.exit(0))
    .catch((error: unknown) => {
      console.error('[MIGRATION ERROR]', error);
      // Keep the API start chain alive even if CLI migrate fails.
      process.exit(0);
    });
}
