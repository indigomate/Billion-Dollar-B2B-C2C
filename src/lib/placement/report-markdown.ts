import { fitVerdictLabel } from "./fit-verdict";
import { reportViewSections } from "./report-view";
import type { DeepReport } from "./types";

export function reportToMarkdown(report: DeepReport, heading: string): string {
  const lines = [
    `# ${heading}`,
    "",
    `**Fit verdict:** ${fitVerdictLabel(report.verdict)} · match ${report.matchScore}%`,
    "",
    report.verdictSummary,
    "",
  ];

  for (const section of reportViewSections(report)) {
    lines.push(`## ${section.title}`, "");
    for (const bullet of section.bullets) {
      lines.push(`- ${bullet}`);
    }
    lines.push("");
  }

  lines.push("## Disclaimer", "", report.disclaimer, "");
  return lines.join("\n").trim() + "\n";
}
