import { getProfileById } from "../data-plane";
import { profileFromOnboarding, type SeekerJobProfile } from "../job-intelligence";
import { parseCvFromText } from "../placement/cv-parse";
import { emptyTailoredCv } from "../../../lib/placement/defaults";
import { cvToMarkdown } from "../../../lib/placement/cv-markdown";
import { sanitizeGeneratedText } from "../../../lib/plain-text";
import { sanitizeTailoredCv } from "../../../lib/placement/sanitize-generated";
import { scoreCvHealth, type CvHealthContext } from "../../../lib/cv/health";
import { seekerRouteFromOnboarding } from "../../../lib/route";
import type { CvExportFormat, MasterCv } from "../../../lib/cv/types";
import type { TailoredCvDocument } from "../../../lib/placement/types";
import { CvExtractError, extractCvText } from "./extract-text";
import { cvToDocx, cvToPdf } from "./export";
import {
  findCvVersionById,
  findMasterCv,
  listCvVersions,
  replaceMasterCv,
  saveMasterCvDocument,
  saveMasterCvHealth,
} from "./store";

export class CvServiceError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

async function healthContext(uid: string): Promise<CvHealthContext> {
  const profile = await getProfileById(uid);
  const onboarding = (profile?.onboardingData as Record<string, unknown>) ?? {};
  const jobProfile = profileFromOnboarding(onboarding);
  const route = seekerRouteFromOnboarding(onboarding);
  return {
    targetRole: jobProfile.targetRole || null,
    track: route.track || null,
    destination: route.destination || jobProfile.destinationCountry || null,
  };
}

export async function getMasterCv(uid: string): Promise<{ master: MasterCv | null; versionsCount: number }> {
  const [master, versions] = await Promise.all([findMasterCv(uid), listCvVersions(uid)]);
  return { master, versionsCount: versions.length };
}

/** Upload or paste: extract → parse → score → replace master. */
export async function ingestMasterCv(
  uid: string,
  input: { fileName?: string; mimeType?: string; contentBase64?: string; text?: string }
): Promise<MasterCv> {
  let text = "";
  let file: { name: string; type: string; size: number } | null = null;

  if (input.contentBase64) {
    const buffer = Buffer.from(input.contentBase64, "base64");
    const fileName = input.fileName || "cv";
    try {
      const extracted = await extractCvText({ fileName, mimeType: input.mimeType, buffer });
      text = extracted.text;
      file = { name: fileName, type: extracted.fileType, size: buffer.length };
    } catch (err) {
      if (err instanceof CvExtractError) throw new CvServiceError(err.message, err.status);
      throw err;
    }
  } else {
    text = String(input.text || "").replace(/\r\n/g, "\n").trim();
    if (text.length < 120) {
      throw new CvServiceError("Paste your full CV — at least a summary and one role — so HIDI has something to work with.");
    }
    file = { name: "Pasted text", type: "txt", size: Buffer.byteLength(text, "utf8") };
  }

  const parsed = parseCvFromText(text.slice(0, 60000));
  const document = emptyTailoredCv(parsed);
  const health = scoreCvHealth(document, await healthContext(uid));
  return replaceMasterCv({ seekerId: uid, sourceText: parsed.rawText, parsed, document, health, file });
}

function sanitizeDocument(raw: unknown): TailoredCvDocument {
  const value = (raw && typeof raw === "object" ? raw : {}) as Partial<TailoredCvDocument>;
  const str = (v: unknown, max = 4000) => sanitizeGeneratedText(v).slice(0, max);
  const list = (v: unknown, max = 60) =>
    Array.isArray(v) ? v.map((item) => str(item, 600)).map((s) => s.trim()).filter(Boolean).slice(0, max) : [];
  const base = emptyTailoredCv();
  return sanitizeTailoredCv({
    ...base,
    fullName: str(value.fullName, 160),
    headline: str(value.headline, 240),
    summary: str(value.summary, 3000),
    location: str(value.location, 160),
    contact: str(value.contact, 400),
    skills: list(value.skills, 40),
    education: list(value.education, 20),
    extras: list(value.extras, 30),
    experience: Array.isArray(value.experience)
      ? value.experience
          .slice(0, 20)
          .map((role) => ({
            title: str(role?.title, 200),
            company: str(role?.company, 200),
            dates: str(role?.dates, 80),
            bullets: list(role?.bullets, 12),
          }))
          .filter((role) => role.title || role.company || role.bullets.length)
      : [],
    truthfulnessNote: base.truthfulnessNote,
    generatedBy: value.generatedBy === "gemini" ? "gemini" : "rules",
  });
}

export async function saveMasterCv(uid: string, rawDocument: unknown): Promise<MasterCv> {
  const document = sanitizeDocument(rawDocument);
  const health = scoreCvHealth(document, await healthContext(uid));
  const saved = await saveMasterCvDocument({ seekerId: uid, document, health });
  if (!saved) throw new CvServiceError("Could not save your CV.", 500);
  return saved;
}

export async function refreshMasterCvHealth(uid: string): Promise<MasterCv | null> {
  const master = await findMasterCv(uid);
  if (!master) return null;
  const health = scoreCvHealth(master.document, await healthContext(uid));
  await saveMasterCvHealth(uid, health);
  return { ...master, health };
}

export async function getCvVersions(uid: string) {
  return listCvVersions(uid);
}

export async function exportCv(
  uid: string,
  opts: { format: CvExportFormat; cvId?: string }
): Promise<{ buffer: Buffer; fileName: string; mimeType: string }> {
  let document: TailoredCvDocument | null = null;
  let label = "cv";
  if (opts.cvId) {
    const version = await findCvVersionById(uid, opts.cvId);
    if (!version) throw new CvServiceError("That tailored CV was not found.", 404);
    document = version.document;
    label = version.jobTitle || "tailored-cv";
  } else {
    const master = await findMasterCv(uid);
    if (!master) throw new CvServiceError("Upload a CV before exporting.", 404);
    document = master.document;
    label = master.document.fullName || "cv";
  }

  const slug =
    label
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 48) || "cv";

  switch (opts.format) {
    case "pdf":
      return { buffer: await cvToPdf(document), fileName: `${slug}.pdf`, mimeType: "application/pdf" };
    case "docx":
      return {
        buffer: await cvToDocx(document),
        fileName: `${slug}.docx`,
        mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      };
    case "md":
      return { buffer: Buffer.from(cvToMarkdown(document), "utf8"), fileName: `${slug}.md`, mimeType: "text/markdown; charset=utf-8" };
    default: {
      const exhaustive: never = opts.format;
      throw new CvServiceError(`Unsupported format ${String(exhaustive)}`);
    }
  }
}

/**
 * Job matching reads the master CV: onboarding rarely captures skills, so
 * the CV's skill list is merged in before scoring listings.
 */
export function mergeCvSkills(profile: SeekerJobProfile, master: MasterCv | null): SeekerJobProfile {
  if (!master) return profile;
  const seen = new Set((profile.skills || []).map((s) => s.toLowerCase()));
  const merged = [...(profile.skills || [])];
  for (const skill of master.document.skills) {
    const key = skill.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      merged.push(skill);
    }
  }
  return {
    ...profile,
    skills: merged.slice(0, 40),
    targetRole: profile.targetRole || master.document.headline || undefined,
  };
}
