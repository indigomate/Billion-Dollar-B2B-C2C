import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Calendar, ExternalLink, MessageSquare, ShieldCheck, Star } from "lucide-react";
import { useAuth } from "../../../hooks/useAuth";
import {
  Engagement,
  createInquiry,
  fetchBillingQuote,
  fetchBillingStatus,
  fetchEarnersScoped,
  type PublicEarner,
  type RouteScope,
  fetchEngagementsByRole,
  fetchLegalPartners,
  recordEngagement,
  startConsultationCheckout,
  startProductCheckout,
  startConversation,
} from "../../../lib/db-service";
import { CATALOG_ITEMS, formatUsdFromCents } from "../../../config/pricing";
import { navigate } from "../../../App";
import { getApiUrl, hidiFetch } from "../../../lib/api-config";
import { getBearerToken } from "../../../lib/auth-token";
import { DataState, EmptyState, PageHeader } from "../shell/ui";
import { EngagementReviewModal } from "./EngagementReviewModal";
import { RouteMatchChip, RouteScopeBar, routeEmptyCopy } from "../shared/RouteScope";
import type { Route } from "../../../lib/route";

type Earner = PublicEarner;

function escrowLabel(status?: string | null, amountCents?: number): string {
  if (!status || status === "free" || !amountCents) return "Free booking";
  if (status === "held_in_escrow") return "Held in escrow";
  if (status === "released") return "Released";
  if (status === "refunded") return "Refunded to wallet";
  if (status === "refund_pending") return "Refund in progress";
  return status.replace(/_/g, " ");
}

/** Session bookings wait on the earner; blueprint engagements never do. */
function bookingStatusChip(status?: string, bookingType?: string): { label: string; cls: string } | null {
  if (bookingType === "blueprint_purchase" || bookingType === "blueprint_workspace") return null;
  switch (status) {
    case "pending":
      return { label: "Waiting for earner", cls: "bg-amber-50 text-amber-800" };
    case "accepted":
      return { label: "Accepted", cls: "bg-emerald-50 text-emerald-800" };
    case "declined":
      return { label: "Declined", cls: "bg-rose-50 text-rose-700" };
    default:
      return null;
  }
}

export function SeekerConsultations() {
  const { profile } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [engagements, setEngagements] = useState<Engagement[]>([]);
  const [earners, setEarners] = useState<Earner[]>([]);
  const [scope, setScope] = useState<RouteScope>("route");
  const [seekerRoute, setSeekerRoute] = useState<Route | null>(null);
  const [totalAllRoutes, setTotalAllRoutes] = useState<number | null>(null);
  const [selectedEarnerId, setSelectedEarnerId] = useState("");
  const [billingLive, setBillingLive] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [counselMsg, setCounselMsg] = useState("");
  const [counselCorridor, setCounselCorridor] = useState("");
  const [counselSaving, setCounselSaving] = useState(false);
  const [counselOk, setCounselOk] = useState<string | null>(null);
  const [reviewTarget, setReviewTarget] = useState<Engagement | null>(null);
  const [lawyers, setLawyers] = useState<Awaited<ReturnType<typeof fetchLegalPartners>>>([]);
  const [selectedLawyerId, setSelectedLawyerId] = useState("");
  const [insiderLoading, setInsiderLoading] = useState(false);
  const [insiderQuoteCovered, setInsiderQuoteCovered] = useState(false);
  const [insiderPriceLabel, setInsiderPriceLabel] = useState(
    formatUsdFromCents(CATALOG_ITEMS.insider_session.listPriceCents)
  );
  const [insiderChargeCents, setInsiderChargeCents] = useState(
    CATALOG_ITEMS.insider_session.listPriceCents
  );

  const hasPlus = profile?.subscription_status === "plus_subscriber";
  const insiderPrice = insiderChargeCents / 100;

  const bookableEarners = earners.filter((e) => e.accepting_bookings !== false);
  const selectedEarner = earners.find((e) => e.id === selectedEarnerId);
  const selectedPaused = selectedEarner?.accepting_bookings === false;
  const sessionRateCents = selectedEarner?.consultation_rate_cents ?? 0;
  const isPaidSession = sessionRateCents > 0;

  const load = useCallback(async () => {
    if (!profile?.uid) return;
    setLoading(true);
    setError(null);
    try {
      const [engs, guideList, billing, legalRows, sessionQuote] = await Promise.all([
        fetchEngagementsByRole(profile.uid, "seeker"),
        fetchEarnersScoped(scope),
        fetchBillingStatus(),
        fetchLegalPartners().catch(() => []),
        fetchBillingQuote("insider_session").catch(() => null),
      ]);
      const guides = guideList.items;
      setEngagements(engs);
      setEarners(guides);
      setSeekerRoute(guideList.seekerRoute);
      setTotalAllRoutes(guideList.totalAllRoutes);
      setLawyers(legalRows);
      if (legalRows[0]) setSelectedLawyerId(legalRows[0].id);
      setBillingLive(Boolean(billing.stripe || billing.paddle));
      if (sessionQuote?.quote) {
        setInsiderQuoteCovered(Boolean(sessionQuote.quote.coveredByAllotment));
        setInsiderChargeCents(sessionQuote.quote.chargeCents);
        setInsiderPriceLabel(
          sessionQuote.quote.coveredByAllotment
            ? "Included in plan"
            : formatUsdFromCents(sessionQuote.quote.chargeCents)
        );
      }
      const firstBookable = guides.find((g) => g.accepting_bookings !== false) || guides[0];
      const stillListed = guides.some((g) => g.id === selectedEarnerId);
      if ((!selectedEarnerId || !stillListed) && firstBookable) setSelectedEarnerId(firstBookable.id);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to load consultations");
    } finally {
      setLoading(false);
    }
  }, [profile?.uid, selectedEarnerId, scope]);

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile?.uid, scope]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const purchase = params.get("purchase");
    const sessionId = params.get("session_id");
    if (purchase !== "success" || !sessionId) return;

    (async () => {
      try {
        const token = await getBearerToken();
        if (!token) return;
        await hidiFetch(getApiUrl("/api/billing/confirm-session"), {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ sessionId }),
        });
        await load();
      } catch {
        setError("Unable to confirm payment. Refresh to check your booking status.");
      }
    })();
  }, [load]);

  const book = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile?.uid || !selectedEarnerId) return;
    setSubmitting(true);
    setError(null);
    try {
      if (isPaidSession) {
        const checkout = await startConsultationCheckout({
          earner_id: selectedEarnerId,
          booking_type: "1-on-1 consultation",
          sandbox: !billingLive,
        });
        if (checkout.checkoutUrl) {
          window.location.href = checkout.checkoutUrl;
          return;
        }
        if (checkout.engagement_id) {
          await load();
          openSchedulingIfAvailable(selectedEarner?.scheduling_url);
          return;
        }
        throw new Error("Could not start card checkout for this session.");
      }

      const result = await recordEngagement({
        earner_id: selectedEarnerId,
        booking_type: "1-on-1 consultation",
        payment_method: "none",
        amount_cents: isPaidSession ? sessionRateCents : 0,
      });

      await load();
      openSchedulingIfAvailable(result.scheduling_url || selectedEarner?.scheduling_url);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to book consultation");
    } finally {
      setSubmitting(false);
    }
  };

  const openSchedulingIfAvailable = (url?: string | null) => {
    if (url?.trim()) {
      window.open(url.trim(), "_blank", "noopener,noreferrer");
    }
  };

  const messageEarner = async (earnerId: string) => {
    try {
      const convo = await startConversation(earnerId, "Consultation chat");
      navigate(`/dashboard/messages?c=${convo.id}`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not open chat");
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
        lawyer_id: hasPlus && selectedLawyerId ? selectedLawyerId : undefined,
      });
      setCounselMsg("");
      setCounselOk(
        hasPlus && selectedLawyerId
          ? "Inquiry sent to your selected legal partner."
          : "Inquiry broadcast to the legal partner network."
      );
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to send inquiry");
    } finally {
      setCounselSaving(false);
    }
  };

  const bookInsiderSession = async () => {
    if (!selectedEarnerId) return;
    setInsiderLoading(true);
    setError(null);
    try {
      const result = await startProductCheckout({
        blueprintId: "insider_session",
        blueprintTitle: "HIDI Insider Session",
        amount: insiderPrice,
        earnerId: selectedEarnerId,
        productType: "insider_session",
        successUrl: `${window.location.origin}/dashboard/consultations?purchase=success`,
        cancelUrl: `${window.location.origin}/dashboard/consultations?purchase=cancelled`,
      });
      if (result.checkoutUrl || result.url) {
        window.location.href = (result.checkoutUrl || result.url)!;
        return;
      }
      await load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Insider session checkout failed");
    } finally {
      setInsiderLoading(false);
    }
  };

  const reviewableEngagements = useMemo(
    () =>
      engagements.filter(
        (e) =>
          (e.pipeline_stage === "visa_approved" || e.status === "completed") &&
          !e.review_stars
      ),
    [engagements]
  );

  return (
    <div>
      <PageHeader
        title="Mentors on your route"
        description="Book a 45-minute call with someone who already made your exact move. Paid sessions sit in escrow until they show up."
      />

      <RouteScopeBar
        seekerRoute={seekerRoute}
        scope={scope}
        onScopeChange={setScope}
        shownCount={earners.length}
        totalAllRoutes={totalAllRoutes}
        noun="mentors"
      />

      <section className="mb-8">
        <h2 className="text-xl font-display mb-4">Verified earners</h2>
        <DataState
          loading={loading}
          error={error}
          onRetry={load}
          isEmpty={earners.length === 0}
          empty={
            <EmptyState
              title={routeEmptyCopy(seekerRoute, "mentors").title}
              description={routeEmptyCopy(seekerRoute, "mentors").description}
            />
          }
        >
          <ul className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
            {earners.map((earner) => (
              <li
                key={earner.id}
                className={`bg-white border rounded-2xl p-5 ${
                  selectedEarnerId === earner.id
                    ? "border-[var(--hidi-teal)] ring-1 ring-[var(--hidi-teal)]/20"
                    : "border-[var(--hidi-border)]"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold">{earner.full_name}</p>
                      {earner.accepting_bookings === false ? (
                        <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500 bg-gray-100 px-2 py-0.5 rounded-full">
                          Not taking bookings
                        </span>
                      ) : null}
                      {earner.profile_verified && earner.badge_visible ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-teal-700 bg-teal-50 px-2 py-0.5 rounded-full">
                          <ShieldCheck className="w-3 h-3" />
                          Verified
                        </span>
                      ) : null}
                      <RouteMatchChip level={earner.route_match} labelOffRoute={scope === "all" && Boolean(seekerRoute)} />
                    </div>
                    <p className="text-xs text-gray-500 mt-1">
                      {earner.role_title || "Corridor guide"}
                      {earner.current_company ? ` · ${earner.current_company}` : ""}
                    </p>
                    {earner.routes && earner.routes.length > 0 ? (
                      <ul className="mt-1.5 flex flex-wrap gap-1">
                        {earner.routes.slice(0, 3).map((r) => (
                          <li key={r.label} className="px-1.5 py-0.5 rounded bg-gray-50 border border-gray-100 text-[10px] font-semibold text-gray-600">
                            {r.label}
                          </li>
                        ))}
                        {earner.routes.length > 3 ? (
                          <li className="text-[10px] text-gray-400 self-center">+{earner.routes.length - 3} more</li>
                        ) : null}
                      </ul>
                    ) : null}
                    <p className="text-xs font-semibold text-[var(--hidi-teal)] mt-2">
                      {earner.consultation_rate_cents
                        ? `$${(earner.consultation_rate_cents / 100).toFixed(2)} / session`
                        : "Free consultation"}
                    </p>
                  </div>
                  <div className="flex flex-col gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setSelectedEarnerId(earner.id)}
                      className="text-xs font-semibold text-[var(--hidi-teal)] cursor-pointer"
                    >
                      Select
                    </button>
                    {earner.scheduling_url ? (
                      <a
                        href={earner.scheduling_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-gray-600 hover:text-[var(--hidi-teal)]"
                      >
                        Schedule
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    ) : null}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => messageEarner(earner.id)}
                  className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-gray-700 cursor-pointer"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  Message
                </button>
              </li>
            ))}
          </ul>

          <form
            onSubmit={book}
            className="bg-white border border-[var(--hidi-border)] rounded-2xl p-5 max-w-xl space-y-4"
          >
            <h3 className="text-lg font-display">Book consultation</h3>
            <select
              value={selectedEarnerId}
              onChange={(e) => setSelectedEarnerId(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border border-[var(--hidi-border)] text-sm"
            >
              {bookableEarners.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.full_name}
                  {e.consultation_rate_cents
                    ? ` — $${(e.consultation_rate_cents / 100).toFixed(2)}`
                    : " — Free"}
                </option>
              ))}
            </select>

            {isPaidSession ? (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 space-y-3">
                <p className="text-xs text-amber-900">
                  Session fee ${(sessionRateCents / 100).toFixed(2)} is held in escrow via Stripe until your
                  earner completes the engagement. Plan tokens are for job tools, not mentor calls.
                </p>
              </div>
            ) : (
              <p className="text-xs text-gray-500">
                This earner offers free consultations — no payment required.
              </p>
            )}

            {selectedPaused ? (
              <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
                {selectedEarner?.full_name} isn't taking new sessions right now. Pick another earner or message them.
              </p>
            ) : null}
            <button
              type="submit"
              disabled={submitting || selectedPaused}
              className="px-4 py-2.5 rounded-xl bg-[var(--hidi-teal)] text-white text-sm font-semibold disabled:opacity-50 cursor-pointer"
            >
              {submitting ? "Booking…" : isPaidSession ? "Book & hold in escrow" : "Book consultation"}
            </button>
            <div className="pt-2 border-t border-[var(--hidi-border)]">
              <p className="text-xs text-gray-500 mb-2">
                Insider Session — {insiderPriceLabel} · 45-min strategy call with your selected earner
              </p>
              <button
                type="button"
                onClick={() => void bookInsiderSession()}
                disabled={insiderLoading || !selectedEarnerId}
                className="px-4 py-2.5 rounded-xl border border-violet-200 bg-violet-50 text-violet-900 text-sm font-semibold disabled:opacity-50 cursor-pointer"
              >
                {insiderLoading
                  ? "Processing…"
                  : insiderQuoteCovered
                    ? "Redeem included Insider Session"
                    : `Book Insider Session (${insiderPriceLabel})`}
              </button>
            </div>
          </form>
        </DataState>
      </section>

      <section className="mb-8">
        <h2 className="text-xl font-display mb-4">Your consultations</h2>
        {engagements.length === 0 ? (
          <EmptyState
            title="No consultations yet"
            description="Select an earner above to start your pipeline."
          />
        ) : (
          <ul className="space-y-3">
            {engagements.map((eng) => (
              <li
                key={eng.engagement_id}
                className="bg-white border border-[var(--hidi-border)] rounded-2xl p-5 flex flex-wrap items-start justify-between gap-4"
              >
                <div>
                  <p className="text-sm font-semibold">
                    {eng.earner_name || "Corridor earner"}
                    {eng.earner_company ? ` · ${eng.earner_company}` : ""}
                  </p>
                  <p className="text-xs text-gray-500 mt-1">
                    {eng.booking_type || "Consultation"} · Stage:{" "}
                    {eng.pipeline_stage || eng.milestone_status}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {bookingStatusChip(eng.status, eng.booking_type) ? (
                      <span
                        className={`inline-block text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                          bookingStatusChip(eng.status, eng.booking_type)!.cls
                        }`}
                      >
                        {bookingStatusChip(eng.status, eng.booking_type)!.label}
                      </span>
                    ) : null}
                    <span className="inline-block text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-gray-100 text-gray-700">
                      {escrowLabel(eng.escrow_status, eng.escrow_amount_cents)}
                    </span>
                  </div>
                  {eng.review_stars ? (
                    <p className="text-xs text-amber-700 mt-2 flex items-center gap-1">
                      <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                      You rated {eng.review_stars}/5
                    </p>
                  ) : null}
                </div>
                <div className="flex flex-wrap gap-2">
                  {eng.scheduling_url ? (
                    <a
                      href={eng.scheduling_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-[var(--hidi-border)] text-xs font-semibold"
                    >
                      <Calendar className="w-3.5 h-3.5" />
                      Schedule
                    </a>
                  ) : null}
                  <Link
                    to="/dashboard/pipeline"
                    className="px-3 py-2 rounded-xl border border-[var(--hidi-border)] text-xs font-semibold"
                  >
                    Pipeline
                  </Link>
                  <button
                    type="button"
                    onClick={() => messageEarner(eng.earner_id)}
                    className="px-3 py-2 rounded-xl bg-[var(--hidi-slate)] text-white text-xs font-semibold cursor-pointer"
                  >
                    Message
                  </button>
                  {(eng.pipeline_stage === "visa_approved" || eng.status === "completed") &&
                  !eng.review_stars ? (
                    <button
                      type="button"
                      onClick={() => setReviewTarget(eng)}
                      className="px-3 py-2 rounded-xl bg-amber-100 text-amber-900 text-xs font-semibold cursor-pointer"
                    >
                      Leave review
                    </button>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {reviewableEngagements.length > 0 ? (
        <div className="mb-8 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          {reviewableEngagements.length} completed consultation
          {reviewableEngagements.length > 1 ? "s" : ""} awaiting your review.
        </div>
      ) : null}

      <section className="mb-8">
        <h2 className="text-xl font-display mb-4">Legal partner directory</h2>
        {!hasPlus ? (
          <p className="text-sm text-gray-600 mb-4">
            Pathway subscribers can pick a verified lawyer directly.{" "}
            <Link to="/dashboard/library" className="text-[var(--hidi-teal)] font-semibold">
              Upgrade to Pathway
            </Link>
          </p>
        ) : null}
        {lawyers.length === 0 ? (
          <EmptyState
            title="No legal partners listed yet"
            description="Broadcast your inquiry below — partners join corridors as they onboard."
          />
        ) : (
          <ul className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-4">
            {lawyers.map((l) => (
              <li
                key={l.id}
                className={`bg-white border rounded-2xl p-4 ${
                  selectedLawyerId === l.id ? "border-indigo-300 bg-indigo-50/30" : "border-[var(--hidi-border)]"
                }`}
              >
                <p className="text-sm font-semibold">{l.full_name}</p>
                <p className="text-xs text-gray-500 mt-1">
                  {l.firm_name || "Licensed partner"}
                  {l.jurisdiction ? ` · ${l.jurisdiction}` : ""}
                </p>
                {l.profile_verified ? (
                  <span className="inline-block mt-2 text-[10px] font-bold uppercase text-teal-700">Verified</span>
                ) : null}
                {hasPlus ? (
                  <button
                    type="button"
                    onClick={() => setSelectedLawyerId(l.id)}
                    className="mt-2 text-xs font-semibold text-indigo-700 cursor-pointer"
                  >
                    Select for inquiry
                  </button>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="bg-white border border-[var(--hidi-border)] rounded-2xl p-5 max-w-xl">
        <h2 className="text-lg font-display mb-2">Legal counsel</h2>
        {!hasPlus ? (
          <p className="text-xs text-amber-800 bg-amber-50 border border-amber-100 rounded-xl px-3 py-2 mb-3">
            Upgrade to Pathway to select a specific legal partner. You can still broadcast inquiries below.
          </p>
        ) : selectedLawyerId ? (
          <p className="text-xs text-indigo-800 bg-indigo-50 border border-indigo-100 rounded-xl px-3 py-2 mb-3">
            Inquiry will be routed to your selected partner.
          </p>
        ) : null}
        <p className="text-xs text-gray-500 mb-4">
          Route a compliance question to the legal partner network (separate from earner consultations).
        </p>
        <form onSubmit={requestCounsel} className="space-y-3">
          <input
            value={counselCorridor}
            onChange={(e) => setCounselCorridor(e.target.value)}
            placeholder="Corridor (optional)"
            className="w-full px-4 py-2.5 rounded-xl border border-[var(--hidi-border)] text-sm"
          />
          <textarea
            value={counselMsg}
            onChange={(e) => setCounselMsg(e.target.value)}
            placeholder="Your question for legal counsel"
            rows={3}
            className="w-full px-4 py-2.5 rounded-xl border border-[var(--hidi-border)] text-sm resize-y"
          />
          {counselOk ? <p className="text-sm text-[var(--hidi-teal)]">{counselOk}</p> : null}
          <button
            type="submit"
            disabled={counselSaving}
            className="px-4 py-2.5 rounded-xl bg-[var(--hidi-slate)] text-white text-sm font-semibold disabled:opacity-50 cursor-pointer"
          >
            {counselSaving ? "Sending…" : "Request counsel"}
          </button>
        </form>
      </section>

      <EngagementReviewModal
        engagementId={reviewTarget?.engagement_id || ""}
        earnerName={reviewTarget?.earner_name}
        open={!!reviewTarget}
        onClose={() => setReviewTarget(null)}
        onSubmitted={load}
      />
    </div>
  );
}
