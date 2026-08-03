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

  const sql = postgres(connectionString, { max: 1 });
  const db = drizzle(sql);

  try {
    console.log(`[MIGRATION] Checking folder: ${migrationsFolder}`);
    await migrate(db, { migrationsFolder });
    console.log('[MIGRATION] Database migrations applied successfully.');
  } catch (error: any) {
    console.error('[MIGRATION ERROR] Failed to apply database migrations:', error?.message || error);
    process.exitCode = 1;
  } finally {
    await sql.end();
  }
}

runMigrations();
