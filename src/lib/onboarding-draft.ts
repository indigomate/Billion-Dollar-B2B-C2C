import { mergeSeekerOnboarding } from "./onboarding-blob";

export const ONBOARDING_DRAFT_KEY = "hidi_onboarding_draft";

type StorageLike = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function defaultStorage(): StorageLike | null {
  try {
    if (typeof sessionStorage === "undefined") return null;
    return sessionStorage;
  } catch {
    return null;
  }
}

export function readOnboardingDraft(storage?: StorageLike | null): Record<string, unknown> {
  try {
    const store = storage === undefined ? defaultStorage() : storage;
    if (!store) return {};
    const raw = store.getItem(ONBOARDING_DRAFT_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return asRecord(parsed);
  } catch {
    return {};
  }
}

export function writeOnboardingDraft(
  data: Record<string, unknown>,
  storage?: StorageLike | null
): void {
  try {
    const store = storage === undefined ? defaultStorage() : storage;
    if (!store) return;
    store.setItem(ONBOARDING_DRAFT_KEY, JSON.stringify(asRecord(data)));
  } catch {
    /* sessionStorage unavailable */
  }
}

export function clearOnboardingDraft(storage?: StorageLike | null): void {
  try {
    const store = storage === undefined ? defaultStorage() : storage;
    store?.removeItem(ONBOARDING_DRAFT_KEY);
  } catch {
    /* sessionStorage unavailable */
  }
}

/** Prefs < saved profile < local draft so the last corridor they picked wins. */
export function initialOnboardingForm(sources: {
  draft?: unknown;
  profile?: unknown;
  pathwayPrefs?: { origin?: string; destination?: string; track?: string };
}): Record<string, unknown> {
  const prefs = sources.pathwayPrefs || {};
  const fromPrefs = {
    origin_country: prefs.origin,
    destination_country: prefs.destination,
    track: prefs.track,
  };
  return mergeSeekerOnboarding(
    mergeSeekerOnboarding(fromPrefs, asRecord(sources.profile)),
    asRecord(sources.draft)
  );
}

export function parsePathwayPrefs(raw: string | null): {
  origin?: string;
  destination?: string;
  track?: string;
  ref?: string;
} {
  try {
    const parsed = JSON.parse(raw || "{}") as Record<string, unknown>;
    return {
      origin: parsed.origin != null ? String(parsed.origin) : undefined,
      destination: parsed.destination != null ? String(parsed.destination) : undefined,
      track: parsed.track != null ? String(parsed.track) : undefined,
      ref: parsed.ref != null ? String(parsed.ref) : undefined,
    };
  } catch {
    return {};
  }
}
