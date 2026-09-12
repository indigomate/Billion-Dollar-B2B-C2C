import { migrate } from 'drizzle-orm/postgres-js/migrator';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import path from 'path';
import fs from 'fs';
import dotenv from 'dotenv';

dotenv.config();

async function runMigrations() {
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
  const MIGRATE_TIMEOUT_MS = 25_000;

  try {
    console.log(`[MIGRATION] Checking folder: ${migrationsFolder}`);
    await Promise.race([
      migrate(db, { migrationsFolder }),
      new Promise<never>((_, reject) => {
        setTimeout(() => reject(new Error(`Timed out after ${MIGRATE_TIMEOUT_MS}ms`)), MIGRATE_TIMEOUT_MS);
      }),
    ]);
    console.log('[MIGRATION] Database migrations applied successfully.');
  } catch (error: any) {
    console.error('[MIGRATION ERROR] Failed to apply database migrations:', error?.message || error);
    // Do not fail the process — the API must still bind PORT.
    process.exitCode = 0;
  } finally {
    await sql.end({ timeout: 5 });
  }
}

runMigrations();
