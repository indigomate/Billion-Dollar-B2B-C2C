export type AuthActionMode =
  | "resetPassword"
  | "verifyEmail"
  | "recoverEmail"
  | "verifyAndChangeEmail"
  | "revertSecondFactorAddition";

const AUTH_ACTION_MODES: readonly AuthActionMode[] = [
  "resetPassword",
  "verifyEmail",
  "recoverEmail",
  "verifyAndChangeEmail",
  "revertSecondFactorAddition",
];

export function isAuthActionMode(value: string | null | undefined): value is AuthActionMode {
  return AUTH_ACTION_MODES.includes(value as AuthActionMode);
}

export type ParsedAuthAction = {
  mode: AuthActionMode | null;
  oobCode: string;
  continuePath: string;
};

export function parseAuthActionSearch(search: string): ParsedAuthAction {
  const raw = search.startsWith("?") ? search.slice(1) : search;
  const params = new URLSearchParams(raw);
  const modeParam = params.get("mode");
  const continueUrl = params.get("continueUrl") || "";
  return {
    mode: isAuthActionMode(modeParam) ? modeParam : null,
    oobCode: params.get("oobCode") || "",
    continuePath: continuePathFromUrl(continueUrl),
  };
}

function continuePathFromUrl(continueUrl: string): string {
  if (!continueUrl) return "/login";
  try {
    const url = new URL(continueUrl, "https://hidijobs.com");
    const path = `${url.pathname}${url.search}` || "/login";
    if (path.startsWith("/login") || path.startsWith("/signup") || path.startsWith("/dashboard") || path.startsWith("/confirm-email") || path.startsWith("/onboarding")) {
      return path;
    }
    return "/login";
  } catch {
    return "/login";
  }
}

export function authActionCopy(mode: AuthActionMode): { title: string; subtitle: string; success: string } {
  switch (mode) {
    case "resetPassword":
      return {
        title: "Choose a new password",
        subtitle: "This updates the password on your HIDI account.",
        success: "Password updated. Sign in with your new password.",
      };
    case "verifyEmail":
      return {
        title: "Confirm your email",
        subtitle: "This proves the address on your HIDI account is yours.",
        success: "Email confirmed. Continue into HIDI to set up your corridor.",
      };
    case "recoverEmail":
      return {
        title: "Restore your email",
        subtitle: "Undo an email change that you did not request.",
        success: "Original email restored. Sign in with that address.",
      };
    case "verifyAndChangeEmail":
      return {
        title: "Confirm your new email",
        subtitle: "This finishes changing the address on your HIDI account.",
        success: "Email updated. Sign in with the new address.",
      };
    case "revertSecondFactorAddition":
      return {
        title: "Remove 2-step verification",
        subtitle: "Use this if you did not add a second step to your HIDI account.",
        success: "2-step verification removed. Sign in with email and password.",
      };
    default: {
      const _never: never = mode;
      return _never;
    }
  }
}
