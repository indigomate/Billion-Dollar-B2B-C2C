export const FIT_VERDICTS = ["pursue", "maybe", "skip"] as const;
export type FitVerdict = (typeof FIT_VERDICTS)[number];

export const APPLICATION_STATUSES = [
  "saved",
  "preparing",
  "applied",
  "interview",
  "offer",
  "rejected",
  "withdrawn",
] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

export const GENERATION_SOURCES = ["gemini", "rules"] as const;
export type GenerationSource = (typeof GENERATION_SOURCES)[number];

export type DeepReport = {
  matchScore: number;
  verdict: FitVerdict;
  verdictSummary: string;
  roleDecoded: string[];
  mustHaves: string[];
  niceToHaves: string[];
  atsKeywords: string[];
  keywordGaps: string[];
  skillHits: string[];
  gaps: string[];
  cvRewriteBrief: string[];
  outreachAngles: string[];
  companyRead: string[];
  compensation: string[];
  visaAndSponsorship: string[];
  workSetup: string[];
  interviewLoop: string[];
  redFlags: string[];
  applicationChecklist: string[];
  insiderNextStep: string[];
  disclaimer: string;
  generatedBy: GenerationSource;
};

export type CvExperience = {
  company: string;
  title: string;
  dates: string;
  bullets: string[];
};

export type ParsedCv = {
  fullName: string;
  headline: string;
  summary: string;
  location: string;
  contact: string;
  skills: string[];
  experience: CvExperience[];
  education: string[];
  extras: string[];
  rawText: string;
};

export type TailoredCvDocument = {
  fullName: string;
  headline: string;
  summary: string;
  location: string;
  contact: string;
  skills: string[];
  experience: CvExperience[];
  education: string[];
  extras: string[];
  truthfulnessNote: string;
  generatedBy: GenerationSource;
};

export type SavedJobReport = {
  id: string;
  jobId: string;
  report: DeepReport;
  markdown: string;
  createdAt: string;
  updatedAt: string;
};

export type SavedJobCv = {
  id: string;
  jobId: string;
  sourceText: string;
  parsed: ParsedCv | null;
  document: TailoredCvDocument;
  markdown: string;
  createdAt: string;
  updatedAt: string;
};

export type JobApplicationRecord = {
  id: string;
  jobId: string;
  status: ApplicationStatus;
  reportId: string | null;
  cvId: string | null;
  applyUrl: string | null;
  notes: string | null;
  coverLetter: string | null;
  createdAt: string;
  updatedAt: string;
  jobTitle?: string;
  company?: string;
  location?: string;
};

export type PlacementFlags = {
  hasReport: boolean;
  hasCv: boolean;
  applicationStatus: ApplicationStatus | null;
};

export type ApplyKit = {
  jobId: string;
  title: string;
  company: string;
  applyUrl: string;
  listingAvailable: boolean;
  report: SavedJobReport | null;
  cv: SavedJobCv | null;
  application: JobApplicationRecord | null;
  alreadyTracked: boolean;
  tokenCost: number;
};

export type CvVault = {
  sourceText: string;
  parsed: ParsedCv | null;
  updatedAt: string;
};

export const REPORT_DISCLAIMER =
  "HIDI reports are decision support, not a guarantee of interviews, offers, visas, or relocation. Confirm every requirement on the employer listing.";
