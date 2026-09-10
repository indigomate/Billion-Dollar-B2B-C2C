import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Briefcase,
  ExternalLink,
  Globe2,
  Loader2,
  FileText,
  Send,
  Filter,
} from 'lucide-react';
import { useAuth } from '../../../hooks/useAuth';
import {
  fetchLiveJobs,
  fetchJobInsights,
  applyToJob,
  requestTailoredCv,
  TokenPaywallError,
  type LiveJob,
  type JobIntelligenceReport,
} from '../../../lib/account';
import { ProUpgradeBanner } from './PathwayUpgradeBanner';
import { PageHeader } from '../shell/ui';
import { Link } from 'react-router-dom';
import { PLAN_PAGE_PATH } from '../../../lib/plan-tokens';
import { resolveSeekerPlan } from '../../../lib/subscription-plan';
import pricingTokens from '../../../pricing_tokens.json';

const REMOTE_FILTERS = ['All', 'Remote only'] as const;

export function SeekerOpportunities() {
  const { profile } = useAuth();
  const [jobs, setJobs] = useState<LiveJob[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [location, setLocation] = useState('');
  const [tag, setTag] = useState('');
  const [remoteFilter, setRemoteFilter] = useState<(typeof REMOTE_FILTERS)[number]>('All');
  const [expandedReport, setExpandedReport] = useState<Record<string, JobIntelligenceReport>>({});
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const [paywall, setPaywall] = useState<string | null>(null);

  const planId = resolveSeekerPlan(profile);
  const isPaid = planId !== 'free';

  const loadJobs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const remote = remoteFilter === 'Remote only' ? 'true' : undefined;
      const data = await fetchLiveJobs({ q, location, tag, limit: 36, remote });
      setJobs(data.jobs);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to load jobs');
    } finally {
      setLoading(false);
    }
  }, [q, location, tag, remoteFilter]);

  useEffect(() => {
    void loadJobs();
  }, [loadJobs]);

  const tagOptions = useMemo(() => {
    const set = new Set<string>();
    for (const job of jobs) {
      for (const t of job.tags || []) set.add(t);
    }
    return ['All stacks', ...Array.from(set).slice(0, 12)];
  }, [jobs]);

  const onInsights = async (job: LiveJob) => {
    setActionLoading(`insights-${job.id}`);
    setPaywall(null);
    try {
      const report = await fetchJobInsights(job.id);
      setExpandedReport((prev) => ({ ...prev, [job.id]: report }));
    } catch (e: unknown) {
      if (e instanceof TokenPaywallError) {
        setPaywall(e.message);
      } else {
        alert(e instanceof Error ? e.message : 'Could not load report');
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
      if (result.text) {
        alert(result.text.slice(0, 1200));
      } else if (result.cvTips) {
        alert(result.cvTips.join('\n'));
      }
    } catch (e: unknown) {
      if (e instanceof TokenPaywallError) {
        setPaywall(e.message);
      } else {
        alert(e instanceof Error ? e.message : 'Tailored CV failed');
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
        window.open(result.applyUrl, '_blank', 'noopener,noreferrer');
      }
      alert(result.message || 'Application tracked in HIDI.');
    } catch (e: unknown) {
      if (e instanceof TokenPaywallError) {
        setPaywall(e.message);
      } else {
        alert(e instanceof Error ? e.message : 'Apply failed');
      }
    } finally {
      setActionLoading(null);
    }
  };

  return (
    <div>
      <PageHeader
        title="Jobs in your corridor"
        description="Live listings matched to your path. Basic match % is free. Deep reports, CVs, and applies use your monthly plan tokens."
      />

      <ProUpgradeBanner isSubscriber={isPaid} />

      {paywall ? (
        <div className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 p-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-amber-950">{paywall}</p>
          <Link
            to={PLAN_PAGE_PATH}
            className="px-4 py-2 rounded-xl bg-[var(--hidi-slate)] text-white text-sm font-semibold"
          >
            See plans
          </Link>
        </div>
      ) : null}

      <div className="flex flex-col gap-3 mb-6">
        <div className="flex flex-wrap gap-2">
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search title, company…"
            className="flex-1 min-w-[200px] rounded-xl border border-gray-200 px-3 py-2 text-sm"
          />
          <input
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="Location"
            className="w-40 rounded-xl border border-gray-200 px-3 py-2 text-sm"
          />
        </div>
        <div className="flex gap-2 overflow-x-auto pb-1">
          {REMOTE_FILTERS.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setRemoteFilter(item)}
              className={`shrink-0 px-3 py-1.5 rounded-full text-[11px] font-bold border ${
                remoteFilter === item
                  ? 'bg-gray-950 text-white border-gray-950'
                  : 'bg-white text-gray-500 border-gray-200'
              }`}
            >
              {item}
            </button>
          ))}
          {tagOptions.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setTag(item === 'All stacks' ? '' : item)}
              className={`shrink-0 px-3 py-1.5 rounded-full text-[11px] font-bold border ${
                (item === 'All stacks' && !tag) || tag === item
                  ? 'bg-emerald-600 text-white border-emerald-600'
                  : 'bg-white text-gray-500 border-gray-200'
              }`}
            >
              {item}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => void loadJobs()}
          className="inline-flex items-center gap-2 text-xs font-semibold text-gray-600 w-fit"
        >
          <Filter className="w-3.5 h-3.5" />
          Refresh feed
        </button>
      </div>

      {loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="w-8 h-8 animate-spin text-gray-400" />
        </div>
      ) : error ? (
        <p className="text-sm text-red-600">{error}</p>
      ) : jobs.length === 0 ? (
        <p className="text-sm text-gray-500">No jobs yet — sync runs daily or ask admin to trigger cron.</p>
      ) : (
        <div className="grid sm:grid-cols-2 gap-4">
          {jobs.map((job) => {
            const report = expandedReport[job.id];
            return (
              <article
                key={job.id}
                className="bg-white border border-gray-200 rounded-2xl p-5 shadow-sm flex flex-col"
              >
                <div className="flex items-start justify-between gap-2 mb-3">
                  <span className="text-[10px] font-bold uppercase bg-gray-100 text-gray-600 px-2 py-1 rounded-full">
                    {job.source}
                  </span>
                  {typeof job.matchScore === 'number' ? (
                    <span className="text-[11px] font-black text-emerald-700 bg-emerald-50 px-2 py-1 rounded-full">
                      {job.matchScore}% match
                    </span>
                  ) : null}
                </div>
                <h2 className="font-bold text-gray-950 text-base leading-snug">{job.title}</h2>
                <p className="text-sm text-gray-500 mt-1">{job.company}</p>
                <div className="flex items-center gap-2 text-xs text-gray-500 mt-3">
                  <Globe2 className="w-3.5 h-3.5" />
                  {job.location}
                  {job.remote ? ' · Remote' : ''}
                </div>
                {job.tags?.length ? (
                  <div className="flex flex-wrap gap-1 mt-3">
                    {job.tags.slice(0, 4).map((t) => (
                      <span key={t} className="text-[10px] bg-gray-50 border border-gray-100 px-2 py-0.5 rounded-full">
                        {t}
                      </span>
                    ))}
                  </div>
                ) : null}

                {report ? (
                  <div className="mt-4 text-xs text-gray-600 border-t border-gray-100 pt-3 space-y-2">
                    <p className="font-semibold text-gray-800">Insights</p>
                    <ul className="list-disc pl-4 space-y-1">
                      {report.insights.map((i) => (
                        <li key={i}>{i}</li>
                      ))}
                    </ul>
                    {report.gaps.length ? (
                      <>
                        <p className="font-semibold text-amber-800">Gaps</p>
                        <ul className="list-disc pl-4 space-y-1 text-amber-900">
                          {report.gaps.map((g) => (
                            <li key={g}>{g}</li>
                          ))}
                        </ul>
                      </>
                    ) : null}
                    <p className="font-semibold text-gray-800">CV tips</p>
                    <ul className="list-disc pl-4 space-y-1">
                      {report.cvTips.map((c) => (
                        <li key={c}>{c}</li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                <div className="mt-4 grid grid-cols-1 gap-2">
                  <button
                    type="button"
                    disabled={actionLoading === `insights-${job.id}`}
                    onClick={() => void onInsights(job)}
                    className="flex items-center justify-center gap-2 text-xs font-bold py-2.5 rounded-xl border border-gray-200 hover:bg-gray-50"
                  >
                    {actionLoading === `insights-${job.id}` ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Briefcase className="w-3.5 h-3.5" />
                    )}
                    Deep report ({pricingTokens.token_actions.job_deep_match.tokens} tokens)
                  </button>
                  <button
                    type="button"
                    disabled={actionLoading === `cv-${job.id}`}
                    onClick={() => void onTailoredCv(job)}
                    className="flex items-center justify-center gap-2 text-xs font-bold py-2.5 rounded-xl border border-gray-200 hover:bg-gray-50"
                  >
                    {actionLoading === `cv-${job.id}` ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <FileText className="w-3.5 h-3.5" />
                    )}
                    Tailored CV ({pricingTokens.token_actions.tailored_cv.tokens} tokens)
                  </button>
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
                    Apply / Let HIDI help ({pricingTokens.token_actions.job_apply.tokens} tokens)
                  </button>
                  <a
                    href={job.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-center gap-2 text-xs font-semibold text-gray-500 py-2"
                  >
                    View on source site
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
