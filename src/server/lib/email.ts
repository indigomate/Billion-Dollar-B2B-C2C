import {
  HIDI_EMAIL_FROM_NAME,
  HIDI_EMAIL_REPLY_TO,
  resolveTransactionalFromEmail,
  wrapHidiEmailHtml,
} from "../../lib/hidi-email";

export interface AutomatedEmailLog {
  id: string;
  email: string;
  fullName: string;
  subject: string;
  body: string;
  sentAt: string;
  status: "dispatched" | "delivered" | "logged_only" | "failed";
  provider?: string;
  type?: string;
  error?: string;
}

export const automatedEmailLogs: AutomatedEmailLog[] = [];

/** Auth links must stay on hidijobs.com. SendGrid branded click-tracking (urlNNNN.hidijobs.com) has no SSL cert. */
export const SENDGRID_TRANSACTIONAL_TRACKING = {
  click_tracking: { enable: false, enable_text: false },
  open_tracking: { enable: false },
};

export async function dispatchTransactionalEmail(opts: {
  to: string;
  subject: string;
  body: string;
  html?: string;
  fullName?: string;
  type?: string;
  headers?: Record<string, string>;
}): Promise<AutomatedEmailLog & { error?: string }> {
  const fromEmail = resolveTransactionalFromEmail();
  const fromName = process.env.FROM_NAME || HIDI_EMAIL_FROM_NAME;
  let provider = "none";
  let status: AutomatedEmailLog["status"] = "logged_only";
  let errorMessage: string | undefined;

  const safeBody = opts.body
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\n/g, "<br/>");
  const htmlBody =
    opts.html ||
    wrapHidiEmailHtml({
      innerHtml: `<div style="white-space:normal;">${safeBody}</div>`,
      cta: { href: "https://hidijobs.com", label: "Open HIDI" },
    });

  try {
    if (process.env.SENDGRID_API_KEY) {
      provider = "sendgrid";
      const res = await fetch("https://api.sendgrid.com/v3/mail/send", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.SENDGRID_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          personalizations: [{ to: [{ email: opts.to }] }],
          from: { email: fromEmail, name: fromName },
          reply_to: { email: HIDI_EMAIL_REPLY_TO, name: fromName },
          subject: opts.subject,
          content: [
            { type: "text/plain", value: opts.body },
            { type: "text/html", value: htmlBody },
          ],
          tracking_settings: SENDGRID_TRANSACTIONAL_TRACKING,
          headers: opts.headers || undefined,
        }),
      });
      if (!res.ok) {
        const text = await res.text();
        throw new Error(`SendGrid ${res.status}: ${text}`);
      }
      status = "delivered";
    } else if (process.env.POSTMARK_SERVER_TOKEN) {
      provider = "postmark";
      const res = await fetch("https://api.postmarkapp.com/email", {
        method: "POST",
        headers: {
          "X-Postmark-Server-Token": process.env.POSTMARK_SERVER_TOKEN,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          From: `${fromName} <${fromEmail}>`,
          To: opts.to,
          Subject: opts.subject,
          TextBody: opts.body,
          HtmlBody: htmlBody,
          ReplyTo: HIDI_EMAIL_REPLY_TO,
          MessageStream: "outbound",
        }),
      });
      if (!res.ok) {
        const text = await res.text();
        throw new Error(`Postmark ${res.status}: ${text}`);
      }
      status = "delivered";
    } else {
      console.log(
        `[EMAIL] No SENDGRID_API_KEY or POSTMARK_SERVER_TOKEN configured — logging only for ${opts.to}`
      );
      status = "logged_only";
      provider = "console";
    }
  } catch (sendErr: any) {
    console.error("[EMAIL] Provider dispatch failed:", sendErr);
    status = "failed";
    errorMessage = sendErr?.message || String(sendErr);
  }

  const emailLog: AutomatedEmailLog & { error?: string } = {
    id: `EML-${Math.floor(100000 + Math.random() * 900000)}`,
    email: opts.to,
    fullName: opts.fullName || "",
    subject: opts.subject,
    body: opts.body,
    sentAt: new Date().toISOString(),
    status,
    provider,
    type: opts.type || "transactional",
    error: errorMessage,
  };

  automatedEmailLogs.unshift(emailLog);
  if (automatedEmailLogs.length > 500) automatedEmailLogs.length = 500;
  return emailLog;
}
