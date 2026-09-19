import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Bookmark, BookOpen, Briefcase, Compass, FileText, Users } from "lucide-react";
import { useAuth } from "../../../hooks/useAuth";
import {
  Engagement,
  PIPELINE_STAGES,
  fetchBlueprintMatches,
  fetchEngagementsByRole,
  fetchSpendingSummary,
  fetchWallet,
} from "../../../lib/db-service";
import { fetchLiveJobs, type LiveJob } from "../../../lib/account";
import { fetchMasterCv } from "../../../lib/cv/api";
import { healthBandLabel } from "../../../lib/cv/health";
import type { MasterCv } from "../../../lib/cv/types";
import {
  asPipelineStage,
  firstName,
  pipelineStageShortLabel,
  readCorridorFromOnboarding,
} from "../../../lib/corridor-profile";
import { RouteMatchChip } from "../shared/RouteScope";
import type { RouteMatchLevel } from "../../../lib/route";
import { computeSeekerNextStep } from "../../../lib/seeker-next-step";
import { SEEKER_PLANS, formatMonthlyPrice } from "../../../config/pricing";
import { resolveSeekerPlan } from "../../../lib/subscription-plan";
import { CountryFlag } from "../../ui/CountryFlag";
import { DataState, EmptyState } from "../shell/ui";
import { CORRIDOR_GUIDES } from "../../../data/corridor-education";
import { matchCorridorGuide } from "../../../lib/corridor-education";

export function SeekerOverview() {
  const { profile } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [summary, setSummary] = useState({
    total_spent_cents: 0,
    wallet_balance_cents: 0,
    in_escrow_cents: 0,
    unlocked_count: 0,
    consultation_count: 0,
    active_pipeline_count: 0,
    saved_count: 0,
  });
  const [matches, setMatches] = useState<
    {
      blueprint_id: string;
      title: string;
      role_title?: string | null;
      company_name?: string | null;
      destination_country?: string;
      match_score: number;
      reasons?: string[];
      route_match?: RouteMatchLevel;
    }[]
  >([]);
  const [engagements, setEngagements] = useState<Engagement[]>([]);
  const [jobs, setJobs] = useState<LiveJob[]>([]);
  const [masterCv, setMasterCv] = useState<MasterCv | null>(null);
  const [spendableTokens, setSpendableTokens] = useState<number | null>(null);

  const corridor = readCorridorFromOnboarding(profile?.onboardingData);
  const unlocked = profile?.unlocked_blueprints || [];
  const planId = resolveSeekerPlan(profile);
  const plan = SEEKER_PLANS[planId];
  const corridorGuide = matchCorridorGuide(CORRIDOR_GUIDES, {
    origin: corridor.origin,
    destination: corridor.destination,
    visaRoute: corridor.visaRoute,
    track: corridor.trackId,
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [spending, matchRes, engs, jobRes, cvRes, wallet] = await Promise.all([
        fetchSpendingSummary(),
        fetchBlueprintMatches(4),
        profile?.uid ? fetchEngagementsByRole(profile.uid, "seeker") : Promise.resolve([]),
        fetchLiveJobs({
          location: corridor.destination || undefined,
          limit: 6,
        }).catch(() => ({ jobs: [] as LiveJob[] })),
        fetchMasterCv().catch(() => ({ master: null as MasterCv | null, versionsCount: 0 })),
        fetchWallet().catch(() => null),
      ]);
      setSummary(spending);
      setMatches(matchRes.matches || []);
      setEngagements(engs);
      setJobs(jobRes.jobs || []);
      setMasterCv(cvRes.master);
      setSpendableTokens(wallet ? Number(wallet.spendable ?? wallet.remaining_included ?? 0) : null);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to load your corridor");
    } finally {
      setLoading(false);
    }
  }, [profile?.uid, corridor.origin, corridor.destination, corridor.track]);

  useEffect(() => {
    load();
  }, [load]);

  const latestEngagement = engagements[0];
  const stage = asPipelineStage(latestEngagement?.pipeline_stage);
  const nextStep = useMemo(
    () =>
      computeSeekerNextStep({
        corridor,
        unlockedCount: summary.unlocked_count || unlocked.length,
        consultationCount: summary.consultation_count || engagements.length,
        pipelineStage: latestEngagement?.pipeline_stage || null,
        savedCount: summary.saved_count,
        jobCount: jobs.length,
        workspaceBlueprintId: unlocked[0] || latestEngagement?.blueprint_id || matches[0]?.blueprint_id,
        spendableTokens,
        planId,
      }),
    [
      corridor,
      summary.unlocked_count,
      summary.consultation_count,
      summary.saved_count,
      unlocked,
      engagements.length,
      latestEngagement,
      jobs.length,
      matches,
      spendableTokens,
      planId,
    ]
  );

  return (
    <div>
      <DataState loading={loading} error={error} onRetry={load}>
        <section className="rounded-[1.75rem] bg-gradient-to-br from-[var(--hidi-slate)] via-[#163845] to-[var(--hidi-teal)] text-white p-6 sm:p-8 mb-6 overflow-hidden relative">
          <div className="absolute -top-16 -right-10 w-56 h-56 rounded-full bg-white/5 pointer-events-none" />
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-emerald-200/90 mb-2">
            {corridor.hasCorridor ? "Your corridor" : "Welcome to HIDI"}
          </p>
          <h1 className="text-2xl sm:text-4xl font-display tracking-tight leading-tight">
            {corridor.hasCorridor ? (
              <span className="inline-flex flex-wrap items-center gap-2">
                Hi {firstName(profile?.fullName)} —
                <CountryFlag isoOrName={corridor.origin} size="md" />
                {corridor.origin}
                <ArrowRight className="w-5 h-5 text-emerald-300" />
                <CountryFlag isoOrName={corridor.destination} size="md" />
                {corridor.destination}
              </span>
            ) : (
              <>Hi {firstName(profile?.fullName)}. Let’s set your path.</>
            )}
          </h1>
          <p className="mt-2 text-sm text-white/75 max-w-2xl leading-relaxed">
            {corridor.visaRoute
              ? `${corridor.visaRoute}${corridor.track ? ` · ${corridor.track}` : ""}. Jobs, blueprints, and mentors all sit on this one route — not a pile of disconnected menus.`
              : "HIDI is built around one corridor at a time: find the job, copy a hire, talk to a mentor."}
          </p>

          <div className="mt-6 rounded-2xl bg-black/20 border border-white/10 p-5">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-emerald-300 mb-1.5">
              Do this next
            </p>
            <h2 className="text-lg sm:text-xl font-display">{nextStep.title}</h2>
            <p className="mt-1.5 text-sm text-white/75 max-w-xl leading-relaxed">{nextStep.body}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Link
                to={nextStep.to}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-400 text-[var(--hidi-slate)] text-sm font-bold hover:bg-emerald-300"
              >
                {nextStep.cta}
                <ArrowRight className="w-4 h-4" />
              </Link>
              {nextStep.secondaryCta && nextStep.secondaryTo ? (
                <Link
                  to={nextStep.secondaryTo}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-white/20 text-white text-sm font-semibold hover:bg-white/10"
                >
                  {nextStep.secondaryCta}
                </Link>
              ) : null}
            </div>
          </div>
        </section>

        <ol className="flex gap-2 overflow-x-auto pb-2 mb-6 -mx-1 px-1">
          {PIPELINE_STAGES.map((item, idx) => {
            const currentIdx = PIPELINE_STAGES.indexOf(stage);
            const done = idx < currentIdx;
            const current = item === stage;
            return (
              <li
                key={item}
                className={`shrink-0 min-w-[5.5rem] rounded-2xl border px-3 py-2.5 ${
                  current
                    ? "bg-[var(--hidi-slate)] text-white border-[var(--hidi-slate)]"
                    : done
                      ? "bg-emerald-50 border-emerald-100 text-emerald-900"
                      : "bg-white border-[var(--hidi-border)] text-gray-500"
                }`}
              >
                <p className="text-[10px] font-mono font-bold opacity-70">{String(idx + 1).padStart(2, "0")}</p>
                <p className="text-xs font-semibold mt-0.5">{pipelineStageShortLabel(item)}</p>
              </li>
            );
          })}
        </ol>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <LaneCard
            to="/dashboard/cv"
            icon={FileText}
            label="CV"
            value={masterCv?.health ? `${masterCv.health.score}` : masterCv ? "v" + masterCv.version : "—"}
            hint={
              masterCv?.health
                ? `${healthBandLabel(masterCv.health.band)} · ${masterCv.health.priorities[0]?.label || "every check passes"}`
                : masterCv
                  ? "Save once to get your health score"
                  : "Upload your CV — job matches and tailored versions build on it"
            }
          />
          <LaneCard
            to="/dashboard/opportunities"
            icon={Briefcase}
            label="Jobs"
            value={jobs.length ? String(jobs.length) : "—"}
            hint={
              jobs[0]
                ? `${jobs[0].title} at ${jobs[0].company}`
                : "Live sponsor-style roles for this corridor"
            }
          />
          <LaneCard
            to="/dashboard/marketplace"
            icon={Compass}
            label="Blueprints"
            value={String(summary.unlocked_count || unlocked.length)}
            hint={
              matches[0]
                ? `${matches[0].title || matches[0].role_title} · ${Math.round(matches[0].match_score)}% match`
                : "CV packets from people who already got hired"
            }
          />
          <LaneCard
            to="/dashboard/consultations"
            icon={Users}
            label="Mentors"
            value={String(summary.consultation_count || engagements.length)}
            hint={
              latestEngagement
                ? `${latestEngagement.earner_name || "Corridor earner"} · ${pipelineStageShortLabel(stage)}`
                : "45-minute calls, held in escrow until they show up"
            }
          />
        </div>

        {corridorGuide ? (
          <section className="mb-6 rounded-2xl border border-emerald-100 bg-emerald-50/70 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-emerald-800 inline-flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5" />
                Corridor brief
              </p>
              <p className="text-sm font-semibold text-[var(--hidi-slate)] mt-1">{corridorGuide.h1}</p>
              <p className="text-xs text-gray-600 mt-1 leading-relaxed max-w-xl">{corridorGuide.modules[0]?.teaser}</p>
            </div>
            <Link
              to="/dashboard/learn?from=home"
              className="shrink-0 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--hidi-slate)] text-white text-sm font-semibold"
            >
              Open Learn
              <ArrowRight className="w-4 h-4" />
            </Link>
          </section>
        ) : null}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
          <section className="bg-white border border-[var(--hidi-border)] rounded-2xl p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-display">Jobs in this corridor</h2>
              <Link to="/dashboard/opportunities" className="text-xs font-semibold text-[var(--hidi-teal)]">
                All jobs
              </Link>
            </div>
            {jobs.length === 0 ? (
              <EmptyState
                title="No live jobs yet"
                description="HIDI shows this industry’s on-site jobs in your destination, plus remote jobs that do not require you to already live there. Search the board to pull live Arbeitnow and Remotive listings."
                action={
                  <Link
                    to="/dashboard/marketplace"
                    className="px-4 py-2 rounded-lg bg-[var(--hidi-slate)] text-white text-sm font-semibold"
                  >
                    Browse blueprints
                  </Link>
                }
              />
            ) : (
              <ul className="space-y-3">
                {jobs.slice(0, 4).map((job) => (
                  <li key={job.id} className="flex items-start justify-between gap-3 py-2 border-b border-gray-100 last:border-0">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[var(--hidi-slate)] truncate">{job.title}</p>
                      <p className="text-xs text-gray-500 mt-0.5 truncate">
                        {job.company} · {job.location}
                        {job.remote ? " · Remote" : ""}
                      </p>
                    </div>
                    {typeof job.matchScore === "number" ? (
                      <span className="text-xs font-bold tabular-nums text-[var(--hidi-teal)] shrink-0">
                        {Math.round(job.matchScore)}%
                      </span>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="bg-white border border-[var(--hidi-border)] rounded-2xl p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-display">Blueprints on your route</h2>
              <Link to="/dashboard/marketplace" className="text-xs font-semibold text-[var(--hidi-teal)]">
                Marketplace
              </Link>
            </div>
            {matches.length === 0 ? (
              <EmptyState
                title={corridor.hasCorridor ? `Nothing on ${corridor.origin} → ${corridor.destination} yet` : "Set your route to see matches"}
                description={
                  corridor.hasCorridor
                    ? "We only show earners who made your exact move. You'll get a notification the moment one is approved on your route."
                    : "Pick origin → destination · track in Settings and matches, mentors and jobs all narrow to that one route."
                }
              />
            ) : (
              <ul className="space-y-3">
                {matches.map((b) => {
                  const owned = unlocked.includes(b.blueprint_id);
                  return (
                    <li
                      key={b.blueprint_id}
                      className="flex items-start justify-between gap-3 py-2 border-b border-gray-100 last:border-0"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[var(--hidi-slate)]">
                          {b.title || b.role_title}
                        </p>
                        <p className="text-xs text-gray-500 mt-0.5">
                          {b.company_name || "Company confidential"} · {b.destination_country}
                        </p>
                        <div className="mt-1">
                          <RouteMatchChip level={b.route_match} />
                        </div>
                        {owned ? (
                          <Link
                            to={`/dashboard/library/${b.blueprint_id}/overview`}
                            className="inline-block mt-1 text-xs font-semibold text-[var(--hidi-teal)]"
                          >
                            Open workspace →
                          </Link>
                        ) : null}
                      </div>
                      <span className="text-xs font-bold tabular-nums text-[var(--hidi-slate)] shrink-0">
                        {Math.round(b.match_score)}%
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>

        <div className="rounded-2xl border border-[var(--hidi-border)] bg-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-gray-400">Plan & tokens</p>
            <p className="text-sm font-semibold text-[var(--hidi-slate)] mt-1">
              {plan.name}
              {plan.priceCents === 0 ? " · $0" : ` · ${formatMonthlyPrice(plan.priceCents)}`}
              {" · "}
              {plan.includedTokens.toLocaleString()} tokens / month
            </p>
            <p className="text-xs text-gray-500 mt-1 max-w-lg">
              {planId === "free"
                ? `Free includes one working job loop each month. Starter is ${formatMonthlyPrice(SEEKER_PLANS.starter.priceCents)} for a focused hunt; Pro adds 3 blueprint unlocks.`
                : `${plan.includedTokens.toLocaleString()} tokens and ${plan.includedBlueprintUnlocks} blueprint unlocks this period. Manage them in Plan & tokens.`}
            </p>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <Link
              to="/dashboard/wallet"
              className="px-4 py-2.5 rounded-xl bg-[var(--hidi-slate)] text-white text-sm font-semibold"
            >
              {planId === "free" ? "See plans" : "Manage plan"}
            </Link>
            <Link
              to="/dashboard/library"
              className="px-4 py-2.5 rounded-xl border border-[var(--hidi-border)] text-sm font-semibold text-gray-700 inline-flex items-center gap-1.5"
            >
              <Bookmark className="w-4 h-4" />
              Workspace
            </Link>
          </div>
        </div>
      </DataState>
    </div>
  );
}

function LaneCard({
  to,
  icon: Icon,
  label,
  value,
  hint,
}: {
  to: string;
  icon: typeof Briefcase;
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <Link
      to={to}
      className="group bg-white border border-[var(--hidi-border)] rounded-2xl p-5 hover:border-[var(--hidi-teal)]/50 hover:shadow-sm transition-all"
    >
      <div className="flex items-center justify-between mb-3">
        <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-gray-500">
          <Icon className="w-4 h-4 text-[var(--hidi-teal)]" />
          {label}
        </span>
        <ArrowRight className="w-4 h-4 text-gray-300 group-hover:text-[var(--hidi-teal)]" />
      </div>
      <p className="text-3xl font-display text-[var(--hidi-slate)] tabular-nums">{value}</p>
      <p className="mt-1.5 text-xs text-gray-500 leading-relaxed line-clamp-2">{hint}</p>
    </Link>
  );
}
