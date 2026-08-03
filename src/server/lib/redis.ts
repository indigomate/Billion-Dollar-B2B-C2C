import Redis from "ioredis";

let redis: Redis | null | undefined;

/** Returns Redis client when REDIS_URL is set; otherwise null (in-process fallbacks). */
export function getRedis(): Redis | null {
  if (redis !== undefined) return redis;
  const url = process.env.REDIS_URL;
  if (!url) {
    redis = null;
    return null;
  }
  try {
    redis = new Redis(url, {
      maxRetriesPerRequest: 2,
      enableReadyCheck: true,
      lazyConnect: false,
    });
    redis.on("error", (err) => {
      console.warn("[REDIS] connection error:", err?.message || err);
    });
    return redis;
  } catch (err) {
    console.warn("[REDIS] failed to init:", err);
    redis = null;
    return null;
  }
}

export async function redisGetJson<T>(key: string): Promise<T | null> {
  const client = getRedis();
  if (!client) return null;
  try {
    const raw = await client.get(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export async function redisSetJson(key: string, value: unknown, ttlSeconds: number): Promise<void> {
  const client = getRedis();
  if (!client) return;
  try {
    await client.set(key, JSON.stringify(value), "EX", ttlSeconds);
  } catch (err) {
    console.warn("[REDIS] set failed:", err);
  }
}
