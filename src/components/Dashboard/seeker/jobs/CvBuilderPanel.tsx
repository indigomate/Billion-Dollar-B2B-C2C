import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, FileText, Loader2 } from "lucide-react";
import {
  fetchJobCv,
  generateJobCv,
  saveJobCv,
} from "../../../../lib/placement/api";
import { downloadCvExport, fetchMasterCv, pasteMasterCv } from "../../../../lib/cv/api";
import { cvHasContent } from "../../../../lib/cv/health";
import type { CvExportFormat, MasterCv } from "../../../../lib/cv/types";
import { TokenPaywallError } from "../../../../lib/paywall";
import { relativeTime } from "../../../../lib/notification-routes";
import { jdAlignment } from "../../../../lib/placement/cv-align";
import { fitVerdictLabel } from "../../../../lib/placement/fit-verdict";
import { reportViewSummary } from "../../../../lib/placement/report-view";
import { sanitizeGeneratedLines } from "../../../../lib/plain-text";
import pricingTokens from "../../../../pricing_tokens.json";
import type { ParsedCv, SavedJobCv, SavedJobReport, TailoredCvDocument } from "../../../../lib/placement/types";
import { CvDropZone } from "../cv/CvDropZone";

const REPORT_COST = pricingTokens.token_actions.job_deep_match.tokens;
const CV_COST = pricingTokens.token_actions.tailored_cv.tokens;

export function CvBuilderPanel({
  jobId,
  jobTitle,
  onPaywall,
  onSaved,
}: {
  jobId: string;
  jobTitle: string;
  onPaywall: (err: TokenPaywallError) => void;
  onSaved: () => void;
}) {
  const [sourceText, setSourceText] = useState("");
  const [parsed, setParsed] = useState<ParsedCv | null>(null);
  const [cv, setCv] = useState<SavedJobCv | null>(null);
  const [master, setMaster] = useState<MasterCv | null>(null);
  const [useMaster, setUseMaster] = useState(true);
  const [document, setDocument] = useState<TailoredCvDocument | null>(null);
  const [report, setReport] = useState<SavedJobReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [phase, setPhase] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [exportBusy, setExportBusy] = useState<CvExportFormat | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [data, cvRes] = await Promise.all([
        fetchJobCv(jobId),
        fetchMasterCv().catch(() => ({ master: null as MasterCv | null, versionsCount: 0 })),
      ]);
      setCv(data.cv);
      setDocument(data.cv?.document ?? null);
      setParsed(data.cv?.parsed || data.vault?.parsed || null);
      setSourceText(data.cv?.sourceText || data.vault?.sourceText || "");
      setReport(data.report ?? null);
      setMaster(cvRes.master);
      setUseMaster(cvHasContent(cvRes.master?.document));
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Could not open CV builder");
    } finally {
      setLoading(false);
    }
  }, [jobId]);

  useEffect(() => {
    void load();
  }, [load]);

  const hasMaster = cvHasContent(master?.document);
  const alignment = useMemo(() => {
    if (!document || !parsed || !report) return null;
    return jdAlignment(document, parsed, report.report);
  }, [document, parsed, report]);

  const onMasterUploaded = (next: MasterCv) => {
    setMaster(next);
    setUseMaster(true);
    setSourceText(next.sourceText);
    setParsed(next.parsed);
    setError(null);
  };

  const onBuild = async () => {
    setBusy("generate");
    setError(null);
    setPhase(report ? "Writing an industry CV from your upload and the deep report…" : "Running the deep report against this job, then rewriting your CV…");
    try {
      let sourceForJob: string | undefined = hasMaster && useMaster ? undefined : sourceText;
      if (!(hasMaster && useMaster) && sourceText.trim().length >= 120) {
        const next = await pasteMasterCv(sourceText);
        setMaster(next);
        setUseMaster(true);
        setParsed(next.parsed);
        sourceForJob = undefined;
      }
      const result = await generateJobCv(jobId, sourceForJob);
      setCv(result.cv);
      setDocument(result.cv.document);
      setParsed(result.cv.parsed);
      if (result.report) setReport(result.report);
      onSaved();
    } catch (e: unknown) {
      if (e instanceof TokenPaywallError) {
        onPaywall(e);
      } else {
        setError(e instanceof Error ? e.message : "Generate failed");
      }
    } finally {
      setBusy(null);
      setPhase(null);
    }
  };

  const onSave = async () => {
    if (!document) return;
    setBusy("save");
    setError(null);
    try {
      const saved = await saveJobCv(jobId, document);
      setCv(saved);
      setDocument(saved.document);
      onSaved();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Save failed");
    } finally {
      setBusy(null);
    }
  };

  const onExport = async (format: CvExportFormat) => {
    if (!cv?.id) return;
    setExportBusy(format);
    setError(null);
    try {
      await downloadCvExport(format, cv.id);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Export failed");
    } finally {
      setExportBusy(null);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-10">
        <Loader2 className="w-5 h-5 animate-spin text-gray-400" />
      </div>
    );
  }

  const canGenerate = hasMaster && useMaster ? true : sourceText.trim().length >= 120;
  const tokenHint = report
    ? cv
      ? "Free to rebuild from the same upload"
      : `${CV_COST} tokens — uses the saved deep report`
    : `${REPORT_COST + CV_COST} tokens — deep report (${REPORT_COST}) then industry CV (${CV_COST})`;

  return (
    <div className="space-y-4">
      <ol className="grid grid-cols-3 gap-2 text-[10px] font-semibold uppercase tracking-wide text-gray-500">
        <li className={`rounded-lg px-2 py-1.5 ${hasMaster || sourceText.length >= 120 ? "bg-emerald-50 text-emerald-800" : "bg-gray-50"}`}>
          1. Upload
        </li>
        <li className={`rounded-lg px-2 py-1.5 ${report ? "bg-emerald-50 text-emerald-800" : "bg-gray-50"}`}>
          2. Deep report
        </li>
        <li className={`rounded-lg px-2 py-1.5 ${document ? "bg-emerald-50 text-emerald-800" : "bg-gray-50"}`}>
          3. Industry CV
        </li>
      </ol>

      <p className="text-sm text-gray-600 leading-relaxed">
        HIDI runs a deep report on this listing first, then rewrites your uploaded CV against that dossier. It will
        not invent employers, dates, degrees, or metrics. Export the finished file as Word or PDF.
      </p>

      {hasMaster && useMaster && master ? (
        <div className="rounded-xl border border-emerald-100 bg-emerald-50 px-3 py-3 flex items-start gap-3">
          <FileText className="w-4 h-4 mt-0.5 text-emerald-700 shrink-0" />
          <div className="min-w-0 flex-1 text-xs text-emerald-900">
            <p className="font-semibold">
              Using your uploaded CV · v{master.version}
              {master.health ? ` · health ${master.health.score}/100` : ""}
            </p>
            <p className="mt-0.5 text-emerald-800">
              {master.document.experience.length} roles · {master.document.skills.length} skills · updated{" "}
              {relativeTime(master.updatedAt)}.
            </p>
            <div className="mt-2 flex flex-wrap gap-3">
              <Link to="/dashboard/cv" className="font-semibold underline underline-offset-2">
                Edit in CV studio
              </Link>
              <button type="button" onClick={() => setUseMaster(false)} className="font-semibold underline underline-offset-2">
                Use different text for this job
              </button>
            </div>
          </div>
        </div>
      ) : (
        <>
          <CvDropZone compact onUploaded={onMasterUploaded} onError={setError} />
          <textarea
            value={sourceText}
            onChange={(e) => setSourceText(e.target.value)}
            placeholder="…or paste your current CV. It becomes your master CV too."
            className="w-full min-h-[140px] rounded-xl border border-gray-200 px-3 py-2 text-sm"
          />
          {hasMaster ? (
            <button type="button" onClick={() => setUseMaster(true)} className="text-xs font-semibold text-[var(--hidi-teal)]">
              ← Back to master CV
            </button>
          ) : null}
        </>
      )}

      <button
        type="button"
        disabled={Boolean(busy) || !canGenerate}
        onClick={() => void onBuild()}
        className="w-full py-2.5 rounded-xl bg-[var(--hidi-slate)] text-white text-sm font-semibold disabled:opacity-50"
      >
        {busy === "generate" ? phase || "Building…" : cv ? "Rebuild industry CV" : "Build industry CV"}
      </button>
      <p className="text-[11px] text-gray-500 -mt-2">{tokenHint}</p>

      {phase ? (
        <p className="flex items-center gap-2 text-xs text-gray-600">
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
          {phase}
        </p>
      ) : null}

      {error ? <p className="text-sm text-red-600">{error}</p> : null}

      {report ? (
        <div className="rounded-xl border border-gray-100 bg-gray-50 px-3 py-3 space-y-2">
          <p className="text-xs font-semibold text-[var(--hidi-slate)]">
            Deep report · {fitVerdictLabel(report.report.verdict)} · {report.report.matchScore}% fit
          </p>
          <p className="text-xs text-gray-600 leading-relaxed">{reportViewSummary(report.report)}</p>
          {report.report.cvRewriteBrief.length ? (
            <ul className="list-disc pl-4 text-xs text-gray-700 space-y-0.5">
              {sanitizeGeneratedLines(report.report.cvRewriteBrief).slice(0, 4).map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}

      {alignment ? (
        <div className="space-y-2">
          <p className="text-[10px] font-bold uppercase tracking-wide text-gray-500">Job description coverage</p>
          <div className="flex flex-wrap gap-1.5">
            {alignment.keywordHits.map((kw) => (
              <span key={`hit-${kw}`} className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800">
                <CheckCircle2 className="w-3 h-3" />
                {kw}
              </span>
            ))}
            {alignment.keywordGaps.map((kw) => (
              <span key={`gap-${kw}`} className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800">
                Missing: {kw}
              </span>
            ))}
          </div>
          <p className="text-[11px] text-gray-500">
            Green chips are on your source CV. Amber chips stay off the document — HIDI will not fake them.
          </p>
        </div>
      ) : null}

      {document ? (
        <div className="space-y-3 border-t border-gray-100 pt-4">
          <div className="flex flex-wrap gap-2">
            {(["pdf", "docx"] as CvExportFormat[]).map((format) => (
              <button
                key={format}
                type="button"
                disabled={Boolean(exportBusy) || !cv?.id}
                onClick={() => void onExport(format)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--hidi-slate)] text-white text-xs font-semibold disabled:opacity-50"
              >
                {exportBusy === format ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
                {format === "pdf" ? "Download PDF" : "Download Word"}
              </button>
            ))}
            <button
              type="button"
              disabled={Boolean(busy)}
              onClick={() => void onSave()}
              className="ml-auto px-3 py-1.5 rounded-lg border border-gray-200 text-xs font-semibold"
            >
              {busy === "save" ? "Saving…" : "Save edits"}
            </button>
          </div>
          <input
            value={document.fullName}
            onChange={(e) => setDocument({ ...document, fullName: e.target.value })}
            className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-semibold"
            placeholder="Full name"
          />
          <input
            value={document.headline}
            onChange={(e) => setDocument({ ...document, headline: e.target.value })}
            className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm"
            placeholder="Headline"
          />
          <textarea
            value={document.summary}
            onChange={(e) => setDocument({ ...document, summary: e.target.value })}
            className="w-full min-h-[90px] rounded-lg border border-gray-200 px-3 py-2 text-sm"
            placeholder="Summary"
          />
          <input
            value={document.skills.join(", ")}
            onChange={(e) =>
              setDocument({
                ...document,
                skills: e.target.value.split(",").map((s) => s.trim()).filter(Boolean),
              })
            }
            className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm"
            placeholder="Skills, comma separated"
          />
          {document.experience.map((role, index) => (
            <div key={`${role.company}-${index}`} className="rounded-xl border border-gray-100 p-3 space-y-2">
              <p className="text-xs font-semibold text-gray-800">
                {role.title} {role.company ? `· ${role.company}` : ""} {role.dates ? `· ${role.dates}` : ""}
              </p>
              <textarea
                value={role.bullets.join("\n")}
                onChange={(e) => {
                  const next = document.experience.map((item, i) =>
                    i === index ? { ...item, bullets: e.target.value.split("\n").filter(Boolean) } : item
                  );
                  setDocument({ ...document, experience: next });
                }}
                className="w-full min-h-[80px] rounded-lg border border-gray-200 px-3 py-2 text-sm"
              />
            </div>
          ))}
          <p className="text-[11px] text-gray-400">{document.truthfulnessNote}</p>
        </div>
      ) : null}
    </div>
  );
}
