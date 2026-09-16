import crypto from "crypto";

const SESSION_PREFIX = "hidi_sess_v1";

// Per-process fallback: admin sessions survive only until the next restart, but
// can never be forged with a value that ships in the client bundle.
let ephemeralSecret: string | null = null;

function sessionSecret(): string {
  const secret = process.env.ADMIN_SESSION_SECRET || process.env.SESSION_SECRET || "";
  if (secret) return secret;
  if (process.env.NODE_ENV === "production") {
    if (!ephemeralSecret) {
      console.error("[AUTH] Missing ADMIN_SESSION_SECRET / SESSION_SECRET — using a random per-boot secret");
      ephemeralSecret = crypto.randomBytes(32).toString("hex");
    }
    return ephemeralSecret;
  }
  return "hidi-local-admin-session-dev-only";
}

function b64url(input: Buffer | string): string {
  const buf = Buffer.isBuffer(input) ? input : Buffer.from(input, "utf8");
  return buf.toString("base64url");
}

function fromB64url(input: string): Buffer {
  return Buffer.from(input, "base64url");
}

export type HidiSessionPayload = {
  sub: string;
  uid: string;
  email: string;
  role: "admin" | "seeker" | "earner" | "legal_partner";
  exp: number;
  typ: "hidi_session";
};

export function signHidiSession(
  payload: Omit<HidiSessionPayload, "typ" | "exp"> & { expSeconds?: number }
): string {
  const body: HidiSessionPayload = {
    sub: payload.sub,
    uid: payload.uid,
    email: payload.email.toLowerCase(),
    role: payload.role,
    exp: Math.floor(Date.now() / 1000) + (payload.expSeconds || 60 * 60 * 12),
    typ: "hidi_session",
  };
  const header = b64url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const mid = b64url(JSON.stringify(body));
  const sig = crypto.createHmac("sha256", sessionSecret()).update(`${header}.${mid}`).digest();
  return `${SESSION_PREFIX}.${header}.${mid}.${b64url(sig)}`;
}

export function verifyHidiSession(token: string): HidiSessionPayload | null {
  try {
    if (!token.startsWith(`${SESSION_PREFIX}.`)) return null;
    const parts = token.slice(SESSION_PREFIX.length + 1).split(".");
    if (parts.length !== 3) return null;
    const [header, mid, sig] = parts;
    const expected = crypto
      .createHmac("sha256", sessionSecret())
      .update(`${header}.${mid}`)
      .digest();
    const provided = fromB64url(sig);
    if (expected.length !== provided.length || !crypto.timingSafeEqual(expected, provided)) {
      return null;
    }
    const payload = JSON.parse(fromB64url(mid).toString("utf8")) as HidiSessionPayload;
    if (payload.typ !== "hidi_session") return null;
    if (!payload.exp || payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}

export async function sha256Hex(str: string): Promise<string> {
  return crypto.createHash("sha256").update(str, "utf8").digest("hex");
}

/** Server-side admin credentials — never ship plaintext passwords to the client. */
export const ADMIN_LOGIN_ACCOUNTS: Record<
  string,
  { passHash: string; uid: string; name: string }
> = {
  "judymissi@gmail.com": {
    passHash: "b8da4d838f26f9b770e47dcda839d42f61c47dfc0ae763a3a1174c652ba7413b",
    uid: "ZccH7vI0xdW8tVK1W8zBFe4KPw62",
    name: "Judy Administrator",
  },
  "tjsgamerspro1@gmail.com": {
    passHash: "6d13b56bd28fe2bac4ff35d9543e1858b79b1ab9a539d6b195558bd73769c03e",
    uid: "TZ5W6i8vq3g2N1K4qefp5tdxUff2",
    name: "TJ Administrator",
  },
};
