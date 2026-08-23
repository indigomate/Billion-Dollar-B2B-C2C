import type {
  ApplicationStatus,
  BlueprintContext,
  BlueprintWorkspaceData,
} from "./db-service";

export const APPLICATION_STATUS_LABELS: Record<ApplicationStatus, string> = {
  not_started: "Not started",
  preparing: "Preparing application",
  applied: "Applied",
  interviewing: "Interviewing",
  offer: "Offer received",
  closed: "Closed",
};

export const PIPELINE_STAGE_LABELS: Record<string, string> = {
  corridor_match: "Corridor match",
  one_on_one_call: "1-on-1 call",
  blueprint_ready: "Blueprint ready",
  application_submitted: "Application submitted",
  interviewing: "Interviewing",
  offer: "Offer",
  visa_filed: "Visa filed",
  visa_approved: "Visa approved",
};

export function exportWorkspaceMarkdown(
  title: string,
  workspace: BlueprintWorkspaceData,
  corridor: string
): string {
  const lines: string[] = [
    `# ${title} — HIDI Workspace Export`,
    `Corridor: ${corridor}`,
    `Exported: ${new Date().toLocaleString()}`,
    "",
    `## Application status`,
    APPLICATION_STATUS_LABELS[workspace.extras.application_status],
    "",
  ];

  if (workspace.folder_label) {
    lines.push(`## Folder`, workspace.folder_label, "");
  }

  if (workspace.notes.trim()) {
    lines.push(`## Private notes`, workspace.notes.trim(), "");
  }

  if (workspace.checklist.length) {
    lines.push(`## Checklist`);
    workspace.checklist.forEach((c) => {
      const due = c.due_date ? ` (due ${c.due_date})` : "";
      lines.push(`- [${c.done ? "x" : " "}] ${c.text}${due}`);
    });
    lines.push("");
  }

  if (workspace.extras.deadlines.length) {
    lines.push(`## Deadlines`);
    workspace.extras.deadlines.forEach((d) => {
      lines.push(`- [${d.done ? "x" : " "}] ${d.title} — ${d.due_date}`);
    });
    lines.push("");
  }

  if (workspace.extras.contacts.length) {
    lines.push(`## Contacts`);
    workspace.extras.contacts.forEach((c) => {
      lines.push(`- **${c.name}** (${c.role})${c.email ? ` — ${c.email}` : ""}`);
      if (c.notes) lines.push(`  ${c.notes}`);
    });
    lines.push("");
  }

  if (workspace.ai_summary) {
    lines.push(`## AI summary`, workspace.ai_summary, "");
  }

  return lines.join("\n");
}

export function downloadTextFile(filename: string, content: string, mime = "text/markdown") {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function nextDeadline(workspace: BlueprintWorkspaceData) {
  return workspace.extras.deadlines
    .filter((d) => !d.done && d.due_date)
    .sort((a, b) => a.due_date.localeCompare(b.due_date))[0];
}

export function mergeExtras(
  workspace: BlueprintWorkspaceData,
  patch: Partial<BlueprintWorkspaceData["extras"]>
): BlueprintWorkspaceData["extras"] {
  return { ...workspace.extras, ...patch };
}

export function contextTitle(ctx: BlueprintContext): string {
  return ctx.blueprint.title || ctx.blueprint.role_title;
}
