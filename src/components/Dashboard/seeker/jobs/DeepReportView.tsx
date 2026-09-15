import React from "react";
import { Download, Loader2 } from "lucide-react";
import { fitVerdictLabel } from "../../../../lib/placement/fit-verdict";
import { reportToMarkdown } from "../../../../lib/placement/report-markdown";
import { reportViewSections } from "../../../../lib/placement/report-view";
import { downloadTextFile, slugFilePart } from "../../../../lib/placement/download";
import type { SavedJobReport } from "../../../../lib/placement/types";

export function DeepReportView({
  jobTitle,
  company,
  saved,
  loading,
  error,
  onGenerate,
}: {
  jobTitle: string;
  company: string;
  saved: SavedJobReport | null;
  loading: boolean;
  error: string | null;
  onGenerate: () => void;
}) {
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
      <p className="text-sm text-gray-700 leading-relaxed">{report.verdictSummary}</p>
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
      <p className="text-[11px] text-gray-400 leading-relaxed">{report.disclaimer}</p>
    </div>
  );
}
