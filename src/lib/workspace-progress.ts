import type { ApplicationStatus, BlueprintWorkspaceData } from './db-service';
import type { ProgressBreakdown } from './workspace-types';
import { legalChecklistProgress } from './legal-pathways';

const STATUS_WEIGHT: Record<ApplicationStatus, number> = {
  not_started: 0,
  preparing: 0.35,
  applied: 0.55,
  interviewing: 0.75,
  offer: 0.9,
  closed: 1,
};

export function calcWeightedProgress(workspace: BlueprintWorkspaceData): ProgressBreakdown {
  const checklistDone = workspace.checklist.filter((c) => c.done).length;
  const checklistPct = workspace.checklist.length
    ? checklistDone / workspace.checklist.length
    : 0;

  const appPct = STATUS_WEIGHT[workspace.extras.application_status] ?? 0;

  const openDeadlines = workspace.extras.deadlines.filter((d) => !d.done);
  const deadlinesPct =
    workspace.extras.deadlines.length === 0
      ? 0.5
      : openDeadlines.every((d) => d.due_date >= new Date().toISOString().slice(0, 10))
        ? 1
        : 0.3;

  const guidanceRead = workspace.extras.guidance_read_ids?.length ?? 0;
  const guidanceTotal = workspace.extras.earner_guidance?.length ?? 0;
  const guidancePct = guidanceTotal === 0 ? 0.3 : Math.min(1, guidanceRead / guidanceTotal);

  const aiPct = workspace.ai_summary ? 1 : 0;
  const cvPct = workspace.extras.cv_draft?.trim() ? 1 : 0;

  const legalItems = workspace.extras.legal_checklist || [];
  const legalPct = legalItems.length ? legalChecklistProgress(legalItems) / 100 : 0.3;

  const checklist = Math.round(checklistPct * 35);
  const application_status = Math.round(appPct * 20);
  const deadlines = Math.round(deadlinesPct * 10);
  const guidance = Math.round(guidancePct * 10);
  const ai_summary = Math.round(aiPct * 10);
  const cv_draft = Math.round(cvPct * 5);
  const legal = Math.round(legalPct * 10);

  const total = Math.min(
    100,
    checklist + application_status + deadlines + guidance + ai_summary + cv_draft + legal
  );

  return {
    checklist,
    application_status,
    deadlines,
    guidance,
    ai_summary,
    cv_draft,
    legal,
    total,
  };
}
