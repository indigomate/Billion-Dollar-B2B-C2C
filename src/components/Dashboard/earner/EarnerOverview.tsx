import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, Circle, Clock } from "lucide-react";
import {
  fetchEarningsSummary,
  fetchEarnerPerformance,
  fetchEarnerRoutes,
  fetchMyBlueprints,
  fetchEngagementsByRole,
  fetchEarnerBuyers,
  fetchVerification,
  type EarnerPerformance,
  type EarnerRouteDemand,
  type IntakeBlueprint,
} from "../../../lib/db-service";
import { earnerProfileRoute, hasRoute } from "../../../lib/route";
import { RoutesServedCard } from "./RoutesServedCard";
import { useAuth } from "../../../hooks/useAuth";
import { DataState, PageHeader, StatCard } from "../shell/ui";
import { EARNER_PAYOUT } from "../../../config/pricing";
import { BlueprintPerformancePanel } from "./BlueprintPerformancePanel";

type StepState = "done" | "waiting" | "todo";

function ApprovalStep({ state, title, detail, to, cta }: { state: StepState; title: string; detail: string; to?: string; cta?: string }) {
  const Icon = state === "done" ? CheckCircle2 : state === "waiting" ? Clock : Circle;
  const color = state === "done" ? "text-emerald-600" : state === "waiting" ? "text-amber-600" : "text-gray-300";
  return (
    <li className="flex gap-3 py-3">
      <Icon className={`w-5 h-5 shrink-0 mt-0.5 ${color}`} />
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-[var(--hidi-slate)]">{title}</p>
        <p className="text-xs text-gray-600 mt-0.5 leading-relaxed">{detail}</p>
      </div>
      {to && cta && state !== "done" ? (
        <Link to={to} className="self-center shrink-0 text-xs font-semibold px-3 py-2 rounded-lg bg-[var(--hidi-slate)] text-white">
          {cta}
        </Link>
      ) : null}
    </li>
  );
}

/**
 * Earners cannot sell until a human at HIDI confirms them. This card shows
 * exactly where they are in that gate instead of leaving them to guess.
 */
function ApprovalChecklist({
  blueprints,
  verificationStatus,
  verified,
  connectReady,
  hasProfileRoute,
}: {
  blueprints: IntakeBlueprint[];
  verificationStatus: string | null;
  verified: boolean;
  connectReady: boolean;
  hasProfileRoute: boolean;
}) {
  const live = blueprints.filter((b) => b.blueprint_status === "active").length;
  const pending = blueprints.filter((b) => b.blueprint_status === "pending").length;
  const rejected = blueprints.filter((b) => b.blueprint_status === "rejected").length;
  const anySubmitted = blueprints.some((b) => b.blueprint_status !== "archived");

  const blueprintState: StepState = anySubmitted ? "done" : "todo";
  const confirmState: StepState = live > 0 ? "done" : pending > 0 ? "waiting" : "todo";
  const profileState: StepState = verified || verificationStatus === "approved" ? "done" : verificationStatus === "pending" ? "waiting" : "todo";
  const payoutState: StepState = connectReady ? "done" : "todo";
  const routeState: StepState = hasProfileRoute ? "done" : "todo";

  if (live > 0 && profileState === "done" && rejected === 0 && payoutState === "done" && routeState === "done") return null;

  return (
    <section className="mb-8 bg-white border border-[var(--hidi-border)] rounded-2xl p-5">
      <div className="flex flex-wrap items-start justify-between gap-2 mb-2">
        <div>
          <h2 className="text-lg font-display text-[var(--hidi-slate)]">Get confirmed to sell</h2>
          <p className="text-sm text-gray-600 mt-1 leading-relaxed max-w-xl">
            Seekers only see blueprints from earners HIDI has manually confirmed. Complete these and we'll review.
          </p>
        </div>
      </div>
      <ul className="divide-y divide-gray-100">
        <ApprovalStep
          state={routeState}
          title="Set the route you guide on"
          detail="Home country → where you landed · your track. Seekers only see earners on their own route, so without this you are invisible."
          to="/dashboard/settings"
          cta="Set route"
        />
        <ApprovalStep
          state={blueprintState}
          title="Submit a complete blueprint"
          detail="Role, employer, visa route, salary band, timeline, what's inside, the document, and private proof of placement."
          to="/dashboard/blueprints"
          cta="Submit"
        />
        <ApprovalStep
          state={profileState}
          title="Add your earner credentials"
          detail="LinkedIn, CV, and a short bio speed up the review and unlock the HIDI Vetted badge on your listings."
          to="/dashboard/verification"
          cta={profileState === "waiting" ? "View" : "Add"}
        />
        <ApprovalStep
          state={confirmState}
          title="Manual confirmation by HIDI"
          detail={
            rejected > 0
              ? `${rejected} blueprint${rejected === 1 ? "" : "s"} need${rejected === 1 ? "s" : ""} changes — read the reviewer notes and resubmit.`
              : pending > 0
                ? `${pending} blueprint${pending === 1 ? "" : "s"} in the review queue. We'll notify you here.`
                : "Once you submit, our team checks the placement and the document before anything goes live."
          }
          to={rejected > 0 ? "/dashboard/blueprints" : undefined}
          cta={rejected > 0 ? "Fix" : undefined}
        />
        <ApprovalStep
          state={payoutState}
          title="Connect Stripe to get paid"
          detail="Earnings release from escrow after the hold-back. Link a Stripe Express account once and payouts transfer automatically."
          to="/dashboard/payouts"
          cta="Connect"
        />
      </ul>
    </section>
  );
}

export function EarnerOverview() {
  const { profile } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [summary, setSummary] = useState({
    gross_cents: 0,
    held_cents: 0,
    available_cents: 0,
    platform_fee_cents: 0,
    sales_count: 0,
  });
  const [blueprints, setBlueprints] = useState<IntakeBlueprint[]>([]);
  const [queueCount, setQueueCount] = useState(0);
  const [buyerCount, setBuyerCount] = useState(0);
  const [verificationStatus, setVerificationStatus] = useState<string | null>(null);
  const [verified, setVerified] = useState(false);
  const [performance, setPerformance] = useState<EarnerPerformance | null>(null);
  const [routes, setRoutes] = useState<EarnerRouteDemand[]>([]);
  const hasProfileRoute = hasRoute(earnerProfileRoute(profile?.onboardingData));

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [earn, bps, queue, buyers, verification, perf, routeRows] = await Promise.all([
        fetchEarningsSummary(),
        fetchMyBlueprints(),
        profile?.uid ? fetchEngagementsByRole(profile.uid, "earner") : Promise.resolve([]),
        fetchEarnerBuyers().catch(() => ({ buyers: [] as { seeker_id: string }[], pipeline_stages: [] })),
        fetchVerification().catch(() => ({ submission: null, profile_verified: false, badge_visible: false })),
        fetchEarnerPerformance().catch(() => null),
        fetchEarnerRoutes().catch(() => []),
      ]);
      setRoutes(routeRows);
      setSummary(earn);
      setBlueprints(bps);
      setQueueCount(queue.length);
      setBuyerCount(buyers.buyers.length);
      setVerificationStatus(verification.submission?.status ?? null);
      setVerified(Boolean(verification.profile_verified || verification.badge_visible));
      setPerformance(perf);
    } catch (e: any) {
      setError(e?.message || "Failed to load earnings");
    } finally {
      setLoading(false);
    }
  }, [profile?.uid]);

  useEffect(() => {
    load();
  }, [load]);

  const liveCount = blueprints.filter((b) => b.blueprint_status === "active").length;
  const bpCount = blueprints.filter((b) => b.blueprint_status !== "archived").length;

  return (
    <div>
      <PageHeader
        title="Earnings overview"
        description="Volume-tiered share of charged amount, after hold-back."
        actions={
          <Link
            to="/dashboard/payouts"
            className="px-4 py-2.5 rounded-xl bg-[var(--hidi-teal)] text-white text-sm font-semibold"
          >
            Request payout
          </Link>
        }
      />

      <DataState loading={loading} error={error} onRetry={load}>
        <ApprovalChecklist
          blueprints={blueprints}
          verificationStatus={verificationStatus}
          verified={verified}
          connectReady={Boolean(profile?.stripe_connect_ready)}
          hasProfileRoute={hasProfileRoute}
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <StatCard label="Gross sales" value={`$${(summary.gross_cents / 100).toFixed(2)}`} />
          <StatCard label="In escrow" value={`$${(summary.held_cents / 100).toFixed(2)}`} />
          <StatCard
            label="Available"
            value={`$${(summary.available_cents / 100).toFixed(2)}`}
            hint="Released minus payouts"
          />
          <StatCard
            label="Platform fees"
            value={`$${(summary.platform_fee_cents / 100).toFixed(2)}`}
            hint={`Volume-tiered · earners keep ${EARNER_PAYOUT.tier1Bps / 100}–${EARNER_PAYOUT.tier3Bps / 100}%`}
          />
        </div>

        <RoutesServedCard routes={routes} hasProfileRoute={hasProfileRoute} />

        {performance ? <BlueprintPerformancePanel data={performance} /> : null}

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          <StatCard label="Sales" value={String(summary.sales_count)} />
          <StatCard label="Blueprints" value={String(bpCount)} hint={`${liveCount} live`} />
          <StatCard label="Buyers to guide" value={String(buyerCount)} hint="Blueprint purchasers" />
          <StatCard label="Queue" value={String(queueCount)} hint="Active seeker engagements" />
        </div>
      </DataState>
    </div>
  );
}
