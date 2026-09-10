import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ExternalLink, FileText, Globe2, Loader2, Send, SlidersHorizontal } from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "../../../hooks/useAuth";
import {
  fetchLiveJobs,
  fetchJobInsights,
  applyToJob,
  requestTailoredCv,
  TokenPaywallError,
  type LiveJob,
  type JobIntelligenceReport,
} from "../../../lib/account";
import { readCorridorFromOnboarding } from "../../../lib/corridor-profile";
import { sortJobsByMatch } from "../../../lib/job-feed";
import { PLAN_PAGE_PATH } from "../../../lib/plan-tokens";
import pricingTokens from "../../../pricing_tokens.json";
import { TokenPlanStrip } from "./TokenPlanStrip";

type JobCardResult =
  | { type: "report"; report: JobIntelligenceReport }
  | { type: "cv"; text: string }
  | { type: "apply"; message: string; applyUrl?: string }
  | { type: "error"; message: string };

function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);
  return debounced;
}

function JobResultPanel({ result }: { result: JobCardResult }) {
  switch (result.type) {
    case "report":
      return (
        <div className="mt-3 text-xs text-gray-600 border-t border-gray-100 pt-3 space-y-2">
          <p className="font-semibold text-gray-800">Insights</p>
          <ul className="list-disc pl-4 space-y-1">
            {result.report.insights.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          {result.report.gaps.length ? (
            <>
              <p className="font-semibold text-amber-800">Gaps</p>
              <ul className="list-disc pl-4 space-y-1 text-amber-900">
                {result.report.gaps.map((gap) => (
                  <li key={gap}>{gap}</li>
                ))}
              </ul>
            </>
          ) : null}
          <p className="font-semibold text-gray-800">CV tips</p>
          <ul className="list-disc pl-4 space-y-1">
            {result.report.cvTips.map((tip) => (
              <li key={tip}>{tip}</li>
            ))}
          </ul>
        </div>
      );
    case "cv":
      return (
        <div className="mt-3 text-xs text-gray-700 border-t border-gray-100 pt-3 whitespace-pre-wrap leading-relaxed">
          {result.text}
        </div>
      );
    case "apply":
      return (
        <div className="mt-3 text-xs text-gray-700 border-t border-gray-100 pt-3 space-y-1">
          <p>{result.message}</p>
          {result.applyUrl ? (
            <a
              href={result.applyUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-[var(--hidi-teal)]"
            >
              Continue on listing
              <ExternalLink className="w-3 h-3" />
            </a>
          ) : null}
        </div>
      );
    case "error":
      return <p className="mt-3 text-xs text-red-600">{result.message}</p>;
    default: {
      const _exhaustive: never = result;
      return _exhaustive;
    }
  }
}

export function SeekerOpportunities() {
  const { profile } = useAuth();
  const corridor = readCorridorFromOnboarding(profile?.onboardingData);
  const [jobs, setJobs] = useState<LiveJob[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [qInput, setQInput] = useState("");
  const [locationInput, setLocationInput] = useState("");
  const [locationTouched, setLocationTouched] = useState(false);
  const [tag, setTag] = useState("");
  const [remoteOnly, setRemoteOnly] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [cardResults, setCardResults] = useState<Record<string, JobCardResult>>({});
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [paywall, setPaywall] = useState<string | null>(null);

  useEffect(() => {
    if (!locationTouched && corridor.destination) {
      setLocationInput(corridor.destination);
    }
  }, [corridor.destination, locationTouched]);

  const q = useDebouncedValue(qInput, 300);
  const debouncedLocation = useDebouncedValue(locationInput, 300);
  const locationQuery = locationTouched ? debouncedLocation : "";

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

  const onInsights = async (job: LiveJob) => {
    setActionLoading(`insights-${job.id}`);
    setPaywall(null);
    try {
      const report = await fetchJobInsights(job.id);
      setCardResults((prev) => ({ ...prev, [job.id]: { type: "report", report } }));
    } catch (e: unknown) {
      if (e instanceof TokenPaywallError) {
        setPaywall(e.message);
      } else {
        setCardResults((prev) => ({
          ...prev,
          [job.id]: { type: "error", message: e instanceof Error ? e.message : "Could not load report" },
        }));
      }
    } finally {
      setActionLoading(null);
    }
  };

  const onTailoredCv = async (job: LiveJob) => {
    setActionLoading(`cv-${job.id}`);
    setPaywall(null);
    try {
      const result = await requestTailoredCv(job.id);
      const text = result.text?.trim() || (result.cvTips || []).join("\n");
      setCardResults((prev) => ({
        ...prev,
        [job.id]: { type: "cv", text: text || "CV tips ready — no extra text returned." },
      }));
    } catch (e: unknown) {
      if (e instanceof TokenPaywallError) {
        setPaywall(e.message);
      } else {
        setCardResults((prev) => ({
          ...prev,
          [job.id]: { type: "error", message: e instanceof Error ? e.message : "Tailored CV failed" },
        }));
      }
    } finally {
      setActionLoading(null);
    }
  };

  const onApply = async (job: LiveJob) => {
    setActionLoading(`apply-${job.id}`);
    setPaywall(null);
    try {
      const result = await applyToJob(job.id);
      if (result.applyUrl) {
        window.open(result.applyUrl, "_blank", "noopener,noreferrer");
      }
      setCardResults((prev) => ({
        ...prev,
        [job.id]: {
          type: "apply",
          message: result.message || "Application tracked in HIDI.",
          applyUrl: result.applyUrl,
        },
      }));
    } catch (e: unknown) {
      if (e instanceof TokenPaywallError) {
        setPaywall(e.message);
      } else {
        setCardResults((prev) => ({
          ...prev,
          [job.id]: { type: "error", message: e instanceof Error ? e.message : "Apply failed" },
        }));
      }
    } finally {
      setActionLoading(null);
    }
  };

  const corridorLabel =
    corridor.origin && corridor.destination
      ? `${corridor.origin} → ${corridor.destination}`
      : corridor.destination || "your corridor";

  return (
    <div>
      <div className="mb-4">
        <h1 className="text-lg sm:text-xl font-display text-[var(--hidi-slate)] tracking-tight">Jobs</h1>
        <p className="mt-1 text-xs text-gray-500 leading-relaxed">
          Live listings for {corridorLabel}. Match % is free. Reports, CVs, and applies use plan tokens.
        </p>
      </div>

      <TokenPlanStrip />

      {paywall ? (
        <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-amber-950 min-w-0">{paywall}</p>
          <Link
            to={PLAN_PAGE_PATH}
            className="px-3 py-1.5 rounded-lg bg-[var(--hidi-slate)] text-white text-xs font-semibold shrink-0"
          >
            See plans
          </Link>
        </div>
      ) : null}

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
              filtersOpen || tag || locationTouched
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
        <p className="text-sm text-gray-500">No jobs yet — sync runs daily or ask admin to trigger cron.</p>
      ) : (
        <div className="grid sm:grid-cols-2 gap-4">
          {rankedJobs.map((job) => {
            const result = cardResults[job.id];
            return (
              <article
                key={job.id}
                className="bg-white border border-gray-200 rounded-2xl p-4 shadow-sm flex flex-col"
              >
                <div className="flex items-start justify-between gap-2 mb-2">
                  <h2 className="font-bold text-gray-950 text-base leading-snug min-w-0">{job.title}</h2>
                  {typeof job.matchScore === "number" ? (
                    <span className="text-[11px] font-black text-emerald-700 bg-emerald-50 px-2 py-1 rounded-full shrink-0">
                      {job.matchScore}%
                    </span>
                  ) : null}
                </div>
                <p className="text-sm text-gray-500">{job.company}</p>
                <div className="flex items-center gap-2 text-xs text-gray-500 mt-2">
                  <Globe2 className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {job.location}
                    {job.remote ? " · Remote" : ""}
                  </span>
                </div>
                {job.tags?.length ? (
                  <div className="flex flex-wrap gap-1 mt-2">
                    {job.tags.slice(0, 4).map((t) => (
                      <span key={t} className="text-[10px] bg-gray-50 border border-gray-100 px-2 py-0.5 rounded-full">
                        {t}
                      </span>
                    ))}
                  </div>
                ) : null}

                {result ? <JobResultPanel result={result} /> : null}

                <div className="mt-4 flex flex-col gap-2">
                  <button
                    type="button"
                    disabled={actionLoading === `apply-${job.id}`}
                    onClick={() => void onApply(job)}
                    className="flex items-center justify-center gap-2 text-xs font-bold py-2.5 rounded-xl bg-gray-950 text-white hover:bg-gray-800"
                  >
                    {actionLoading === `apply-${job.id}` ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Send className="w-3.5 h-3.5" />
                    )}
                    Apply ({pricingTokens.token_actions.job_apply.tokens} tokens)
                  </button>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={actionLoading === `insights-${job.id}`}
                      onClick={() => void onInsights(job)}
                      className="flex items-center justify-center gap-1.5 text-[11px] font-semibold py-2 rounded-xl border border-gray-200 hover:bg-gray-50"
                    >
                      {actionLoading === `insights-${job.id}` ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : null}
                      Deep report ({pricingTokens.token_actions.job_deep_match.tokens})
                    </button>
                    <button
                      type="button"
                      disabled={actionLoading === `cv-${job.id}`}
                      onClick={() => void onTailoredCv(job)}
                      className="flex items-center justify-center gap-1.5 text-[11px] font-semibold py-2 rounded-xl border border-gray-200 hover:bg-gray-50"
                    >
                      {actionLoading === `cv-${job.id}` ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <FileText className="w-3.5 h-3.5" />
                      )}
                      CV ({pricingTokens.token_actions.tailored_cv.tokens})
                    </button>
                  </div>
                  <p className="text-[11px] text-gray-400">
                    {job.source}
                    {" · "}
                    <a
                      href={job.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-gray-500 hover:text-gray-800"
                    >
                      Open listing
                    </a>
                  </p>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
