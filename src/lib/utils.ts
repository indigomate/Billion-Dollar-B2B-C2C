import { ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Sanitizes a string by removing potential HTML tags and limiting length.
 * Use this for all user-provided text inputs before saving to database.
 */
export function sanitizeString(val: string, maxLength: number = 1000): string {
  if (!val) return "";
  return val
    .trim()
    .slice(0, maxLength)
    .replace(/<[^>]*>/g, "") // Strip HTML tags
    .replace(/[<>]/g, "");   // Extra safety for broken tags
}

/** Opens http(s) links and data: URLs (via blob) in a new tab. */
export function openDocumentUrl(url: string): void {
  if (!url) return;

  if (!url.startsWith("data:")) {
    window.open(url, "_blank", "noopener,noreferrer");
    return;
  }

  const comma = url.indexOf(",");
  if (comma === -1) return;

  const header = url.slice(0, comma);
  const base64 = url.slice(comma + 1);
  const mime = header.match(/^data:([^;,]+)/)?.[1] || "application/octet-stream";

  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);

  const blob = new Blob([bytes], { type: mime });
  const blobUrl = URL.createObjectURL(blob);
  const opened = window.open(blobUrl, "_blank", "noopener,noreferrer");
  if (!opened) {
    URL.revokeObjectURL(blobUrl);
    return;
  }
  window.setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
}
