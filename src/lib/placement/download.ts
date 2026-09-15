export function downloadTextFile(filename: string, text: string, mime = "text/markdown;charset=utf-8"): void {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function openPrintableHtml(title: string, bodyHtml: string): void {
  const popup = window.open("", "_blank", "noopener,noreferrer");
  if (!popup) return;
  const safeTitle = title.replace(/</g, "");
  popup.document.write(`<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>${safeTitle}</title>
    <style>
      body { font-family: ui-sans-serif, system-ui, sans-serif; max-width: 720px; margin: 40px auto; color: #111; line-height: 1.5; }
      h1 { font-size: 28px; margin-bottom: 8px; }
      h2 { font-size: 16px; margin-top: 24px; text-transform: uppercase; letter-spacing: 0.04em; }
      ul { padding-left: 18px; }
      @media print { body { margin: 16px; } }
    </style>
  </head>
  <body>${bodyHtml}</body>
</html>`);
  popup.document.close();
  popup.focus();
  popup.print();
}

export function slugFilePart(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48) || "hidi";
}
