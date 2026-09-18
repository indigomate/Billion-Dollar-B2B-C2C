import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseBlueprintMarkdown } from '../server/lib/blueprint-content-parser';
import { calcWeightedProgress } from './workspace-progress';

describe('parseBlueprintMarkdown', () => {
  it('extracts sections from markdown headings', () => {
    const md = `## Work Authorization\n\n- EU citizens need no permit\n- Non-EU needs Type A\n\n## CV Blueprint\n\n1. Lead with impact\n2. Add GitHub link`;
    const sections = parseBlueprintMarkdown(md);
    assert.ok(sections.length >= 2);
    assert.ok(sections.some((s) => s.title.includes('Work Authorization')));
    assert.ok(sections[0].items.length > 0);
  });

  it("strips HTML out of extracted playbook items", () => {
    const sections = parseBlueprintMarkdown(`## CV Blueprint\n\n- <strong>Lead with impact</strong>\n- Add GitHub link`);
    const cv = sections.find((s) => s.title.includes("CV Blueprint"));
    assert.ok(cv);
    assert.equal(cv?.items.some((item) => item.includes("<")), false);
    assert.ok(cv?.items.some((item) => item.includes("Lead with impact")));
  });
});

describe('calcWeightedProgress', () => {
  it('returns weighted total capped at 100', () => {
    const ws = {
      notes: '',
      checklist: [
        { id: '1', text: 'a', done: true },
        { id: '2', text: 'b', done: false },
      ],
      ai_summary: 'summary',
      ai_chat: [],
      folder_label: null,
      extras: {
        application_status: 'applied' as const,
        deadlines: [],
        contacts: [],
        document_links: [],
        activity: [],
        engagement_id: null,
        cv_draft: 'cv text',
        match_score: 40,
        match_reasons: [],
        earner_guidance: [{ id: 'g1', message: 'hi', at: '', from_earner_id: 'e1' }],
        guidance_read_ids: ['g1'],
        last_active_tab: null,
        coach_marks_dismissed: false,
        match_computed_at: null,
        onboarding_hash: null,
      },
      progress_percent: 0,
    };
    const b = calcWeightedProgress(ws);
    assert.ok(b.total > 0 && b.total <= 100);
    assert.equal(b.checklist, 18);
    assert.equal(b.legal, 3);
  });
});
