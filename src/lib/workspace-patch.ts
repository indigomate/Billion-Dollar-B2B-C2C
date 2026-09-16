import type { BlueprintWorkspaceData, WorkspacePatch } from './db-service';

/** Merges two patches; extras are merged one level deep so unrelated edits coexist. */
export function mergeWorkspacePatch(base: WorkspacePatch | null, next: WorkspacePatch): WorkspacePatch {
  if (!base) return next;
  const merged: WorkspacePatch = { ...base, ...next };
  if (base.extras || next.extras) merged.extras = { ...(base.extras || {}), ...(next.extras || {}) };
  return merged;
}

/** Applies a patch to a workspace the same way the server will. */
export function applyWorkspacePatch(ws: BlueprintWorkspaceData, patch: WorkspacePatch): BlueprintWorkspaceData {
  const { extras, ...top } = patch;
  return {
    ...ws,
    ...top,
    extras: extras ? { ...ws.extras, ...extras } : ws.extras,
  };
}
