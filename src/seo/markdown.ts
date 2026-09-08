function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function inlineFormat(value: string): string {
  return escapeHtml(value)
    .replace(
      /\[([^\]]+)\]\(([^)]+)\)/g,
      '<a href="$2" class="text-[#107A65] font-semibold underline underline-offset-2">$1</a>'
    )
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
}

function stripFrontmatter(md: string): string {
  if (!md.startsWith("---")) return md;
  const end = md.indexOf("\n---", 3);
  if (end === -1) return md;
  return md.slice(end + 4).replace(/^\s+/, "");
}

export function markdownToHtml(md: string): string {
  const body = stripFrontmatter(md).replace(/\r\n/g, "\n").trim();
  const lines = body.split("\n");
  const html: string[] = [];
  let listType: "ul" | "ol" | null = null;

  const closeList = () => {
    if (listType) {
      html.push(`</${listType}>`);
      listType = null;
    }
  };

  for (const raw of lines) {
    const line = raw.trimEnd();
    if (!line.trim()) {
      closeList();
      continue;
    }
    const ol = line.match(/^\d+\.\s+(.*)$/);
    if (line.startsWith("- ")) {
      if (listType !== "ul") {
        closeList();
        html.push('<ul class="list-disc pl-5 space-y-2 text-gray-600">');
        listType = "ul";
      }
      html.push(`<li>${inlineFormat(line.slice(2))}</li>`);
      continue;
    }
    if (ol) {
      if (listType !== "ol") {
        closeList();
        html.push('<ol class="list-decimal pl-5 space-y-2 text-gray-600">');
        listType = "ol";
      }
      html.push(`<li>${inlineFormat(ol[1])}</li>`);
      continue;
    }
    closeList();
    if (line.startsWith("### ")) {
      html.push(
        `<h3 class="text-lg font-semibold text-[#0F2934] mt-8 mb-2 font-display">${inlineFormat(line.slice(4))}</h3>`
      );
    } else if (line.startsWith("## ")) {
      html.push(
        `<h2 class="text-2xl font-semibold text-[#0F2934] mt-10 mb-3 font-display">${inlineFormat(line.slice(3))}</h2>`
      );
    } else if (line.startsWith("# ")) {
      continue;
    } else {
      html.push(`<p class="text-[15px] leading-relaxed text-gray-600 mb-4">${inlineFormat(line)}</p>`);
    }
  }
  closeList();
  return html.join("\n");
}

export function loadMarkdownBySlug(): Record<string, string> {
  const modules = import.meta.glob(["./content/*.md", "./playbook-pages/*.md"], {
    query: "?raw",
    import: "default",
    eager: true,
  }) as Record<string, string>;
  const out: Record<string, string> = {};
  for (const [filePath, body] of Object.entries(modules)) {
    const slug = filePath.split("/").pop()?.replace(/\.md$/, "") || "";
    out[slug] = body;
  }
  return out;
}
