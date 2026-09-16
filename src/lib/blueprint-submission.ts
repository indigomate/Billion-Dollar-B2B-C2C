/**
 * Earner blueprint intake. A blueprint is a paid asset, so the bar to list one
 * is deliberately higher than "title + PDF": the earner must document the
 * placement they actually achieved and what a seeker gets for the price.
 * Every submission is held as `pending` until an admin approves it.
 */

export type BlueprintReviewStatus = "pending" | "active" | "rejected" | "archived";

export const EXPERIENCE_LEVELS = [
  "Entry / graduate (0–2 yrs)",
  "Mid-level (3–5 yrs)",
  "Senior (6–10 yrs)",
  "Lead / principal (10+ yrs)",
] as const;

export const WORK_MODES = ["On-site", "Hybrid", "Remote"] as const;

export const INDUSTRY_TRACKS = [
  "Software & IT",
  "Healthcare & Nursing",
  "Finance & Accounting",
  "Engineering",
  "Education",
  "Skilled trades",
  "Hospitality & care",
  "Logistics & supply chain",
  "Other",
] as const;

export const BLUEPRINT_MIN_PRICE_USD = 19;
export const BLUEPRINT_MAX_PRICE_USD = 499;
export const MIN_DESCRIPTION_CHARS = 200;
export const MIN_WHATS_INSIDE = 3;
export const MIN_TIMELINE_WEEKS = 1;
export const MAX_TIMELINE_WEEKS = 104;

/** Structured facts behind a blueprint. Stored as jsonb; free text stays in columns. */
export type BlueprintSubmission = {
  origin_country: string;
  visa_route: string;
  year_placed: number;
  experience_level: string;
  work_mode: string;
  salary_band: string;
  timeline_weeks: number;
  whats_inside: string[];
  proof_url: string;
  proof_note: string;
  sponsorship_required: boolean;
};

export type BlueprintSubmissionInput = {
  role_title: string;
  company_name: string;
  destination_country: string;
  industry_track: string;
  description_text: string;
  token_price: string | number;
  blueprint_document_url: string;
  submission: Partial<BlueprintSubmission>;
};

export type BlueprintFieldErrors = Partial<Record<keyof BlueprintSubmissionInput | keyof BlueprintSubmission, string>>;

function text(v: unknown): string {
  return typeof v === "string" ? v.trim() : "";
}

function isHttpUrl(v: string): boolean {
  try {
    const u = new URL(v);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

export function normalizeWhatsInside(raw: unknown): string[] {
  const list = Array.isArray(raw) ? raw : typeof raw === "string" ? raw.split("\n") : [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of list) {
    const t = text(item).replace(/^[-•*]\s*/, "");
    if (!t || seen.has(t.toLowerCase())) continue;
    seen.add(t.toLowerCase());
    out.push(t);
  }
  return out.slice(0, 12);
}

/** Returns a clean submission and a map of field errors (empty when valid). */
export function validateBlueprintSubmission(input: BlueprintSubmissionInput): {
  errors: BlueprintFieldErrors;
  submission: BlueprintSubmission;
  price: number;
} {
  const errors: BlueprintFieldErrors = {};
  const s = input.submission || {};
  const currentYear = new Date().getFullYear();

  if (text(input.role_title).length < 3) errors.role_title = "Enter the exact role title you were hired for.";
  if (text(input.company_name).length < 2) errors.company_name = "Name the employer. Seekers pay for a real placement.";
  if (!text(input.destination_country)) errors.destination_country = "Choose the country you were placed in.";
  if (!text(input.industry_track)) errors.industry_track = "Pick the closest industry track.";
  if (text(input.description_text).length < MIN_DESCRIPTION_CHARS) {
    errors.description_text = `Describe the path in at least ${MIN_DESCRIPTION_CHARS} characters: how you found the role, the process, and what surprised you.`;
  }

  const price = Number(input.token_price);
  if (!Number.isFinite(price) || price < BLUEPRINT_MIN_PRICE_USD || price > BLUEPRINT_MAX_PRICE_USD) {
    errors.token_price = `Price must be between $${BLUEPRINT_MIN_PRICE_USD} and $${BLUEPRINT_MAX_PRICE_USD}.`;
  }

  const doc = text(input.blueprint_document_url);
  if (!doc) errors.blueprint_document_url = "Upload the blueprint document. Listings without a document are not reviewed.";
  else if (!isHttpUrl(doc)) errors.blueprint_document_url = "Document link must be a valid https URL.";

  if (!text(s.origin_country)) errors.origin_country = "Where were you applying from?";
  if (text(s.visa_route).length < 3) errors.visa_route = "Name the visa or work-authorisation route you used.";

  const year = Number(s.year_placed);
  if (!Number.isInteger(year) || year < currentYear - 10 || year > currentYear) {
    errors.year_placed = `Placement year must be between ${currentYear - 10} and ${currentYear}.`;
  }

  if (!text(s.experience_level)) errors.experience_level = "Select your experience level at the time.";
  if (!text(s.work_mode)) errors.work_mode = "Select the work mode.";
  if (text(s.salary_band).length < 3) errors.salary_band = "Give a realistic salary band (e.g. £38k–£45k).";

  const weeks = Number(s.timeline_weeks);
  if (!Number.isInteger(weeks) || weeks < MIN_TIMELINE_WEEKS || weeks > MAX_TIMELINE_WEEKS) {
    errors.timeline_weeks = "How many weeks from first application to signed offer?";
  }

  const whatsInside = normalizeWhatsInside(s.whats_inside);
  if (whatsInside.length < MIN_WHATS_INSIDE) {
    errors.whats_inside = `List at least ${MIN_WHATS_INSIDE} concrete things a seeker gets (templates, contacts, scripts, timelines).`;
  }

  const proof = text(s.proof_url);
  if (!proof) errors.proof_url = "Add proof of placement (offer letter, visa grant, or LinkedIn role). Reviewers only see this.";
  else if (!isHttpUrl(proof)) errors.proof_url = "Proof link must be a valid https URL.";

  return {
    errors,
    price: Number.isFinite(price) ? Math.round(price * 100) / 100 : 0,
    submission: {
      origin_country: text(s.origin_country),
      visa_route: text(s.visa_route),
      year_placed: Number.isInteger(year) ? year : 0,
      experience_level: text(s.experience_level),
      work_mode: text(s.work_mode),
      salary_band: text(s.salary_band),
      timeline_weeks: Number.isInteger(weeks) ? weeks : 0,
      whats_inside: whatsInside,
      proof_url: proof,
      proof_note: text(s.proof_note).slice(0, 500),
      sponsorship_required: Boolean(s.sponsorship_required),
    },
  };
}

export function hasBlueprintErrors(errors: BlueprintFieldErrors): boolean {
  return Object.keys(errors).length > 0;
}

export function blueprintStatusLabel(status: string | undefined): {
  label: string;
  tone: "amber" | "emerald" | "red" | "gray";
} {
  switch (status as BlueprintReviewStatus | undefined) {
    case "pending":
      return { label: "Under review", tone: "amber" };
    case "active":
      return { label: "Live in marketplace", tone: "emerald" };
    case "rejected":
      return { label: "Needs changes", tone: "red" };
    case "archived":
      return { label: "Archived", tone: "gray" };
    case undefined:
      return { label: "Draft", tone: "gray" };
    default: {
      const exhaustive: never = status as never;
      return exhaustive;
    }
  }
}

/** Statuses an earner may still edit and resubmit. */
export function isEditableBlueprintStatus(status: string | undefined): boolean {
  return status === "pending" || status === "rejected";
}
