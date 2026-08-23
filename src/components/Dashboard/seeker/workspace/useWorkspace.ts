import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  askBlueprintAi,
  BlueprintContext,
  BlueprintWorkspaceData,
  ChecklistItem,
  ApplicationStatus,
  WorkspaceContact,
  WorkspaceDeadline,
  WorkspaceDocLink,
  fetchBlueprintContext,
  startConversation,
  updateBlueprintWorkspace,
  exportWorkspaceFromServer,
} from '../../../../lib/db-service';
import { mergeExtras, nextDeadline } from '../../../../lib/blueprint-workspace-utils';
import { parseWorkspaceTab, TAB_URL_SEGMENT, type WorkspaceTabId } from '../../../../lib/workspace-types';
import { navigate as appNavigate } from '../../../../App';

export type SaveState = 'idle' | 'saving' | 'saved' | 'error';

export function useWorkspace() {
  const { blueprintId, tab: tabParam } = useParams<{ blueprintId: string; tab?: string }>();
  const routerNavigate = useNavigate();
  const tab = parseWorkspaceTab(tabParam);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [ctx, setCtx] = useState<BlueprintContext | null>(null);
  const [saveState, setSaveState] = useState<SaveState>('idle');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiOffline, setAiOffline] = useState(false);
  const [messaging, setMessaging] = useState(false);
  const notesTimer = useRef<number | null>(null);
  const saveTimer = useRef<number | null>(null);
  const previousWorkspace = useRef<BlueprintWorkspaceData | null>(null);

  const workspace = ctx?.workspace ?? null;
  const blueprint = ctx?.blueprint ?? null;

  const load = useCallback(async () => {
    if (!blueprintId) return;
    setLoading(true);
    setError(null);
    try {
      const data = await fetchBlueprintContext(blueprintId);
      if (!data) throw new Error('Workspace not found');
      setCtx(data);

      const parsed = parseWorkspaceTab(tabParam);
      if (!tabParam && data.workspace.extras.last_active_tab) {
        const last = parseWorkspaceTab(data.workspace.extras.last_active_tab);
        routerNavigate(`/dashboard/library/${blueprintId}/${TAB_URL_SEGMENT[last]}`, { replace: true });
      } else if (tabParam && parsed !== tab) {
        routerNavigate(`/dashboard/library/${blueprintId}/${TAB_URL_SEGMENT[parsed]}`, { replace: true });
      }

      if (
        !data.workspace.extras.coach_marks_dismissed &&
        !data.workspace.ai_summary &&
        !data.workspace.checklist.find((c) => c.id === 'review')?.done
      ) {
        routerNavigate(`/dashboard/library/${blueprintId}/playbook`, { replace: true });
      }
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to load workspace');
    } finally {
      setLoading(false);
    }
  }, [blueprintId, tabParam, tab, routerNavigate]);

  useEffect(() => {
    void load();
  }, [load]);

  const setWorkspace = (ws: BlueprintWorkspaceData) => {
    if (!ctx) return;
    setCtx({ ...ctx, workspace: ws });
  };

  const persist = async (patch: Parameters<typeof updateBlueprintWorkspace>[1]) => {
    if (!blueprintId || !workspace) return;
    previousWorkspace.current = workspace;
    setSaveState('saving');
    try {
      const updated = await updateBlueprintWorkspace(blueprintId, patch);
      setWorkspace(updated);
      setSaveState('saved');
      if (saveTimer.current) window.clearTimeout(saveTimer.current);
      saveTimer.current = window.setTimeout(() => setSaveState('idle'), 2000);
    } catch (e: unknown) {
      if (previousWorkspace.current) setWorkspace(previousWorkspace.current);
      setSaveState('error');
      setError(e instanceof Error ? e.message : 'Save failed');
    }
  };

  const persistExtras = async (extrasPatch: Partial<BlueprintWorkspaceData['extras']>) => {
    if (!workspace) return;
    await persist({ extras: mergeExtras(workspace, extrasPatch) });
  };

  const setTab = useCallback(
    (next: WorkspaceTabId) => {
      if (!blueprintId) return;
      const seg = TAB_URL_SEGMENT[next];
      routerNavigate(`/dashboard/library/${blueprintId}/${seg}`, { replace: true });
      if (workspace) void persistExtras({ last_active_tab: next });
    },
    [blueprintId, routerNavigate, workspace]
  );

  const onCvDraftChange = (cv_draft: string) => {
    if (!workspace) return;
    setWorkspace({
      ...workspace,
      extras: { ...workspace.extras, cv_draft },
    });
    if (notesTimer.current) window.clearTimeout(notesTimer.current);
    notesTimer.current = window.setTimeout(() => void persistExtras({ cv_draft }), 700);
  };

  const onFolderLabelChange = (folder_label: string) => {
    if (!workspace) return;
    setWorkspace({ ...workspace, folder_label: folder_label || null });
    if (notesTimer.current) window.clearTimeout(notesTimer.current);
    notesTimer.current = window.setTimeout(
      () => void persist({ folder_label: folder_label || null }),
      500
    );
  };

  const onNotesChange = (notes: string) => {
    if (!workspace) return;
    setWorkspace({ ...workspace, notes });
    if (notesTimer.current) window.clearTimeout(notesTimer.current);
    notesTimer.current = window.setTimeout(() => void persist({ notes }), 700);
  };

  const toggleChecklist = (id: string) => {
    if (!workspace) return;
    const checklist = workspace.checklist.map((c) => (c.id === id ? { ...c, done: !c.done } : c));
    setWorkspace({ ...workspace, checklist });
    void persist({ checklist });
  };

  const addChecklistItem = () => {
    if (!workspace) return;
    const checklist = [...workspace.checklist, { id: crypto.randomUUID(), text: 'New task', done: false }];
    setWorkspace({ ...workspace, checklist });
    void persist({ checklist });
  };

  const removeChecklistItem = (id: string) => {
    if (!workspace) return;
    const checklist = workspace.checklist.filter((c) => c.id !== id);
    setWorkspace({ ...workspace, checklist });
    void persist({ checklist });
  };

  const updateChecklistText = (id: string, text: string) => {
    if (!workspace) return;
    const checklist = workspace.checklist.map((c) => (c.id === id ? { ...c, text } : c));
    setWorkspace({ ...workspace, checklist });
    if (notesTimer.current) window.clearTimeout(notesTimer.current);
    notesTimer.current = window.setTimeout(() => void persist({ checklist }), 500);
  };

  const setApplicationStatus = (application_status: ApplicationStatus) => {
    void persistExtras({
      application_status,
      activity: [
        ...workspace!.extras.activity,
        {
          at: new Date().toISOString(),
          type: 'status',
          message: `Status updated`,
        },
      ].slice(-50),
    });
  };

  const addDeadline = (track: 'application' | 'legal' | 'interview' = 'application') => {
    if (!workspace) return;
    const d: WorkspaceDeadline = {
      id: crypto.randomUUID(),
      title: track === 'legal' ? 'Legal deadline' : track === 'interview' ? 'Interview deadline' : 'New deadline',
      due_date: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
      done: false,
      track,
    };
    void persistExtras({ deadlines: [...workspace.extras.deadlines, d] });
  };

  const updateDeadlines = (deadlines: WorkspaceDeadline[]) => {
    void persistExtras({ deadlines });
  };

  const addContact = () => {
    if (!workspace) return;
    const c: WorkspaceContact = { id: crypto.randomUUID(), name: '', role: 'Recruiter', email: '', notes: '' };
    void persistExtras({ contacts: [...workspace.extras.contacts, c] });
  };

  const updateContacts = (contacts: WorkspaceContact[]) => {
    void persistExtras({ contacts });
  };

  const addDocLink = (link?: WorkspaceDocLink) => {
    if (!workspace) return;
    const d: WorkspaceDocLink = link ?? { id: crypto.randomUUID(), label: 'My document', url: '' };
    void persistExtras({ document_links: [...workspace.extras.document_links, d] });
  };

  const updateDocLinks = (document_links: WorkspaceDocLink[]) => {
    void persistExtras({ document_links });
  };

  const markGuidanceRead = (guidanceIds: string[]) => {
    if (!workspace) return;
    const merged = new Set([...(workspace.extras.guidance_read_ids || []), ...guidanceIds]);
    void persistExtras({ guidance_read_ids: Array.from(merged) });
  };

  const dismissCoachMarks = () => {
    void persistExtras({ coach_marks_dismissed: true });
  };

  const runAi = async (
    action:
      | 'summary'
      | 'chat'
      | 'cv_review'
      | 'interview_prep'
      | 'playbook_extract'
      | 'legal_prep'
      | 'offer_review',
    message?: string
  ) => {
    if (!blueprintId) return;
    setAiLoading(true);
    setError(null);
    try {
      const result = await askBlueprintAi(
        blueprintId,
        action,
        message,
        workspace?.extras.cv_draft
      );
      setAiOffline(result.provider === 'fallback');
      setWorkspace(result.workspace);
      if (action === 'summary') setTab('playbook');
      if (action === 'cv_review' || action === 'interview_prep' || action === 'offer_review') setTab('ai');
      if (action === 'legal_prep') setTab('ai');
      if (action === 'playbook_extract') void load();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'AI request failed');
    } finally {
      setAiLoading(false);
    }
  };

  const messageEarner = async () => {
    if (!blueprint?.earner?.id || !blueprintId) return;
    setMessaging(true);
    try {
      const title = blueprint.title || blueprint.role_title;
      const convo = await startConversation(blueprint.earner.id, `Blueprint: ${title} (${blueprint.destination_country})`, {
        blueprintId,
        contextLabel: title,
      });
      appNavigate(`/dashboard/messages?c=${convo.id}`);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Could not open chat');
    } finally {
      setMessaging(false);
    }
  };

  const exportWorkspace = async (format: 'md' | 'json' = 'md') => {
    if (!blueprintId) return;
    try {
      const result = await exportWorkspaceFromServer(blueprintId, format);
      if (result instanceof Blob) {
        const url = URL.createObjectURL(result);
        const a = document.createElement('a');
        a.href = url;
        a.download = `hidi-workspace.${format === 'md' ? 'md' : 'json'}`;
        a.click();
        URL.revokeObjectURL(url);
      }
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Export failed');
    }
  };

  const upcoming = workspace ? nextDeadline(workspace) : null;
  const pipelineStage = ctx?.engagement?.pipeline_stage || 'blueprint_ready';
  const unreadGuidance = workspace
    ? Math.max(0, workspace.extras.earner_guidance.length - (workspace.extras.guidance_read_ids?.length ?? 0))
    : 0;

  return {
    blueprintId,
    tab,
    setTab,
    loading,
    error,
    setError,
    ctx,
    workspace,
    blueprint,
    saveState,
    aiLoading,
    aiOffline,
    messaging,
    load,
    persist,
    persistExtras,
    onNotesChange,
    onFolderLabelChange,
    onCvDraftChange,
    toggleChecklist,
    addChecklistItem,
    removeChecklistItem,
    updateChecklistText,
    setApplicationStatus,
    addDeadline,
    updateDeadlines,
    addContact,
    updateContacts,
    addDocLink,
    updateDocLinks,
    markGuidanceRead,
    dismissCoachMarks,
    runAi,
    messageEarner,
    exportWorkspace,
    upcoming,
    pipelineStage,
    unreadGuidance,
  };
}

export const STATUS_OPTIONS: ApplicationStatus[] = [
  'not_started',
  'preparing',
  'applied',
  'interviewing',
  'offer',
  'closed',
];

export type WorkspaceHook = ReturnType<typeof useWorkspace>;
