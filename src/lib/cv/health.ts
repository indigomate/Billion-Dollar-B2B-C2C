import type { TailoredCvDocument } from "../placement/types";
import { TRACKS, normalizeCountry, normalizeTrack } from "../route";
import type { CvHealth, CvHealthBand, CvHealthCheck } from "./types";

export type CvHealthContext = {
  targetRole?: string | null;
  track?: string | null;
  destination?: string | null;
};

/** Markets where a photo, date of birth or marital status on a CV hurts the candidate. */
const NO_PERSONAL_DATA_MARKETS = new Set([
  "united kingdom",
  "ireland",
  "canada",
  "united states",
  "australia",
  "new zealand",
  "netherlands",
  "sweden",
  "norway",
  "denmark",
  "finland",
]);

const QUANTIFIED = /(\d+(\.\d+)?\s*%|\$|£|€|₦|R\s?\d|\b\d{1,3}(,\d{3})+\b|\b\d+\s*(k|m|bn|x|users|customers|clients|people|teams?|engineers|stores|countries|markets|hours|days|weeks|months)\b)/i;
const DATE_RANGE = /\b(19|20)\d{2}\b.*(\b(19|20)\d{2}\b|present|current|now|today)/i;
const PERSONAL_DATA = /\b(date of birth|d\.o\.b|dob|marital status|married|single|nationality|religion|passport (no|number)|photo)\b/i;

function words(text: string): number {
  return text.split(/\s+/).filter(Boolean).length;
}

export function cvWordCount(cv: TailoredCvDocument): number {
  const parts = [
    cv.fullName,
    cv.headline,
    cv.summary,
    cv.location,
    cv.contact,
    cv.skills.join(" "),
    cv.education.join(" "),
    cv.extras.join(" "),
    ...cv.experience.flatMap((r) => [r.title, r.company, r.dates, ...r.bullets]),
  ];
  return words(parts.filter(Boolean).join(" "));
}

function trackVocabulary(track: string | null | undefined): string[] {
  const id = normalizeTrack(track);
  if (!id) return [];
  const entry = TRACKS.find((t) => t.id === id);
  return entry ? [...entry.aliases, entry.label.toLowerCase()] : [];
}

function bandFor(score: number): CvHealthBand {
  if (score >= 80) return "strong";
  if (score >= 60) return "solid";
  if (score >= 35) return "needs-work";
  return "thin";
}

export function healthBandLabel(band: CvHealthBand): string {
  switch (band) {
    case "strong":
      return "Strong";
    case "solid":
      return "Solid";
    case "needs-work":
      return "Needs work";
    case "thin":
      return "Thin";
    default: {
      const exhaustive: never = band;
      return exhaustive;
    }
  }
}

/**
 * Deterministic CV health score. No LLM, no tokens: recruiters and ATS
 * parsers reward the same handful of things and this checks for them.
 */
export function scoreCvHealth(cv: TailoredCvDocument, ctx: CvHealthContext = {}): CvHealth {
  const allBullets = cv.experience.flatMap((r) => r.bullets);
  const quantified = allBullets.filter((b) => QUANTIFIED.test(b)).length;
  const datedRoles = cv.experience.filter((r) => DATE_RANGE.test(r.dates || r.title)).length;
  const rolesWithBullets = cv.experience.filter((r) => r.bullets.length >= 2).length;
  const wordCount = cvWordCount(cv);
  const destination = normalizeCountry(ctx.destination).toLowerCase();
  const everything = [
    cv.summary,
    cv.headline,
    ...cv.extras,
    ...cv.education,
    ...allBullets,
  ]
    .join(" ")
    .toLowerCase();
  const vocab = trackVocabulary(ctx.track);
  const skillText = [...cv.skills, cv.headline, cv.summary].join(" ").toLowerCase();
  const vocabHits = vocab.filter((v) => skillText.includes(v)).length;
  const role = (ctx.targetRole || "").trim().toLowerCase();
  const roleWords = role.split(/[^a-z0-9+#.]+/).filter((w) => w.length > 2);
  const roleMentioned =
    roleWords.length === 0 ||
    roleWords.filter((w) => `${cv.headline} ${cv.summary}`.toLowerCase().includes(w)).length >=
      Math.min(2, roleWords.length);

  const checks: CvHealthCheck[] = [
    {
      id: "contact",
      label: "Email or LinkedIn on the CV",
      hint: "Add an email and a LinkedIn URL under your name — recruiters copy it straight from the file.",
      ok: /@|linkedin\.com/i.test(cv.contact),
      weight: 8,
    },
    {
      id: "headline",
      label: "One-line headline",
      hint: "Put your target title under your name, e.g. “Registered Nurse · NMC-registered · 6 years acute care”.",
      ok: cv.headline.trim().length >= 8,
      weight: 6,
    },
    {
      id: "headline-role",
      label: role ? `Headline or summary names “${ctx.targetRole}”` : "Headline names your target role",
      hint: "ATS filters look for the role title you are applying for. Say it in the headline or the first line.",
      ok: roleMentioned,
      weight: 8,
    },
    {
      id: "summary",
      label: "Summary of 2–4 sentences",
      hint: "Write 40–90 words: who you are, the outcome you deliver, and the move you are making.",
      ok: words(cv.summary) >= 25 && words(cv.summary) <= 120,
      weight: 8,
    },
    {
      id: "roles",
      label: "At least two roles listed",
      hint: "List every relevant role, including contracts and internships, with employer and title.",
      ok: cv.experience.length >= 2,
      weight: 10,
    },
    {
      id: "dates",
      label: "Every role has a date range",
      hint: "Use “Mar 2021 — Present”. Gaps are fine; missing dates get a CV rejected.",
      ok: cv.experience.length > 0 && datedRoles === cv.experience.length,
      weight: 10,
    },
    {
      id: "bullets",
      label: "Each role has 2+ achievement bullets",
      hint: "Two to five bullets per role. Start with a verb, end with the result.",
      ok: cv.experience.length > 0 && rolesWithBullets === cv.experience.length,
      weight: 10,
    },
    {
      id: "quantified",
      label: "Half of your bullets carry a number",
      hint: "Add scale or result: “cut onboarding time 30%”, “supported 40 patients per shift”, “£2m budget”.",
      ok: allBullets.length > 0 && quantified / allBullets.length >= 0.5,
      weight: 12,
    },
    {
      id: "skills",
      label: "8–20 skills listed",
      hint: "Mirror the words employers use in listings. Tools, certifications, methods — not adjectives.",
      ok: cv.skills.length >= 8 && cv.skills.length <= 25,
      weight: 8,
    },
    {
      id: "track-vocab",
      label: ctx.track ? "Skills match your industry track" : "Skills match a recognisable track",
      hint: "Recruiters on your route scan for their industry's vocabulary. Add the tools and standards of your track.",
      ok: vocab.length === 0 || vocabHits >= 2,
      weight: 6,
    },
    {
      id: "education",
      label: "Education or certification present",
      hint: "One line per qualification: award, institution, year. Add licences and registrations here too.",
      ok: cv.education.length >= 1,
      weight: 6,
    },
    {
      id: "length",
      label: "350–900 words (1–2 pages)",
      hint:
        wordCount < 350
          ? "Too short to be taken seriously. Expand bullets with what you did and what changed."
          : "Trim to two pages. Cut roles older than 10–12 years to one line each.",
      ok: wordCount >= 350 && wordCount <= 900,
      weight: 8,
    },
    {
      id: "personal-data",
      label: NO_PERSONAL_DATA_MARKETS.has(destination)
        ? `No photo, date of birth or marital status (${ctx.destination})`
        : "No unnecessary personal data",
      hint: "Employers in your destination screen these out for bias compliance. Remove them.",
      ok: !PERSONAL_DATA.test(everything),
      weight: NO_PERSONAL_DATA_MARKETS.has(destination) ? 6 : 2,
    },
  ];

  const total = checks.reduce((sum, c) => sum + c.weight, 0);
  const earned = checks.filter((c) => c.ok).reduce((sum, c) => sum + c.weight, 0);
  const score = Math.round((earned / total) * 100);
  const priorities = checks.filter((c) => !c.ok).sort((a, b) => b.weight - a.weight);

  return {
    score,
    band: bandFor(score),
    checks,
    priorities,
    wordCount,
    computedAt: new Date().toISOString(),
  };
}

/** True when a document has enough in it to be worth scoring or tailoring. */
export function cvHasContent(cv: TailoredCvDocument | null | undefined): boolean {
  if (!cv) return false;
  return Boolean(cv.summary.trim() || cv.experience.length || cv.skills.length);
}
