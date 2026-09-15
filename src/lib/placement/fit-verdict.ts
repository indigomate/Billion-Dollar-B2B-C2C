import { FIT_VERDICTS, type FitVerdict } from "./types";

export function isFitVerdict(value: string): value is FitVerdict {
  return (FIT_VERDICTS as readonly string[]).includes(value);
}

export function normalizeFitVerdict(value: string | null | undefined, matchScore: number): FitVerdict {
  const raw = (value || "").trim().toLowerCase();
  if (isFitVerdict(raw)) return raw;
  if (matchScore >= 70) return "pursue";
  if (matchScore >= 45) return "maybe";
  return "skip";
}

export function fitVerdictLabel(verdict: FitVerdict): string {
  switch (verdict) {
    case "pursue":
      return "Pursue";
    case "maybe":
      return "Maybe";
    case "skip":
      return "Skip";
    default: {
      const exhaustive: never = verdict;
      return exhaustive;
    }
  }
}
