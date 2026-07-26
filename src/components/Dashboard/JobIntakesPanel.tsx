import React, { useEffect, useMemo, useState } from 'react';
import {
  Briefcase, ExternalLink, Lock, Sparkles, Loader2, RefreshCw, Zap, Users
} from 'lucide-react';
import { fetchLiveJobs, LiveJob } from '../../lib/account';

interface BlueprintLite {
  id: string;
  title: string;
  company: string;
  role: string;
  tokensCost?: number;
}

interface JobIntakesPanelProps {
  userProfile?: any;
  blueprints: BlueprintLite[];
  unlockedIds: string[];
  onUnlockBlueprint: (blueprint: BlueprintLite) => void;
  onUpgradePlus?: () => void;
  isPlus?: boolean;
}

function scoreMatch(job: LiveJob, bp: BlueprintLite): number {
  const company = (bp.company || '').toLowerCase();
  const role = (bp.role || bp.title || '').toLowerCase();
  const jCompany = (job.company || '').toLowerCase();
  const jTitle = (job.title || '').toLowerCase();
  let score = 0;
  if (company && jCompany.includes(company)) score += 60;
  if (company && company.includes(jCompany) && jCompany.length > 2) score += 40;
  const roleWords = role.split(/\s+/).filter((w) => w.length > 3);
  for (const w of roleWords) {
    if (jTitle.includes(w)) score += 12;
  }
  for (const tag of job.tags || []) {
    if (role.includes(String(tag).toLowerCase())) score += 8;
  }
  return score;
}

export function JobIntakesPanel({
  userProfile,
  blueprints,
  unlockedIds,
  onUnlockBlueprint,
  onUpgradePlus,
  isPlus = false,
}: JobIntakesPanelProps) {
  const [jobs, setJobs] = useState<LiveJob[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [attribution, setAttribution] = useState('');
  const [query, setQuery] = useState('');

  const targetRole =
    userProfile?.onboardingData?.career_target?.job_role ||
    userProfile?.onboardingData?.jobRole ||
    '';
  const targetCompany =
    userProfile?.onboardingData?.career_target?.target_companies?.[0] || '';

  const load = async (q?: string) => {
    setLoading(true);
    setError(null);
    try {
      const search = q || [targetRole, targetCompany].filter(Boolean).join(' ') || 'software';
      const data = await fetchLiveJobs({ q: search, limit: 24 });
      const enriched = data.jobs.map((job) => {
        let best: BlueprintLite | null = null;
        let bestScore = 0;
        for (const bp of blueprints) {
          const s = scoreMatch(job, bp);
          if (s > bestScore) {
            bestScore = s;
            best = bp;
          }
        }
        return {
          ...job,
          matchedBlueprintId: bestScore >= 20 ? best?.id : null,
          matchedBlueprintTitle: bestScore >= 20 ? `${best?.role || best?.title} @ ${best?.company}` : null,
          matchScore: bestScore,
        };
      });
      setJobs(enriched);
      setAttribution(data.attribution || 'Job data via Remotive');
    } catch (e: any) {
      setError(e?.message || 'Could not load live intakes');
      setJobs([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetRole, targetCompany, blueprints.length]);

  const lockedCount = useMemo(
    () => jobs.filter((j) => j.matchedBlueprintId && !unlockedIds.includes(j.matchedBlueprintId)).length,
    [jobs, unlockedIds]
  );

  return (
    <div className="space-y-6 text-left">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-xl font-bold tracking-tight text-gray-900">Live job intakes</h2>
          <p className="text-sm text-gray-500 max-w-xl">
            Fresh openings matched to HIDI blueprints — see how people already hired would apply, then unlock their path.
          </p>
        </div>
        <button
          type="button"
          onClick={() => load(query)}
          className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-gray-200 text-xs font-bold uppercase tracking-wider text-gray-700 hover:bg-gray-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* Conversion banner */}
      <div className="rounded-2xl border border-emerald-100 bg-gradient-to-r from-emerald-50 to-white p-5 flex flex-col sm:flex-row sm:items-center gap-4">
        <div className="flex-1 space-y-2">
          <div className="inline-flex items-center gap-1.5 text-emerald-800 text-[10px] font-bold uppercase tracking-widest">
            <Sparkles className="w-3.5 h-3.5" />
            Why seekers unlock
          </div>
          <p className="text-sm text-gray-800 font-medium leading-relaxed">
            {lockedCount > 0
              ? `${lockedCount} openings right now map to locked blueprints. Candidates who copy a proven path convert faster than cold applications.`
              : 'Browse live roles, then unlock a matching blueprint to copy CV language, outreach, and interview moves from people already hired.'}
          </p>
          <div className="flex items-center gap-3 text-[11px] font-semibold text-gray-500">
            <span className="inline-flex items-center gap-1"><Users className="w-3.5 h-3.5" /> Social proof active</span>
            <span className="inline-flex items-center gap-1"><Zap className="w-3.5 h-3.5" /> Blueprint-led apply</span>
          </div>
        </div>
        {!isPlus && onUpgradePlus && (
          <button
            type="button"
            onClick={onUpgradePlus}
            className="shrink-0 px-4 py-2.5 rounded-xl bg-gray-900 text-white text-xs font-bold uppercase tracking-wider hover:bg-gray-800"
          >
            Get HIDI Plus
          </button>
        )}
      </div>

      <div className="flex gap-2">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && load(query)}
          placeholder={targetRole ? `Search near “${targetRole}”…` : 'Search roles, e.g. product manager'}
          className="flex-1 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm focus:outline-none focus:border-gray-800"
        />
        <button
          type="button"
          onClick={() => load(query)}
          className="px-4 py-2.5 rounded-xl bg-gray-900 text-white text-xs font-bold uppercase tracking-wider"
        >
          Search
        </button>
      </div>

      {loading && (
        <div className="flex items-center gap-2 text-sm text-gray-500 py-10 justify-center">
          <Loader2 className="w-4 h-4 animate-spin" />
          Pulling live intakes…
        </div>
      )}

      {error && !loading && (
        <div className="p-4 rounded-xl border border-amber-200 bg-amber-50 text-sm text-amber-900">{error}</div>
      )}

      {!loading && !error && jobs.length === 0 && (
        <div className="p-8 text-center text-sm text-gray-500 border border-dashed border-gray-200 rounded-2xl">
          No live openings for this search. Try a broader role keyword.
        </div>
      )}

      <div className="grid grid-cols-1 gap-3">
        {jobs.map((job) => {
          const locked = Boolean(job.matchedBlueprintId && !unlockedIds.includes(job.matchedBlueprintId));
          const unlocked = Boolean(job.matchedBlueprintId && unlockedIds.includes(job.matchedBlueprintId));
          const bp = blueprints.find((b) => b.id === job.matchedBlueprintId);

          return (
            <div
              key={job.id}
              className="bg-white border border-gray-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center gap-4 hover:border-gray-300 transition-colors"
            >
              <div className="flex-1 space-y-2 min-w-0">
                <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-gray-400">
                  <Briefcase className="w-3.5 h-3.5" />
                  {job.category || 'Remote'} · {job.remote ? 'Remote' : job.location}
                </div>
                <h3 className="text-base font-bold text-gray-900 truncate">{job.title}</h3>
                <p className="text-sm text-gray-600 font-medium">{job.company}</p>
                {job.salary && <p className="text-xs text-emerald-700 font-semibold">{job.salary}</p>}
                {job.matchedBlueprintTitle && (
                  <p className="text-xs text-gray-500">
                    Blueprint match:{' '}
                    <span className="font-semibold text-gray-800">{job.matchedBlueprintTitle}</span>
                    {typeof job.matchScore === 'number' && job.matchScore > 0 && (
                      <span className="ml-1 text-emerald-700">· {Math.min(99, job.matchScore)}% fit</span>
                    )}
                  </p>
                )}
              </div>

              <div className="flex flex-col sm:items-end gap-2 shrink-0">
                {locked && bp && (
                  <button
                    type="button"
                    onClick={() => onUnlockBlueprint(bp)}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gray-900 text-white text-xs font-bold uppercase tracking-wider hover:bg-gray-800"
                  >
                    <Lock className="w-3.5 h-3.5 text-emerald-400" />
                    Unlock path to apply
                  </button>
                )}
                {unlocked && (
                  <a
                    href={job.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold uppercase tracking-wider hover:bg-emerald-700"
                  >
                    Apply with blueprint
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
                {!job.matchedBlueprintId && (
                  <a
                    href={job.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-gray-200 text-xs font-bold uppercase tracking-wider text-gray-700 hover:bg-gray-50"
                  >
                    View posting
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
                {locked && (
                  <p className="text-[10px] text-amber-700 font-medium max-w-[200px] sm:text-right">
                    Cold apply without a blueprint is the slow path — unlock the playbook first.
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {attribution && (
        <p className="text-[10px] text-gray-400">
          {attribution}. Listings refresh periodically and are matched locally to HIDI blueprints.
        </p>
      )}
    </div>
  );
}
