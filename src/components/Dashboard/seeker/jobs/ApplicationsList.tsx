import React, { useCallback, useEffect, useState } from "react";
import { Download, ExternalLink } from "lucide-react";
import { Link } from "react-router-dom";
import { downloadCvExport } from "../../../../lib/cv/api";
import {
  fetchJobApplications,
  updateJobApplicationStatus,
} from "../../../../lib/placement/api";
import {
  APPLICATION_STATUS_OPTIONS,
  applicationStatusLabel,
} from "../../../../lib/placement/application-status";
import type { ApplicationStatus, JobApplicationRecord } from "../../../../lib/placement/types";
import { usableApplyUrl } from "../../../../lib/placement/apply-url";
import { EmptyState } from "../../shell/ui";

export function ApplicationsList() {
  const [rows, setRows] = useState<JobApplicationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setRows(await fetchJobApplications());
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to load applications");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const onStatus = async (id: string, status: ApplicationStatus) => {
    try {
      const updated = await updateJobApplicationStatus(id, status);
      setRows((prev) => prev.map((row) => (row.id === id ? updated : row)));
      setError(null);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Could not update status");
    }
  };

  if (loading) {
    return <p className="text-sm text-gray-500 py-10 text-center">Loading applications…</p>;
  }
  if (error) {
    return <p className="text-sm text-red-600">{error}</p>;
  }
  if (rows.length === 0) {
    return (
      <EmptyState
        title="No applications yet"
        description="Save a listing or apply with HIDI to track the role here with your report, CV, and cover letter."
      />
    );
  }

  return (
    <div className="space-y-3">
      {rows.map((row) => {
        const listingUrl = usableApplyUrl(row.applyUrl);
        return (
          <article key={row.id} className="bg-white border border-gray-200 rounded-2xl p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="font-semibold text-gray-950 leading-snug">{row.jobTitle || "Role"}</h2>
                <p className="text-sm text-gray-500">
                  {row.company || "Company"}
                  {row.location ? ` · ${row.location}` : ""}
                </p>
              </div>
              <span className="text-[11px] font-bold uppercase tracking-wide text-[var(--hidi-teal)] shrink-0">
                {applicationStatusLabel(row.status)}
              </span>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <label className="text-xs text-gray-500">
                Status
                <select
                  value={row.status}
                  onChange={(e) => void onStatus(row.id, e.target.value as ApplicationStatus)}
                  className="ml-2 rounded-lg border border-gray-200 px-2 py-1 text-xs bg-white"
                >
                  {APPLICATION_STATUS_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>
              {listingUrl ? (
                <a
                  href={listingUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--hidi-teal)]"
                >
                  Open listing
                  <ExternalLink className="w-3 h-3" />
                </a>
              ) : null}
              {row.cvId ? (
                <button
                  type="button"
                  onClick={() => void downloadCvExport("pdf", row.cvId || undefined).catch(() => undefined)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-gray-700"
                >
                  <Download className="w-3 h-3" />
                  Tailored CV (PDF)
                </button>
              ) : (
                <Link to={`/dashboard/opportunities?job=${row.jobId}&panel=cv`} className="text-xs font-semibold text-gray-700">
                  Tailor CV
                </Link>
              )}
              <span className="text-[11px] text-gray-400">
                {row.reportId ? "Report saved" : "No report"}
                {row.coverLetter ? " · Cover letter" : ""}
              </span>
              {row.coverLetter ? (
                <details className="w-full mt-1">
                  <summary className="text-xs font-semibold text-gray-600 cursor-pointer">Cover letter</summary>
                  <pre className="mt-2 whitespace-pre-wrap text-[11px] text-gray-600 bg-gray-50 rounded-lg p-2">
                    {row.coverLetter}
                  </pre>
                </details>
              ) : null}
            </div>
          </article>
        );
      })}
    </div>
  );
}
