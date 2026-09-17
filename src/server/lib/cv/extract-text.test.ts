import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { Document, Packer, Paragraph } from "docx";
import PDFDocument from "pdfkit";
import { CvExtractError, extractCvText, normalizeExtractedText } from "./extract-text";

const SAMPLE = [
  "Tendai Moyo",
  "tendai@example.com · linkedin.com/in/tendai",
  "Summary",
  "Senior software engineer with eight years building cloud platforms for fintech and health teams across Zimbabwe and South Africa.",
  "Experience",
  "Senior Software Engineer | Econet | Mar 2020 — Present",
  "- Led migration of 14 services to Kubernetes, cutting deploy time 40%.",
  "- Mentored 6 engineers; team shipped 3 releases per month.",
  "Skills",
  "TypeScript, Node.js, Kubernetes, AWS, Terraform, PostgreSQL",
];

async function samplePdf(): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument();
    const chunks: Buffer[] = [];
    doc.on("data", (c: Buffer) => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
    for (const line of SAMPLE) doc.text(line);
    doc.end();
  });
}

async function sampleDocx(): Promise<Buffer> {
  const doc = new Document({
    sections: [{ children: SAMPLE.map((line) => new Paragraph(line)) }],
  });
  return Packer.toBuffer(doc);
}

describe("cv text extraction", () => {
  it("reads a text PDF", async () => {
    const out = await extractCvText({ fileName: "cv.pdf", buffer: await samplePdf() });
    assert.equal(out.fileType, "pdf");
    assert.match(out.text, /Tendai Moyo/);
    assert.match(out.text, /Kubernetes/);
  });

  it("reads a .docx", async () => {
    const out = await extractCvText({ fileName: "cv.docx", buffer: await sampleDocx() });
    assert.equal(out.fileType, "docx");
    assert.match(out.text, /Econet/);
  });

  it("reads plain text and markdown", async () => {
    const out = await extractCvText({ fileName: "cv.md", buffer: Buffer.from(SAMPLE.join("\n").repeat(2)) });
    assert.equal(out.fileType, "md");
  });

  it("rejects legacy .doc, oversized and unknown files with actionable errors", async () => {
    await assert.rejects(
      extractCvText({ fileName: "cv.doc", buffer: Buffer.from("x".repeat(300)) }),
      (err: unknown) => err instanceof CvExtractError && /docx or PDF/.test(err.message)
    );
    await assert.rejects(
      extractCvText({ fileName: "cv.pdf", buffer: Buffer.alloc(9 * 1024 * 1024) }),
      (err: unknown) => err instanceof CvExtractError && /8 MB/.test(err.message)
    );
    await assert.rejects(
      extractCvText({ fileName: "cv.png", buffer: Buffer.from("x".repeat(300)) }),
      (err: unknown) => err instanceof CvExtractError && /PDF, Word/.test(err.message)
    );
  });

  it("rejects image-only PDFs as unreadable", async () => {
    await assert.rejects(
      extractCvText({ fileName: "scan.pdf", buffer: Buffer.from("%PDF-1.4 not really a pdf") }),
      (err: unknown) => err instanceof CvExtractError && /scan or an image/.test(err.message)
    );
  });

  it("normalises bullets and whitespace", () => {
    assert.equal(normalizeExtractedText("Name  \r\n\r\n\r\n• Did a thing   fast"), "Name\n\n- Did a thing fast");
  });
});
