import React, { useCallback, useEffect, useState } from "react";
import { useAuth } from "../../../hooks/useAuth";
import {
  Engagement,
  createInquiry,
  fetchEarners,
  fetchEngagementsByRole,
  recordEngagement,
  startConversation,
} from "../../../lib/db-service";
import { navigate } from "../../../App";
import { DataState, EmptyState, PageHeader } from "../shell/ui";

type Earner = {
  id: string;
  full_name: string;
  current_company?: string | null;
  role_title?: string | null;
  profile_verified?: boolean;
  badge_visible?: boolean;
};

export function SeekerConsultations() {
  const { profile } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [engagements, setEngagements] = useState<Engagement[]>([]);
  const [earners, setEarners] = useState<Earner[]>([]);
  const [selectedEarnerId, setSelectedEarnerId] = useState("");
  const [schedulingUrl, setSchedulingUrl] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [counselMsg, setCounselMsg] = useState("");
  const [counselCorridor, setCounselCorridor] = useState("");
  const [counselSaving, setCounselSaving] = useState(false);
  const [counselOk, setCounselOk] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!profile?.uid) return;
    setLoading(true);
    setError(null);
    try {
      const [engs, guides] = await Promise.all([
        fetchEngagementsByRole(profile.uid, "seeker"),
        fetchEarners(),
      ]);
      setEngagements(engs);
      setEarners(guides);
      if (!selectedEarnerId && guides[0]) setSelectedEarnerId(guides[0].id);
    } catch (e: any) {
      setError(e?.message || "Failed to load consultations");
    } finally {
      setLoading(false);
    }
  }, [profile?.uid, selectedEarnerId]);

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile?.uid]);

  const book = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile?.uid || !selectedEarnerId) return;
    setSubmitting(true);
    setError(null);
    try {
      await recordEngagement({
        seeker_id: profile.uid,
        earner_id: selectedEarnerId,
        scheduling_url: schedulingUrl.trim() || "",
        booking_type: "1-on-1 consultation",
        milestone_status: "application_submitted",
        created_at: new Date().toISOString(),
      } as any);
      setSchedulingUrl("");
      await load();
    } catch (err: any) {
      setError(err?.message || "Failed to book consultation");
    } finally {
      setSubmitting(false);
    }
  };

  const messageEarner = async (earnerId: string) => {
    try {
      const convo = await startConversation(earnerId, "Consultation chat");
      navigate(`/dashboard/messages?c=${convo.id}`);
    } catch (err: any) {
      setError(err?.message || "Could not open chat");
    }
  };

  const requestCounsel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!counselMsg.trim()) return;
    setCounselSaving(true);
    setCounselOk(null);
    try {
      await createInquiry({
        message: counselMsg.trim(),
        corridor: counselCorridor || undefined,
        subject: "Counsel request",
      });
      setCounselMsg("");
      setCounselOk("Inquiry sent to the legal partner network.");
    } catch (err: any) {
      setError(err?.message || "Failed to send inquiry");
    } finally {
      setCounselSaving(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Corridor earners"
        description="Pick a verified guide, book a consultation, or message them in-app."
      />

      <section className="mb-8">
        <h2 className="text-xl font-display mb-3">Available earners</h2>
        {earners.length === 0 ? (
          <EmptyState
            title="No earners listed yet"
            description="Guides appear here once they complete earner onboarding."
          />
        ) : (
          <ul className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-6">
            {earners.map((e) => (
              <li
                key={e.id}
                className={`bg-white border rounded-2xl p-4 cursor-pointer transition-colors ${
                  selectedEarnerId === e.id
                    ? "border-[var(--hidi-teal)] bg-[var(--hidi-teal)]/5"
                    : "border-[var(--hidi-border)]"
                }`}
                onClick={() => setSelectedEarnerId(e.id)}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold">{e.full_name}</p>
                    <p className="text-xs text-gray-500 mt-1">
                      {e.role_title || "Corridor guide"}
                      {e.current_company ? ` · ${e.current_company}` : ""}
                    </p>
                    {(e.profile_verified || e.badge_visible) && (
                      <span className="inline-block mt-2 text-[10px] font-semibold uppercase tracking-wider text-[var(--hidi-teal)]">
                        HIDI Vetted
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={(ev) => {
                      ev.stopPropagation();
                      messageEarner(e.id);
                    }}
                    className="text-xs font-semibold text-[var(--hidi-teal)] cursor-pointer"
                  >
                    Message
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <form
        onSubmit={book}
        className="bg-white border border-[var(--hidi-border)] rounded-2xl p-5 mb-6 grid grid-cols-1 sm:grid-cols-2 gap-3"
      >
        <select
          required
          value={selectedEarnerId}
          onChange={(e) => setSelectedEarnerId(e.target.value)}
          className="px-4 py-2.5 rounded-xl border border-[var(--hidi-border)] text-sm"
        >
          <option value="">Select an earner…</option>
          {earners.map((e) => (
            <option key={e.id} value={e.id}>
              {e.full_name}
              {e.role_title ? ` — ${e.role_title}` : ""}
            </option>
          ))}
        </select>
        <div className="sm:col-span-2 space-y-1.5">
          <input
            value={schedulingUrl}
            onChange={(e) => setSchedulingUrl(e.target.value)}
            placeholder="Paste Google Meet or Calendly link (optional)"
            className="w-full px-4 py-2.5 rounded-xl border border-[var(--hidi-border)] text-sm"
          />
          <p className="text-[11px] text-gray-500">
            Prefer in-app chat? Book without a link, then use Message on the earner card.
          </p>
        </div>
        <button
          type="submit"
          disabled={submitting || !selectedEarnerId}
          className="sm:col-span-2 px-4 py-2.5 rounded-xl bg-[var(--hidi-teal)] text-white text-sm font-semibold disabled:opacity-50 cursor-pointer"
        >
          {submitting ? "Booking…" : "Book consultation"}
        </button>
      </form>

      <form
        onSubmit={requestCounsel}
        className="bg-white border border-[var(--hidi-border)] rounded-2xl p-5 mb-8 space-y-3"
      >
        <h2 className="text-sm font-semibold text-[var(--hidi-slate)]">Request legal counsel</h2>
        <input
          value={counselCorridor}
          onChange={(e) => setCounselCorridor(e.target.value)}
          placeholder="Corridor (e.g. NG → UK)"
          className="w-full px-4 py-2.5 rounded-xl border border-[var(--hidi-border)] text-sm"
        />
        <textarea
          required
          value={counselMsg}
          onChange={(e) => setCounselMsg(e.target.value)}
          placeholder="Describe what you need from a licensed partner…"
          className="w-full px-4 py-2.5 rounded-xl border border-[var(--hidi-border)] text-sm min-h-[80px]"
        />
        {counselOk ? <p className="text-sm text-[var(--hidi-teal)] font-medium">{counselOk}</p> : null}
        <button
          type="submit"
          disabled={counselSaving}
          className="px-4 py-2.5 rounded-xl bg-[var(--hidi-slate)] text-white text-sm font-semibold disabled:opacity-50 cursor-pointer"
        >
          {counselSaving ? "Sending…" : "Send inquiry"}
        </button>
      </form>

      <DataState
        loading={loading}
        error={error}
        onRetry={load}
        isEmpty={engagements.length === 0}
        empty={
          <EmptyState
            title="No consultations yet"
            description="Select an earner above to schedule your first call."
          />
        }
      >
        <ul className="space-y-3">
          {engagements.map((eng) => (
            <li
              key={eng.engagement_id}
              className="bg-white border border-[var(--hidi-border)] rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div>
                <p className="text-sm font-semibold">{eng.booking_type || "Consultation"}</p>
                <p className="text-xs text-gray-500 mt-1">
                  {eng.earner_name || eng.earner_company || "Earner"}
                  {eng.earner_company && eng.earner_name ? ` · ${eng.earner_company}` : ""}
                  {" · "}Stage: {eng.pipeline_stage || eng.milestone_status}
                </p>
              </div>
              <button
                type="button"
                onClick={() => messageEarner(eng.earner_id)}
                className="text-xs font-semibold text-[var(--hidi-teal)] cursor-pointer"
              >
                Open chat
              </button>
            </li>
          ))}
        </ul>
      </DataState>
    </div>
  );
}
