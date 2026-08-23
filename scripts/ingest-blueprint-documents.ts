/**
 * One-time migration: ingest playbook sections from blueprint document URLs.
 * Usage: tsx scripts/ingest-blueprint-documents.ts
 */
import 'dotenv/config';
import { eq } from 'drizzle-orm';
import { db } from '../src/db/index';
import { intakeBlueprints } from '../src/db/schema';
import { ingestBlueprintDocument } from '../src/server/lib/blueprint-document';
import { readFileSync } from 'fs';
import { resolve } from 'path';

async function main() {
  const rows = await db.select().from(intakeBlueprints);
  let updated = 0;

  for (const row of rows) {
    const existing = Array.isArray(row.playbookSections) ? row.playbookSections : [];
    if (existing.length > 0) {
      console.log(`Skip ${row.id} — already has sections`);
      continue;
    }

    const localMd = resolve(process.cwd(), 'docs/blueprints/junior-software-engineer-poland.md');
    let markdownOverride: string | undefined;
    if (
      row.title?.toLowerCase().includes('junior') &&
      row.targetCountry?.toLowerCase().includes('poland')
    ) {
      try {
        markdownOverride = readFileSync(localMd, 'utf8');
      } catch {
        // no local file
      }
    }

    const result = await ingestBlueprintDocument({
      blueprintId: row.id,
      documentUrl: row.documentUrl,
      markdownOverride,
    });

    console.log(
      `Ingested ${row.id} (${row.title}): ${result.playbookSections.length} sections, doc ${result.documentText?.length ?? 0} chars`
    );
    updated += 1;
  }

  console.log(`Done. Updated ${updated} blueprint(s).`);
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
