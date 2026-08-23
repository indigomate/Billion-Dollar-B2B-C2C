import { eq } from 'drizzle-orm';
import { db } from '../../db/index';
import { intakeBlueprints } from '../../db/schema';
import {
  parseBlueprintMarkdown,
  truncateDocumentText,
} from './blueprint-content-parser';
import type { PlaybookSection } from '../../lib/workspace-types';

export async function fetchUrlText(url: string): Promise<string | null> {
  if (!url || url.startsWith('data:')) return null;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
    if (!res.ok) return null;
    const contentType = res.headers.get('content-type') || '';
    if (contentType.includes('pdf')) {
      return null;
    }
    const text = await res.text();
    return text.slice(0, 500_000);
  } catch {
    return null;
  }
}

export async function ingestBlueprintDocument(opts: {
  blueprintId: string;
  documentUrl?: string | null;
  markdownOverride?: string;
}): Promise<{ documentText: string | null; playbookSections: PlaybookSection[] }> {
  let raw = opts.markdownOverride || '';
  if (!raw && opts.documentUrl) {
    const fetched = await fetchUrlText(opts.documentUrl);
    if (fetched) raw = fetched;
  }

  const documentText = raw ? truncateDocumentText(raw) : null;
  const playbookSections = raw ? parseBlueprintMarkdown(raw) : [];

  await db
    .update(intakeBlueprints)
    .set({
      documentText,
      playbookSections,
    })
    .where(eq(intakeBlueprints.id, opts.blueprintId));

  return { documentText, playbookSections };
}

export async function getBlueprintDocumentText(blueprintId: string): Promise<string | null> {
  const [row] = await db
    .select({ documentText: intakeBlueprints.documentText, documentUrl: intakeBlueprints.documentUrl })
    .from(intakeBlueprints)
    .where(eq(intakeBlueprints.id, blueprintId))
    .limit(1);

  if (!row) return null;
  if (row.documentText) return row.documentText;
  if (row.documentUrl) {
    const fetched = await fetchUrlText(row.documentUrl);
    if (fetched) {
      const truncated = truncateDocumentText(fetched);
      await db
        .update(intakeBlueprints)
        .set({ documentText: truncated })
        .where(eq(intakeBlueprints.id, blueprintId));
      return truncated;
    }
  }
  return null;
}

export function findRelevantExcerpts(documentText: string, query: string, maxSections = 3): string[] {
  if (!documentText.trim()) return [];
  const chunks = documentText.split(/^##\s+/m).filter(Boolean);
  const queryTokens = new Set(
    query
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((t) => t.length >= 3)
  );

  const scored = chunks.map((chunk) => {
    const lower = chunk.toLowerCase();
    let score = 0;
    for (const t of queryTokens) {
      if (lower.includes(t)) score += 1;
    }
    return { chunk: chunk.slice(0, 2500), score };
  });

  return scored
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, maxSections)
    .map((s) => s.chunk);
}
