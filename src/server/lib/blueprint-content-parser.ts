import crypto from 'crypto';
import type { PlaybookSection } from '../../lib/workspace-types';
import { htmlToPlainText, sanitizeGeneratedLines, sanitizeGeneratedText } from '../../lib/plain-text';

function slugify(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 64);
}

function extractBullets(block: string): string[] {
  const items: string[] = [];
  for (const line of block.split('\n')) {
    const trimmed = line.trim();
    if (/^[-*•]\s+/.test(trimmed)) {
      items.push(htmlToPlainText(trimmed.replace(/^[-*•]\s+/, '')).trim());
    } else if (/^\d+\.\s+/.test(trimmed)) {
      items.push(htmlToPlainText(trimmed.replace(/^\d+\.\s+/, '')).trim());
    }
  }
  return items.slice(0, 12);
}

function extractTableSummary(block: string): string[] {
  const rows = block.split('\n').filter((l) => l.includes('|') && !/^\s*\|?\s*-+\s*\|/.test(l));
  return rows.slice(0, 6).map((r) => htmlToPlainText(r.replace(/\|/g, ' · ').replace(/\s+/g, ' ')).trim()).filter(Boolean);
}

/**
 * Parse HIDI blueprint markdown into structured playbook sections.
 */
export function parseBlueprintMarkdown(markdown: string): PlaybookSection[] {
  if (!markdown.trim()) return [];

  const sections: PlaybookSection[] = [];
  const parts = markdown.split(/^##\s+/m).filter(Boolean);

  for (const part of parts) {
    const nl = part.indexOf('\n');
    if (nl === -1) continue;
    const title = sanitizeGeneratedText(part.slice(0, nl).trim().replace(/^#+\s*/, ''));
    if (!title || title.length > 120) continue;

    const body = part.slice(nl + 1).trim();
    const subParts = body.split(/^###\s+/m);

    if (subParts.length > 1) {
      for (const sub of subParts) {
        const subNl = sub.indexOf('\n');
        if (subNl === -1) continue;
        const subTitle = sanitizeGeneratedText(sub.slice(0, subNl).trim());
        const subBody = sub.slice(subNl + 1).trim();
        const bullets = extractBullets(subBody);
        const tableItems = bullets.length ? [] : extractTableSummary(subBody);
        const items = bullets.length ? bullets : tableItems;
        if (!items.length && !subBody) continue;
        sections.push({
          id: crypto.randomUUID(),
          title: `${title} — ${subTitle}`,
          anchor: slugify(`${title}-${subTitle}`),
          items: sanitizeGeneratedLines(items.length ? items : [htmlToPlainText(subBody).slice(0, 280)]),
          body_md: htmlToPlainText(subBody).slice(0, 4000),
        });
      }
    } else {
      const bullets = extractBullets(body);
      const tableItems = bullets.length ? [] : extractTableSummary(body);
      const items = bullets.length ? bullets : tableItems;
      if (!items.length && body.length < 40) continue;
      sections.push({
        id: crypto.randomUUID(),
        title,
        anchor: slugify(title),
        items: sanitizeGeneratedLines(items.length ? items : [htmlToPlainText(body).slice(0, 280)]),
        body_md: htmlToPlainText(body).slice(0, 4000),
      });
    }
  }

  return sections.slice(0, 24);
}

export const DOCUMENT_TEXT_MAX = 30_000;

export function truncateDocumentText(text: string): string {
  if (text.length <= DOCUMENT_TEXT_MAX) return text;
  return text.slice(0, DOCUMENT_TEXT_MAX) + '\n\n[Document truncated for storage]';
}
