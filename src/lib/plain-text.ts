/** Turn HTML (and escaped HTML like `&lt;p&gt;`) into readable plain text. */

function decodeHtmlEntities(value: string): string {
  return value
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, n) => {
      const code = Number(n);
      return Number.isFinite(code) ? String.fromCharCode(code) : "";
    })
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => {
      const code = parseInt(h, 16);
      return Number.isFinite(code) ? String.fromCharCode(code) : "";
    });
}

export function htmlToPlainText(input: string | null | undefined): string {
  let text = String(input || "");
  text = decodeHtmlEntities(decodeHtmlEntities(text));
  text = text.replace(/<!--[\s\S]*?-->/g, " ");
  text = text.replace(/<\s*(script|style|noscript|iframe|svg|object)\b[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, " ");
  text = text.replace(/<\s*br\s*\/?\s*>/gi, "\n");
  text = text.replace(/<\s*\/\s*(p|div|h[1-6]|li|ul|ol|tr|section|article|blockquote|pre)\s*>/gi, "\n");
  text = text.replace(/<\s*(p|div|h[1-6]|li|ul|ol|tr|section|article|blockquote|pre)\b[^>]*>/gi, "\n");
  text = text.replace(/<[^>]+>/g, " ");
  // Truncated ATS tags with attributes (`<div class="iCIMS`) but no closing `>`.
  text = text.replace(/<[a-zA-Z][\w:-]*(?:\s+[\w:-]+\s*=\s*(?:"[^"]*|'[^']*|[^\s>]*))+\s*$/g, " ");
  // Bare leftover tag names (`<div` before real copy). Do not eat "n < 5 years".
  text = text.replace(
    /<\/?(?:div|span|p|h[1-6]|li|ul|ol|table|tr|td|th|section|article|header|footer|strong|em|b|i|a|br|hr|blockquote|pre|code|script|style|img|body|html|head)\b/gi,
    " "
  );
  text = decodeHtmlEntities(text);
  text = text.replace(/\u00a0/g, " ");
  text = text.replace(/[ \t]+\n/g, "\n").replace(/\n[ \t]+/g, "\n");
  text = text.replace(/\n{3,}/g, "\n\n");
  text = text.replace(/[ \t]{2,}/g, " ");
  text = text.replace(/ +([,.;:!?])/g, "$1");
  return text.trim();
}

export function sanitizeGeneratedText(value: unknown): string {
  return htmlToPlainText(String(value ?? ""));
}

export function sanitizeGeneratedLines(values: unknown): string[] {
  if (!Array.isArray(values)) return [];
  return values.map(sanitizeGeneratedText).filter(Boolean);
}
