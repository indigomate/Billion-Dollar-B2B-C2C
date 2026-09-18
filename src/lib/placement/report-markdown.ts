import { sanitizeGeneratedText } from "../plain-text";
import { fitVerdictLabel } from "./fit-verdict";
import { reportViewSections, reportViewSummary } from "./report-view";
import type { DeepReport } from "./types";

export function reportToMarkdown(report: DeepReport, heading: string): string {
  const lines = [
    `# ${heading}`,
    "",
    `**Fit verdict:** ${fitVerdictLabel(report.verdict)} · match ${report.matchScore}%`,
    "",
    reportViewSummary(report),
    "",
  ];

  for (const section of reportViewSections(report)) {
    lines.push(`## ${section.title}`, "");
    for (const bullet of section.bullets) {
      lines.push(`- ${bullet}`);
    }
    lines.push("");
  }

  lines.push("## Disclaimer", "", sanitizeGeneratedText(report.disclaimer), "");
  return lines.join("\n").trim() + "\n";
}
