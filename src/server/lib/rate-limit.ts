import rateLimit from "express-rate-limit";
import { RedisStore, type RedisReply } from "rate-limit-redis";
import { getRedis } from "./redis";

type LimiterConfig = {
  windowMs: number;
  max: number;
  message?: string | object;
  prefix?: string;
  standardHeaders?: boolean;
  legacyHeaders?: boolean;
};

/** Shared rate limiter — uses Redis when REDIS_URL is set so limits apply across API replicas. */
export function createApiRateLimiter(config: LimiterConfig) {
  const redis = getRedis();
  const options: Parameters<typeof rateLimit>[0] = {
    windowMs: config.windowMs,
    max: config.max,
    standardHeaders: config.standardHeaders ?? true,
    legacyHeaders: config.legacyHeaders ?? false,
    message: config.message,
  };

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
