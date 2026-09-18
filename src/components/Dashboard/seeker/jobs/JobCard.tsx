import React from "react";
import { Bookmark, ExternalLink, FileText, Globe2, Loader2, Package, Send } from "lucide-react";
import type { LiveJob } from "../../../../lib/account";
import { applicationStatusLabel, normalizeApplicationStatus } from "../../../../lib/placement/application-status";
import { usableApplyUrl } from "../../../../lib/placement/apply-url";
import pricingTokens from "../../../../pricing_tokens.json";
import { starterPaywallCopy } from "../../../../lib/referral";

export function JobCard({
  job,
  busy,
  lockPaidTools,
  onOpenListing,
  onReport,
  onCv,
  onApply,
  onSave,
  onPackage,
  onUpgrade,
}: {
  job: LiveJob;
  busy: string | null;
  lockPaidTools?: boolean;
  onOpenListing: () => void;
  onReport: () => void;
  onCv: () => void;
  onApply: () => void;
  onSave: () => void;
  onPackage: () => void;
  onUpgrade?: (actionId: "job_apply" | "application_package") => void;
}) {
  const listingUrl = usableApplyUrl(job.url) || "";
  const tracked = Boolean(job.applicationStatus && job.applicationStatus !== "saved");
  const saved = job.applicationStatus === "saved";
  const statusLabel = job.applicationStatus
    ? applicationStatusLabel(normalizeApplicationStatus(job.applicationStatus))
    : null;

  return (
    <article className="bg-white border border-gray-200 rounded-2xl p-4 shadow-sm flex flex-col">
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
      {statusLabel ? (
        <p className="mt-2 text-[11px] font-semibold text-[var(--hidi-teal)]">
          {saved ? "Saved" : `In pipeline · ${statusLabel}`}
        </p>
      ) : null}

      <div className="mt-auto pt-4 flex flex-col gap-2">
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={!listingUrl}
            onClick={onOpenListing}
            className="flex items-center justify-center gap-2 text-xs font-bold py-2.5 rounded-xl border-2 border-[var(--hidi-teal)] text-[var(--hidi-teal)] hover:bg-emerald-50 disabled:opacity-40"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Open listing
          </button>
          <button
            type="button"
            disabled={busy === `save-${job.id}` || Boolean(job.applicationStatus)}
            onClick={onSave}
            className="flex items-center justify-center gap-2 text-xs font-bold py-2.5 rounded-xl border border-gray-200 hover:bg-gray-50 disabled:opacity-40"
          >
            {busy === `save-${job.id}` ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Bookmark className="w-3.5 h-3.5" />
            )}
            {job.applicationStatus ? "In tracker" : "Save"}
          </button>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={busy === `insights-${job.id}`}
            onClick={onReport}
            className="flex items-center justify-center gap-1.5 text-[11px] font-semibold py-2 rounded-xl border border-gray-200 hover:bg-gray-50"
          >
            {busy === `insights-${job.id}` ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
            {job.hasReport ? "View report" : `Deep report (${pricingTokens.token_actions.job_deep_match.tokens})`}
          </button>
          <button
            type="button"
            disabled={busy === `cv-${job.id}`}
            onClick={onCv}
            className="flex items-center justify-center gap-1.5 text-[11px] font-semibold py-2 rounded-xl border border-gray-200 hover:bg-gray-50"
          >
            {busy === `cv-${job.id}` ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <FileText className="w-3.5 h-3.5" />
            )}
            {job.hasCv ? "Edit CV" : "Industry CV"}
          </button>
        </div>
        <button
          type="button"
          disabled={busy === `package-${job.id}`}
          onClick={() => {
            if (lockPaidTools && onUpgrade) onUpgrade("application_package");
            else onPackage();
          }}
          className="flex items-center justify-center gap-1.5 text-[11px] font-semibold py-2 rounded-xl border border-gray-200 hover:bg-gray-50"
        >
          {busy === `package-${job.id}` ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Package className="w-3.5 h-3.5" />
          )}
          {lockPaidTools
            ? "Application package · Starter"
            : `Application package (${pricingTokens.token_actions.application_package.tokens})`}
        </button>
        <button
          type="button"
          disabled={!listingUrl || busy === `apply-${job.id}`}
          onClick={() => {
            if (lockPaidTools && !tracked && onUpgrade) onUpgrade("job_apply");
            else onApply();
          }}
          className="flex items-center justify-center gap-2 text-xs font-bold py-2.5 rounded-xl bg-gray-950 text-white hover:bg-gray-800 disabled:opacity-40"
        >
          {busy === `apply-${job.id}` ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
          {tracked
            ? "Continue application"
            : lockPaidTools
              ? "Apply with HIDI · Starter"
              : `Apply with HIDI (${pricingTokens.token_actions.job_apply.tokens})`}
        </button>
        <p className="text-[11px] text-gray-400">{job.source}</p>
        {lockPaidTools && !tracked ? (
          <p className="text-[11px] text-gray-500 leading-relaxed">{starterPaywallCopy("job_apply", job.title)}</p>
        ) : null}
      </div>
    </article>
  );
}
