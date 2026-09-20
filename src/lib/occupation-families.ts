import { htmlToPlainText } from "./plain-text";
import { normalizeTrack } from "./route";

export const OCCUPATION_FAMILIES = [
  "software",
  "data",
  "it_ops",
  "qa",
  "design",
  "product",
  "healthcare",
  "nursing",
  "education",
  "finance",
  "accounting",
  "sales",
  "marketing",
  "customer_support",
  "ops",
  "hr",
  "legal",
  "trades",
  "hospitality",
  "science",
  "engineering",
  "logistics",
  "other",
] as const;

export type OccupationFamily = (typeof OCCUPATION_FAMILIES)[number];

const ADJACENT: Record<OccupationFamily, OccupationFamily[]> = {
  software: ["data", "it_ops", "qa", "product", "design"],
  data: ["software", "product", "science"],
  it_ops: ["software", "qa"],
  qa: ["software", "it_ops"],
  design: ["product", "software", "marketing"],
  product: ["software", "design", "data", "marketing"],
  healthcare: ["nursing", "science"],
  nursing: ["healthcare"],
  education: [],
  finance: ["accounting", "sales"],
  accounting: ["finance"],
  sales: ["ops", "marketing", "finance", "customer_support"],
  marketing: ["sales", "product", "design"],
  customer_support: ["sales", "ops"],
  ops: ["sales", "hr", "customer_support"],
  hr: ["ops"],
  legal: [],
  trades: ["ops"],
  hospitality: ["ops", "customer_support"],
  science: ["healthcare", "data"],
  engineering: [],
  logistics: [],
  other: [],
};

const FAMILY_KEYWORDS: Array<{ family: OccupationFamily; keywords: string[] }> = [
  {
    family: "nursing",
    keywords: ["nurse", "nursing", "rn ", "lpn", "midwife", "midwifery", "cna"],
  },
  {
    family: "education",
    keywords: [
      "teacher",
      "teaching",
      "educator",
      "lecturer",
      "professor",
      "school ",
      "classroom",
      "headteacher",
      "tutor",
      "curriculum",
      "primary school",
      "secondary school",
      "kindergarten",
    ],
  },
  {
    family: "legal",
    keywords: ["lawyer", "attorney", "solicitor", "barrister", "paralegal", "counsel", "legal counsel", "litigation"],
  },
  {
    family: "accounting",
    keywords: ["accountant", "accounting", "bookkeeper", "audit", "auditor", "controller", "cpa", "chartered accountant"],
  },
  {
    family: "finance",
    keywords: [
      "financial analyst",
      "investment",
      "banker",
      "banking",
      "underwriter",
      "actuary",
      "treasury",
      "fintech",
      "credit analyst",
    ],
  },
  {
    family: "data",
    keywords: [
      "data scientist",
      "data engineer",
      "data analyst",
      "machine learning",
      "ml engineer",
      "analytics",
      "bi analyst",
      "statistician",
    ],
  },
  {
    family: "qa",
    keywords: ["qa engineer", "quality assurance", "test engineer", "sdet", "automation tester", "qa analyst"],
  },
  {
    family: "it_ops",
    keywords: [
      "devops",
      "sre",
      "site reliability",
      "sysadmin",
      "system administrator",
      "cloud engineer",
      "infrastructure",
      "platform engineer",
      "it support",
      "helpdesk",
      "help desk",
      "network engineer",
    ],
  },
  {
    family: "software",
    keywords: [
      "software engineer",
      "software developer",
      "frontend",
      "front-end",
      "front end",
      "backend",
      "back-end",
      "full stack",
      "fullstack",
      "web developer",
      "mobile developer",
      "ios engineer",
      "android engineer",
      "react",
      "javascript",
      "typescript",
      "node.js",
      "golang",
      "java engineer",
      "python developer",
      "programmer",
      "engineering manager",
    ],
  },
  {
    family: "design",
    keywords: ["product designer", "ux designer", "ui designer", "graphic designer", "visual designer", "figma"],
  },
  {
    family: "product",
    keywords: ["product manager", "product owner", "program manager", "technical pm"],
  },
  {
    family: "healthcare",
    keywords: [
      "physician",
      "doctor",
      "clinician",
      "pharmacist",
      "physiotherapist",
      "therapist",
      "medical",
      "hospital",
      "radiographer",
      "dentist",
    ],
  },
  {
    family: "marketing",
    keywords: ["marketing", "seo ", "content marketer", "brand manager", "growth marketer", "copywriter", "social media"],
  },
  {
    family: "sales",
    keywords: ["account executive", "sales", "business development", "sdr", "bdr", "account manager", "quota"],
  },
  {
    family: "customer_support",
    keywords: ["customer success", "customer support", "customer service", "support specialist"],
  },
  {
    family: "hr",
    keywords: ["recruiter", "human resources", "people operations", "talent acquisition", "hr manager"],
  },
  {
    family: "ops",
    keywords: ["operations", "project manager", "office manager"],
  },
  {
    family: "trades",
    keywords: ["electrician", "plumber", "welder", "carpenter", "mechanic ", "technician", "hvac", "construction"],
  },
  {
    family: "hospitality",
    keywords: ["chef", "cook", "hotel", "hospitality", "waiter", "bartender", "restaurant"],
  },
  {
    family: "science",
    keywords: ["research scientist", "chemist", "biologist", "lab technician", "laboratory", "phd"],
  },
  {
    family: "engineering",
    keywords: [
      "mechanical engineer",
      "civil engineer",
      "electrical engineer",
      "chemical engineer",
      "structural engineer",
      "manufacturing engineer",
      "industrial engineer",
      "mechatronics",
      "aerospace engineer",
    ],
  },
  {
    family: "logistics",
    keywords: [
      "logistics",
      "supply chain",
      "warehouse",
      "freight",
      "procurement",
      "truck driver",
      "hgv",
      "transport coordinator",
    ],
  },
];

function isOccupationFamily(value: string): value is OccupationFamily {
  return (OCCUPATION_FAMILIES as readonly string[]).includes(value);
}

export function adjacentFamilies(family: OccupationFamily): OccupationFamily[] {
  return ADJACENT[family] ?? [];
}

const IT_FAMILIES: OccupationFamily[] = ["software", "data", "it_ops", "qa", "design", "product"];
const HEALTH_FAMILIES: OccupationFamily[] = ["healthcare", "nursing"];
const FINANCE_FAMILIES: OccupationFamily[] = ["finance", "accounting"];

/**
 * Onboarding/settings industry track → job families that belong to that industry.
 * Adjacent careers in a different industry are not included.
 */
export function familiesForIndustryTrack(track: string | null | undefined): OccupationFamily[] {
  const id = normalizeTrack(track);
  switch (id) {
    case "it":
      return [...IT_FAMILIES];
    case "healthcare":
      return [...HEALTH_FAMILIES];
    case "finance":
      return [...FINANCE_FAMILIES];
    case "engineering":
      return ["engineering"];
    case "education":
      return ["education"];
    case "trades":
      return ["trades"];
    case "hospitality":
      return ["hospitality"];
    case "logistics":
      return ["logistics"];
    case "other":
      return [];
    case "":
      return [];
    default: {
      const exhaustive: never = id;
      return exhaustive;
    }
  }
}

export function clusterForFamily(family: OccupationFamily): OccupationFamily[] {
  if (IT_FAMILIES.includes(family)) return [...IT_FAMILIES];
  if (HEALTH_FAMILIES.includes(family)) return [...HEALTH_FAMILIES];
  if (FINANCE_FAMILIES.includes(family)) return [...FINANCE_FAMILIES];
  if (family === "other") return [];
  return [family];
}

/** Strict industry families for a classified occupation. No cross-industry adjacents. */
export function feedFamiliesFor(family: OccupationFamily | null): OccupationFamily[] {
  if (!family || family === "other") return [];
  return clusterForFamily(family);
}

export function classifyOccupation(text: string): OccupationFamily {
  const hay = ` ${text.toLowerCase()} `;
  let best: OccupationFamily = "other";
  let bestHits = 0;
  for (const row of FAMILY_KEYWORDS) {
    let hits = 0;
    for (const keyword of row.keywords) {
      if (hay.includes(keyword.toLowerCase())) hits += 1;
    }
    if (hits > bestHits) {
      bestHits = hits;
      best = row.family;
    }
  }
  return best;
}

export function classifyJobListing(opts: {
  title: string;
  description?: string | null;
  tags?: string[] | null;
}): OccupationFamily {
  return classifyOccupation(`${opts.title} ${(opts.tags ?? []).join(" ")} ${htmlToPlainText(opts.description).slice(0, 400)}`);
}

const TRACK_FAMILY: Record<string, OccupationFamily> = {
  it: "software",
  healthcare: "healthcare",
  finance: "finance",
  engineering: "engineering",
  education: "education",
  trades: "trades",
  hospitality: "hospitality",
  logistics: "logistics",
  other: "other",
};

export function classifySeekerProfile(opts: {
  targetRole?: string;
  skills?: string[];
  industryTrack?: string;
}): OccupationFamily | null {
  const role = (opts.targetRole ?? "").trim();
  const skills = (opts.skills ?? []).join(" ");
  const trackKey = normalizeTrack(opts.industryTrack);
  const trackFamily = trackKey ? TRACK_FAMILY[trackKey] : undefined;
  // Industry track from settings is the product signal: it decides the job strip.
  if (trackFamily && trackKey !== "other") return trackFamily;
  if (!role && !skills) return trackFamily === "other" ? "other" : null;
  const family = classifyOccupation(`${role} ${skills}`);
  return family === "other" && !role ? null : family;
}

export function jobFitsSeekerFamilies(
  jobFamily: OccupationFamily,
  allowed: OccupationFamily[]
): boolean {
  if (allowed.length === 0) return false;
  return allowed.includes(jobFamily);
}

export function parseOccupationFamily(value: string | null | undefined): OccupationFamily | null {
  if (!value) return null;
  return isOccupationFamily(value) ? value : null;
}
