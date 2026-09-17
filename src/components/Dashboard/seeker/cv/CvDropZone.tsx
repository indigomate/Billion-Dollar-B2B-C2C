import React, { useRef, useState } from "react";
import { FileText, Loader2, Upload } from "lucide-react";
import { isAcceptedCvFile, uploadMasterCv } from "../../../../lib/cv/api";
import type { MasterCv } from "../../../../lib/cv/types";

/**
 * Drop / pick a CV file (PDF, Word, text, markdown). The server extracts the
 * text, parses it and replaces the seeker's master CV.
 */
export function CvDropZone({
  onUploaded,
  onError,
  compact = false,
  current,
}: {
  onUploaded: (master: MasterCv) => void;
  onError: (message: string) => void;
  compact?: boolean;
  current?: { fileName: string | null; version: number; updatedAt: string } | null;
}) {
  const [dragOver, setDragOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const handleFiles = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    const rejection = isAcceptedCvFile(file);
    if (rejection) {
      onError(rejection);
      return;
    }
    setBusy(true);
    try {
      const master = await uploadMasterCv(file);
      onUploaded(master);
    } catch (e: unknown) {
      onError(e instanceof Error ? e.message : "Could not read that file");
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <label
      className={`block cursor-pointer rounded-2xl border-2 border-dashed text-center transition ${
        compact ? "px-3 py-4" : "px-4 py-8"
      } ${dragOver ? "border-[var(--hidi-teal)] bg-emerald-50" : "border-gray-200 bg-gray-50 hover:border-gray-300"}`}
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        void handleFiles(e.dataTransfer.files);
      }}
    >
      {busy ? (
        <Loader2 className={`mx-auto animate-spin text-[var(--hidi-teal)] ${compact ? "w-4 h-4 mb-1" : "w-6 h-6 mb-2"}`} />
      ) : current?.fileName ? (
        <FileText className={`mx-auto text-[var(--hidi-teal)] ${compact ? "w-4 h-4 mb-1" : "w-6 h-6 mb-2"}`} />
      ) : (
        <Upload className={`mx-auto text-gray-500 ${compact ? "w-4 h-4 mb-1" : "w-6 h-6 mb-2"}`} />
      )}
      {busy ? (
        <p className={`${compact ? "text-xs" : "text-sm"} font-semibold text-gray-700`}>Reading your CV…</p>
      ) : current?.fileName ? (
        <>
          <p className={`${compact ? "text-xs" : "text-sm"} font-semibold text-gray-800 truncate`}>{current.fileName}</p>
          <p className="text-[11px] text-gray-500 mt-0.5">
            v{current.version} · drop a new file to replace it
          </p>
        </>
      ) : (
        <>
          <p className={`${compact ? "text-xs" : "text-sm"} font-semibold text-gray-800`}>
            Drop your CV here or tap to choose
          </p>
          <p className="text-[11px] text-gray-500 mt-0.5">PDF, Word (.docx), .txt or .md · up to 8 MB</p>
        </>
      )}
      <input
        ref={inputRef}
        type="file"
        accept=".pdf,.docx,.txt,.md,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain,text/markdown"
        className="hidden"
        disabled={busy}
        onChange={(e) => void handleFiles(e.target.files)}
      />
    </label>
  );
}
