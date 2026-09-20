export type KeywordTier = "Head" | "Niche-wedge" | "Long-tail";
export type KeywordPriority =
  | "Low"
  | "Low-Med"
  | "Medium"
  | "High"
  | "Very High";

export interface KeywordRow {
  id: number;
  keyword: string;
  tier: KeywordTier;
  intent: string;
  pageType: string;
  priority: KeywordPriority;
  notes?: string;
}

/** Spreadsheet Keyword List — hidijobs-keyword-research.xlsx */
export const KEYWORDS: KeywordRow[] = [
  { id: 1, keyword: "resume examples", tier: "Head", intent: "Informational", pageType: "Blog article", priority: "Low", notes: "Do not lead" },
  { id: 2, keyword: "interview questions and answers", tier: "Head", intent: "Informational", pageType: "Blog article", priority: "Low" },
  { id: 3, keyword: "how to prepare for a job interview", tier: "Head", intent: "Informational", pageType: "Blog article", priority: "Low" },
  { id: 4, keyword: "free resume template", tier: "Head", intent: "Informational / Transactional", pageType: "Blog article + tool", priority: "Low" },
  { id: 5, keyword: "common interview questions", tier: "Head", intent: "Informational", pageType: "Blog article", priority: "Low" },
  { id: 6, keyword: "how to write a cover letter", tier: "Head", intent: "Informational", pageType: "Blog article", priority: "Low" },
  { id: 7, keyword: "tell me about yourself answer example", tier: "Head", intent: "Informational", pageType: "Blog article", priority: "Low-Med" },
  { id: 8, keyword: "how to get a job with no experience", tier: "Head", intent: "Informational", pageType: "Blog article", priority: "Medium" },
  { id: 9, keyword: "best resume format 2026", tier: "Head", intent: "Informational", pageType: "Blog article", priority: "Low" },
  { id: 10, keyword: "career change resume tips", tier: "Head", intent: "Informational", pageType: "Blog article", priority: "Medium" },
  { id: 11, keyword: "mock interview practice online", tier: "Niche-wedge", intent: "Commercial", pageType: "Blueprints hub / blog", priority: "High" },
  { id: 12, keyword: "mock interview with real employees", tier: "Niche-wedge", intent: "Commercial", pageType: "Blueprints hub", priority: "High" },
  { id: 13, keyword: "verified resume examples that got hired", tier: "Niche-wedge", intent: "Commercial", pageType: "Blueprints hub", priority: "High" },
  { id: 14, keyword: "how to get a job referral without connections", tier: "Niche-wedge", intent: "Informational", pageType: "Blog article", priority: "High" },
  { id: 15, keyword: "insider interview tips from employees", tier: "Niche-wedge", intent: "Informational", pageType: "Blog article", priority: "High" },
  { id: 16, keyword: "CV blueprint template", tier: "Niche-wedge", intent: "Commercial", pageType: "Blueprints hub", priority: "Medium" },
  { id: 17, keyword: "real interview questions asked at [Company]", tier: "Niche-wedge", intent: "Informational", pageType: "Blog / blueprint hub", priority: "High" },
  { id: 18, keyword: "career mentor marketplace", tier: "Niche-wedge", intent: "Commercial", pageType: "Pricing / homepage", priority: "Medium" },
  { id: 19, keyword: "1-on-1 interview coaching", tier: "Niche-wedge", intent: "Commercial", pageType: "Pricing page", priority: "Medium" },
  { id: 20, keyword: "how [Name] got hired at [Company]", tier: "Niche-wedge", intent: "Informational", pageType: "Blueprint page (pattern)", priority: "High" },
  { id: 21, keyword: "copy resume that got someone hired", tier: "Niche-wedge", intent: "Informational", pageType: "Blueprints hub", priority: "Medium" },
  { id: 22, keyword: "peer to peer career coaching", tier: "Niche-wedge", intent: "Informational", pageType: "Homepage / pricing", priority: "Low" },
  { id: 23, keyword: "interview simulation practice free", tier: "Niche-wedge", intent: "Commercial", pageType: "Blueprints hub", priority: "Medium" },
  { id: 24, keyword: "job search accountability partner", tier: "Niche-wedge", intent: "Informational", pageType: "Blog", priority: "Low" },
  { id: 25, keyword: "how to stand out in a job application", tier: "Niche-wedge", intent: "Informational", pageType: "Blog", priority: "Medium" },
  { id: 26, keyword: "{role} interview questions {company}", tier: "Long-tail", intent: "Informational", pageType: "Blueprint page", priority: "Very High" },
  { id: 27, keyword: "how to get hired at {company} as a {role}", tier: "Long-tail", intent: "Informational", pageType: "Blueprint page", priority: "Very High" },
  { id: 28, keyword: "{company} behavioral interview questions", tier: "Long-tail", intent: "Informational", pageType: "Blueprint page", priority: "Very High" },
  { id: 29, keyword: "{role} resume example that got hired", tier: "Long-tail", intent: "Informational", pageType: "Blueprint page", priority: "Very High" },
  { id: 30, keyword: "{company} screening interview what to expect", tier: "Long-tail", intent: "Informational", pageType: "Blueprint page", priority: "High" },
  { id: 31, keyword: "entry level {role} resume example", tier: "Long-tail", intent: "Informational", pageType: "Blueprint page", priority: "High" },
  { id: 32, keyword: "career change to {role} resume example", tier: "Long-tail", intent: "Informational", pageType: "Blueprint page", priority: "High" },
  { id: 33, keyword: "{industry} interview questions", tier: "Long-tail", intent: "Informational", pageType: "Blueprint hub", priority: "Medium" },
  { id: 34, keyword: "{company} interview process (forum-style query)", tier: "Long-tail", intent: "Informational", pageType: "Blueprint page", priority: "High" },
  { id: 35, keyword: "{role} salary negotiation after offer {company}", tier: "Long-tail", intent: "Informational", pageType: "Blog / blueprint", priority: "Medium" },
  { id: 36, keyword: "Nigeria UK Health and Care Worker visa", tier: "Long-tail", intent: "Informational", pageType: "Guides", priority: "High" },
  { id: 37, keyword: "Skilled Worker visa Nigeria nurse", tier: "Long-tail", intent: "Informational", pageType: "Guides", priority: "High" },
  { id: 38, keyword: "NMC registration from Nigeria", tier: "Long-tail", intent: "Informational", pageType: "Guides", priority: "Medium" },
  { id: 39, keyword: "Kenya Germany EU Blue Card software", tier: "Long-tail", intent: "Informational", pageType: "Guides", priority: "High" },
  { id: 40, keyword: "EU Blue Card Germany from Kenya", tier: "Long-tail", intent: "Informational", pageType: "Guides", priority: "High" },
  { id: 41, keyword: "Ghana Canada Express Entry nurse", tier: "Long-tail", intent: "Informational", pageType: "Guides", priority: "High" },
  { id: 42, keyword: "Canada RN visa from Ghana", tier: "Long-tail", intent: "Informational", pageType: "Guides", priority: "High" },
  { id: 43, keyword: "how to get UK Health and Care visa from Nigeria", tier: "Long-tail", intent: "Informational", pageType: "Guides", priority: "Very High" },
  { id: 44, keyword: "corridor visa process for skilled workers", tier: "Niche-wedge", intent: "Informational", pageType: "Guides hub", priority: "Medium" },
  { id: 45, keyword: "Germany IT visa job procedure Kenya", tier: "Long-tail", intent: "Informational", pageType: "Guides", priority: "Medium" },
  { id: 46, keyword: "Nigeria to UK nursing jobs visa", tier: "Long-tail", intent: "Informational", pageType: "Guides", priority: "High" },
  { id: 47, keyword: "Kenya to Germany software engineer visa", tier: "Long-tail", intent: "Informational", pageType: "Guides", priority: "High" },
  { id: 48, keyword: "Ghana to Canada nurse visa", tier: "Long-tail", intent: "Informational", pageType: "Guides", priority: "High" },
];

export const HIGH_PRIORITY_KEYWORD_IDS = KEYWORDS.filter(
  (row) => row.priority === "High" || row.priority === "Very High"
).map((row) => row.id);
