import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Calendar, ExternalLink, ShieldCheck, Star } from "lucide-react";
import { useAuth } from "../../../hooks/useAuth";
import {
  Engagement,
  IntroRequest,
  createInquiry,
  createIntroRequest,
  fetchBillingQuote,
  fetchBillingStatus,
  fetchEarners,
  fetchEngagementsByRole,
  fetchIntroRequests,
  fetchLegalPartners,
  fetchWallet,
  recordEngagement,
  startConsultationCheckout,
  startProductCheckout,
  startConversation,
} from "../../../lib/db-service";
import {
  CATALOG_ITEMS,
  consultationDurationMinutes,
  formatConsultationPriceLabel,
  formatUsdFromCents,
  resolveConsultationRateCents,
} from "../../../config/pricing";
import { MESSAGING_BLOCKED_COPY } from "../../../lib/messaging-access";
import { INTRO_BRIEF_MAX_CHARS, INTRO_BRIEF_MIN_CHARS } from "../../../lib/intro-request";
import { navigate } from "../../../App";
import { getApiUrl } from "../../../lib/api-config";
import { getBearerToken } from "../../../lib/auth-token";
import { DataState, EmptyState, PageHeader } from "../shell/ui";
import { EngagementReviewModal } from "./EngagementReviewModal";

type Earner = {
  id: string;
  full_name: string;
  current_company?: string | null;
  role_title?: string | null;
  profile_verified?: boolean;
  badge_visible?: boolean;
  consultation_rate_cents?: number | null;
  duration_minutes?: number | null;
  scheduling_url?: string | null;
};

function escrowLabel(status?: string | null, amountCents?: number): string {
  if (!amountCents) return "Consultation";
  if (status === "held_in_escrow") return "Held in escrow";
  if (status === "released") return "Released";
  if (!status || status === "free" || status === "none") return "Paid";
  return status.replace(/_/g, " ");
}

export function SeekerConsultations() {
  const { profile } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [engagements, setEngagements] = useState<Engagement[]>([]);
  const [earners, setEarners] = useState<Earner[]>([]);
  const [selectedEarnerId, setSelectedEarnerId] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"wallet" | "card">("wallet");
  const [walletBalance, setWalletBalance] = useState(0);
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
  const [introRequests, setIntroRequests] = useState<IntroRequest[]>([]);
  const [introGoal, setIntroGoal] = useState("");
  const [introCorridor, setIntroCorridor] = useState("");
  const [introBrief, setIntroBrief] = useState("");
  const [introSaving, setIntroSaving] = useState(false);
  const [introOk, setIntroOk] = useState<string | null>(null);

  const hasPlus = profile?.subscription_status === "plus_subscriber";
  const insiderPrice = insiderChargeCents / 100;

  const selectedEarner = earners.find((e) => e.id === selectedEarnerId);
  const sessionRateCents = resolveConsultationRateCents(selectedEarner?.consultation_rate_cents);
  const sessionDuration = selectedEarner?.duration_minutes || consultationDurationMinutes();
  const sessionPriceLabel = formatConsultationPriceLabel(sessionRateCents);

  const load = useCallback(async () => {
    if (!profile?.uid) return;
    setLoading(true);
    setError(null);
    try {
      const [engs, guides, wallet, billing, legalRows, sessionQuote, intros] = await Promise.all([
        fetchEngagementsByRole(profile.uid, "seeker"),
        fetchEarners(),
        fetchWallet().catch(() => ({ balance: 0 })),
        fetchBillingStatus(),
        fetchLegalPartners().catch(() => []),
        fetchBillingQuote("insider_session").catch(() => null),
        fetchIntroRequests().catch(() => ({ intro_requests: [] as IntroRequest[], open_count: 0 })),
      ]);
      setEngagements(engs);
      setEarners(guides);
      setIntroRequests(intros.intro_requests || []);
      setLawyers(legalRows);
      if (legalRows[0]) setSelectedLawyerId(legalRows[0].id);
      setWalletBalance(wallet.balance || 0);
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
      if (!selectedEarnerId && guides[0]) setSelectedEarnerId(guides[0].id);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to load consultations");
    } finally {
      setLoading(false);
    }
  }, [profile?.uid, selectedEarnerId]);

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile?.uid]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const purchase = params.get("purchase");
    const sessionId = params.get("session_id");
    if (purchase !== "success" || !sessionId) return;

    (async () => {
      try {
        const token = await getBearerToken();
        if (!token) return;
        await fetch(getApiUrl("/api/billing/confirm-session"), {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ sessionId }),
        });
        await load();
      } catch {
        setError("Payment received — refresh if your booking does not appear.");
      }
    })();
  }, [load]);

  const book = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile?.uid || !selectedEarnerId) return;
    setSubmitting(true);
    setError(null);
    try {
      if (paymentMethod === "card") {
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
      }

      const result = await recordEngagement({
        earner_id: selectedEarnerId,
        booking_type: "1-on-1 consultation",
        payment_method: "wallet",
        amount_cents: sessionRateCents,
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
      setError(err instanceof Error ? err.message : MESSAGING_BLOCKED_COPY);
    }
  };

  const submitIntro = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEarnerId) return;
    setIntroSaving(true);
    setError(null);
    setIntroOk(null);
    try {
      await createIntroRequest({
        earner_id: selectedEarnerId,
        goal: introGoal,
        corridor: introCorridor || undefined,
        brief: introBrief,
      });
      setIntroGoal("");
      setIntroBrief("");
      setIntroOk("Intro request sent. Messaging stays locked until the earner accepts.");
      await load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to send intro request");
    } finally {
      setIntroSaving(false);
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
        title="Corridor earners"
        description="Book a paid consultation with a verified guide, or request an intro they can accept or decline. In-app messaging unlocks after a paid booking or an accepted intro — not as a cold DM."
      />

      <section className="mb-8">
        <h2 className="text-xl font-display mb-4">Verified earners</h2>
        <DataState loading={loading} error={error} onRetry={load}>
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
                      {earner.profile_verified && earner.badge_visible ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-teal-700 bg-teal-50 px-2 py-0.5 rounded-full">
                          <ShieldCheck className="w-3 h-3" />
                          Verified
                        </span>
                      ) : null}
                    </div>
                    <p className="text-xs text-gray-500 mt-1">
                      {earner.role_title || "Corridor guide"}
                      {earner.current_company ? ` · ${earner.current_company}` : ""}
                    </p>
                    <p className="text-xs font-semibold text-[var(--hidi-teal)] mt-2">
                      {formatConsultationPriceLabel(earner.consultation_rate_cents)}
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
              </li>
            ))}
          </ul>

          <form
            onSubmit={book}
            className="bg-white border border-[var(--hidi-border)] rounded-2xl p-5 max-w-xl space-y-4"
          >
            <h3 className="text-lg font-display">Book a paid consultation</h3>
            <select
              value={selectedEarnerId}
              onChange={(e) => setSelectedEarnerId(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border border-[var(--hidi-border)] text-sm"
            >
              {earners.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.full_name} — {formatUsdFromCents(resolveConsultationRateCents(e.consultation_rate_cents))}
                </option>
              ))}
            </select>

            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 space-y-3">
              <p className="text-xs text-amber-900">
                {sessionPriceLabel} held in escrow until your earner completes the engagement.
                Consultations are paid — missing rates use the catalog Insider Session price.
              </p>
              <div className="flex flex-wrap gap-3">
                <label className="flex items-center gap-2 text-sm cursor-pointer">
                  <input
                    type="radio"
                    name="pay"
                    checked={paymentMethod === "wallet"}
                    onChange={() => setPaymentMethod("wallet")}
                  />
                  Wallet (${walletBalance.toFixed(2)} available)
                </label>
                <label className="flex items-center gap-2 text-sm cursor-pointer">
                  <input
                    type="radio"
                    name="pay"
                    checked={paymentMethod === "card"}
                    onChange={() => setPaymentMethod("card")}
                  />
                  Card checkout
                </label>
              </div>
              {paymentMethod === "wallet" && walletBalance < sessionRateCents / 100 ? (
                <Link to="/dashboard/wallet" className="text-xs font-semibold text-amber-800 underline">
                  Top up wallet first →
                </Link>
              ) : null}
            </div>

            <button
              type="submit"
              disabled={submitting || (paymentMethod === "wallet" && walletBalance < sessionRateCents / 100)}
              className="px-4 py-2.5 rounded-xl bg-[var(--hidi-teal)] text-white text-sm font-semibold disabled:opacity-50 cursor-pointer"
            >
              {submitting
                ? "Booking…"
                : `Book a paid consultation (${formatUsdFromCents(sessionRateCents)} · ${sessionDuration} min)`}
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

          <form
            onSubmit={submitIntro}
            className="bg-white border border-[var(--hidi-border)] rounded-2xl p-5 max-w-xl space-y-4 mt-4"
          >
            <h3 className="text-lg font-display">Request intro</h3>
            <p className="text-xs text-gray-500">
              This is not a chat. Send a short brief — the earner accepts or declines. Messaging
              unlocks only after they accept (or after you book a paid consultation).
            </p>
            <p className="text-xs font-semibold text-[var(--hidi-slate)]">
              To: {selectedEarner?.full_name || "Select an earner above"}
            </p>
            <input
              value={introGoal}
              onChange={(e) => setIntroGoal(e.target.value)}
              placeholder="Goal (e.g. UK Skilled Worker sponsorship timing)"
              maxLength={200}
              className="w-full px-4 py-2.5 rounded-xl border border-[var(--hidi-border)] text-sm"
            />
            <input
              value={introCorridor}
              onChange={(e) => setIntroCorridor(e.target.value)}
              placeholder="Corridor (e.g. NG → UK)"
              className="w-full px-4 py-2.5 rounded-xl border border-[var(--hidi-border)] text-sm"
            />
            <textarea
              value={introBrief}
              onChange={(e) => setIntroBrief(e.target.value)}
              placeholder="2–3 sentences: who you are, the role/corridor, and what you need from this earner."
              rows={4}
              maxLength={INTRO_BRIEF_MAX_CHARS}
              className="w-full px-4 py-2.5 rounded-xl border border-[var(--hidi-border)] text-sm resize-y"
            />
            <p className="text-[11px] text-gray-400">
              {introBrief.trim().length}/{INTRO_BRIEF_MAX_CHARS} · at least {INTRO_BRIEF_MIN_CHARS}{" "}
              characters
            </p>
            {introOk ? <p className="text-sm text-[var(--hidi-teal)]">{introOk}</p> : null}
            <button
              type="submit"
              disabled={introSaving || !selectedEarnerId}
              className="px-4 py-2.5 rounded-xl border border-[var(--hidi-border)] bg-white text-[var(--hidi-slate)] text-sm font-semibold disabled:opacity-50 cursor-pointer"
            >
              {introSaving ? "Sending…" : "Request intro"}
            </button>
          </form>
        </DataState>
      </section>

      <section className="mb-8">
        <h2 className="text-xl font-display mb-4">Your intro requests</h2>
        {introRequests.length === 0 ? (
          <EmptyState
            title="No intro requests yet"
            description="Requesting an intro is not a DM. Earners accept or decline so you get a real response instead of spam."
          />
        ) : (
          <ul className="space-y-3 mb-2">
            {introRequests.map((req) => (
              <li
                key={req.id}
                className="bg-white border border-[var(--hidi-border)] rounded-2xl p-5 flex flex-wrap items-start justify-between gap-4"
              >
                <div>
                  <p className="text-sm font-semibold">{req.earner_name || "Corridor earner"}</p>
                  <p className="text-xs text-gray-500 mt-1">{req.goal}</p>
                  <p className="text-xs text-gray-600 mt-2 whitespace-pre-wrap">{req.brief}</p>
                  <span className="inline-block mt-2 text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-gray-100 text-gray-700">
                    {req.status}
                  </span>
                </div>
                {req.status === "accepted" ? (
                  <button
                    type="button"
                    onClick={() => messageEarner(req.earner_id)}
                    className="px-3 py-2 rounded-xl bg-[var(--hidi-slate)] text-white text-xs font-semibold cursor-pointer"
                  >
                    Open chat
                  </button>
                ) : (
                  <p className="text-xs text-gray-500 max-w-xs">{MESSAGING_BLOCKED_COPY}</p>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mb-8">
        <h2 className="text-xl font-display mb-4">Your consultations</h2>
        {engagements.length === 0 ? (
          <EmptyState
            title="No consultations yet"
            description="Book a paid consultation above. Chat unlocks after payment — earners are not open to cold DMs."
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
                  <span className="inline-block mt-2 text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-gray-100 text-gray-700">
                    {escrowLabel(eng.escrow_status, eng.escrow_amount_cents)}
                  </span>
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
