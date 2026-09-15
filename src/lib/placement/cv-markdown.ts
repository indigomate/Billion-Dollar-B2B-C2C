import type { TailoredCvDocument } from "./types";

export function cvToMarkdown(cv: TailoredCvDocument): string {
  const lines: string[] = [];
  if (cv.fullName) lines.push(`# ${cv.fullName}`, "");
  if (cv.headline) lines.push(`**${cv.headline}**`, "");
  const meta = [cv.location, cv.contact].filter(Boolean).join(" · ");
  if (meta) lines.push(meta, "");
  if (cv.summary) {
    lines.push("## Summary", "", cv.summary, "");
  }
  if (cv.skills.length) {
    lines.push("## Skills", "", cv.skills.join(" · "), "");
  }
  if (cv.experience.length) {
    lines.push("## Experience", "");
    for (const role of cv.experience) {
      const titleLine = [role.title, role.company].filter(Boolean).join(" — ");
      lines.push(`### ${titleLine || "Role"}`);
      if (role.dates) lines.push(`*${role.dates}*`, "");
      else lines.push("");
      for (const bullet of role.bullets) lines.push(`- ${bullet}`);
      lines.push("");
    }
  }
  if (cv.education.length) {
    lines.push("## Education", "");
    for (const item of cv.education) lines.push(`- ${item}`);
    lines.push("");
  }
  if (cv.extras.length) {
    lines.push("## Additional", "");
    for (const item of cv.extras) lines.push(`- ${item}`);
    lines.push("");
  }
  if (cv.truthfulnessNote) {
    lines.push("---", "", `_${cv.truthfulnessNote}_`, "");
  }
  return lines.join("\n").trim() + "\n";
}

export function cvToPrintableHtml(cv: TailoredCvDocument): string {
  const escape = (value: string) =>
    value
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");

  const list = (items: string[]) =>
    items.length ? `<ul>${items.map((item) => `<li>${escape(item)}</li>`).join("")}</ul>` : "";

  const experience = cv.experience
    .map((role) => {
      const heading = escape([role.title, role.company].filter(Boolean).join(" — ") || "Role");
      const dates = role.dates ? `<p><em>${escape(role.dates)}</em></p>` : "";
      return `<section><h3>${heading}</h3>${dates}${list(role.bullets)}</section>`;
    })
    .join("");

  return [
    cv.fullName ? `<h1>${escape(cv.fullName)}</h1>` : "",
    cv.headline ? `<p><strong>${escape(cv.headline)}</strong></p>` : "",
    cv.location || cv.contact
      ? `<p>${escape([cv.location, cv.contact].filter(Boolean).join(" · "))}</p>`
      : "",
    cv.summary ? `<h2>Summary</h2><p>${escape(cv.summary)}</p>` : "",
    cv.skills.length ? `<h2>Skills</h2><p>${escape(cv.skills.join(" · "))}</p>` : "",
    cv.experience.length ? `<h2>Experience</h2>${experience}` : "",
    cv.education.length ? `<h2>Education</h2>${list(cv.education)}` : "",
    cv.extras.length ? `<h2>Additional</h2>${list(cv.extras)}` : "",
    cv.truthfulnessNote ? `<p><em>${escape(cv.truthfulnessNote)}</em></p>` : "",
  ]
    .filter(Boolean)
    .join("\n");
}
