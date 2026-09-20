import { wrapHidiEmailHtml, publicAppOrigin } from "./hidi-email";
import { isDigestEmailAddress } from "./job-digest";

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function firstName(fullName: string | null | undefined): string {
  const part = String(fullName || "")
    .trim()
    .split(/\s+/)[0];
  return part || "there";
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function corridorDestination(onboarding: unknown): string {
  const data = asRecord(onboarding);
  return String(
    data.destination_country || data.destinationCountry || data.destination || ""
  ).trim();
}

/** Seekers with a real inbox who never got a destination written to the profile. */
export function profileNeedsCorridorRecovery(profile: {
  email?: string | null;
  accountType?: string | null;
  isFirstTimeOnboarding?: boolean | null;
  onboardingData?: unknown;
}): boolean {
  if (profile.accountType && profile.accountType !== "seeker") return false;
  if (!isDigestEmailAddress(profile.email)) return false;
  if (profile.isFirstTimeOnboarding !== false) return true;
  return !corridorDestination(profile.onboardingData);
}

export function onboardingRecoveryLoginUrl(email: string, origin = publicAppOrigin()): string {
  const base = origin.replace(/\/$/, "");
  const params = new URLSearchParams();
  if (email) params.set("email", email);
  const q = params.toString();
  return q ? `${base}/login?${q}` : `${base}/login`;
}

export function onboardingRecoverySubject(): string {
  return "We're sorry — your HIDI corridor did not save";
}

export function onboardingRecoveryText(opts: {
  fullName?: string | null;
  email: string;
  origin?: string;
}): string {
  const name = firstName(opts.fullName);
  const href = onboardingRecoveryLoginUrl(opts.email, opts.origin);
  return [
    `Hi ${name},`,
    "",
    "We're sorry. A bug on HIDI dropped the destination and corridor you chose during setup. Your account is still here — you do not need to create a new one.",
    "",
    "Sign in with this same email and finish corridor setup. Pick your destination again; it will save this time.",
    "",
    href,
    "",
    "If you already finished setup and can see your corridor on the dashboard, you can ignore this.",
    "",
    "— HIDI",
  ].join("\n");
}

export function onboardingRecoveryHtml(opts: {
  fullName?: string | null;
  email: string;
  origin?: string;
}): string {
  const name = escapeHtml(firstName(opts.fullName));
  const href = onboardingRecoveryLoginUrl(opts.email, opts.origin);
  return wrapHidiEmailHtml({
    innerHtml: `<p style="margin:0 0 12px;">Hi ${name},</p>
<p style="margin:0 0 12px;">We're sorry. A bug on HIDI dropped the destination and corridor you chose during setup. Your account is still here — you do not need to create a new one.</p>
<p style="margin:0 0 12px;">Sign in with this same email and finish corridor setup. Pick your destination again; it will save this time.</p>
<p style="margin:0;">If you already finished setup and can see your corridor on the dashboard, you can ignore this.</p>`,
    cta: { href, label: "Sign in and finish setup" },
  });
}
