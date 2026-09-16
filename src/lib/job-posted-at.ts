/** Parse job-board dates (ISO, JS millis, or unix seconds). Invalid values become null. */
export function parseJobPostedAt(value: unknown): Date | null {
  if (value == null || value === "") return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    const ms = value < 1e12 ? value * 1000 : value;
    const date = new Date(ms);
    return Number.isNaN(date.getTime()) ? null : date;
  }
  const raw = String(value).trim();
  if (!raw) return null;
  if (/^\d+$/.test(raw)) {
    return parseJobPostedAt(Number(raw));
  }
  const date = new Date(raw);
  return Number.isNaN(date.getTime()) ? null : date;
}
