import { emptyParsedCv } from "../../../lib/placement/defaults";
import { htmlToPlainText } from "../../../lib/plain-text";
import type { CvExperience, ParsedCv } from "../../../lib/placement/types";

const HEADING =
  /^(summary|profile|objective|experience|work history|employment|education|skills|technical skills|projects|certifications|additional|awards)\b[:\s]*$/i;

function isHeading(line: string): boolean {
  return HEADING.test(line.trim());
}

function headingKey(line: string): string {
  return line.trim().toLowerCase().replace(/:$/, "");
}

function looksLikeContact(line: string): boolean {
  return /@/.test(line) || /linkedin\.com/i.test(line) || /github\.com/i.test(line);
}

function parseExperienceBlock(lines: string[]): CvExperience[] {
  const roles: CvExperience[] = [];
  let current: CvExperience | null = null;

  for (const line of lines) {
    const bullet = line.replace(/^[-*•]\s+/, "");
    const isBullet = bullet !== line || /^[A-Z].{20,}/.test(line);
    const dateMatch = line.match(/\b(20\d{2}|19\d{2})\b.*\b(20\d{2}|present|current|now)\b/i);

    if (dateMatch && !line.startsWith("-")) {
      if (current) roles.push(current);
      const parts = line.split(/[|–—•·-]/).map((p) => p.trim()).filter(Boolean);
      current = {
        title: parts[0] || line,
        company: parts[1] || "",
        dates: dateMatch[0],
        bullets: [],
      };
      continue;
    }

    if (!current) {
      current = { title: line, company: "", dates: "", bullets: [] };
      continue;
    }

    if (isBullet && bullet.length > 8) {
      current.bullets.push(bullet);
    } else if (!current.company && line.length < 80) {
      current.company = line;
    }
  }
  if (current) roles.push(current);
  return roles.slice(0, 8);
}

/** Split a pasted CV into sections without inventing facts. */
export function parseCvFromText(rawText: string): ParsedCv {
  const text = htmlToPlainText(rawText.replace(/\r\n/g, "\n"));
  const parsed = emptyParsedCv(text);
  if (!text) return parsed;

  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
  parsed.fullName = lines[0]?.length <= 80 ? lines[0] : "";
  parsed.contact = lines.find(looksLikeContact) || "";

  const buckets: Record<string, string[]> = {
    summary: [],
    experience: [],
    education: [],
    skills: [],
    extras: [],
  };
  let active = "summary";
  let passedName = false;

  for (const line of lines) {
    if (!passedName && line === parsed.fullName) {
      passedName = true;
      continue;
    }
    if (looksLikeContact(line) && !parsed.headline) {
      continue;
    }
    if (isHeading(line)) {
      const key = headingKey(line);
      if (key.includes("skill")) active = "skills";
      else if (key.includes("educat")) active = "education";
      else if (key.includes("experience") || key.includes("employment") || key.includes("work")) {
        active = "experience";
      } else if (key.includes("summary") || key.includes("profile") || key.includes("objective")) {
        active = "summary";
      } else {
        active = "extras";
      }
      continue;
    }
    if (!parsed.headline && passedName && line.length < 90 && !looksLikeContact(line) && buckets.summary.length === 0) {
      parsed.headline = line;
      continue;
    }
    buckets[active].push(line);
  }

  parsed.summary = buckets.summary.join(" ").slice(0, 800);
  parsed.skills = buckets.skills
    .join(",")
    .split(/[,|•·]/)
    .map((s) => s.trim())
    .filter((s) => s.length > 1 && s.length < 40)
    .slice(0, 24);
  parsed.experience = parseExperienceBlock(buckets.experience);
  parsed.education = buckets.education.slice(0, 8);
  parsed.extras = buckets.extras.slice(0, 8);
  return parsed;
}
