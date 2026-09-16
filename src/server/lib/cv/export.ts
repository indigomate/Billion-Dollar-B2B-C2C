import PDFDocument from "pdfkit";
import {
  AlignmentType,
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  TextRun,
} from "docx";
import type { TailoredCvDocument } from "../../../lib/placement/types";

const INK = "#0F2934";
const MUTED = "#4B5563";
const ACCENT = "#107A65";

function roleHeading(role: TailoredCvDocument["experience"][number]): string {
  return [role.title, role.company].filter(Boolean).join(" — ") || "Role";
}

/**
 * ATS-safe PDF: single column, real text, standard fonts, no tables or
 * images. Recruiter tooling parses it exactly as the markdown reads.
 */
export function cvToPdf(cv: TailoredCvDocument): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margins: { top: 54, bottom: 54, left: 56, right: 56 } });
    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    const section = (title: string) => {
      doc.moveDown(0.8);
      doc.fillColor(ACCENT).font("Helvetica-Bold").fontSize(10.5).text(title.toUpperCase(), { characterSpacing: 0.8 });
      doc
        .moveTo(doc.page.margins.left, doc.y + 2)
        .lineTo(doc.page.width - doc.page.margins.right, doc.y + 2)
        .lineWidth(0.6)
        .strokeColor("#D1D5DB")
        .stroke();
      doc.moveDown(0.5);
      doc.fillColor(INK).font("Helvetica").fontSize(10.5);
    };
    const bullets = (items: string[]) => {
      for (const item of items) {
        doc.fillColor(INK).font("Helvetica").fontSize(10.5).text(`•  ${item}`, { indent: 0, paragraphGap: 2, lineGap: 1 });
      }
    };

    doc.fillColor(INK).font("Helvetica-Bold").fontSize(22).text(cv.fullName || "Curriculum Vitae");
    if (cv.headline) doc.fillColor(MUTED).font("Helvetica").fontSize(12).text(cv.headline);
    const meta = [cv.location, cv.contact].filter(Boolean).join("  ·  ");
    if (meta) doc.fillColor(MUTED).font("Helvetica").fontSize(9.5).text(meta);

    if (cv.summary) {
      section("Summary");
      doc.text(cv.summary, { lineGap: 2 });
    }
    if (cv.skills.length) {
      section("Skills");
      doc.text(cv.skills.join("  ·  "), { lineGap: 2 });
    }
    if (cv.experience.length) {
      section("Experience");
      cv.experience.forEach((role, index) => {
        if (index > 0) doc.moveDown(0.5);
        doc.fillColor(INK).font("Helvetica-Bold").fontSize(11).text(roleHeading(role), { continued: Boolean(role.dates) });
        if (role.dates) doc.fillColor(MUTED).font("Helvetica").fontSize(9.5).text(`   ${role.dates}`);
        bullets(role.bullets);
      });
    }
    if (cv.education.length) {
      section("Education");
      bullets(cv.education);
    }
    if (cv.extras.length) {
      section("Additional");
      bullets(cv.extras);
    }
    doc.end();
  });
}

/** Editable Word export: headings and bullets, no text boxes or tables. */
export async function cvToDocx(cv: TailoredCvDocument): Promise<Buffer> {
  const children: Paragraph[] = [];
  const heading = (text: string) =>
    new Paragraph({ text, heading: HeadingLevel.HEADING_2, spacing: { before: 280, after: 100 } });
  const bullet = (text: string) => new Paragraph({ text, bullet: { level: 0 }, spacing: { after: 60 } });

  children.push(
    new Paragraph({
      alignment: AlignmentType.LEFT,
      children: [new TextRun({ text: cv.fullName || "Curriculum Vitae", bold: true, size: 40 })],
    })
  );
  if (cv.headline) children.push(new Paragraph({ children: [new TextRun({ text: cv.headline, size: 24, color: "4B5563" })] }));
  const meta = [cv.location, cv.contact].filter(Boolean).join("  ·  ");
  if (meta) children.push(new Paragraph({ children: [new TextRun({ text: meta, size: 19, color: "4B5563" })] }));

  if (cv.summary) {
    children.push(heading("Summary"), new Paragraph({ text: cv.summary }));
  }
  if (cv.skills.length) {
    children.push(heading("Skills"), new Paragraph({ text: cv.skills.join("  ·  ") }));
  }
  if (cv.experience.length) {
    children.push(heading("Experience"));
    for (const role of cv.experience) {
      children.push(
        new Paragraph({
          spacing: { before: 160, after: 40 },
          children: [
            new TextRun({ text: roleHeading(role), bold: true, size: 22 }),
            ...(role.dates ? [new TextRun({ text: `   ${role.dates}`, color: "4B5563", size: 19 })] : []),
          ],
        })
      );
      for (const b of role.bullets) children.push(bullet(b));
    }
  }
  if (cv.education.length) {
    children.push(heading("Education"));
    for (const item of cv.education) children.push(bullet(item));
  }
  if (cv.extras.length) {
    children.push(heading("Additional"));
    for (const item of cv.extras) children.push(bullet(item));
  }

  const doc = new Document({
    creator: "HIDI",
    title: `${cv.fullName || "CV"}`,
    styles: {
      default: { document: { run: { font: "Calibri", size: 21, color: "0F2934" } } },
      paragraphStyles: [
        {
          id: "Heading2",
          name: "Heading 2",
          basedOn: "Normal",
          next: "Normal",
          quickFormat: true,
          run: { size: 22, bold: true, color: "107A65", allCaps: true },
          paragraph: { spacing: { before: 280, after: 100 } },
        },
      ],
    },
    sections: [{ properties: { page: { margin: { top: 1000, bottom: 1000, left: 1100, right: 1100 } } }, children }],
  });
  return Packer.toBuffer(doc);
}
