import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  askBlueprintAi,
  BlueprintContext,
  BlueprintWorkspaceData,
  ApplicationStatus,
  WorkspaceContact,
  WorkspaceDeadline,
  WorkspaceDocLink,
  WorkspaceExtras,
  WorkspacePatch,
  fetchBlueprintContext,
  startConversation,
  updateBlueprintWorkspace,
  exportWorkspaceFromServer,
} from '../../../../lib/db-service';
import { nextDeadline } from '../../../../lib/blueprint-workspace-utils';
import { applyWorkspacePatch as applyPatch, mergeWorkspacePatch as mergePatch } from '../../../../lib/workspace-patch';
import { parseWorkspaceTab, TAB_URL_SEGMENT, type WorkspaceTabId } from '../../../../lib/workspace-types';
import { navigate as appNavigate } from '../../../../App';

export type SaveState = 'idle' | 'saving' | 'saved' | 'error';

export type AiAction =
  | 'summary'
  | 'chat'
  | 'cv_review'
  | 'interview_prep'
  | 'playbook_extract'
  | 'legal_prep'
  | 'offer_review';

/** Debounce for fields the seeker types into; toggles and selects save at once. */
const TYPING_DELAY_MS = 600;
const TAB_MEMORY_DELAY_MS = 1500;
const MAX_DEBOUNCE_MS = 3000;
const SAVE_RETRY_DELAYS_MS = [2000, 5000, 10000];

/**
 * State for one blueprint workspace.
 *
 * Design notes:
 * - The context is fetched once per blueprint. Tab changes only touch the URL.
 * - Every edit is applied locally first, then queued. Queued patches coalesce
 *   and are sent one at a time, so rapid edits (typing, quick toggles) never
 *   race each other or overwrite one another with stale data.
 * - Server responses are adopted, with any still-pending local edits laid on
 *   top, so what the seeker is typing is never clobbered by an older reply.
 */
export function useWorkspace() {
  const { blueprintId, tab: tabParam } = useParams<{ blueprintId: string; tab?: string }>();
  const navigateFn = useNavigate();
  // useNavigate returns a new function on every location change; keep the latest in a
  // ref so callbacks that use it do not re-create (and re-fetch) on each tab switch.
  const navigateRef = useRef(navigateFn);
  navigateRef.current = navigateFn;
  const routerNavigate = useCallback((to: string, options?: { replace?: boolean }) => {
    navigateRef.current(to, options);
  }, []);
  const tab = parseWorkspaceTab(tabParam);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [ctx, setCtx] = useState<BlueprintContext | null>(null);
  const [saveState, setSaveState] = useState<SaveState>('idle');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiOffline, setAiOffline] = useState(false);
  const [messaging, setMessaging] = useState(false);

  /** Freshest local workspace, readable from async callbacks without stale closures */
  const latest = useRef<BlueprintWorkspaceData | null>(null);
  const pending = useRef<WorkspacePatch | null>(null);
  const inflight = useRef<Promise<void> | null>(null);
  const flushTimer = useRef<number | null>(null);
  const firstQueuedAt = useRef<number>(0);
  const savedTimer = useRef<number | null>(null);
  const retryCount = useRef(0);
  const tabParamRef = useRef(tabParam);
  tabParamRef.current = tabParam;
  /** Blueprint for which the opening redirect (last tab / coach marks) already ran */
  const openedFor = useRef<string | null>(null);
  const autoExtractedFor = useRef<string | null>(null);
  const unmounted = useRef(false);

  const workspace = ctx?.workspace ?? null;
  const blueprint = ctx?.blueprint ?? null;

  const commitWorkspace = useCallback((ws: BlueprintWorkspaceData) => {
    latest.current = ws;
    setCtx((prev) => (prev ? { ...prev, workspace: ws } : prev));
  }, []);

  /** Take a server workspace as truth, but keep edits that have not been sent yet. */
  const adoptServer = useCallback(
    (server: BlueprintWorkspaceData) => {
      commitWorkspace(pending.current ? applyPatch(server, pending.current) : server);
    },
    [commitWorkspace]
  );

  const markSaved = useCallback(() => {
    setSaveState('saved');
    if (savedTimer.current) window.clearTimeout(savedTimer.current);
    savedTimer.current = window.setTimeout(() => setSaveState('idle'), 2000);
  }, []);

  const flush = useCallback(
    (opts: { keepalive?: boolean } = {}): Promise<void> => {
      if (flushTimer.current) {
        window.clearTimeout(flushTimer.current);
        flushTimer.current = null;
      }
      if (inflight.current) return inflight.current.then(() => flush(opts));
      const patch = pending.current;
      if (!patch || !blueprintId) return Promise.resolve();
      pending.current = null;
      setSaveState('saving');

      const run = (async () => {
        try {
          const updated = await updateBlueprintWorkspace(blueprintId, patch, opts);
          retryCount.current = 0;
          if (unmounted.current) return;
          adoptServer(updated);
          if (!pending.current) markSaved();
        } catch (e: unknown) {
          // Put the failed patch back underneath anything queued since, then retry.
          pending.current = mergePatch(patch, pending.current || {});
          if (unmounted.current) return;
          const delay = SAVE_RETRY_DELAYS_MS[retryCount.current];
          if (delay !== undefined) {
            retryCount.current += 1;
            setSaveState('error');
            flushTimer.current = window.setTimeout(() => void flush(), delay);
          } else {
            setSaveState('error');
            setError(e instanceof Error ? e.message : 'Save failed');
          }
        } finally {
          inflight.current = null;
          if (pending.current && !flushTimer.current && !unmounted.current) void flush();
        }
      })();
      inflight.current = run;
      return run;
    },
    [blueprintId, adoptServer, markSaved]
  );

  /**
   * Trailing debounce with a cap: typing keeps pushing the save back, but never
   * beyond MAX_DEBOUNCE_MS after the first unsaved keystroke. Immediate edits
   * (delay 0) pull everything queued forward with them.
   */
  const queue = useCallback(
    (patch: WorkspacePatch, delayMs: number) => {
      const now = Date.now();
      if (!pending.current) firstQueuedAt.current = now;
      pending.current = mergePatch(pending.current, patch);
      const dueAt = Math.min(now + delayMs, firstQueuedAt.current + MAX_DEBOUNCE_MS);
      if (flushTimer.current) window.clearTimeout(flushTimer.current);
      flushTimer.current = window.setTimeout(() => {
        flushTimer.current = null;
        void flush();
      }, Math.max(0, dueAt - now));
    },
    [flush]
  );

  /** Apply an edit locally and schedule it for saving. */
  const persist = useCallback(
    (patch: WorkspacePatch, delayMs = 0) => {
      if (!latest.current) return;
      setError(null);
      commitWorkspace(applyPatch(latest.current, patch));
      queue(patch, delayMs);
    },
    [commitWorkspace, queue]
  );

  const persistExtras = useCallback(
    (extrasPatch: Partial<WorkspaceExtras>, delayMs = 0) => persist({ extras: extrasPatch }, delayMs),
    [persist]
  );

  const load = useCallback(
    async (opts: { silent?: boolean } = {}) => {
      if (!blueprintId) return;
      if (!opts.silent) setLoading(true);
      setError(null);
      try {
        const data = await fetchBlueprintContext(blueprintId);
        if (!data) throw new Error('Workspace not found');
        if (unmounted.current) return;
        latest.current = pending.current ? applyPatch(data.workspace, pending.current) : data.workspace;
        setCtx({ ...data, workspace: latest.current });

        // Opening redirect: honour a deep link; otherwise resume where the seeker
        // left off, or start first-timers on the playbook. Runs once per blueprint.
        if (openedFor.current !== blueprintId) {
          openedFor.current = blueprintId;
          const rawTab = tabParamRef.current;
          if (!rawTab) {
            const ws = data.workspace;
            const firstVisit =
              !ws.extras.coach_marks_dismissed &&
              !ws.ai_summary &&
              !ws.checklist.find((c) => c.id === 'review')?.done;
            const target = ws.extras.last_active_tab
              ? parseWorkspaceTab(ws.extras.last_active_tab)
              : firstVisit
                ? 'playbook'
                : 'overview';
            routerNavigate(`/dashboard/library/${blueprintId}/${TAB_URL_SEGMENT[target]}`, { replace: true });
          } else if (TAB_URL_SEGMENT[parseWorkspaceTab(rawTab)] !== rawTab.toLowerCase()) {
            routerNavigate(
              `/dashboard/library/${blueprintId}/${TAB_URL_SEGMENT[parseWorkspaceTab(rawTab)]}`,
              { replace: true }
            );
          }
        }
      } catch (e: unknown) {
        if (unmounted.current) return;
        setError(e instanceof Error ? e.message : 'Failed to load workspace');
      } finally {
        if (!unmounted.current && !opts.silent) setLoading(false);
      }
    },
    [blueprintId, routerNavigate]
  );

  useEffect(() => {
    unmounted.current = false;
    void load();
    return () => {
      unmounted.current = true;
    };
  }, [load]);

  // Flush unsaved edits when leaving the page or closing the tab.
  useEffect(() => {
    const onPageHide = () => {
      if (pending.current) void flush({ keepalive: true });
    };
    window.addEventListener('pagehide', onPageHide);
    return () => {
      window.removeEventListener('pagehide', onPageHide);
      if (flushTimer.current) window.clearTimeout(flushTimer.current);
      if (savedTimer.current) window.clearTimeout(savedTimer.current);
      if (pending.current && blueprintId) {
        const patch = pending.current;
        pending.current = null;
        void updateBlueprintWorkspace(blueprintId, patch, { keepalive: true }).catch(() => undefined);
      }
    };
  }, [blueprintId, flush]);

  const setTab = useCallback(
    (next: WorkspaceTabId) => {
      if (!blueprintId) return;
      routerNavigate(`/dashboard/library/${blueprintId}/${TAB_URL_SEGMENT[next]}`, { replace: true });
      if (latest.current && latest.current.extras.last_active_tab !== next) {
        persistExtras({ last_active_tab: next }, TAB_MEMORY_DELAY_MS);
      }
    },
    [blueprintId, routerNavigate, persistExtras]
  );

  const onCvDraftChange = (cv_draft: string) => persistExtras({ cv_draft }, TYPING_DELAY_MS);

  const onFolderLabelChange = (folder_label: string) =>
    persist({ folder_label: folder_label || null }, TYPING_DELAY_MS);

  const onNotesChange = (notes: string) => persist({ notes }, TYPING_DELAY_MS);

  const toggleChecklist = (id: string) => {
    if (!latest.current) return;
    persist({ checklist: latest.current.checklist.map((c) => (c.id === id ? { ...c, done: !c.done } : c)) });
  };

  const addChecklistItem = () => {
    if (!latest.current) return;
    persist({ checklist: [...latest.current.checklist, { id: crypto.randomUUID(), text: 'New task', done: false }] });
  };

  const removeChecklistItem = (id: string) => {
    if (!latest.current) return;
    persist({ checklist: latest.current.checklist.filter((c) => c.id !== id) });
  };

  const updateChecklistText = (id: string, text: string) => {
    if (!latest.current) return;
    persist(
      { checklist: latest.current.checklist.map((c) => (c.id === id ? { ...c, text } : c)) },
      TYPING_DELAY_MS
    );
  };

  const setApplicationStatus = (application_status: ApplicationStatus) => {
    persistExtras({ application_status });
  };

  const addDeadline = (track: 'application' | 'legal' | 'interview' = 'application') => {
    if (!latest.current) return;
    const d: WorkspaceDeadline = {
      id: crypto.randomUUID(),
      title: track === 'legal' ? 'Legal deadline' : track === 'interview' ? 'Interview deadline' : 'New deadline',
      due_date: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
      done: false,
      track,
    };
    persistExtras({ deadlines: [...latest.current.extras.deadlines, d] });
  };

  /** Text edits inside the list debounce; structural changes (add/remove/toggle) save at once. */
  const updateDeadlines = (deadlines: WorkspaceDeadline[], opts: { typing?: boolean } = {}) => {
    persistExtras({ deadlines }, opts.typing ? TYPING_DELAY_MS : 0);
  };

  const addContact = () => {
    if (!latest.current) return;
    const c: WorkspaceContact = { id: crypto.randomUUID(), name: '', role: 'Recruiter', email: '', notes: '' };
    persistExtras({ contacts: [...latest.current.extras.contacts, c] });
  };

  const updateContacts = (contacts: WorkspaceContact[], opts: { typing?: boolean } = {}) => {
    persistExtras({ contacts }, opts.typing ? TYPING_DELAY_MS : 0);
  };

  const addDocLink = (link?: WorkspaceDocLink) => {
    if (!latest.current) return;
    const d: WorkspaceDocLink = link ?? { id: crypto.randomUUID(), label: 'My document', url: '' };
    persistExtras({ document_links: [...latest.current.extras.document_links, d] });
  };

  const updateDocLinks = (document_links: WorkspaceDocLink[], opts: { typing?: boolean } = {}) => {
    persistExtras({ document_links }, opts.typing ? TYPING_DELAY_MS : 0);
  };

  const markGuidanceRead = (guidanceIds: string[]) => {
    if (!latest.current) return;
    const merged = new Set([...(latest.current.extras.guidance_read_ids || []), ...guidanceIds]);
    persistExtras({ guidance_read_ids: Array.from(merged) });
  };

  const dismissCoachMarks = () => persistExtras({ coach_marks_dismissed: true });

  const runAi = async (action: AiAction, message?: string) => {
    if (!blueprintId || aiLoading) return;
    setAiLoading(true);
    setError(null);
    try {
      // Make sure the draft the AI reviews is the one on the server.
      if (pending.current) await flush();
      const result = await askBlueprintAi(blueprintId, action, message, latest.current?.extras.cv_draft);
      if (unmounted.current) return;
      setAiOffline(result.provider === 'fallback');
      adoptServer(result.workspace);
      if (action === 'summary') setTab('playbook');
      if (action === 'cv_review' || action === 'interview_prep' || action === 'legal_prep' || action === 'offer_review') {
        setTab('ai');
      }
      // Extraction writes to the blueprint itself, not the workspace: refresh quietly.
      if (action === 'playbook_extract') await load({ silent: true });
    } catch (e: unknown) {
      if (!unmounted.current) setError(e instanceof Error ? e.message : 'AI request failed');
    } finally {
      if (!unmounted.current) setAiLoading(false);
    }
  };

  /** Playbook tab asks for this on mount; it runs at most once per blueprint. */
  const autoExtractPlaybook = () => {
    if (!blueprintId || autoExtractedFor.current === blueprintId) return;
    autoExtractedFor.current = blueprintId;
    void runAi('playbook_extract');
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
      if (pending.current) await flush();
      const result = await exportWorkspaceFromServer(blueprintId, format);
      const blob =
        result instanceof Blob
          ? result
          : new Blob([JSON.stringify(result, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `hidi-workspace.${format === 'md' ? 'md' : 'json'}`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Export failed');
    }
  };

  const upcoming = workspace ? nextDeadline(workspace) : null;
  const pipelineStage = ctx?.engagement?.pipeline_stage || 'blueprint_ready';
  const unreadGuidance = workspace
    ? workspace.extras.earner_guidance.filter(
        (g) => !(workspace.extras.guidance_read_ids || []).includes(g.id)
      ).length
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
    autoExtractPlaybook,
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
