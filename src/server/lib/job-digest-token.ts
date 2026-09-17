import crypto from "crypto";

const PREFIX = "hidi_unsub_v1";

function secret(): string {
  return process.env.ADMIN_SESSION_SECRET || process.env.SESSION_SECRET || "hidi-local-unsub-dev-only";
}

function b64url(input: Buffer | string): string {
  const buf = Buffer.isBuffer(input) ? input : Buffer.from(input, "utf8");
  return buf.toString("base64url");
}

export function signJobDigestUnsubscribeToken(uid: string, ttlSeconds = 60 * 60 * 24 * 400): string {
  const body = { uid, purpose: "job_digest" as const, exp: Math.floor(Date.now() / 1000) + ttlSeconds };
  const mid = b64url(JSON.stringify(body));
  const sig = crypto.createHmac("sha256", secret()).update(`${PREFIX}.${mid}`).digest();
  return `${PREFIX}.${mid}.${b64url(sig)}`;
}

export function verifyJobDigestUnsubscribeToken(token: string): { uid: string } | null {
  try {
    if (!token.startsWith(`${PREFIX}.`)) return null;
    const parts = token.slice(PREFIX.length + 1).split(".");
    if (parts.length !== 2) return null;
    const [mid, sig] = parts;
    const expected = crypto.createHmac("sha256", secret()).update(`${PREFIX}.${mid}`).digest();
    const provided = Buffer.from(sig, "base64url");
    if (expected.length !== provided.length || !crypto.timingSafeEqual(expected, provided)) return null;
    const payload = JSON.parse(Buffer.from(mid, "base64url").toString("utf8")) as {
      uid?: string;
      purpose?: string;
      exp?: number;
    };
    if (payload.purpose !== "job_digest" || !payload.uid) return null;
    if (!payload.exp || payload.exp < Math.floor(Date.now() / 1000)) return null;
    return { uid: payload.uid };
  } catch {
    return null;
  }
}
