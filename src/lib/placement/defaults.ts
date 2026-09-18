import { sanitizeGeneratedText } from "../plain-text";
import { REPORT_DISCLAIMER, type ParsedCv, type TailoredCvDocument } from "./types";

export function emptyParsedCv(rawText = ""): ParsedCv {
  return {
    fullName: "",
    headline: "",
    summary: "",
    location: "",
    contact: "",
    skills: [],
    experience: [],
    education: [],
    extras: [],
    rawText,
  };
}

export function emptyTailoredCv(source?: Partial<ParsedCv>): TailoredCvDocument {
  return {
    fullName: source?.fullName || "",
    headline: source?.headline || "",
    summary: source?.summary || "",
    location: source?.location || "",
    contact: source?.contact || "",
    skills: source?.skills || [],
    experience: source?.experience || [],
    education: source?.education || [],
    extras: source?.extras || [],
    truthfulnessNote:
      "HIDI rewrites wording and keyword emphasis. It must not invent employers, dates, degrees, or metrics.",
    generatedBy: "rules",
  };
}

export function clampScore(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function asStringArray(value: unknown, fallback: string[] = []): string[] {
  if (!Array.isArray(value)) return fallback;
  return value.map((item) => sanitizeGeneratedText(item)).filter(Boolean);
}

export function defaultDisclaimer(value?: unknown): string {
  const text = sanitizeGeneratedText(value);
  return text || REPORT_DISCLAIMER;
}
