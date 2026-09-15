/** Employer apply links we will open or charge for. Placeholders like "#" are not listings. */
export function isUsableApplyUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (!trimmed || trimmed === "#" || trimmed.startsWith("#")) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export function usableApplyUrl(url: string | null | undefined): string | null {
  const trimmed = url?.trim() || "";
  return isUsableApplyUrl(trimmed) ? trimmed : null;
}
