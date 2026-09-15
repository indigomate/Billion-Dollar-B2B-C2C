import React, { useCallback, useEffect, useState } from "react";
import { Download, Loader2, Printer, Upload } from "lucide-react";
import {
  fetchJobCv,
  generateJobCv,
  parseJobCv,
  saveJobCv,
} from "../../../../lib/placement/api";
import { cvToMarkdown, cvToPrintableHtml } from "../../../../lib/placement/cv-markdown";
import { downloadTextFile, openPrintableHtml, slugFilePart } from "../../../../lib/placement/download";
import { TokenPaywallError } from "../../../../lib/account";
import type { ParsedCv, SavedJobCv, TailoredCvDocument } from "../../../../lib/placement/types";

async function readDroppedFile(file: File): Promise<string> {
  const name = file.name.toLowerCase();
  if (name.endsWith(".pdf") || name.endsWith(".doc") || name.endsWith(".docx")) {
    throw new Error("Paste the text from your PDF or Word file — file parse for those formats is not enabled yet.");
  }
  return file.text();
}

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
  const [document, setDocument] = useState<TailoredCvDocument | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchJobCv(jobId);
      setCv(data.cv);
      setDocument(data.cv?.document ?? null);
      setParsed(data.cv?.parsed || data.vault?.parsed || null);
      setSourceText(data.cv?.sourceText || data.vault?.sourceText || "");
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Could not open CV builder");
    } finally {
      setLoading(false);
    }
  }, [jobId]);

  useEffect(() => {
    void load();
  }, [load]);

  const onDropFiles = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    setError(null);
    try {
      const text = await readDroppedFile(file);
      setSourceText(text);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Could not read file");
    }
  };

  const onScan = async () => {
    setBusy("scan");
    setError(null);
    try {
      const result = await parseJobCv(jobId, sourceText);
      setParsed(result.parsed);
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
      const result = await generateJobCv(jobId, sourceText);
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

  return (
    <div className="space-y-4">
      <p className="text-sm text-gray-600 leading-relaxed">
        Drop your current CV, scan it, then spend 20 tokens to rewrite it for this role. HIDI will not invent
        employers, dates, or metrics.
      </p>

      <label
        className={`block rounded-xl border-2 border-dashed px-3 py-4 text-center text-xs ${
          dragOver ? "border-[var(--hidi-teal)] bg-emerald-50" : "border-gray-200 bg-gray-50"
        }`}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          void onDropFiles(e.dataTransfer.files);
        }}
      >
        <Upload className="w-4 h-4 mx-auto mb-1 text-gray-500" />
        Drop a .txt or .md file, or paste below. PDF/Word: copy the text into the box.
        <input
          type="file"
          accept=".txt,.md,.text,.pdf,.doc,.docx"
          className="hidden"
          onChange={(e) => void onDropFiles(e.target.files)}
        />
      </label>

      <textarea
        value={sourceText}
        onChange={(e) => setSourceText(e.target.value)}
        placeholder="Paste your current CV…"
        className="w-full min-h-[140px] rounded-xl border border-gray-200 px-3 py-2 text-sm"
      />

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={Boolean(busy) || sourceText.trim().length < 40}
          onClick={() => void onScan()}
          className="px-3 py-2 rounded-xl border border-gray-200 text-xs font-semibold disabled:opacity-50"
        >
          {busy === "scan" ? "Scanning…" : "Scan CV"}
        </button>
        <button
          type="button"
          disabled={Boolean(busy) || sourceText.trim().length < 40}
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
