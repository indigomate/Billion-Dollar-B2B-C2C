import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Loader2, SlidersHorizontal } from "lucide-react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../../../hooks/useAuth";
import { fetchLiveJob, fetchLiveJobs, TokenPaywallError, type LiveJob } from "../../../lib/account";
import { fetchWallet } from "../../../lib/db-service";
import {
  contextFromPaywallError,
  goToUpgrade,
  paidToolNeed,
  shouldExportPaidTool,
  type PaywallActionId,
} from "../../../lib/paywall";
import { resolveSeekerPlan } from "../../../lib/subscription-plan";
import {
  fetchSavedReport,
  generateDeepReport,
  requestApplicationPackage,
  saveLiveJob,
} from "../../../lib/placement/api";
import { usableApplyUrl } from "../../../lib/placement/apply-url";
import type { SavedJobReport } from "../../../lib/placement/types";
import { readCorridorFromOnboarding } from "../../../lib/corridor-profile";
import { sortJobsByMatch } from "../../../lib/job-feed";
import pricingTokens from "../../../pricing_tokens.json";
import { TokenPlanStrip } from "./TokenPlanStrip";
import { ApplicationsList } from "./jobs/ApplicationsList";
import { ApplyCockpit } from "./jobs/ApplyCockpit";
import { CvBuilderPanel } from "./jobs/CvBuilderPanel";
import { DeepReportView } from "./jobs/DeepReportView";
import { JobCard } from "./jobs/JobCard";
import { PlacementDrawer } from "./jobs/PlacementDrawer";

type JobsTab = "listings" | "applications";
type PanelKind = "report" | "cv" | "apply" | "package";
type Panel = { kind: PanelKind; job: LiveJob };

function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);
  return debounced;
}

export function SeekerOpportunities() {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const corridor = readCorridorFromOnboarding(profile?.onboardingData);
  const [tab, setTab] = useState<JobsTab>("listings");
  const [jobs, setJobs] = useState<LiveJob[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [qInput, setQInput] = useState("");
  const [locationInput, setLocationInput] = useState("");
  const [locationTouched, setLocationTouched] = useState(false);
  const [tag, setTag] = useState("");
  const [remoteOnly, setRemoteOnly] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [packageLetter, setPackageLetter] = useState<string | null>(null);
  const [unlimitedTokens, setUnlimitedTokens] = useState(false);
  const [spendable, setSpendable] = useState<number | null>(null);
  const [panel, setPanel] = useState<Panel | null>(null);
  const planId = resolveSeekerPlan(profile);
  const lockPaidTools = planId === "free" && !unlimitedTokens;
  const [searchParams, setSearchParams] = useSearchParams();

  const [fromDigest, setFromDigest] = useState(false);
  const [fromPaid, setFromPaid] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void fetchWallet()
      .then((wallet) => {
        if (cancelled) return;
        setUnlimitedTokens(Boolean(wallet.unlimited_tokens));
        setSpendable(Number(wallet.spendable ?? wallet.remaining_included ?? 0));
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [planId]);

  // Deep link from corridor emails / CV studio: /dashboard/opportunities?job=<id>&panel=report
  useEffect(() => {
    const jobId = searchParams.get("job");
    const from = searchParams.get("from");
    if (from === "digest") setFromDigest(true);
    if (searchParams.get("purchase") === "success") setFromPaid(true);
    if (!jobId && from !== "digest" && searchParams.get("purchase") !== "success") return;
    const kind = searchParams.get("panel");
    const panelKind: PanelKind | null =
      kind === "cv" || kind === "apply" || kind === "package" || kind === "report" ? kind : null;
    let cancelled = false;
    const strip = () => {
      if (cancelled) return;
      const next = new URLSearchParams(searchParams);
      next.delete("job");
      next.delete("panel");
      next.delete("from");
      next.delete("purchase");
      setSearchParams(next, { replace: true });
    };
    if (!jobId) {
      strip();
      return () => {
        cancelled = true;
      };
    }
    void fetchLiveJob(jobId)
      .then((job) => {
        if (cancelled || !job) return;
        setJobs((prev) => (prev.some((j) => j.id === job.id) ? prev : [job, ...prev]));
        if (panelKind) setPanel({ kind: panelKind, job });
      })
      .catch(() => undefined)
      .finally(strip);
    return () => {
      cancelled = true;
    };
  }, [searchParams.get("job"), searchParams.get("from")]);
  const [savedReport, setSavedReport] = useState<SavedJobReport | null>(null);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportError, setReportError] = useState<string | null>(null);

  useEffect(() => {
    if (!locationTouched && corridor.destination) {
      setLocationInput(corridor.destination);
    }
  }, [corridor.destination, locationTouched]);

  const q = useDebouncedValue(qInput, 300);
  const locationQuery = useDebouncedValue(locationInput, 300);

  const loadJobs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchLiveJobs({
        q,
        location: locationQuery,
        tag,
        limit: 36,
        remote: remoteOnly ? "true" : undefined,
      });
      setJobs(sortJobsByMatch(data.jobs));
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to load jobs");
    } finally {
      setLoading(false);
    }
  }, [q, locationQuery, tag, remoteOnly]);

  useEffect(() => {
    void loadJobs();
  }, [loadJobs]);

  const tagOptions = useMemo(() => {
    const set = new Set<string>();
    for (const job of jobs) {
      for (const t of job.tags || []) set.add(t);
    }
    return Array.from(set).slice(0, 12);
  }, [jobs]);

  const rankedJobs = useMemo(() => sortJobsByMatch(jobs), [jobs]);

  const patchJob = (jobId: string, patch: Partial<LiveJob>) => {
    setJobs((prev) => prev.map((job) => (job.id === jobId ? { ...job, ...patch } : job)));
  };

  const exportToUpgrade = useCallback(
    (action: PaywallActionId, job: LiveJob, extra?: { need?: number; have?: number; reason?: "tokens" | "plan" }) => {
      setPanel(null);
      goToUpgrade(navigate, {
        action,
        jobId: job.id,
        jobTitle: job.title,
        need:
          extra?.need ??
          paidToolNeed({ action, hasReport: Boolean(job.hasReport), hasCv: Boolean(job.hasCv) }),
        have: extra?.have ?? spendable ?? 0,
        reason:
          extra?.reason ??
          (lockPaidTools && (action === "job_apply" || action === "application_package") ? "plan" : "tokens"),
      });
    },
    [lockPaidTools, navigate, spendable]
  );

  const exportPaywall = useCallback(
    (err: TokenPaywallError, job: LiveJob, fallbackAction: PaywallActionId) => {
      goToUpgrade(navigate, contextFromPaywallError(err, job, fallbackAction));
      setPanel(null);
    },
    [navigate]
  );

  const toolBlocked = (action: PaywallActionId, job: LiveJob) =>
    shouldExportPaidTool({
      action,
      planId,
      spendable,
      unlimited: unlimitedTokens,
      hasReport: Boolean(job.hasReport),
      hasCv: Boolean(job.hasCv),
      alreadyTracked: Boolean(job.applicationStatus && job.applicationStatus !== "saved"),
    });

  const loadOrGenerateReport = useCallback(async (job: LiveJob, forceGenerate: boolean) => {
    setReportLoading(true);
    setReportError(null);
    setActionLoading(`insights-${job.id}`);
    try {
      if (!forceGenerate) {
        const existing = await fetchSavedReport(job.id);
        if (existing) {
          setSavedReport(existing);
          patchJob(job.id, { hasReport: true });
          return;
        }
      }
      const created = await generateDeepReport(job.id);
      setSavedReport(created);
      patchJob(job.id, { hasReport: true });
    } catch (e: unknown) {
      if (e instanceof TokenPaywallError) {
        exportPaywall(e, job, "job_deep_match");
      } else {
        setReportError(e instanceof Error ? e.message : "Could not load report");
      }
    } finally {
      setReportLoading(false);
      setActionLoading(null);
    }
  }, [exportPaywall]);

  useEffect(() => {
    if (!panel || panel.kind !== "report") {
      setSavedReport(null);
      setReportError(null);
      return;
    }
    void loadOrGenerateReport(panel.job, false);
  }, [panel, loadOrGenerateReport]);

  const openListing = (job: LiveJob) => {
    const url = usableApplyUrl(job.url);
    if (url) window.open(url, "_blank", "noopener,noreferrer");
  };

  const onSave = async (job: LiveJob) => {
    setActionLoading(`save-${job.id}`);
    try {
      const result = await saveLiveJob(job.id);
      patchJob(job.id, { applicationStatus: result.application.status });
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Could not save this job");
    } finally {
      setActionLoading(null);
    }
  };

  const onPackage = async (job: LiveJob) => {
    if (toolBlocked("application_package", job)) {
      exportToUpgrade("application_package", job);
      return;
    }
    setActionLoading(`package-${job.id}`);
    setPackageLetter(null);
    try {
      const result = await requestApplicationPackage(job.id);
      setPackageLetter(result.coverLetter);
      patchJob(job.id, {
        hasCv: true,
        applicationStatus: job.applicationStatus || "saved",
      });
      setPanel({ kind: "package", job });
    } catch (e: unknown) {
      if (e instanceof TokenPaywallError) {
        exportPaywall(e, job, "application_package");
      } else {
        setError(e instanceof Error ? e.message : "Application package failed");
      }
    } finally {
      setActionLoading(null);
    }
  };

  const openPaidPanel = (kind: PanelKind, job: LiveJob) => {
    let action: PaywallActionId;
    switch (kind) {
      case "report":
        action = "job_deep_match";
        break;
      case "cv":
        action = "tailored_cv";
        break;
      case "package":
        action = "application_package";
        break;
      case "apply":
        action = "job_apply";
        break;
      default: {
        const _never: never = kind;
        return _never;
      }
    }
    if (toolBlocked(action, job)) {
      exportToUpgrade(action, job);
      return;
    }
    setPanel({ kind, job });
  };

  const corridorLabel =
    corridor.origin && corridor.destination
      ? `${corridor.origin} → ${corridor.destination}${corridor.track ? ` · ${corridor.track}` : ""}`
      : corridor.destination || "your route";

  return (
    <div>
      <div className="mb-4">
        <h1 className="text-lg sm:text-xl font-display text-[var(--hidi-slate)] tracking-tight">Jobs</h1>
        <p className="mt-1 text-xs text-gray-500 leading-relaxed">
          Live listings for {corridorLabel}. HIDI hides careers that do not match your target role
          (and close neighbors). Open listing is free. Save a job, then deep report → industry CV
          (Word/PDF). Apply with HIDI is on Starter.
        </p>
      </div>

      <TokenPlanStrip />

      {fromPaid ? (
        <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5">
          <p className="text-xs text-emerald-950 leading-relaxed">
            Plan updated. Your token grant is ready — finish this job.
          </p>
        </div>
      ) : null}

      {fromDigest ? (
        <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5">
          <p className="text-xs text-emerald-950 leading-relaxed">
            From your corridor email. Run the match report first (10 tokens) — that is the cheapest way to
            see if this hire is real before you spend tokens on a CV or apply.
          </p>
        </div>
      ) : null}

      <div className="mb-4 flex gap-1 rounded-xl bg-gray-100 p-1">
        {(["listings", "applications"] as const).map((id) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`flex-1 rounded-lg py-1.5 text-xs font-semibold ${
              tab === id ? "bg-white text-gray-950 shadow-sm" : "text-gray-500"
            }`}
          >
            {id === "listings" ? "Listings" : "Applications"}
          </button>
        ))}
      </div>

      {tab === "applications" ? (
        <ApplicationsList />
      ) : (
        <>
          <div className="flex flex-col gap-2 mb-4">
            <div className="flex gap-2">
              <input
                value={qInput}
                onChange={(e) => setQInput(e.target.value)}
                placeholder="Search title, company…"
                className="flex-1 min-w-0 rounded-xl border border-gray-200 px-3 py-2 text-sm"
              />
              <button
                type="button"
                onClick={() => setRemoteOnly((prev) => !prev)}
                className={`shrink-0 px-3 py-2 rounded-xl text-xs font-semibold border ${
                  remoteOnly
                    ? "bg-gray-950 text-white border-gray-950"
                    : "bg-white text-gray-600 border-gray-200"
                }`}
              >
                Remote
              </button>
              <button
                type="button"
                onClick={() => setFiltersOpen((prev) => !prev)}
                aria-expanded={filtersOpen}
                className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border ${
                  filtersOpen || tag || locationQuery
                    ? "bg-gray-950 text-white border-gray-950"
                    : "bg-white text-gray-600 border-gray-200"
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                Filters
              </button>
            </div>
            {filtersOpen ? (
              <div className="flex flex-col gap-2 rounded-xl border border-gray-100 bg-gray-50 p-2">
                <input
                  value={locationInput}
                  onChange={(e) => {
                    setLocationTouched(true);
                    setLocationInput(e.target.value);
                  }}
                  placeholder={corridor.destination || "Location"}
                  className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm bg-white"
                />
                {tagOptions.length ? (
                  <div className="flex gap-2 overflow-x-auto pb-0.5">
                    <button
                      type="button"
                      onClick={() => setTag("")}
                      className={`shrink-0 px-3 py-1.5 rounded-full text-[11px] font-bold border ${
                        !tag ? "bg-gray-950 text-white border-gray-950" : "bg-white text-gray-500 border-gray-200"
                      }`}
                    >
                      All stacks
                    </button>
                    {tagOptions.map((item) => (
                      <button
                        key={item}
                        type="button"
                        onClick={() => setTag(item)}
                        className={`shrink-0 px-3 py-1.5 rounded-full text-[11px] font-bold border ${
                          tag === item
                            ? "bg-gray-950 text-white border-gray-950"
                            : "bg-white text-gray-500 border-gray-200"
                        }`}
                      >
                        {item}
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>

          {loading ? (
            <div className="flex justify-center py-16">
              <Loader2 className="w-8 h-8 animate-spin text-gray-400" />
            </div>
          ) : error ? (
            <p className="text-sm text-red-600">{error}</p>
          ) : rankedJobs.length === 0 ? (
            <p className="text-sm text-gray-500">
              No roles on your {corridor.track ? `${corridor.track} · ` : ""}
              {corridor.destination || "corridor"} yet. HIDI shows on-site jobs in that country and remote jobs that do not require you to already live there. Search to pull live Arbeitnow and Remotive listings, or change industry in Settings.
            </p>
          ) : (
            <div className="grid sm:grid-cols-2 gap-4">
              {rankedJobs.map((job) => (
                <JobCard
                  key={job.id}
                  job={job}
                  busy={actionLoading}
                  lockPaidTools={lockPaidTools}
                  onOpenListing={() => openListing(job)}
                  onReport={() => openPaidPanel("report", job)}
                  onCv={() => openPaidPanel("cv", job)}
                  onApply={() => openPaidPanel("apply", job)}
                  onSave={() => void onSave(job)}
                  onPackage={() => void onPackage(job)}
                  onUpgrade={(actionId) => exportToUpgrade(actionId, job)}
                />
              ))}
            </div>
          )}
        </>
      )}

      {panel?.kind === "report" ? (
        <PlacementDrawer
          title="Deep report"
          subtitle={`${panel.job.title} · ${panel.job.company}`}
          onClose={() => setPanel(null)}
        >
          <DeepReportView
            jobTitle={panel.job.title}
            company={panel.job.company}
            matchScore={panel.job.matchScore}
            saved={savedReport}
            loading={reportLoading}
            error={reportError}
            onGenerate={() => void loadOrGenerateReport(panel.job, true)}
          />
        </PlacementDrawer>
      ) : null}

      {panel?.kind === "cv" ? (
        <PlacementDrawer
          title="Industry CV"
          subtitle={`${panel.job.title} · ${panel.job.company}`}
          onClose={() => setPanel(null)}
        >
          <CvBuilderPanel
            jobId={panel.job.id}
            jobTitle={panel.job.title}
            onPaywall={(err) => exportPaywall(err, panel.job, "tailored_cv")}
            onSaved={() => patchJob(panel.job.id, { hasCv: true, hasReport: true })}
          />
        </PlacementDrawer>
      ) : null}

      {panel?.kind === "apply" ? (
        <PlacementDrawer
          title="Apply with HIDI"
          subtitle={`${panel.job.title} · ${panel.job.company}`}
          onClose={() => setPanel(null)}
        >
          <ApplyCockpit
            jobId={panel.job.id}
            onPaywall={(err) => exportPaywall(err, panel.job, "job_apply")}
            onOpenReport={() => openPaidPanel("report", panel.job)}
            onOpenCv={() => openPaidPanel("cv", panel.job)}
            onTracked={() => patchJob(panel.job.id, { applicationStatus: "applied" })}
          />
        </PlacementDrawer>
      ) : null}

      {panel?.kind === "package" ? (
        <PlacementDrawer
          title="Application package"
          subtitle={`${panel.job.title} · ${panel.job.company}`}
          onClose={() => {
            setPanel(null);
            setPackageLetter(null);
          }}
        >
          <div className="space-y-3 text-sm text-gray-700">
            <p className="text-xs text-gray-500">
              {pricingTokens.token_actions.application_package.tokens} tokens: tailored CV plus cover
              letter. Guided apply ({pricingTokens.token_actions.job_apply.tokens}) still adds the submit
              checklist.
            </p>
            {packageLetter ? (
              <pre className="whitespace-pre-wrap text-xs leading-relaxed bg-gray-50 border border-gray-100 rounded-xl p-3">
                {packageLetter}
              </pre>
            ) : (
              <p className="text-xs text-gray-500">Cover letter saved to your job tracker.</p>
            )}
            <Link to="/dashboard/applications" className="text-xs font-semibold text-[var(--hidi-teal)]">
              Open job tracker
            </Link>
          </div>
        </PlacementDrawer>
      ) : null}
    </div>
  );
}
