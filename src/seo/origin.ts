export const SITE_ORIGIN = "https://hidijobs.com";
export const SITE_NAME = "HIDI";
/** PNG, not SVG — X/Twitter/LinkedIn/iMessage ignore SVG Open Graph images. */
export const DEFAULT_OG_IMAGE = `${SITE_ORIGIN}/og-banner.png`;
export const DEFAULT_OG_IMAGE_WIDTH = "1200";
export const DEFAULT_OG_IMAGE_HEIGHT = "630";
export const DEFAULT_OG_IMAGE_TYPE = "image/png";
export const DEFAULT_OG_IMAGE_ALT = "HIDI — Copy the people who already got hired";
export const DEFAULT_ROBOTS =
  "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1";
export const NOINDEX_ROBOTS = "noindex, nofollow";

export function absoluteUrl(path: string): string {
  if (!path || path === "/") return `${SITE_ORIGIN}/`;
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${SITE_ORIGIN}${normalized.replace(/\/$/, "")}`;
}

export function canonicalPath(pathname: string): string {
  const noQuery = pathname.split("?")[0].split("#")[0] || "/";
  if (noQuery === "" || noQuery === "/") return "/";
  return noQuery.replace(/\/$/, "") || "/";
}

export function slugify(parts: Array<string | null | undefined>): string {
  const raw = parts.filter(Boolean).join(" ").toLowerCase();
  return raw
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export const PRIVATE_PATH_PREFIXES = [
  "/dashboard",
  "/seeker",
  "/earner",
  "/onboarding",
  "/admin",
  "/login",
  "/signup",
  "/confirm-email",
  "/auth",
  "/join",
] as const;

export function isNoIndexPath(pathname: string): boolean {
  const path = canonicalPath(pathname);
  return PRIVATE_PATH_PREFIXES.some(
    (prefix) => path === prefix || path.startsWith(`${prefix}/`)
  );
}
