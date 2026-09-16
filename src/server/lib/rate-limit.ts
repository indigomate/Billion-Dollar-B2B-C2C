import crypto from "node:crypto";
import type { Request } from "express";
import rateLimit, { ipKeyGenerator } from "express-rate-limit";
import { RedisStore, type RedisReply } from "rate-limit-redis";
import { getRedis } from "./redis";

type LimiterConfig = {
  windowMs: number;
  max: number;
  message?: string | object;
  prefix?: string;
  standardHeaders?: boolean;
  legacyHeaders?: boolean;
  /** Bucket signed-in traffic per bearer token instead of per IP (mobile carriers share IPs). */
  keyByBearer?: boolean;
  skip?: (req: Request) => boolean;
};

const READ_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

export function isReadRequest(req: Pick<Request, "method">): boolean {
  return READ_METHODS.has(req.method.toUpperCase());
}

/**
 * Key signed-in requests by a hash of the bearer token so one busy office /
 * carrier NAT cannot lock every user out; anonymous traffic stays per IP.
 */
export function rateLimitKey(req: Request): string {
  const header = req.headers.authorization || "";
  if (header.startsWith("Bearer ") && header.length > 7 + 16) {
    return "tok:" + crypto.createHash("sha256").update(header.slice(7)).digest("base64url").slice(0, 32);
  }
  return "ip:" + ipKeyGenerator(req.ip || "");
}

/** Shared rate limiter — uses Redis when REDIS_URL is set so limits apply across API replicas. */
export function createApiRateLimiter(config: LimiterConfig) {
  const redis = getRedis();
  const options: Parameters<typeof rateLimit>[0] = {
    windowMs: config.windowMs,
    max: config.max,
    standardHeaders: config.standardHeaders ?? true,
    legacyHeaders: config.legacyHeaders ?? false,
    message: config.message,
    skip: config.skip,
  };
  if (config.keyByBearer) options.keyGenerator = rateLimitKey;

  if (redis) {
    options.store = new RedisStore({
      prefix: config.prefix || "rl:hidi:",
      sendCommand: (...args: string[]) =>
        (redis.call as (...a: string[]) => Promise<RedisReply>)(...args),
    });
    console.log(`[RATE_LIMIT] Using Redis store (${config.prefix || "rl:hidi:"})`);
  } else {
    console.log("[RATE_LIMIT] Using in-memory store (set REDIS_URL for multi-instance)");
  }

  return rateLimit(options);
}
