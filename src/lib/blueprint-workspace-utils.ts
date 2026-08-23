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

export const SEEKER_ADVANCEABLE_STAGES = [
  "application_submitted",
  "interviewing",
] as const;

export const EARNER_ONLY_STAGES = [
  "corridor_match",
  "one_on_one_call",
  "blueprint_ready",
  "offer",
  "visa_filed",
  "visa_approved",
] as const;

export type SeekerAdvanceableStage = (typeof SEEKER_ADVANCEABLE_STAGES)[number];

export function pipelineStageIndex(stage: string): number {
  const stages = [
    "corridor_match",
    "one_on_one_call",
    "blueprint_ready",
    "application_submitted",
    "interviewing",
    "offer",
    "visa_filed",
    "visa_approved",
  ];
  return stages.indexOf(stage);
}

export function isSeekerAdvanceableStage(stage: string): stage is SeekerAdvanceableStage {
  return (SEEKER_ADVANCEABLE_STAGES as readonly string[]).includes(stage);
}

export function canSeekerAdvancePipeline(currentStage: string, nextStage: string): boolean {
  if (!isSeekerAdvanceableStage(nextStage)) return false;
  const currentIdx = pipelineStageIndex(currentStage);
  const nextIdx = pipelineStageIndex(nextStage);
  return nextIdx === currentIdx + 1;
}

/** Maps workspace application status to a seeker-advanceable pipeline stage. */
export function applicationStatusToPipelineStage(status: ApplicationStatus): SeekerAdvanceableStage | null {
  if (status === "applied") return "application_submitted";
  if (status === "interviewing") return "interviewing";
  return null;
}

/** Suggested earner actions per pipeline stage — drives the seeker guidance UI. */
export const EARNER_STAGE_PLAYBOOK: Record<
  string,
  { title: string; actions: string[]; templates: string[] }
> = {
  corridor_match: {
    title: "Corridor match",
    actions: [
      "Confirm seeker's target role and corridor fit",
      "Share 2–3 employer-specific tips from your experience",
    ],
    templates: [
      "Great match for this corridor. Let's start by reviewing the blueprint doc together — message me your background.",
      "Before we proceed, confirm your work authorization timeline for this destination.",
    ],
  },
  one_on_one_call: {
    title: "1-on-1 call",
    actions: ["Schedule intro call", "Clarify seeker's gaps vs. role requirements"],
    templates: [
      "Let's book a 30-min intro call. Share your availability and top 3 questions.",
      "I've reviewed your profile — let's discuss which parts of the blueprint to prioritize first.",
    ],
  },
  blueprint_ready: {
    title: "Blueprint ready",
    actions: [
      "Ensure seeker read the full document",
      "Assign CV tailoring task",
    ],
    templates: [
      "Step 1: Read the blueprint end-to-end. Step 2: Paste your CV draft in the workspace for feedback.",
      "Focus on tailoring your headline to match the role title in this blueprint.",
    ],
  },
  application_submitted: {
    title: "Application submitted",
    actions: ["Review submitted materials", "Prepare for recruiter follow-up"],
    templates: [
      "Share your application confirmation and recruiter contact — I'll advise on follow-up timing.",
      "While waiting, complete the interview prep pack in your AI tools tab.",
    ],
  },
  interviewing: {
    title: "Interviewing",
    actions: ["Run mock interview", "Debrief after each round"],
    templates: [
      "Book a mock screen with me before your first interview loop.",
      "Send me the interview format (technical/HR) and I'll share employer-specific questions.",
    ],
  },
  offer: {
    title: "Offer",
    actions: ["Review offer terms", "Discuss negotiation and start date"],
    templates: [
      "Congratulations! Share the offer letter (redacted) and we'll review compensation vs. corridor norms.",
    ],
  },
  visa_filed: {
    title: "Visa filed",
    actions: ["Confirm document checklist", "Timeline expectations"],
    templates: [
      "Visa stage: ensure you have certified copies of degree and employment letters ready.",
    ],
  },
  visa_approved: {
    title: "Visa approved",
    actions: ["Celebrate milestone", "Share relocation checklist"],
    templates: [
      "Visa approved — amazing work! Let's finalize relocation logistics and first-week onboarding tips.",
    ],
  },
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

  const legal = workspace.extras.legal_checklist || [];
  if (legal.length) {
    lines.push(`## Legal checklist`);
    legal.forEach((c) => {
      lines.push(`- [${c.done ? "x" : " "}] ${c.label}`);
    });
    if (workspace.extras.legal_milestone) {
      lines.push(`\nLegal milestone: ${workspace.extras.legal_milestone}`);
    }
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
