import React, { useEffect, useState } from "react";
import { ExternalLink, FileText, Loader2, ScrollText } from "lucide-react";
import { confirmJobApply, fetchApplyKit } from "../../../../lib/placement/api";
import { usableApplyUrl } from "../../../../lib/placement/apply-url";
import { TokenPaywallError } from "../../../../lib/account";
import type { ApplyKit } from "../../../../lib/placement/types";
import pricingTokens from "../../../../pricing_tokens.json";

export function ApplyCockpit({
  jobId,
  onPaywall,
  onOpenReport,
  onOpenCv,
  onTracked,
}: {
  jobId: string;
  onPaywall: (message: string) => void;
  onOpenReport: () => void;
  onOpenCv: () => void;
  onTracked: () => void;
}) {
  const [kit, setKit] = useState<ApplyKit | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetchApplyKit(jobId)
      .then((data) => {
        if (!cancelled) setKit(data);
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(e instanceof Error ? e.message : "Could not load apply kit");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [jobId]);

  const onConfirm = async () => {
    if (!kit) return;
    setBusy(true);
    setError(null);
    try {
      const result = await confirmJobApply(jobId);
      setMessage(result.message || "Tracked in HIDI.");
      const opened = usableApplyUrl(result.applyUrl);
      if (opened) {
        window.open(opened, "_blank", "noopener,noreferrer");
      }
      onTracked();
      const refreshed = await fetchApplyKit(jobId);
      setKit(refreshed);
    } catch (e: unknown) {
      if (e instanceof TokenPaywallError) {
        onPaywall(e.message);
      } else {
        setError(e instanceof Error ? e.message : "Apply failed");
      }
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-10">
        <Loader2 className="w-5 h-5 animate-spin text-gray-400" />
      </div>
    );
  }

  if (!kit) {
    return <p className="text-sm text-red-600">{error || "Apply kit unavailable."}</p>;
  }

  const applyCost = pricingTokens.token_actions.job_apply.tokens;
  const missing: string[] = [];
  if (!kit.report) missing.push("deep report");
  if (!kit.cv) missing.push("tailored CV");

  return (
    <div className="space-y-4">
      <p className="text-sm text-gray-600 leading-relaxed">
        HIDI does not submit to the employer ATS. Apply with HIDI tracks this role, keeps your kit, then opens
        the listing so you can finish the form.
      </p>

      <ul className="space-y-2 text-sm">
        <li className="flex items-center justify-between gap-2 rounded-xl border border-gray-100 px-3 py-2">
          <span className="inline-flex items-center gap-2">
            <ScrollText className="w-4 h-4 text-gray-500" />
            Deep report
          </span>
          {kit.report ? (
            <span className="text-xs font-semibold text-emerald-700">Ready</span>
          ) : (
            <button type="button" onClick={onOpenReport} className="text-xs font-semibold text-[var(--hidi-teal)]">
              Generate
            </button>
          )}
        </li>
        <li className="flex items-center justify-between gap-2 rounded-xl border border-gray-100 px-3 py-2">
          <span className="inline-flex items-center gap-2">
            <FileText className="w-4 h-4 text-gray-500" />
            Tailored CV
          </span>
          {kit.cv ? (
            <span className="text-xs font-semibold text-emerald-700">Ready</span>
          ) : (
            <button type="button" onClick={onOpenCv} className="text-xs font-semibold text-[var(--hidi-teal)]">
              Build CV
            </button>
          )}
        </li>
        <li className="flex items-center justify-between gap-2 rounded-xl border border-gray-100 px-3 py-2">
          <span>Employer listing</span>
          {kit.listingAvailable ? (
            <a
              href={kit.applyUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--hidi-teal)]"
            >
              Preview
              <ExternalLink className="w-3 h-3" />
            </a>
          ) : (
            <span className="text-xs text-amber-800">Unavailable</span>
          )}
        </li>
      </ul>

      {missing.length > 0 && !kit.alreadyTracked ? (
        <p className="text-xs text-amber-900 bg-amber-50 border border-amber-100 rounded-xl px-3 py-2">
          You can still apply, but the kit is missing a {missing.join(" and a ")}. Open listing is always free.
        </p>
      ) : null}

      {error ? <p className="text-sm text-red-600">{error}</p> : null}
      {message ? <p className="text-sm text-emerald-800">{message}</p> : null}

      <button
        type="button"
        disabled={busy || !kit.listingAvailable}
        onClick={() => void onConfirm()}
        className="w-full py-2.5 rounded-xl bg-gray-950 text-white text-sm font-semibold disabled:opacity-50"
      >
        {busy
          ? "Opening employer site…"
          : kit.alreadyTracked
            ? "Continue on employer site"
            : `Track and open listing (${applyCost} tokens)`}
      </button>
    </div>
  );
}
