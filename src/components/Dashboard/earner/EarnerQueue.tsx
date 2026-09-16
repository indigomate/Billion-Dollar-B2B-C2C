import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Check, Loader2, X } from "lucide-react";
import { useAuth } from "../../../hooks/useAuth";
import {
  Engagement,
  PIPELINE_STAGES,
  decideConsultation,
  fetchEngagementsByRole,
  startConversation,
  updateMilestoneAndFeedback,
} from "../../../lib/db-service";
import { PIPELINE_STAGE_LABELS } from "../../../lib/blueprint-workspace-utils";
import { navigate } from "../../../App";
import { DataState, EmptyState, PageHeader } from "../shell/ui";
import { AvailabilityCard } from "./AvailabilityCard";

/** Blueprint unlocks auto-create an engagement; only real session bookings need a decision. */
const AUTO_ENGAGEMENT_TYPES = new Set(["blueprint_purchase", "blueprint_workspace"]);

function isAwaitingDecision(eng: Engagement): boolean {
  return eng.status === "pending" && !AUTO_ENGAGEMENT_TYPES.has(eng.booking_type || "");
}

function statusChip(status: string | undefined): { label: string; cls: string } | null {
  switch (status) {
    case "pending":
      return { label: "Awaiting your decision", cls: "bg-amber-50 text-amber-800 border-amber-200" };
    case "accepted":
      return { label: "Accepted", cls: "bg-emerald-50 text-emerald-800 border-emerald-200" };
    case "declined":
      return { label: "Declined", cls: "bg-gray-100 text-gray-600 border-gray-200" };
    case "completed":
      return { label: "Completed", cls: "bg-teal-50 text-teal-800 border-teal-200" };
    default:
      return null;
  }
}

export function EarnerQueue() {
  const { profile } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [items, setItems] = useState<Engagement[]>([]);
  const [deciding, setDeciding] = useState<string | null>(null);
  const [declineFor, setDeclineFor] = useState<string | null>(null);
  const [declineReason, setDeclineReason] = useState("");
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!profile?.uid) return;
    setLoading(true);
    setError(null);
    try {
      setItems(await fetchEngagementsByRole(profile.uid, "earner"));
    } catch (e: any) {
      setError(e?.message || "Failed to load queue");
    } finally {
      setLoading(false);
    }
  }, [profile?.uid]);

  useEffect(() => {
    load();
  }, [load]);

  const updateStage = async (eng: Engagement, stage: string) => {
    try {
      await updateMilestoneAndFeedback(
        eng.engagement_id,
        eng.milestone_status || "application_submitted",
        undefined,
        undefined,
        stage
      );
      await load();
    } catch (e: any) {
      setError(e?.message || "Failed to update");
    }
  };

  const decide = async (eng: Engagement, decision: "accepted" | "declined") => {
    setDeciding(eng.engagement_id);
    setError(null);
    setNotice(null);
    try {
      const result = await decideConsultation(eng.engagement_id, decision, declineReason.trim() || undefined);
      if (decision === "accepted") {
        setNotice(`Accepted ${eng.seeker_name || "the seeker"}'s session. They've been notified.`);
      } else {
        setNotice(
          result.refund === "wallet"
            ? "Declined. The seeker's tokens were returned to their wallet."
            : result.refund === "manual"
              ? "Declined. HIDI will refund the seeker's card payment."
              : "Declined. The seeker has been notified."
        );
      }
      setDeclineFor(null);
      setDeclineReason("");
      await load();
    } catch (e: any) {
      setError(e?.message || "Could not update booking");
    } finally {
      setDeciding(null);
    }
  };

  const messageSeeker = async (seekerId: string) => {
    try {
      const convo = await startConversation(seekerId, "Consultation chat");
      navigate(`/dashboard/messages?c=${convo.id}`);
    } catch (e: any) {
      setError(e?.message || "Could not open chat");
    }
  };

  const awaiting = items.filter(isAwaitingDecision);
  const rest = items.filter((e) => !isAwaitingDecision(e) && e.status !== "declined");
  const declined = items.filter((e) => e.status === "declined");

  const renderCard = (eng: Engagement) => {
    const chip = statusChip(eng.status);
    const pendingDecision = isAwaitingDecision(eng);
    const busy = deciding === eng.engagement_id;
    return (
      <li key={eng.engagement_id} className="bg-white border border-[var(--hidi-border)] rounded-2xl p-5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm font-semibold">{eng.seeker_name || "Seeker"}</p>
              {chip ? (
                <span className={`text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full border ${chip.cls}`}>
                  {chip.label}
                </span>
              ) : null}
            </div>
            <p className="text-xs text-gray-500 mt-1">
              {eng.booking_type || "Consultation"} ·{" "}
              {PIPELINE_STAGE_LABELS[eng.pipeline_stage || ""] ||
                (eng.pipeline_stage || "corridor_match").replace(/_/g, " ")}{" "}
              · {eng.created_at ? new Date(eng.created_at).toLocaleDateString() : ""}
              {eng.escrow_amount_cents ? ` · $${(eng.escrow_amount_cents / 100).toFixed(2)} in escrow` : " · Free session"}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {eng.blueprint_id ? (
              <Link
                to={`/dashboard/seekers/${eng.seeker_id}/${eng.blueprint_id}`}
                className="text-xs font-semibold text-[var(--hidi-teal)]"
              >
                Guide seeker
              </Link>
            ) : null}
            {eng.scheduling_url ? (
              <a href={eng.scheduling_url} target="_blank" rel="noreferrer" className="text-xs font-semibold text-[var(--hidi-teal)]">
                Open link
              </a>
            ) : null}
            <button
              type="button"
              onClick={() => messageSeeker(eng.seeker_id)}
              className="text-xs font-semibold text-[var(--hidi-teal)] cursor-pointer"
            >
              Message
            </button>
          </div>
        </div>

        {pendingDecision ? (
          <div className="rounded-xl border border-amber-100 bg-amber-50/60 p-3 space-y-2">
            <p className="text-xs text-amber-900">
              Accept to confirm the session and keep the escrow, or decline to release the seeker's payment.
            </p>
            {declineFor === eng.engagement_id ? (
              <div className="space-y-2">
                <textarea
                  value={declineReason}
                  onChange={(e) => setDeclineReason(e.target.value)}
                  rows={2}
                  placeholder="Optional note to the seeker (e.g. fully booked this month, try Priya for this corridor)"
                  className="w-full px-3 py-2 rounded-xl border border-[var(--hidi-border)] text-sm bg-white"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void decide(eng, "declined")}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-rose-600 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                  >
                    {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <X className="w-3.5 h-3.5" />}
                    Confirm decline
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDeclineFor(null);
                      setDeclineReason("");
                    }}
                    className="px-3 py-2 rounded-lg border border-[var(--hidi-border)] text-xs font-semibold bg-white cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void decide(eng, "accepted")}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[var(--hidi-teal)] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                >
                  {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                  Accept session
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setDeclineFor(eng.engagement_id)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[var(--hidi-border)] bg-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  Decline
                </button>
              </div>
            )}
          </div>
        ) : eng.status !== "declined" ? (
          <div className="flex flex-wrap items-center gap-2">
            <label className="text-xs font-semibold text-gray-500">Pipeline stage</label>
            <select
              value={eng.pipeline_stage || "corridor_match"}
              onChange={(e) => updateStage(eng, e.target.value)}
              className="px-3 py-1.5 rounded-lg border border-[var(--hidi-border)] text-xs"
            >
              {PIPELINE_STAGES.map((s) => (
                <option key={s} value={s}>
                  {s.replace(/_/g, " ")}
                </option>
              ))}
            </select>
          </div>
        ) : null}
      </li>
    );
  };

  return (
    <div>
      <PageHeader
        title="Seeker consultations"
        description="Set your availability, accept or decline new bookings, and advance active seekers."
        actions={
          <Link to="/dashboard/seekers" className="px-4 py-2.5 rounded-xl bg-[var(--hidi-teal)] text-white text-sm font-semibold">
            Guide blueprint buyers
          </Link>
        }
      />

      <AvailabilityCard />

      {notice ? (
        <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-100 text-sm text-emerald-800 font-medium">
          {notice}
        </div>
      ) : null}

      <DataState
        loading={loading}
        error={error}
        onRetry={load}
        isEmpty={items.length === 0}
        empty={
          <EmptyState
            title="Queue is empty"
            description="When seekers book you, their sessions appear here for you to accept or decline."
          />
        }
      >
        {awaiting.length > 0 ? (
          <section className="mb-6">
            <h2 className="text-sm font-semibold text-[var(--hidi-slate)] mb-2">
              New requests <span className="text-amber-700">({awaiting.length})</span>
            </h2>
            <ul className="space-y-3">{awaiting.map(renderCard)}</ul>
          </section>
        ) : null}

        {rest.length > 0 ? (
          <section className="mb-6">
            <h2 className="text-sm font-semibold text-[var(--hidi-slate)] mb-2">Active</h2>
            <ul className="space-y-3">{rest.map(renderCard)}</ul>
          </section>
        ) : null}

        {declined.length > 0 ? (
          <details className="text-sm">
            <summary className="cursor-pointer text-xs font-semibold text-gray-500">
              Declined ({declined.length})
            </summary>
            <ul className="space-y-3 mt-3">{declined.map(renderCard)}</ul>
          </details>
        ) : null}
      </DataState>
    </div>
  );
}
