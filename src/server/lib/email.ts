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

export async function dispatchTransactionalEmail(opts: {
  to: string;
  subject: string;
  body: string;
  fullName?: string;
  type?: string;
}): Promise<AutomatedEmailLog & { error?: string }> {
  const fromEmail = process.env.FROM_EMAIL || "noreply@hidijobs.com";
  const fromName = process.env.FROM_NAME || "HIDI";
  let provider = "none";
  let status: AutomatedEmailLog["status"] = "logged_only";
  let errorMessage: string | undefined;

  const safeBody = opts.body.replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const htmlBody = `<!DOCTYPE html>
<html><body style="margin:0;padding:0;background:#f8fafc;font-family:Inter,Segoe UI,Arial,sans-serif;color:#0f172a;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f8fafc;padding:24px 12px;">
    <tr><td align="center">
      <table role="presentation" width="100%" style="max-width:560px;background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;">
        <tr><td style="background:#0B2530;padding:20px 24px;">
          <div style="color:#fff;font-size:18px;font-weight:800;letter-spacing:0.04em;">HIDI</div>
          <div style="color:#94a3b8;font-size:12px;margin-top:4px;">Insider career marketplace</div>
        </td></tr>
        <tr><td style="padding:24px;font-size:14px;line-height:1.6;white-space:pre-wrap;">${safeBody}</td></tr>
        <tr><td style="padding:0 24px 24px;font-size:12px;color:#64748b;">
          <a href="https://hidijobs.com" style="color:#0f766e;font-weight:700;text-decoration:none;">Open HIDI →</a>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`;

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
          reply_to: { email: fromEmail, name: fromName },
          subject: opts.subject,
          content: [
            { type: "text/plain", value: opts.body },
            { type: "text/html", value: htmlBody },
          ],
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
