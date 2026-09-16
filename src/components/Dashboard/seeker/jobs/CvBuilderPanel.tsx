import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Download, FileText, Loader2, Printer } from "lucide-react";
import {
  fetchJobCv,
  generateJobCv,
  parseJobCv,
  saveJobCv,
} from "../../../../lib/placement/api";
import { fetchMasterCv, pasteMasterCv } from "../../../../lib/cv/api";
import { cvHasContent } from "../../../../lib/cv/health";
import type { MasterCv } from "../../../../lib/cv/types";
import { cvToMarkdown, cvToPrintableHtml } from "../../../../lib/placement/cv-markdown";
import { downloadTextFile, openPrintableHtml, slugFilePart } from "../../../../lib/placement/download";
import { TokenPaywallError } from "../../../../lib/account";
import { relativeTime } from "../../../../lib/notification-routes";
import type { ParsedCv, SavedJobCv, TailoredCvDocument } from "../../../../lib/placement/types";
import { CvDropZone } from "../cv/CvDropZone";

export function CvBuilderPanel({
  jobId,
  jobTitle,
  onPaywall,
  onSaved,
}: {
  jobId: string;
  jobTitle: string;
  onPaywall: (message: string) => void;
  onSaved: () => void;
}) {
  const [sourceText, setSourceText] = useState("");
  const [parsed, setParsed] = useState<ParsedCv | null>(null);
  const [cv, setCv] = useState<SavedJobCv | null>(null);
  const [master, setMaster] = useState<MasterCv | null>(null);
  const [useMaster, setUseMaster] = useState(true);
  const [document, setDocument] = useState<TailoredCvDocument | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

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

  const onMasterUploaded = (next: MasterCv) => {
    setMaster(next);
    setUseMaster(true);
    setSourceText(next.sourceText);
    setParsed(next.parsed);
    setError(null);
  };

  const onScan = async () => {
    setBusy("scan");
    setError(null);
    try {
      if (!hasMaster || !useMaster) {
        // Pasting here also seeds the master CV, so the seeker never pastes twice.
        const next = await pasteMasterCv(sourceText);
        setMaster(next);
        setParsed(next.parsed);
        setUseMaster(true);
      } else {
        const result = await parseJobCv(jobId, sourceText);
        setParsed(result.parsed);
      }
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Scan failed");
    } finally {
      setBusy(null);
    }
  };

  const onGenerate = async () => {
    setBusy("generate");
    setError(null);
    try {
      const result = await generateJobCv(jobId, hasMaster && useMaster ? undefined : sourceText);
      setCv(result.cv);
      setDocument(result.cv.document);
      setParsed(result.cv.parsed);
      onSaved();
    } catch (e: unknown) {
      if (e instanceof TokenPaywallError) {
        onPaywall(e.message);
      } else {
        setError(e instanceof Error ? e.message : "Generate failed");
      }
    } finally {
      setBusy(null);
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

  if (loading) {
    return (
      <div className="flex justify-center py-10">
        <Loader2 className="w-5 h-5 animate-spin text-gray-400" />
      </div>
    );
  }

  const canGenerate = hasMaster && useMaster ? true : sourceText.trim().length >= 120;

  return (
    <div className="space-y-4">
      <p className="text-sm text-gray-600 leading-relaxed">
        HIDI rewrites your master CV for this role — 20 tokens, free to regenerate afterwards. It will not invent
        employers, dates, or metrics.
      </p>

      {hasMaster && useMaster && master ? (
        <div className="rounded-xl border border-emerald-100 bg-emerald-50 px-3 py-3 flex items-start gap-3">
          <FileText className="w-4 h-4 mt-0.5 text-emerald-700 shrink-0" />
          <div className="min-w-0 flex-1 text-xs text-emerald-900">
            <p className="font-semibold">
              Using your master CV · v{master.version}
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

      <div className="flex flex-wrap gap-2">
        {!(hasMaster && useMaster) ? (
          <button
            type="button"
            disabled={Boolean(busy) || sourceText.trim().length < 120}
            onClick={() => void onScan()}
            className="px-3 py-2 rounded-xl border border-gray-200 text-xs font-semibold disabled:opacity-50"
          >
            {busy === "scan" ? "Scanning…" : "Scan CV"}
          </button>
        ) : null}
        <button
          type="button"
          disabled={Boolean(busy) || !canGenerate}
          onClick={() => void onGenerate()}
          className="px-3 py-2 rounded-xl bg-[var(--hidi-slate)] text-white text-xs font-semibold disabled:opacity-50"
        >
          {busy === "generate" ? "Writing CV…" : cv ? "Regenerate (free after first spend)" : "Generate tailored CV (20 tokens)"}
        </button>
      </div>

      {parsed ? (
        <div className="rounded-xl bg-gray-50 px-3 py-2 text-xs text-gray-600">
          Scanned {parsed.fullName || "unnamed CV"} · {parsed.experience.length} roles · {parsed.skills.length}{" "}
          skills. Fix the source text if anything looks wrong before you generate.
        </div>
      ) : null}

      {error ? <p className="text-sm text-red-600">{error}</p> : null}

      {document ? (
        <div className="space-y-3 border-t border-gray-100 pt-4">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() =>
                downloadTextFile(`${slugFilePart(jobTitle)}-cv.md`, cv?.markdown || cvToMarkdown(document))
              }
              className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--hidi-teal)]"
            >
              <Download className="w-3.5 h-3.5" />
              Download
            </button>
            <button
              type="button"
              onClick={() => openPrintableHtml(`${jobTitle} CV`, cvToPrintableHtml(document))}
              className="inline-flex items-center gap-1 text-xs font-semibold text-gray-700"
            >
              <Printer className="w-3.5 h-3.5" />
              Print / PDF
            </button>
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
                {role.title} {role.company ? `· ${role.company}` : ""}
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
