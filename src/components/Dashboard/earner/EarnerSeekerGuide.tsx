import React, { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Check,
  ClipboardList,
  Loader2,
  MessageCircle,
  Send,
  Sparkles,
} from "lucide-react";
import {
  APPLICATION_STATUS_LABELS,
  EARNER_STAGE_PLAYBOOK,
  PIPELINE_STAGE_LABELS,
} from "../../../lib/blueprint-workspace-utils";
import { corridorLoopLabel, isLegalHandoffStage } from "../../../lib/corridor-loop";
import {
  EarnerBuyerDetail,
  fetchEarnerBuyerDetail,
  pushEarnerGuidance,
  startConversation,
} from "../../../lib/db-service";
import { navigate } from "../../../App";
import { DataState, PageHeader } from "../shell/ui";

export function EarnerSeekerGuide() {
  const { seekerId, blueprintId } = useParams<{ seekerId: string; blueprintId: string }>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [detail, setDetail] = useState<EarnerBuyerDetail | null>(null);
  const [message, setMessage] = useState("");
  const [pipelineStage, setPipelineStage] = useState("blueprint_ready");
  const [checklistItem, setChecklistItem] = useState("");
  const [sending, setSending] = useState(false);

  const load = useCallback(async () => {
    if (!seekerId || !blueprintId) return;
    setLoading(true);
    setError(null);
    try {
      const data = await fetchEarnerBuyerDetail(seekerId, blueprintId);
      setDetail(data);
      setPipelineStage(data.engagement?.pipeline_stage || "blueprint_ready");
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to load seeker");
    } finally {
      setLoading(false);
    }
  }, [seekerId, blueprintId]);

  useEffect(() => {
    load();
  }, [load]);

  const playbook = EARNER_STAGE_PLAYBOOK[pipelineStage];

  const applyTemplate = (text: string) => {
    setMessage(text);
  };

  const sendGuidance = async () => {
    if (!seekerId || !blueprintId || !message.trim()) return;
    setSending(true);
    setError(null);
    try {
      const result = await pushEarnerGuidance({
        seeker_id: seekerId,
        blueprint_id: blueprintId,
        message: message.trim(),
        pipeline_stage: pipelineStage,
        checklist_item: checklistItem.trim() || undefined,
      });
      setDetail((d) =>
        d
          ? {
              ...d,
              workspace: result.workspace,
              engagement: d.engagement
                ? { ...d.engagement, pipeline_stage: pipelineStage }
                : {
                    id: result.workspace.extras.engagement_id || "",
                    pipeline_stage: pipelineStage,
                    status: "active",
                    created_at: new Date().toISOString(),
                  },
            }
          : d
      );
      setMessage("");
      setChecklistItem("");
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to send guidance");
    } finally {
      setSending(false);
    }
  };

  const messageSeeker = async () => {
    if (!seekerId) return;
    try {
      const convo = await startConversation(seekerId, "Blueprint guidance");
      navigate(`/dashboard/messages?c=${convo.id}`);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Could not open chat");
    }
  };

  const workspace = detail?.workspace;
  const guidance = workspace?.extras.earner_guidance ?? [];

  return (
    <div>
      <Link
        to="/dashboard/seekers"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--hidi-teal)] mb-4"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Back to buyers
      </Link>

      <DataState loading={loading} error={error} onRetry={load}>
        {detail && workspace ? (
          <>
            <PageHeader
              title={detail.seeker.full_name}
              description={`${detail.blueprint.title || detail.blueprint.role_title} · ${detail.blueprint.target_country}`}
              actions={
                <button
                  type="button"
                  onClick={() => messageSeeker()}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[var(--hidi-border)] text-sm font-semibold cursor-pointer"
                >
                  <MessageCircle className="w-4 h-4" />
                  Open chat
                </button>
              }
            />

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">
              <div className="rounded-2xl border border-[var(--hidi-border)] bg-white p-4">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-400">
                  Progress
                </p>
                <p className="text-2xl font-bold text-[var(--hidi-slate)] mt-1">
                  {workspace.progress_percent}%
                </p>
                <p className="text-xs text-gray-500 mt-1">
                  {workspace.checklist.filter((c) => c.done).length} of{" "}
                  {workspace.checklist.length} tasks done
                </p>
              </div>
              <div className="rounded-2xl border border-[var(--hidi-border)] bg-white p-4">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-400">
                  Application status
                </p>
                <p className="text-sm font-semibold text-[var(--hidi-slate)] mt-1">
                  {APPLICATION_STATUS_LABELS[workspace.extras.application_status]}
                </p>
                <p className="text-xs text-gray-500 mt-1">
                  CV draft: {workspace.extras.cv_draft.length > 0 ? `${workspace.extras.cv_draft.length} chars` : "Not started"}
                </p>
              </div>
              <div className="rounded-2xl border border-[var(--hidi-border)] bg-white p-4">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-400">
                  Pipeline stage
                </p>
                <p className="text-sm font-semibold text-[var(--hidi-slate)] mt-1">
                  {PIPELINE_STAGE_LABELS[pipelineStage] || pipelineStage.replace(/_/g, " ")}
                </p>
                <p className="text-xs text-gray-500 mt-1">
                  {corridorLoopLabel(pipelineStage)} · {guidance.length} guidance message{guidance.length === 1 ? "" : "s"} sent
                </p>
              </div>
            </div>

            {isLegalHandoffStage(pipelineStage) ? (
              <div className="rounded-2xl border border-amber-100 bg-amber-50 p-4 text-sm text-amber-950">
                Offer / visa stage — send the seeker to licensed counsel. You can still review the offer; you do not file the visa.
              </div>
            ) : null}

            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
              <div className="space-y-4">
                <div className="rounded-2xl border border-[var(--hidi-border)] bg-white p-5 space-y-4">
                  <h3 className="text-sm font-semibold flex items-center gap-2">
                    <Send className="w-4 h-4" />
                    Send step-by-step guidance
                  </h3>

                  <div>
                    <label className="text-xs font-semibold text-gray-500">Pipeline stage</label>
                    <select
                      value={pipelineStage}
                      onChange={(e) => setPipelineStage(e.target.value)}
                      className="mt-1 w-full px-3 py-2 rounded-xl border border-[var(--hidi-border)] text-sm"
                    >
                      {detail.pipeline_stages.map((s) => (
                        <option key={s} value={s}>
                          {PIPELINE_STAGE_LABELS[s] || s.replace(/_/g, " ")}
                        </option>
                      ))}
                    </select>
                  </div>

                  {playbook ? (
                    <div className="rounded-xl bg-teal-50/60 border border-teal-100 p-3 space-y-2">
                      <p className="text-xs font-semibold text-teal-900 flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5" />
                        Suggested actions for {playbook.title}
                      </p>
                      <ul className="text-xs text-teal-800 space-y-1">
                        {playbook.actions.map((a) => (
                          <li key={a}>• {a}</li>
                        ))}
                      </ul>
                      <div className="flex flex-wrap gap-2 pt-1">
                        {playbook.templates.map((t) => (
                          <button
                            key={t}
                            type="button"
                            onClick={() => applyTemplate(t)}
                            className="text-[10px] px-2 py-1 rounded-lg bg-white border border-teal-200 text-teal-800 hover:bg-teal-50 cursor-pointer text-left"
                          >
                            Use template
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  <div>
                    <label className="text-xs font-semibold text-gray-500">Guidance message</label>
                    <textarea
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      rows={5}
                      placeholder="Tell the seeker exactly what to do next — be specific and actionable."
                      className="mt-1 w-full px-3 py-2 rounded-xl border border-[var(--hidi-border)] text-sm resize-y"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-gray-500">
                      Optional task for seeker checklist
                    </label>
                    <input
                      value={checklistItem}
                      onChange={(e) => setChecklistItem(e.target.value)}
                      placeholder="e.g. Send me your tailored CV draft by Friday"
                      className="mt-1 w-full px-3 py-2 rounded-xl border border-[var(--hidi-border)] text-sm"
                    />
                  </div>

                  <button
                    type="button"
                    disabled={sending || !message.trim()}
                    onClick={() => void sendGuidance()}
                    className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--hidi-teal)] text-white text-sm font-semibold disabled:opacity-50 cursor-pointer"
                  >
                    {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                    Send guidance to seeker workspace
                  </button>
                </div>

                <div className="rounded-2xl border border-[var(--hidi-border)] bg-white p-5">
                  <h3 className="text-sm font-semibold flex items-center gap-2 mb-3">
                    <ClipboardList className="w-4 h-4" />
                    Seeker checklist
                  </h3>
                  <ul className="space-y-2">
                    {workspace.checklist.map((item) => (
                      <li
                        key={item.id}
                        className="flex items-start gap-2 text-sm text-gray-600"
                      >
                        <span
                          className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                            item.done
                              ? "bg-[var(--hidi-teal)] border-[var(--hidi-teal)] text-white"
                              : "border-gray-300"
                          }`}
                        >
                          {item.done ? <Check className="w-3 h-3" /> : null}
                        </span>
                        <span className={item.done ? "line-through text-gray-400" : ""}>
                          {item.text}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="rounded-2xl border border-[var(--hidi-border)] bg-white p-5">
                <h3 className="text-sm font-semibold mb-3">Guidance history</h3>
                {guidance.length === 0 ? (
                  <p className="text-xs text-gray-500">
                    No guidance sent yet. Use the form to send your first step-by-step instructions.
                  </p>
                ) : (
                  <ul className="space-y-3 max-h-[520px] overflow-y-auto">
                    {[...guidance].reverse().map((g) => (
                      <li
                        key={g.id}
                        className="rounded-xl border border-gray-100 bg-gray-50/80 p-3"
                      >
                        <div className="flex flex-wrap items-center gap-2 mb-1">
                          {g.pipeline_stage ? (
                            <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700">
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
                )}
              </div>
            </div>
          </>
        ) : null}
      </DataState>
    </div>
  );
}
