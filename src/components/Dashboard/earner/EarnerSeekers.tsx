import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, Loader2, MessageCircle, Send, Users } from "lucide-react";
import {
  APPLICATION_STATUS_LABELS,
  PIPELINE_STAGE_LABELS,
} from "../../../lib/blueprint-workspace-utils";
import {
  EarnerBuyerSummary,
  fetchEarnerBuyers,
  pushEarnerGuidance,
  startConversation,
} from "../../../lib/db-service";
import {
  checkinMessage,
  checkinUrgency,
  checkinUrgencyLabel,
  lastTouchDays,
  needsCheckin,
  sortByCheckinUrgency,
} from "../../../lib/earner-checkins";
import { navigate } from "../../../App";
import { DataState, EmptyState, PageHeader } from "../shell/ui";

function ProgressBar({ percent }: { percent: number }) {
  return (
    <div className="w-full h-1.5 rounded-full bg-gray-100 overflow-hidden">
      <div
        className="h-full rounded-full bg-[var(--hidi-teal)] transition-all"
        style={{ width: `${Math.min(100, Math.max(0, percent))}%` }}
      />
    </div>
  );
}

const TONE_CLASS = {
  red: "bg-rose-50 text-rose-700",
  amber: "bg-amber-50 text-amber-800",
  emerald: "bg-emerald-50 text-emerald-800",
  gray: "bg-gray-100 text-gray-600",
} as const;

export function EarnerSeekers() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [buyers, setBuyers] = useState<EarnerBuyerSummary[]>([]);
  const [draftFor, setDraftFor] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState<string | null>(null);
  const [sent, setSent] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchEarnerBuyers();
      setBuyers(data.buyers);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to load buyers");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const ordered = useMemo(() => sortByCheckinUrgency(buyers), [buyers]);
  const dueCount = useMemo(() => buyers.filter((b) => needsCheckin(b)).length, [buyers]);

  const messageSeeker = async (seekerId: string) => {
    try {
      const convo = await startConversation(seekerId, "Blueprint guidance");
      navigate(`/dashboard/messages?c=${convo.id}`);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Could not open chat");
    }
  };

  const keyOf = (b: EarnerBuyerSummary) => `${b.seeker_id}-${b.blueprint_id}`;

  const openDraft = (b: EarnerBuyerSummary) => {
    setSent(null);
    setDraftFor(keyOf(b));
    setDraft(checkinMessage(b.pipeline_stage, b.seeker_name));
  };

  const sendCheckin = async (b: EarnerBuyerSummary) => {
    if (!draft.trim()) return;
    const key = keyOf(b);
    setSending(key);
    setError(null);
    try {
      await pushEarnerGuidance({
        seeker_id: b.seeker_id,
        blueprint_id: b.blueprint_id,
        message: draft.trim(),
        pipeline_stage: b.pipeline_stage,
      });
      setDraftFor(null);
      setDraft("");
      setSent(key);
      await load();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to send check-in");
    } finally {
      setSending(null);
    }
  };

  return (
    <div>
      <PageHeader
        title="Blueprint buyers"
        description="Every unlock is a seeker expecting you to walk them through it. Check-ins are sorted by who has waited longest."
      />

      <DataState
        loading={loading}
        error={error}
        onRetry={load}
        isEmpty={buyers.length === 0}
        empty={
          <EmptyState
            title="No buyers yet"
            description="When seekers purchase your blueprints, they appear here so you can guide them through each stage."
          />
        }
      >
        {dueCount > 0 ? (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3">
            <p className="text-sm text-amber-900">
              <strong>{dueCount}</strong> seeker{dueCount === 1 ? "" : "s"} {dueCount === 1 ? "is" : "are"} due a
              check-in. Each one takes a click: we draft a stage-specific message, you edit and send.
            </p>
            <p className="text-xs text-amber-800/80">Guided seekers finish 3x more of the blueprint.</p>
          </div>
        ) : null}

        <ul className="space-y-3">
          {ordered.map((b) => {
            const key = keyOf(b);
            const urgency = checkinUrgency(b);
            const badge = checkinUrgencyLabel(urgency);
            const idle = lastTouchDays(b);
            const drafting = draftFor === key;
            return (
              <li key={key} className="bg-white border border-[var(--hidi-border)] rounded-2xl p-5">
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                  <div className="flex-1 min-w-0 space-y-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold text-[var(--hidi-slate)]">{b.seeker_name}</p>
                      <span className={`text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full ${TONE_CLASS[badge.tone]}`}>
                        {badge.label}
                        {idle !== null && (urgency === "now" || urgency === "soon") ? ` · ${idle}d quiet` : ""}
                      </span>
                    </div>
                    <p className="text-xs text-gray-500 -mt-2 truncate">
                      {b.blueprint_title} · {b.destination_country}
                    </p>

                    <div className="flex flex-wrap gap-2 text-[10px] font-semibold uppercase tracking-wider">
                      <span className="px-2 py-0.5 rounded-full bg-teal-50 text-teal-800">
                        {APPLICATION_STATUS_LABELS[b.application_status]}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-gray-100 text-gray-600">
                        {PIPELINE_STAGE_LABELS[b.pipeline_stage] || b.pipeline_stage.replace(/_/g, " ")}
                      </span>
                      {b.guidance_count > 0 ? (
                        <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700">
                          {b.guidance_count} guidance note{b.guidance_count === 1 ? "" : "s"}
                        </span>
                      ) : null}
                    </div>

                    <div>
                      <div className="flex items-center justify-between text-xs text-gray-500 mb-1">
                        <span>Workspace progress</span>
                        <span>{b.progress_percent}%</span>
                      </div>
                      <ProgressBar percent={b.progress_percent} />
                    </div>

                    <p className="text-xs text-gray-400">
                      Purchased {new Date(b.purchased_at).toLocaleDateString()}
                      {b.last_activity
                        ? ` · Seeker active ${new Date(b.last_activity).toLocaleDateString()}`
                        : b.workspace_opened
                          ? " · Workspace opened"
                          : " · Workspace not opened yet"}
                      {b.last_guidance_at ? ` · You last wrote ${new Date(b.last_guidance_at).toLocaleDateString()}` : ""}
                    </p>

                    {drafting ? (
                      <div className="rounded-xl border border-teal-100 bg-teal-50/50 p-3 space-y-2">
                        <p className="text-[11px] font-semibold text-teal-900">
                          Check-in for {PIPELINE_STAGE_LABELS[b.pipeline_stage] || b.pipeline_stage.replace(/_/g, " ")} — edit
                          before sending
                        </p>
                        <textarea
                          value={draft}
                          onChange={(e) => setDraft(e.target.value)}
                          rows={4}
                          className="w-full px-3 py-2 rounded-xl border border-[var(--hidi-border)] text-sm bg-white resize-y"
                        />
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={sending === key || !draft.trim()}
                            onClick={() => void sendCheckin(b)}
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[var(--hidi-teal)] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                          >
                            {sending === key ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                            Send to their workspace
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setDraftFor(null);
                              setDraft("");
                            }}
                            className="px-3 py-2 rounded-lg border border-[var(--hidi-border)] bg-white text-xs font-semibold cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : sent === key ? (
                      <p className="text-xs text-emerald-700 font-medium">Check-in sent. They'll see it in their workspace and get a notification.</p>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {urgency !== "done" && !drafting ? (
                      <button
                        type="button"
                        onClick={() => openDraft(b)}
                        className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
                          urgency === "now" || urgency === "soon"
                            ? "bg-amber-500 text-white hover:bg-amber-600"
                            : "border border-[var(--hidi-border)] text-gray-700 hover:bg-gray-50"
                        }`}
                      >
                        <Send className="w-3.5 h-3.5" />
                        Check in
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => messageSeeker(b.seeker_id)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--hidi-border)] text-xs font-semibold text-gray-700 hover:bg-gray-50 cursor-pointer"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      Message
                    </button>
                    <Link
                      to={`/dashboard/seekers/${b.seeker_id}/${b.blueprint_id}`}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--hidi-teal)] text-white text-xs font-semibold"
                    >
                      <Users className="w-3.5 h-3.5" />
                      Guide
                      <ChevronRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </DataState>
    </div>
  );
}
