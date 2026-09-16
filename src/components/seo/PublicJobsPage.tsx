import { useCallback, useEffect, useState } from "react";
import { Globe2, Loader2 } from "lucide-react";
import { fetchPublicJobs, type LiveJob } from "../../lib/account";
import { FaqBlock, RelatedLinks, SeoPageLayout, WaitlistCta } from "./SeoPageLayout";

const JOBS_FAQS = [
  {
    q: "Are these HIDI jobs or employer listings?",
    a: "They are live employer listings aggregated from public job boards. HIDI does not employ you — we help you match, tailor a CV, and apply with a tracked kit.",
  },
  {
    q: "Can I see match scores here?",
    a: "Match % and token tools (deep report, CV, guided apply) require a seeker account so we can use your qualification and corridor.",
  },
  {
    q: "Why might I not see my career?",
    a: "The public feed is mixed. Signed-in seekers are filtered to their qualification and close neighboring roles — a software engineer will not get school-teacher listings by default.",
  },
];

export function PublicJobsPage() {
  const [jobs, setJobs] = useState<LiveJob[]>([]);
  const [q, setQ] = useState("");
  const [location, setLocation] = useState("");
  const [remoteOnly, setRemoteOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchPublicJobs({
        q: q.trim() || undefined,
        location: location.trim() || undefined,
        remote: remoteOnly ? "true" : undefined,
        limit: 24,
      });
      setJobs(data.jobs || []);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to load jobs");
    } finally {
      setLoading(false);
    }
  }, [q, location, remoteOnly]);

  useEffect(() => {
    const timer = setTimeout(() => void load(), 250);
    return () => clearTimeout(timer);
  }, [load]);

  return (
    <SeoPageLayout
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "Jobs", href: "/jobs" },
      ]}
    >
      <p className="text-xs font-bold uppercase tracking-widest text-[#107A65] mb-3">Live jobs</p>
      <h1 className="text-3xl sm:text-5xl font-semibold tracking-tight font-display text-[#0F2934] leading-tight mb-4">
        Open roles, then a HIDI kit to apply
      </h1>
      <p className="text-base sm:text-lg text-gray-600 leading-relaxed max-w-3xl mb-8">
        Browse live listings. Sign in to filter by your qualification, see match %, and spend plan tokens
        on a deep report, tailored CV, or guided apply.
      </p>

      <div className="flex flex-col sm:flex-row gap-2 mb-8">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search title or company"
          className="flex-1 min-w-0 rounded-xl border border-gray-200 px-3 py-2 text-sm bg-white"
        />
        <input
          value={location}
          onChange={(e) => setLocation(e.target.value)}
          placeholder="Location"
          className="sm:w-48 rounded-xl border border-gray-200 px-3 py-2 text-sm bg-white"
        />
        <button
          type="button"
          onClick={() => setRemoteOnly((prev) => !prev)}
          className={`shrink-0 px-3 py-2 rounded-xl text-xs font-semibold border ${
            remoteOnly ? "bg-gray-950 text-white border-gray-950" : "bg-white text-gray-600 border-gray-200"
          }`}
        >
          Remote
        </button>
      </div>

      {loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="w-8 h-8 animate-spin text-gray-400" />
        </div>
      ) : error ? (
        <p className="text-sm text-red-600">{error}</p>
      ) : jobs.length === 0 ? (
        <p className="text-sm text-gray-500">No public listings yet. Check back after the daily job sync.</p>
      ) : (
        <div className="grid sm:grid-cols-2 gap-4 mb-8">
          {jobs.map((job) => (
            <article key={job.id} className="rounded-2xl border border-gray-200 bg-white p-4">
              <h2 className="font-semibold text-[#0F2934] leading-snug">{job.title}</h2>
              <p className="text-sm text-gray-500 mt-1">{job.company}</p>
              <p className="flex items-center gap-1.5 text-xs text-gray-500 mt-2">
                <Globe2 className="w-3.5 h-3.5" />
                {job.location}
                {job.remote ? " · Remote" : ""}
              </p>
              <a
                href="/signup"
                className="mt-3 inline-block text-xs font-bold text-[#107A65]"
              >
                Sign up for match % and apply tools →
              </a>
            </article>
          ))}
        </div>
      )}

      <FaqBlock items={JOBS_FAQS} />
      <RelatedLinks
        title="Related"
        items={[
          { href: "/blueprints", label: "CV blueprints" },
          { href: "/pricing", label: "Plans and tokens" },
          { href: "/login", label: "Log in to Jobs" },
        ]}
      />
      <WaitlistCta label="Create a seeker account to see roles in your qualification and unlock the apply kit." />
    </SeoPageLayout>
  );
}
