import type { BlueprintWorkspaceData } from './db-service';
import { legalChecklistProgress } from './legal-pathways';

export type NextAction = {
  label: string;
  tab: 'overview' | 'tracker' | 'playbook' | 'notes' | 'documents' | 'ai' | 'legal';
  priority: number;
};

export function computeNextAction(workspace: BlueprintWorkspaceData): NextAction | null {
  const actions: NextAction[] = [];

  const reviewItem = workspace.checklist.find((c) => c.id === 'review');
  if (reviewItem && !reviewItem.done) {
    actions.push({ label: 'Read the full blueprint document', tab: 'playbook', priority: 10 });
  }

  if (!workspace.ai_summary) {
    actions.push({ label: 'Generate your AI playbook summary', tab: 'playbook', priority: 9 });
  }

  const legal = workspace.extras.legal_checklist || [];
  if (legal.length && legalChecklistProgress(legal) < 100) {
    const nextLegal = legal.find((i) => !i.done);
    if (nextLegal) {
      actions.push({ label: `Legal: ${nextLegal.label}`, tab: 'legal', priority: 8 });
    }
  }

  if (!workspace.extras.legal_disclaimer_ack_at && legal.length) {
    actions.push({ label: 'Acknowledge legal disclaimer to proceed', tab: 'legal', priority: 11 });
  }

  const unreadGuidance =
    workspace.extras.earner_guidance.length - (workspace.extras.guidance_read_ids?.length ?? 0);
  if (unreadGuidance > 0) {
    actions.push({ label: `${unreadGuidance} new message(s) from your earner`, tab: 'overview', priority: 7 });
  }

  if (!workspace.extras.cv_draft?.trim()) {
    actions.push({ label: 'Paste your CV draft for AI review', tab: 'ai', priority: 6 });
  }

  const openDeadline = workspace.extras.deadlines.find(
    (d) => !d.done && d.due_date <= new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10)
  );
  if (openDeadline) {
    actions.push({ label: `Deadline soon: ${openDeadline.title}`, tab: 'tracker', priority: 12 });
  }

  if (workspace.extras.application_status === 'not_started') {
    actions.push({ label: 'Set your application status in tracker', tab: 'tracker', priority: 5 });
  }

  actions.sort((a, b) => b.priority - a.priority);
  return actions[0] ?? null;
}
