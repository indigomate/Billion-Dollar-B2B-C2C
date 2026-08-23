import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  BadgeCheck,
  BookOpen,
  Calendar,
  Check,
  ClipboardList,
  Download,
  FileText,
  FolderOpen,
  Loader2,
  MessageCircle,
  Plus,
  Sparkles,
  Target,
  Trash2,
  User,
  Users,
} from "lucide-react";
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
} from "../../../lib/db-service";
import {
  APPLICATION_STATUS_LABELS,
  PIPELINE_STAGE_LABELS,
  downloadTextFile,
  exportWorkspaceMarkdown,
  mergeExtras,
  nextDeadline,
} from "../../../lib/blueprint-workspace-utils";
import { openDocumentUrl } from "../../../lib/utils";
import { navigate } from "../../../App";

type TabId = "overview" | "tracker" | "playbook" | "workspace" | "documents" | "ai";

const TABS: { id: TabId; label: string; icon: React.ReactNode }[] = [
  { id: "overview", label: "Overview", icon: <BookOpen className="w-4 h-4" /> },
  { id: "tracker", label: "Application tracker", icon: <Target className="w-4 h-4" /> },
  { id: "playbook", label: "Playbook", icon: <FileText className="w-4 h-4" /> },
  { id: "workspace", label: "Notes & tasks", icon: <FolderOpen className="w-4 h-4" /> },
  { id: "documents", label: "Documents", icon: <ClipboardList className="w-4 h-4" /> },
  { id: "ai", label: "AI tools", icon: <Sparkles className="w-4 h-4" /> },
];

const PLAYBOOK_SECTIONS = [
  {
    title: "Application strategy",
    items: [
      "Align your CV headline with the target role title",
      "Lead with measurable impact in your top 3 bullets",
      "Reference corridor-specific work authorization early",
    ],
  },
  {
    title: "Documents to prepare",
    items: [
      "Tailored CV (1–2 pages)",
      "Corridor cover letter",
      "Portfolio or GitHub links if technical",
      "Reference contacts ready",
    ],
  },
  {
    title: "Interview preparation",
    items: [
      "Research employer hiring loop format",
      "Prepare STAR stories for leadership & collaboration",
      "Practice visa/sponsorship talking points",
      "Draft questions for the hiring manager",
    ],
  },
  {
    title: "Visa & relocation",
    items: [
      "Confirm sponsorship pathway for this corridor",
      "Gather identity and qualification documents",
      "Plan relocation timeline with your earner",
    ],
  },
];

const STATUS_OPTIONS: ApplicationStatus[] = [
  "not_started",
  "preparing",
  "applied",
  "interviewing",
  "offer",
  "closed",
];

function ProgressRing({ percent }: { percent: number }) {
  const r = 36;
  const c = 2 * Math.PI * r;
  const offset = c - (percent / 100) * c;
  return (
    <div className="relative w-24 h-24 shrink-0">
      <svg className="w-24 h-24 -rotate-90" viewBox="0 0 88 88">
        <circle cx="44" cy="44" r={r} fill="none" stroke="#e5e7eb" strokeWidth="6" />
        <circle
          cx="44"
          cy="44"
          r={r}
          fill="none"
          stroke="var(--hidi-teal)"
          strokeWidth="6"
          strokeDasharray={c}
          strokeDashoffset={offset}
          strokeLinecap="round"
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-sm font-bold text-[var(--hidi-slate)]">
        {percent}%
      </span>
    </div>
  );
}

function renderMarkdownLite(text: string) {
  return text.split("\n").map((line, i) => {
    if (line.startsWith("**") && line.endsWith("**")) {
      return (
        <p key={i} className="font-semibold text-[var(--hidi-slate)] mt-3 first:mt-0">
          {line.slice(2, -2)}
        </p>
      );
    }
    if (line.startsWith("- ")) {
      return (
        <li key={i} className="ml-4 text-sm text-gray-600 list-disc">
          {line.slice(2)}
        </li>
      );
    }
    if (/^\d+\.\s/.test(line)) {
      return (
        <li key={i} className="ml-4 text-sm text-gray-600 list-decimal">
          {line.replace(/^\d+\.\s/, "")}
        </li>
      );
    }
    if (!line.trim()) return <br key={i} />;
    return (
      <p key={i} className="text-sm text-gray-600 leading-relaxed">
        {line}
      </p>
    );
  });
}

export function BlueprintWorkspace() {
  const { blueprintId } = useParams<{ blueprintId: string }>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [ctx, setCtx] = useState<BlueprintContext | null>(null);
  const [tab, setTab] = useState<TabId>("overview");
  const [saving, setSaving] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiOffline, setAiOffline] = useState(false);
  const [chatInput, setChatInput] = useState("");
  const [messaging, setMessaging] = useState(false);
  const notesTimer = useRef<number | null>(null);

  const workspace = ctx?.workspace ?? null;
  const blueprint = ctx?.blueprint ?? null;

  const load = useCallback(async () => {
    if (!blueprintId) return;
    setLoading(true);
    setError(null);
    try {
      setCtx(await fetchBlueprintContext(blueprintId));
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to load workspace");
    } finally {
      setLoading(false);
    }
  }, [blueprintId]);

  useEffect(() => {
    load();
  }, [load]);

  const setWorkspace = (ws: BlueprintWorkspaceData) => {
    if (!ctx) return;
    setCtx({ ...ctx, workspace: ws });
  };

  const persist = async (
    patch: Parameters<typeof updateBlueprintWorkspace>[1]
  ) => {
    if (!blueprintId) return;
    setSaving(true);
    try {
      const updated = await updateBlueprintWorkspace(blueprintId, patch);
      setWorkspace(updated);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Save failed");
    } finally {
      setSaving(false);
    }
  };

  const persistExtras = async (extrasPatch: Partial<BlueprintWorkspaceData["extras"]>) => {
    if (!workspace) return;
    await persist({ extras: mergeExtras(workspace, extrasPatch) });
  };

  const onNotesChange = (notes: string) => {
    if (!workspace) return;
    setWorkspace({ ...workspace, notes });
    if (notesTimer.current) window.clearTimeout(notesTimer.current);
    notesTimer.current = window.setTimeout(() => {
      void persist({ notes });
    }, 700);
  };

  const toggleChecklist = (id: string) => {
    if (!workspace) return;
    const checklist = workspace.checklist.map((c) =>
      c.id === id ? { ...c, done: !c.done } : c
    );
    setWorkspace({ ...workspace, checklist, progress_percent: calcProgress(checklist) });
    void persist({ checklist });
  };

  const addChecklistItem = () => {
    if (!workspace) return;
    const checklist = [...workspace.checklist, { id: crypto.randomUUID(), text: "New task", done: false }];
    setWorkspace({ ...workspace, checklist });
    void persist({ checklist });
  };

  const removeChecklistItem = (id: string) => {
    if (!workspace) return;
    const checklist = workspace.checklist.filter((c) => c.id !== id);
    setWorkspace({ ...workspace, checklist, progress_percent: calcProgress(checklist) });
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
          type: "status",
          message: `Status → ${APPLICATION_STATUS_LABELS[application_status]}`,
        },
      ].slice(-50),
    });
  };

  const addDeadline = () => {
    if (!workspace) return;
    const d: WorkspaceDeadline = {
      id: crypto.randomUUID(),
      title: "New deadline",
      due_date: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
      done: false,
    };
    void persistExtras({ deadlines: [...workspace.extras.deadlines, d] });
  };

  const updateDeadlines = (deadlines: WorkspaceDeadline[]) => {
    void persistExtras({ deadlines });
  };

  const addContact = () => {
    if (!workspace) return;
    const c: WorkspaceContact = {
      id: crypto.randomUUID(),
      name: "",
      role: "Recruiter",
      email: "",
      notes: "",
    };
    void persistExtras({ contacts: [...workspace.extras.contacts, c] });
  };

  const updateContacts = (contacts: WorkspaceContact[]) => {
    void persistExtras({ contacts });
  };

  const addDocLink = () => {
    if (!workspace) return;
    const d: WorkspaceDocLink = {
      id: crypto.randomUUID(),
      label: "My document",
      url: "",
    };
    void persistExtras({ document_links: [...workspace.extras.document_links, d] });
  };

  const updateDocLinks = (document_links: WorkspaceDocLink[]) => {
    void persistExtras({ document_links });
  };

  const runAi = async (action: "summary" | "chat" | "cv_review" | "interview_prep", message?: string) => {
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
      setAiOffline(result.provider === "fallback");
      setWorkspace(result.workspace);
      if (action === "summary") setTab("playbook");
      if (action === "cv_review" || action === "interview_prep") setTab("ai");
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "AI request failed");
    } finally {
      setAiLoading(false);
    }
  };

  const messageEarner = async () => {
    if (!blueprint?.earner?.id) return;
    setMessaging(true);
    try {
      const title = blueprint.title || blueprint.role_title;
      const convo = await startConversation(
        blueprint.earner.id,
        `Blueprint: ${title} (${blueprint.destination_country})`
      );
      navigate(`/dashboard/messages?c=${convo.id}`);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Could not open chat");
    } finally {
      setMessaging(false);
    }
  };

  const exportWorkspace = () => {
    if (!workspace || !blueprint) return;
    const md = exportWorkspaceMarkdown(
      blueprint.title || blueprint.role_title,
      workspace,
      blueprint.destination_country
    );
    const slug = (blueprint.title || blueprint.role_title).replace(/\s+/g, "-").slice(0, 40);
    downloadTextFile(`hidi-${slug}-workspace.md`, md);
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-3 text-gray-500">
        <Loader2 className="w-8 h-8 animate-spin text-[var(--hidi-teal)]" />
        <p className="text-sm font-medium">Opening your blueprint workspace…</p>
      </div>
    );
  }

  if (error && !blueprint) {
    return (
      <div className="max-w-lg mx-auto text-center py-20 px-4">
        <p className="text-sm font-medium text-gray-800">{error}</p>
        <Link to="/dashboard/marketplace" className="inline-block mt-4 text-sm font-semibold text-[var(--hidi-teal)]">
          Back to marketplace
        </Link>
      </div>
    );
  }

  if (!blueprint || !workspace || !ctx) return null;

  const docUrl = blueprint.document_url || blueprint.blueprint_document_url;
  const title = blueprint.title || blueprint.role_title;
  const upcoming = nextDeadline(workspace);
  const pipelineStage = ctx.engagement?.pipeline_stage || "blueprint_ready";

  return (
    <div className="space-y-6 pb-12">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/dashboard/library"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-500 hover:text-[var(--hidi-teal)]"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to library
        </Link>
        <button
          type="button"
          onClick={exportWorkspace}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--hidi-border)] text-xs font-semibold text-gray-700 hover:bg-gray-50 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          Export workspace
        </button>
      </div>

      <div className="rounded-2xl border border-[var(--hidi-border)] bg-gradient-to-br from-[var(--hidi-slate)] via-[#1a2744] to-[var(--hidi-teal)] p-6 sm:p-8 text-white overflow-hidden relative">
        <div className="absolute top-0 right-0 w-64 h-64 bg-white/5 rounded-full -translate-y-1/2 translate-x-1/3" />
        <div className="relative flex flex-col lg:flex-row lg:items-start lg:justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/15 text-[11px] font-bold uppercase tracking-wider">
              <Sparkles className="w-3 h-3" />
              Premium workspace
            </span>
            <h1 className="text-2xl sm:text-3xl font-display tracking-tight">{title}</h1>
            <p className="text-sm text-white/80">
              {blueprint.company_name || "Verified employer"} · {blueprint.destination_country} ·{" "}
              {blueprint.industry_track || "general"}
            </p>
            <div className="flex flex-wrap gap-2 text-[11px]">
              <span className="px-2 py-1 rounded-full bg-white/10">
                {APPLICATION_STATUS_LABELS[workspace.extras.application_status]}
              </span>
              <span className="px-2 py-1 rounded-full bg-white/10">
                Pipeline: {PIPELINE_STAGE_LABELS[pipelineStage] || pipelineStage}
              </span>
              {ctx.match.score !== null ? (
                <span className="px-2 py-1 rounded-full bg-white/10">
                  Match {ctx.match.score}%
                </span>
              ) : null}
            </div>
          </div>
          <div className="flex items-center gap-4 shrink-0">
            <ProgressRing percent={workspace.progress_percent} />
            <div className="text-xs text-white/80 space-y-1">
              <p className="font-semibold text-white">Task progress</p>
              <p>
                {workspace.checklist.filter((c) => c.done).length} / {workspace.checklist.length} done
              </p>
              {upcoming ? (
                <p className="flex items-center gap-1">
                  <Calendar className="w-3 h-3" />
                  Next: {upcoming.title} ({upcoming.due_date})
                </p>
              ) : null}
              {saving ? <p className="text-white/60">Saving…</p> : null}
            </div>
          </div>
        </div>
      </div>

      {error ? (
        <p className="text-sm text-red-600 bg-red-50 border border-red-100 rounded-xl px-4 py-2">{error}</p>
      ) : null}

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_280px] gap-6">
        <div className="space-y-4 min-w-0">
          <div className="flex flex-wrap gap-2 border-b border-[var(--hidi-border)] pb-3">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
                  tab === t.id ? "bg-[var(--hidi-slate)] text-white" : "text-gray-600 hover:bg-gray-100"
                }`}
              >
                {t.icon}
                {t.label}
              </button>
            ))}
          </div>

          {tab === "overview" && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <ActionCard
                  icon={<FileText className="w-5 h-5" />}
                  title="Source document"
                  desc="Earner blueprint PDF"
                  onClick={() => docUrl && openDocumentUrl(docUrl)}
                  disabled={!docUrl}
                />
                <ActionCard
                  icon={<Sparkles className="w-5 h-5" />}
                  title="AI summary"
                  desc="Generate playbook overview"
                  onClick={() => void runAi("summary")}
                  disabled={aiLoading}
                />
                <ActionCard
                  icon={<Target className="w-5 h-5" />}
                  title="Application tracker"
                  desc="Status, deadlines, contacts"
                  onClick={() => setTab("tracker")}
                />
              </div>

              {ctx.match.score !== null && ctx.match.reasons.length > 0 ? (
                <div className="rounded-2xl border border-teal-200 bg-teal-50/50 p-4">
                  <p className="text-sm font-semibold text-teal-900">
                    Profile match: {ctx.match.score}%
                  </p>
                  <ul className="mt-2 space-y-1">
                    {ctx.match.reasons.slice(0, 4).map((r) => (
                      <li key={r} className="text-xs text-teal-800">
                        • {r}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              <div className="rounded-2xl border border-indigo-200 bg-indigo-50/40 p-5">
                <h3 className="text-sm font-semibold text-indigo-950 flex items-center gap-2 mb-3">
                  <User className="w-4 h-4" />
                  Guidance from your earner
                </h3>
                {workspace.extras.earner_guidance?.length ? (
                  <ul className="space-y-3 max-h-64 overflow-y-auto">
                    {[...workspace.extras.earner_guidance].reverse().slice(0, 6).map((g) => (
                      <li
                        key={g.id}
                        className="rounded-xl bg-white border border-indigo-100 p-3"
                      >
                        <div className="flex flex-wrap items-center gap-2 mb-1">
                          {g.pipeline_stage ? (
                            <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800">
                              {PIPELINE_STAGE_LABELS[g.pipeline_stage] ||
                                g.pipeline_stage.replace(/_/g, " ")}
                            </span>
                          ) : null}
                          <span className="text-[10px] text-gray-400">
                            {new Date(g.at).toLocaleString()}
                          </span>
                        </div>
                        <p className="text-sm text-gray-700 whitespace-pre-wrap">{g.message}</p>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-indigo-800/80">
                    Your earner will post step-by-step instructions here after you unlock this blueprint.
                    Use Message earner if you have questions.
                  </p>
                )}
              </div>

              <div className="rounded-2xl border border-[var(--hidi-border)] bg-white p-5">
                <h3 className="text-sm font-semibold mb-3">Recent activity</h3>
                {workspace.extras.activity.length === 0 ? (
                  <p className="text-xs text-gray-500">Actions you take in this workspace appear here.</p>
                ) : (
                  <ul className="space-y-2 max-h-40 overflow-y-auto">
                    {[...workspace.extras.activity].reverse().slice(0, 8).map((a, i) => (
                      <li key={`${a.at}-${i}`} className="text-xs text-gray-600">
                        <span className="text-gray-400">{new Date(a.at).toLocaleString()} — </span>
                        {a.message}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}

          {tab === "tracker" && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-[var(--hidi-border)] bg-white p-5">
                <label className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                  Application status
                </label>
                <select
                  value={workspace.extras.application_status}
                  onChange={(e) => setApplicationStatus(e.target.value as ApplicationStatus)}
                  className="mt-2 w-full px-3 py-2 rounded-xl border border-[var(--hidi-border)] text-sm"
                >
                  {STATUS_OPTIONS.map((s) => (
                    <option key={s} value={s}>
                      {APPLICATION_STATUS_LABELS[s]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="rounded-2xl border border-[var(--hidi-border)] bg-white p-5">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-semibold flex items-center gap-2">
                    <Calendar className="w-4 h-4" />
                    Deadlines
                  </h3>
                  <button type="button" onClick={addDeadline} className="text-xs font-semibold text-[var(--hidi-teal)] cursor-pointer">
                    + Add
                  </button>
                </div>
                <ul className="space-y-2">
                  {workspace.extras.deadlines.map((d) => (
                    <li key={d.id} className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          updateDeadlines(
                            workspace.extras.deadlines.map((x) =>
                              x.id === d.id ? { ...x, done: !x.done } : x
                            )
                          )
                        }
                        className={`w-5 h-5 rounded-md border flex items-center justify-center cursor-pointer ${
                          d.done ? "bg-[var(--hidi-teal)] border-[var(--hidi-teal)] text-white" : "border-gray-300"
                        }`}
                      >
                        {d.done ? <Check className="w-3 h-3" /> : null}
                      </button>
                      <input
                        value={d.title}
                        onChange={(e) =>
                          updateDeadlines(
                            workspace.extras.deadlines.map((x) =>
                              x.id === d.id ? { ...x, title: e.target.value } : x
                            )
                          )
                        }
                        className="flex-1 min-w-[120px] text-sm px-2 py-1 rounded-lg border border-[var(--hidi-border)]"
                      />
                      <input
                        type="date"
                        value={d.due_date}
                        onChange={(e) =>
                          updateDeadlines(
                            workspace.extras.deadlines.map((x) =>
                              x.id === d.id ? { ...x, due_date: e.target.value } : x
                            )
                          )
                        }
                        className="text-sm px-2 py-1 rounded-lg border border-[var(--hidi-border)]"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          updateDeadlines(workspace.extras.deadlines.filter((x) => x.id !== d.id))
                        }
                        className="p-1 text-gray-400 hover:text-red-500 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-2xl border border-[var(--hidi-border)] bg-white p-5">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-semibold flex items-center gap-2">
                    <Users className="w-4 h-4" />
                    Contacts
                  </h3>
                  <button type="button" onClick={addContact} className="text-xs font-semibold text-[var(--hidi-teal)] cursor-pointer">
                    + Add
                  </button>
                </div>
                <ul className="space-y-3">
                  {workspace.extras.contacts.map((c) => (
                    <li key={c.id} className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-3 rounded-xl bg-gray-50">
                      <input
                        placeholder="Name"
                        value={c.name}
                        onChange={(e) =>
                          updateContacts(
                            workspace.extras.contacts.map((x) =>
                              x.id === c.id ? { ...x, name: e.target.value } : x
                            )
                          )
                        }
                        className="text-sm px-2 py-1.5 rounded-lg border border-[var(--hidi-border)]"
                      />
                      <input
                        placeholder="Role"
                        value={c.role}
                        onChange={(e) =>
                          updateContacts(
                            workspace.extras.contacts.map((x) =>
                              x.id === c.id ? { ...x, role: e.target.value } : x
                            )
                          )
                        }
                        className="text-sm px-2 py-1.5 rounded-lg border border-[var(--hidi-border)]"
                      />
                      <input
                        placeholder="Email"
                        value={c.email}
                        onChange={(e) =>
                          updateContacts(
                            workspace.extras.contacts.map((x) =>
                              x.id === c.id ? { ...x, email: e.target.value } : x
                            )
                          )
                        }
                        className="text-sm px-2 py-1.5 rounded-lg border border-[var(--hidi-border)] sm:col-span-2"
                      />
                    </li>
                  ))}
                </ul>
              </div>

              <Link
                to="/dashboard/pipeline"
                className="block text-center text-xs font-semibold text-[var(--hidi-teal)] hover:underline"
              >
                View full 8-stage pipeline →
              </Link>
            </div>
          )}

          {tab === "playbook" && (
            <div className="space-y-4">
              {workspace.ai_summary ? (
                <div className="rounded-2xl border border-violet-200 bg-violet-50/50 p-5">
                  <div className="flex items-center gap-2 mb-3">
                    <Sparkles className="w-4 h-4 text-violet-600" />
                    <h3 className="text-sm font-semibold text-violet-900">AI playbook summary</h3>
                  </div>
                  <div className="space-y-1">{renderMarkdownLite(workspace.ai_summary)}</div>
                  <button
                    type="button"
                    onClick={() => void runAi("summary")}
                    disabled={aiLoading}
                    className="mt-4 text-xs font-semibold text-violet-700 cursor-pointer disabled:opacity-50"
                  >
                    {aiLoading ? "Regenerating…" : "Regenerate"}
                  </button>
                </div>
              ) : (
                <EmptyAiPrompt label="Generate your AI playbook summary" onRun={() => void runAi("summary")} loading={aiLoading} />
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {PLAYBOOK_SECTIONS.map((section) => (
                  <div key={section.title} className="rounded-2xl border border-[var(--hidi-border)] bg-white p-4">
                    <h4 className="text-sm font-semibold text-[var(--hidi-slate)] mb-2">{section.title}</h4>
                    <ul className="space-y-1.5">
                      {section.items.map((item) => (
                        <li key={item} className="text-xs text-gray-600 flex gap-2">
                          <span className="text-[var(--hidi-teal)] shrink-0">•</span>
                          {item}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === "workspace" && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-[var(--hidi-border)] bg-white p-5">
                <label className="text-xs font-semibold uppercase tracking-wider text-gray-500">Folder label</label>
                <input
                  value={workspace.folder_label || ""}
                  onChange={(e) => {
                    const folder_label = e.target.value;
                    setWorkspace({ ...workspace, folder_label });
                    if (notesTimer.current) window.clearTimeout(notesTimer.current);
                    notesTimer.current = window.setTimeout(
                      () => void persist({ folder_label: folder_label || null }),
                      500
                    );
                  }}
                  placeholder="e.g. Poland 2026 applications"
                  className="mt-2 w-full px-3 py-2 rounded-xl border border-[var(--hidi-border)] text-sm"
                />
              </div>
              <div className="rounded-2xl border border-[var(--hidi-border)] bg-white p-5">
                <label className="text-xs font-semibold uppercase tracking-wider text-gray-500">Private notes</label>
                <textarea
                  value={workspace.notes}
                  onChange={(e) => onNotesChange(e.target.value)}
                  placeholder="Track deadlines, recruiter contacts, interview feedback…"
                  className="mt-2 w-full min-h-[140px] px-3 py-2 rounded-xl border border-[var(--hidi-border)] text-sm resize-y"
                />
              </div>
              <ChecklistPanel
                checklist={workspace.checklist}
                onToggle={toggleChecklist}
                onAdd={addChecklistItem}
                onRemove={removeChecklistItem}
                onTextChange={updateChecklistText}
              />
            </div>
          )}

          {tab === "documents" && (
            <div className="space-y-4">
              <button
                type="button"
                onClick={() => docUrl && openDocumentUrl(docUrl)}
                disabled={!docUrl}
                className="w-full flex items-center gap-3 p-4 rounded-2xl border-2 border-[var(--hidi-teal)] bg-teal-50 text-left cursor-pointer disabled:opacity-50"
              >
                <FileText className="w-6 h-6 text-[var(--hidi-teal)]" />
                <div>
                  <p className="text-sm font-semibold">Earner blueprint document</p>
                  <p className="text-xs text-gray-600">Primary source material from your unlock</p>
                </div>
              </button>
              <div className="rounded-2xl border border-[var(--hidi-border)] bg-white p-5">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-semibold">Your document vault</h3>
                  <button type="button" onClick={addDocLink} className="text-xs font-semibold text-[var(--hidi-teal)] cursor-pointer">
                    + Add link
                  </button>
                </div>
                <p className="text-xs text-gray-500 mb-3">
                  Store links to your tailored CV, cover letter, portfolio, or uploads.
                </p>
                <ul className="space-y-2">
                  {workspace.extras.document_links.map((d) => (
                    <li key={d.id} className="flex flex-wrap items-center gap-2">
                      <input
                        value={d.label}
                        onChange={(e) =>
                          updateDocLinks(
                            workspace.extras.document_links.map((x) =>
                              x.id === d.id ? { ...x, label: e.target.value } : x
                            )
                          )
                        }
                        placeholder="Label"
                        className="w-32 text-sm px-2 py-1.5 rounded-lg border border-[var(--hidi-border)]"
                      />
                      <input
                        value={d.url}
                        onChange={(e) =>
                          updateDocLinks(
                            workspace.extras.document_links.map((x) =>
                              x.id === d.id ? { ...x, url: e.target.value } : x
                            )
                          )
                        }
                        placeholder="https://…"
                        className="flex-1 min-w-[160px] text-sm px-2 py-1.5 rounded-lg border border-[var(--hidi-border)]"
                      />
                      {d.url ? (
                        <button
                          type="button"
                          onClick={() => openDocumentUrl(d.url)}
                          className="text-xs font-semibold text-[var(--hidi-teal)] cursor-pointer"
                        >
                          Open
                        </button>
                      ) : null}
                      <button
                        type="button"
                        onClick={() =>
                          updateDocLinks(workspace.extras.document_links.filter((x) => x.id !== d.id))
                        }
                        className="p-1 text-gray-400 hover:text-red-500 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {tab === "ai" && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-[var(--hidi-border)] bg-white p-5">
                <h3 className="text-sm font-semibold mb-2">CV draft review</h3>
                <textarea
                  value={workspace.extras.cv_draft}
                  onChange={(e) => {
                    const cv_draft = e.target.value;
                    setWorkspace({
                      ...workspace,
                      extras: { ...workspace.extras, cv_draft },
                    });
                    if (notesTimer.current) window.clearTimeout(notesTimer.current);
                    notesTimer.current = window.setTimeout(
                      () => void persistExtras({ cv_draft }),
                      700
                    );
                  }}
                  placeholder="Paste your CV draft here for AI feedback tailored to this blueprint…"
                  className="w-full min-h-[120px] px-3 py-2 rounded-xl border border-[var(--hidi-border)] text-sm"
                />
                <button
                  type="button"
                  onClick={() => void runAi("cv_review")}
                  disabled={aiLoading || !workspace.extras.cv_draft.trim()}
                  className="mt-2 px-4 py-2 rounded-xl bg-violet-600 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                >
                  Review my CV
                </button>
              </div>
              <button
                type="button"
                onClick={() => void runAi("interview_prep")}
                disabled={aiLoading}
                className="w-full px-4 py-3 rounded-xl border border-violet-200 bg-violet-50 text-sm font-semibold text-violet-800 hover:bg-violet-100 disabled:opacity-50 cursor-pointer"
              >
                Generate interview prep pack
              </button>
              <div className="rounded-2xl border border-[var(--hidi-border)] bg-white flex flex-col min-h-[320px]">
                <div className="p-4 border-b border-[var(--hidi-border)]">
                  <h3 className="text-sm font-semibold flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-violet-600" />
                    Ask your AI guide
                  </h3>
                  {aiOffline ? (
                    <p className="text-[10px] text-amber-700 mt-1">
                      AI is in offline mode — check earner guidance or message your earner for live help.
                    </p>
                  ) : null}
                </div>
                <div className="flex-1 overflow-y-auto p-4 space-y-3 max-h-[280px]">
                  {workspace.ai_chat.map((msg, i) => (
                    <div
                      key={`${msg.at}-${i}`}
                      className={`max-w-[90%] rounded-2xl px-3 py-2 text-sm whitespace-pre-wrap ${
                        msg.role === "user"
                          ? "ml-auto bg-[var(--hidi-slate)] text-white"
                          : "bg-gray-50 text-gray-800 border border-gray-100"
                      }`}
                    >
                      {msg.content}
                    </div>
                  ))}
                  {aiLoading ? (
                    <div className="flex items-center gap-2 text-xs text-gray-500">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Thinking…
                    </div>
                  ) : null}
                </div>
                <div className="p-4 border-t border-[var(--hidi-border)] flex gap-2">
                  <input
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        if (chatInput.trim()) {
                          void runAi("chat", chatInput.trim());
                          setChatInput("");
                        }
                      }
                    }}
                    placeholder="Ask about this blueprint…"
                    className="flex-1 px-3 py-2 rounded-xl border border-[var(--hidi-border)] text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (chatInput.trim()) {
                        void runAi("chat", chatInput.trim());
                        setChatInput("");
                      }
                    }}
                    disabled={aiLoading || !chatInput.trim()}
                    className="px-4 py-2 rounded-xl bg-violet-600 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                  >
                    Send
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        <aside className="space-y-4">
          <div className="rounded-2xl border border-[var(--hidi-border)] bg-white p-5 sticky top-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400 mb-3">Your corridor earner</p>
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 rounded-full bg-gray-100 flex items-center justify-center text-gray-500">
                <User className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold flex items-center gap-1.5">
                  {blueprint.earner.full_name}
                  {blueprint.earner.verified ? <BadgeCheck className="w-4 h-4 text-[var(--hidi-teal)]" /> : null}
                </p>
                <p className="text-xs text-gray-500 mt-0.5">
                  {blueprint.earner.company || blueprint.company_name || "Verified earner"}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void messageEarner()}
              disabled={messaging}
              className="mt-4 w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--hidi-teal)] text-white text-sm font-semibold hover:opacity-90 disabled:opacity-50 cursor-pointer"
            >
              {messaging ? <Loader2 className="w-4 h-4 animate-spin" /> : <MessageCircle className="w-4 h-4" />}
              Message earner
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}

function ActionCard({
  icon,
  title,
  desc,
  onClick,
  disabled,
}: {
  icon: React.ReactNode;
  title: string;
  desc: string;
  onClick?: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="flex items-center gap-3 p-4 rounded-2xl border border-[var(--hidi-border)] bg-white hover:border-[var(--hidi-teal)] text-left cursor-pointer disabled:opacity-50"
    >
      <div className="w-10 h-10 rounded-xl bg-teal-50 flex items-center justify-center text-[var(--hidi-teal)]">
        {icon}
      </div>
      <div>
        <p className="text-sm font-semibold">{title}</p>
        <p className="text-xs text-gray-500">{desc}</p>
      </div>
    </button>
  );
}

function EmptyAiPrompt({
  label,
  onRun,
  loading,
}: {
  label: string;
  onRun: () => void;
  loading: boolean;
}) {
  return (
    <div className="rounded-2xl border border-dashed border-[var(--hidi-border)] p-8 text-center">
      <Sparkles className="w-8 h-8 text-violet-400 mx-auto mb-2" />
      <p className="text-sm font-medium text-gray-700">{label}</p>
      <button
        type="button"
        onClick={onRun}
        disabled={loading}
        className="mt-3 px-4 py-2 rounded-xl bg-violet-600 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
      >
        {loading ? "Generating…" : "Generate"}
      </button>
    </div>
  );
}

function ChecklistPanel({
  checklist,
  onToggle,
  onAdd,
  onRemove,
  onTextChange,
}: {
  checklist: ChecklistItem[];
  onToggle: (id: string) => void;
  onAdd: () => void;
  onRemove: (id: string) => void;
  onTextChange: (id: string, text: string) => void;
}) {
  return (
    <div className="rounded-2xl border border-[var(--hidi-border)] bg-white p-5">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-semibold">Action checklist</h3>
        <button type="button" onClick={onAdd} className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--hidi-teal)] cursor-pointer">
          <Plus className="w-3.5 h-3.5" />
          Add task
        </button>
      </div>
      <ul className="space-y-2">
        {checklist.map((item) => (
          <li key={item.id} className="flex items-start gap-2 group">
            <button
              type="button"
              onClick={() => onToggle(item.id)}
              className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 cursor-pointer ${
                item.done ? "bg-[var(--hidi-teal)] border-[var(--hidi-teal)] text-white" : "border-gray-300"
              }`}
            >
              {item.done ? <Check className="w-3 h-3" /> : null}
            </button>
            <input
              value={item.text}
              onChange={(e) => onTextChange(item.id, e.target.value)}
              className={`flex-1 text-sm bg-transparent border-none outline-none ${
                item.done ? "line-through text-gray-400" : "text-gray-800"
              }`}
            />
            <button
              type="button"
              onClick={() => onRemove(item.id)}
              className="opacity-0 group-hover:opacity-100 p-1 text-gray-400 hover:text-red-500 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function calcProgress(checklist: ChecklistItem[]): number {
  if (!checklist.length) return 0;
  return Math.round((checklist.filter((c) => c.done).length / checklist.length) * 100);
}
