import type { ParsedCv, TailoredCvDocument } from "../placement/types";

export type CvHealthBand = "strong" | "solid" | "needs-work" | "thin";

export type CvHealthCheck = {
  id: string;
  label: string;
  /** Shown when the check fails: what to do about it */
  hint: string;
  ok: boolean;
  weight: number;
};

export type CvHealth = {
  score: number;
  band: CvHealthBand;
  checks: CvHealthCheck[];
  /** The failed checks, heaviest first — "fix this next" */
  priorities: CvHealthCheck[];
  wordCount: number;
  computedAt: string;
};

export type MasterCv = {
  document: TailoredCvDocument;
  parsed: ParsedCv | null;
  sourceText: string;
  fileName: string | null;
  fileType: string | null;
  fileSize: number | null;
  version: number;
  health: CvHealth | null;
  updatedAt: string;
};

export type CvVersion = {
  id: string;
  jobId: string;
  jobTitle: string;
  company: string;
  location: string;
  applicationStatus: string | null;
  headline: string;
  createdAt: string;
  updatedAt: string;
};

export type CvExportFormat = "pdf" | "docx" | "md";

export const CV_ACCEPTED_EXTENSIONS = [".pdf", ".docx", ".txt", ".md"] as const;
export const CV_MAX_FILE_BYTES = 8 * 1024 * 1024;
