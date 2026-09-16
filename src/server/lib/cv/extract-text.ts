import { getDocumentProxy } from "unpdf";
import mammoth from "mammoth";
import { CV_MAX_FILE_BYTES } from "../../../lib/cv/types";

export class CvExtractError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export type ExtractedCv = {
  text: string;
  fileType: "pdf" | "docx" | "txt" | "md";
  pages?: number;
};

const MIN_TEXT_CHARS = 200;

function extensionOf(fileName: string): string {
  const match = fileName.toLowerCase().match(/\.([a-z0-9]+)$/);
  return match ? match[1] : "";
}

/** Collapse PDF line noise into paragraphs the rules parser understands. */
export function normalizeExtractedText(raw: string): string {
  return raw
    .replace(/\r\n/g, "\n")
    .replace(/\u0000/g, "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[•▪◦●■]\s*/g, "- ")
    .split("\n")
    .map((line) => line.replace(/\s{2,}/g, " ").trim())
    .join("\n")
    .trim();
}

type TextItem = { str: string; transform: number[]; hasEOL?: boolean };

/**
 * Rebuild lines from positioned glyph runs: pdf.js hands back fragments with
 * x/y transforms and no newlines, and the rules parser needs one entry per
 * visual line to spot headings, roles and bullets.
 */
async function pdfToLines(buffer: Buffer): Promise<{ text: string; pages: number }> {
  const pdf = await getDocumentProxy(new Uint8Array(buffer));
  const out: string[] = [];
  for (let pageNo = 1; pageNo <= pdf.numPages; pageNo++) {
    const page = await pdf.getPage(pageNo);
    const content = await page.getTextContent();
    let lineY: number | null = null;
    let line = "";
    for (const raw of content.items as TextItem[]) {
      if (typeof raw.str !== "string") continue;
      const y = Math.round(raw.transform[5]);
      if (lineY !== null && Math.abs(y - lineY) > 2) {
        if (line.trim()) out.push(line);
        line = "";
      }
      lineY = y;
      line += (line && !line.endsWith(" ") && !raw.str.startsWith(" ") ? " " : "") + raw.str;
      if (raw.hasEOL) {
        if (line.trim()) out.push(line);
        line = "";
        lineY = null;
      }
    }
    if (line) out.push(line);
    out.push("");
  }
  return { text: out.join("\n"), pages: pdf.numPages };
}

export async function extractCvText(input: {
  fileName: string;
  mimeType?: string;
  buffer: Buffer;
}): Promise<ExtractedCv> {
  if (input.buffer.length === 0) throw new CvExtractError("The file is empty.");
  if (input.buffer.length > CV_MAX_FILE_BYTES) {
    throw new CvExtractError("That file is over 8 MB. Export a smaller PDF or paste the text.");
  }

  const ext = extensionOf(input.fileName);
  const mime = (input.mimeType || "").toLowerCase();

  if (ext === "doc" || mime === "application/msword") {
    throw new CvExtractError("Legacy .doc files are not supported. Save it as .docx or PDF and upload again.");
  }

  if (ext === "pdf" || mime === "application/pdf") {
    const result = await pdfToLines(input.buffer).catch(() => null);
    const text = normalizeExtractedText(result?.text || "");
    if (text.length < MIN_TEXT_CHARS) {
      throw new CvExtractError(
        "We could not read text from that PDF — it is probably a scan or an image. Export it from Word/Docs as a text PDF, or paste the text."
      );
    }
    return { text, fileType: "pdf", pages: result?.pages };
  }

  if (
    ext === "docx" ||
    mime === "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  ) {
    const result = await mammoth.extractRawText({ buffer: input.buffer }).catch(() => null);
    const text = normalizeExtractedText(result?.value || "");
    if (text.length < MIN_TEXT_CHARS) {
      throw new CvExtractError("That Word file has almost no text in it. Check it opens correctly, or paste the text.");
    }
    return { text, fileType: "docx" };
  }

  if (ext === "txt" || ext === "md" || ext === "text" || mime.startsWith("text/")) {
    const text = normalizeExtractedText(input.buffer.toString("utf8"));
    if (text.length < MIN_TEXT_CHARS) {
      throw new CvExtractError("That file is too short to be a CV. Paste at least a few paragraphs.");
    }
    return { text, fileType: ext === "md" ? "md" : "txt" };
  }

  throw new CvExtractError("Upload a PDF, Word (.docx), .txt or .md file.");
}
