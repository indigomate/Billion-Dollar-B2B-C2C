import React, { useEffect, useState } from "react";
import { Download, Loader2, Share2 } from "lucide-react";
import { fetchReferral } from "../../../../lib/db-service";
import { fitVerdictLabel } from "../../../../lib/placement/fit-verdict";
import { reportToMarkdown } from "../../../../lib/placement/report-markdown";
import { reportViewSections, reportViewSummary } from "../../../../lib/placement/report-view";
import { downloadTextFile, slugFilePart } from "../../../../lib/placement/download";
import type { SavedJobReport } from "../../../../lib/placement/types";
import { corridorShareText } from "../../../../lib/referral";
import { useAuth } from "../../../../hooks/useAuth";
import { readCorridorFromOnboarding } from "../../../../lib/corridor-profile";

export function DeepReportView({
  jobTitle,
  company,
  matchScore,
  saved,
  loading,
  error,
  onGenerate,
}: {
  jobTitle: string;
  company: string;
  matchScore?: number | null;
  saved: SavedJobReport | null;
  loading: boolean;
  error: string | null;
  onGenerate: () => void;
}) {
  const { profile } = useAuth();
  const corridor = readCorridorFromOnboarding(profile?.onboardingData);
  const [joinUrl, setJoinUrl] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void fetchReferral()
      .then((row) => {
        if (!cancelled) setJoinUrl(row.join_url);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-sm text-gray-500 py-10 justify-center">
        <Loader2 className="w-4 h-4 animate-spin" />
        Building the dossier…
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-3">
        <p className="text-sm text-red-600">{error}</p>
        <button
          type="button"
          onClick={onGenerate}
          className="px-3 py-2 rounded-xl bg-[var(--hidi-slate)] text-white text-xs font-semibold"
        >
          Try again
        </button>
      </div>
    );
  }

  if (!saved) {
    return (
      <div className="space-y-3">
        <p className="text-sm text-gray-600 leading-relaxed">
          A deep report is a saved dossier for this listing: fit, visa, ATS keywords, interview loop, and a
          CV rewrite brief. Match % on the card stays free.
        </p>
        <button
          type="button"
          onClick={onGenerate}
          className="w-full py-2.5 rounded-xl bg-[var(--hidi-slate)] text-white text-sm font-semibold"
        >
          Generate deep report (10 tokens)
        </button>
      </div>
    );
  }

  const report = saved.report;
  const heading = `${jobTitle} at ${company}`;
  const shareText = joinUrl
    ? corridorShareText({
        firstName: String(profile?.fullName || "").split(/\s+/)[0] || null,
        origin: corridor.origin,
        destination: corridor.destination,
        track: corridor.trackId || corridor.track,
        jobTitle,
        company,
        matchScore: typeof matchScore === "number" ? matchScore : report.matchScore,
        joinUrl,
      })
    : "";

  const onShare = async () => {
    if (!shareText) return;
    try {
      if (navigator.share) {
        await navigator.share({ text: shareText });
        return;
      }
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      try {
        await navigator.clipboard.writeText(shareText);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2000);
      } catch {
        /* ignore */
      }
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold text-[var(--hidi-slate)]">
          {fitVerdictLabel(report.verdict)} · {report.matchScore}% fit
        </p>
        <button
          type="button"
          onClick={() =>
            downloadTextFile(`${slugFilePart(jobTitle)}-report.md`, saved.markdown || reportToMarkdown(report, heading))
          }
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--hidi-teal)]"
        >
          <Download className="w-3.5 h-3.5" />
          Download markdown
        </button>
      </div>
      <p className="text-sm text-gray-700 leading-relaxed">{reportViewSummary(report)}</p>
      {reportViewSections(report).map((section) => (
        <section key={section.id}>
          <h3
            className={`text-xs font-bold uppercase tracking-wide mb-1.5 ${
              section.tone === "warn" ? "text-amber-800" : "text-gray-800"
            }`}
          >
            {section.title}
          </h3>
          <ul className="list-disc pl-4 space-y-1 text-sm text-gray-700">
            {section.bullets.map((bullet) => (
              <li key={bullet}>{bullet}</li>
            ))}
          </ul>
        </section>
      ))}
      {shareText ? (
        <div className="rounded-xl border border-emerald-100 bg-emerald-50 px-3 py-3 space-y-2">
          <p className="text-xs font-semibold text-emerald-950">Send this corridor to someone from home</p>
          <p className="text-[11px] text-emerald-900 leading-relaxed whitespace-pre-wrap">{shareText}</p>
          <button
            type="button"
            onClick={() => void onShare()}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--hidi-teal)]"
          >
            <Share2 className="w-3.5 h-3.5" />
            {copied ? "Copied" : "Share card"}
          </button>
        </div>
      ) : null}
      <p className="text-[11px] text-gray-400 leading-relaxed">{report.disclaimer}</p>
    </div>
  );
}
