/** Shared workspace types used by client and server-aligned APIs */

export type WorkspaceTabId =
  | 'overview'
  | 'tracker'
  | 'playbook'
  | 'legal'
  | 'notes'
  | 'documents'
  | 'ai';

export const WORKSPACE_TABS: WorkspaceTabId[] = [
  'overview',
  'tracker',
  'playbook',
  'legal',
  'notes',
  'documents',
  'ai',
];

export const TAB_URL_SEGMENT: Record<WorkspaceTabId, string> = {
  overview: 'overview',
  tracker: 'tracker',
  playbook: 'playbook',
  legal: 'legal',
  notes: 'notes',
  documents: 'documents',
  ai: 'ai',
};

export function parseWorkspaceTab(raw: string | undefined): WorkspaceTabId {
  if (!raw) return 'overview';
  const normalized = raw.toLowerCase();
  if (normalized === 'workspace') return 'notes';
  const found = WORKSPACE_TABS.find((t) => TAB_URL_SEGMENT[t] === normalized);
  return found ?? 'overview';
}

export type PlaybookSection = {
  id: string;
  title: string;
  anchor?: string;
  items: string[];
  body_md?: string;
};

export type ProgressBreakdown = {
  checklist: number;
  application_status: number;
  deadlines: number;
  guidance: number;
  ai_summary: number;
  cv_draft: number;
  legal: number;
  total: number;
};
