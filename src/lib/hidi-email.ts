/** Shared HIDI transactional email chrome. Used by the API and Firebase Auth templates. */

export const HIDI_EMAIL_FROM_NAME = "HIDI";
/** Product sender on the authenticated hidijobs.com domain. */
export const HIDI_EMAIL_FROM = "noreply@hidijobs.com";
export const HIDI_EMAIL_REPLY_TO = "support@hidijobs.com";
export const HIDI_AUTH_ACTION_PATH = "/auth/action";

const LEGACY_FROM_ALIASES = new Set([
  "donotreply@hidijobs.com",
  "noreply@hidi.marketplace",
  "noreply@hidi-career-market.firebaseapp.com",
]);

/** Prefer noreply@ even if FROM_EMAIL is still a leftover donotreply or marketplace alias. */
export function resolveTransactionalFromEmail(envFrom = process.env.FROM_EMAIL): string {
  const raw = (envFrom || "").trim();
  if (!raw || LEGACY_FROM_ALIASES.has(raw.toLowerCase())) return HIDI_EMAIL_FROM;
  return raw;
}

export function publicAppOrigin(): string {
  const fromEnv =
    (typeof process !== "undefined" && (process.env.FRONTEND_URL || process.env.APP_URL)) || "";
  const trimmed = fromEnv.replace(/\/$/, "");
  return trimmed || "https://hidijobs.com";
}

export function hidiAuthActionUrl(origin = publicAppOrigin()): string {
  return `${origin.replace(/\/$/, "")}${HIDI_AUTH_ACTION_PATH}`;
}

/**
 * Firebase generate*Link returns a firebaseapp.com /__/auth/action URL.
 * Point the same query string at HIDI so the seeker never leaves hidijobs.com.
 */
export function rewriteFirebaseActionLink(generatedLink: string, origin = publicAppOrigin()): string {
  const src = new URL(generatedLink);
  const dest = new URL(HIDI_AUTH_ACTION_PATH, origin);
  dest.search = src.search;
  return dest.toString();
}

export function hidiEmailLogoUrl(origin = publicAppOrigin()): string {
  return `${origin.replace(/\/$/, "")}/apple-touch-icon.png`;
}

/** SendGrid must not wrap these — branded urlNNNN.hidijobs.com has no valid SSL cert. */
export function hidiEmailAnchor(href: string, label: string, style: string): string {
  return `<a clicktracking="off" href="${href}" style="${style}">${label}</a>`;
}

export function wrapHidiEmailHtml(opts: {
  innerHtml: string;
  cta?: { href: string; label: string };
  footerHtml?: string;
}): string {
  const origin = publicAppOrigin();
  const logoUrl = hidiEmailLogoUrl(origin);
  const buttonStyle =
    "display:inline-block;background:#107A65;color:#ffffff;font-family:Inter,Segoe UI,Arial,sans-serif;font-weight:700;font-size:13px;letter-spacing:0.02em;text-decoration:none;padding:12px 18px;border-radius:12px;";
  const cta = opts.cta
    ? `<tr><td style="padding:4px 24px 20px;">
        ${hidiEmailAnchor(opts.cta.href, opts.cta.label, buttonStyle)}
        <div style="margin-top:12px;font-size:11px;line-height:1.5;color:#64748b;word-break:break-all;">${opts.cta.href}</div>
      </td></tr>`
    : "";
  const extraFooter = opts.footerHtml
    ? `<div style="margin-top:10px;">${opts.footerHtml}</div>`
    : "";

  return `<!DOCTYPE html>
<html><body style="margin:0;padding:0;background:#f8fafc;font-family:Inter,Segoe UI,Arial,sans-serif;color:#0F2934;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f8fafc;padding:24px 12px;">
    <tr><td align="center">
      <table role="presentation" width="100%" style="max-width:560px;background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;">
        <tr><td style="background:#0F2934;padding:18px 24px;">
          <table role="presentation" cellspacing="0" cellpadding="0">
            <tr>
              <td style="vertical-align:middle;">
                ${hidiEmailAnchor(
                  origin,
                  `<img src="${logoUrl}" alt="HIDI" width="40" height="40" style="display:block;border:0;outline:none;width:40px;height:40px;border-radius:10px;background:#ffffff;" />`,
                  "display:block;text-decoration:none;border:0;"
                )}
              </td>
              <td style="padding-left:12px;vertical-align:middle;">
                <div style="color:#ffffff;font-size:18px;font-weight:800;letter-spacing:0.06em;">HIDI</div>
                <div style="color:#94a3b8;font-size:12px;margin-top:4px;">Career corridor marketplace</div>
              </td>
            </tr>
          </table>
        </td></tr>
        <tr><td style="padding:24px 24px 8px;font-size:14px;line-height:1.65;color:#0F2934;">
          ${opts.innerHtml}
        </td></tr>
        ${cta}
        <tr><td style="padding:0 24px 24px;font-size:12px;color:#64748b;">
          If the button does not work, copy the URL above into your browser.<br/>
          ${hidiEmailAnchor(
            origin,
            "Open HIDI →",
            "color:#107A65;font-weight:700;text-decoration:none;"
          )}
          ${extraFooter}
        </td></tr>
      </table>
      <p style="max-width:560px;margin:16px 0 0;font-size:11px;line-height:1.5;color:#94a3b8;">
        HIDI never asks for your password by email. Questions: ${HIDI_EMAIL_REPLY_TO}
      </p>
    </td></tr>
  </table>
</body></html>`;
}

export type FirebaseAuthEmailId =
  | "verifyEmail"
  | "passwordReset"
  | "emailChange"
  | "mfaEnrollment";

export type FirebaseAuthEmailTemplate = {
  id: FirebaseAuthEmailId;
  consoleLabel: string;
  senderName: string;
  from: string;
  replyTo: string;
  subject: string;
  html: string;
  text: string;
};

function firebaseInner(greeting: string, paragraphs: string[]): string {
  const body = paragraphs
    .map((p) => `<p style="margin:0 0 12px;">${p}</p>`)
    .join("");
  return `<p style="margin:0 0 12px;">${greeting}</p>${body}`;
}

/** Paste these into Firebase Console → Authentication → Templates. */
export const FIREBASE_AUTH_EMAILS: Record<FirebaseAuthEmailId, FirebaseAuthEmailTemplate> = {
  verifyEmail: {
    id: "verifyEmail",
    consoleLabel: "Email address verification",
    senderName: HIDI_EMAIL_FROM_NAME,
    from: HIDI_EMAIL_FROM,
    replyTo: HIDI_EMAIL_REPLY_TO,
    subject: "Confirm your HIDI email",
    html: wrapHidiEmailHtml({
      innerHtml: firebaseInner("Hello %DISPLAY_NAME%,", [
        "Confirm this address to finish setting up your HIDI account. The corridor, jobs, and blueprints you pick stay attached to it.",
        "If you did not create a HIDI account, you can ignore this email.",
      ]),
      cta: { href: "%LINK%", label: "Confirm email" },
    }),
    text: "Hello %DISPLAY_NAME%,\n\nConfirm this address to finish setting up your HIDI account:\n%LINK%\n\nIf you did not create a HIDI account, ignore this email.\n\n— HIDI",
  },
  passwordReset: {
    id: "passwordReset",
    consoleLabel: "Password reset",
    senderName: HIDI_EMAIL_FROM_NAME,
    from: HIDI_EMAIL_FROM,
    replyTo: HIDI_EMAIL_REPLY_TO,
    subject: "Reset your HIDI password",
    html: wrapHidiEmailHtml({
      innerHtml: firebaseInner("Hello %DISPLAY_NAME%,", [
        "We received a request to reset the password for %EMAIL% on HIDI.",
        "If you did not ask for this, ignore the email. Your password stays the same.",
      ]),
      cta: { href: "%LINK%", label: "Choose a new password" },
    }),
    text: "Hello %DISPLAY_NAME%,\n\nReset the password for %EMAIL% on HIDI:\n%LINK%\n\nIf you did not ask for this, ignore the email.\n\n— HIDI",
  },
  emailChange: {
    id: "emailChange",
    consoleLabel: "Email address change",
    senderName: HIDI_EMAIL_FROM_NAME,
    from: HIDI_EMAIL_FROM,
    replyTo: HIDI_EMAIL_REPLY_TO,
    subject: "Confirm your new HIDI email",
    html: wrapHidiEmailHtml({
      innerHtml: firebaseInner("Hello %DISPLAY_NAME%,", [
        "A request was made to change the email on your HIDI account to %NEW_EMAIL%.",
        "Confirm the new address to finish the change. If you did not request this, you can ignore the email — the original address stays on the account until you confirm.",
      ]),
      cta: { href: "%LINK%", label: "Confirm new email" },
    }),
    text: "Hello %DISPLAY_NAME%,\n\nConfirm the new HIDI email %NEW_EMAIL%:\n%LINK%\n\nIf you did not request this, ignore the email.\n\n— HIDI",
  },
  mfaEnrollment: {
    id: "mfaEnrollment",
    consoleLabel: "Multi-factor enrolment notification",
    senderName: HIDI_EMAIL_FROM_NAME,
    from: HIDI_EMAIL_FROM,
    replyTo: HIDI_EMAIL_REPLY_TO,
    subject: "2-step verification added on HIDI",
    html: wrapHidiEmailHtml({
      innerHtml: firebaseInner("Hello %DISPLAY_NAME%,", [
        "Your HIDI account now uses %SECOND_FACTOR% as a second step at sign-in.",
        "If this was you, you are set. If you did not add 2-step verification, remove it with the button below.",
      ]),
      cta: { href: "%LINK%", label: "Remove 2-step verification" },
    }),
    text: "Hello %DISPLAY_NAME%,\n\nYour HIDI account now uses %SECOND_FACTOR% as a second step at sign-in.\n\nIf you did not add this, remove it:\n%LINK%\n\n— HIDI",
  },
};

export const FIREBASE_AUTH_SMS =
  "HIDI code: %LOGIN_CODE%. Do not share this code. It expires shortly.";

export function passwordResetEmailBodies(link: string): { subject: string; text: string; html: string } {
  return {
    subject: FIREBASE_AUTH_EMAILS.passwordReset.subject,
    text: `Reset the password on your HIDI account:\n${link}\n\nIf you did not ask for this, ignore the email.\n\n— HIDI`,
    html: wrapHidiEmailHtml({
      innerHtml: firebaseInner("Hello,", [
        "We received a request to reset the password on your HIDI account.",
        "If you did not ask for this, ignore the email. Your password stays the same.",
      ]),
      cta: { href: link, label: "Choose a new password" },
    }),
  };
}

export function verifyEmailBodies(link: string): { subject: string; text: string; html: string } {
  return {
    subject: FIREBASE_AUTH_EMAILS.verifyEmail.subject,
    text: `Confirm your HIDI email:\n${link}\n\nIf you did not create a HIDI account, ignore this email.\n\n— HIDI`,
    html: wrapHidiEmailHtml({
      innerHtml: firebaseInner("Hello,", [
        "Confirm this address to finish setting up your HIDI account. The corridor, jobs, and blueprints you pick stay attached to it.",
        "If you did not create a HIDI account, you can ignore this email.",
      ]),
      cta: { href: link, label: "Confirm email" },
    }),
  };
}
