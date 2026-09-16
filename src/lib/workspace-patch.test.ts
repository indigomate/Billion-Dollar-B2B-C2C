import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyWorkspacePatch, mergeWorkspacePatch } from './workspace-patch';
import type { BlueprintWorkspaceData } from './db-service';

const base = {
  notes: 'original',
  checklist: [{ id: 'a', text: 'A', done: false }],
  folder_label: null,
  ai_summary: null,
  ai_chat: [],
  progress_percent: 0,
  extras: {
    application_status: 'not_started',
    deadlines: [],
    contacts: [],
    document_links: [],
    activity: [],
    cv_draft: '',
    earner_guidance: [],
    guidance_read_ids: [],
    last_active_tab: null,
  },
} as unknown as BlueprintWorkspaceData;

test('mergeWorkspacePatch keeps unrelated extras from both patches', () => {
  const merged = mergeWorkspacePatch(
    { notes: 'typing…', extras: { cv_draft: 'draft' } },
    { extras: { last_active_tab: 'notes' } }
  );
  assert.equal(merged.notes, 'typing…');
  assert.deepEqual(merged.extras, { cv_draft: 'draft', last_active_tab: 'notes' });
});

test('mergeWorkspacePatch lets the newer patch win on the same key', () => {
  const merged = mergeWorkspacePatch({ notes: 'old' }, { notes: 'new' });
  assert.equal(merged.notes, 'new');
});

test('mergeWorkspacePatch with no base returns the patch itself', () => {
  const patch = { notes: 'x' };
  assert.equal(mergeWorkspacePatch(null, patch), patch);
});

test('applyWorkspacePatch overlays pending edits on a server workspace', () => {
  const server = { ...base, notes: 'server', extras: { ...base.extras, activity: [{ at: 't', type: 'x', message: 'm' }] } };
  const local = applyWorkspacePatch(server, { notes: 'still typing', extras: { cv_draft: 'mine' } });
  assert.equal(local.notes, 'still typing');
  assert.equal(local.extras.cv_draft, 'mine');
  // Server-owned data survives the overlay.
  assert.equal(local.extras.activity.length, 1);
});

test('applyWorkspacePatch leaves the workspace untouched when the patch is empty', () => {
  const out = applyWorkspacePatch(base, {});
  assert.deepEqual(out, base);
  assert.equal(out.extras, base.extras);
});
