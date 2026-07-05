/**
 * Client-Side Sliding-Window Rate Limiter
 * Protects Supabase Auth and fallback authentication endpoints from brute force and high-frequency attacks.
 */

interface RateLimitResult {
  allowed: boolean;
  remainingAttempts: number;
  cooldownSeconds: number;
}

/**
 * Checks and records an attempt for a specific action under the rate limiting rules.
 * 
 * @param action - Unique identifier for the action (e.g., 'auth:signin', 'auth:signup')
 * @param maxAttempts - Maximum number of allowed attempts within the window
 * @param windowMs - Sliding window duration in milliseconds
 * @returns RateLimitResult indicating if the request is allowed and cooldown details
 */
export function checkRateLimit(
  action: string,
  maxAttempts: number = 5,
  windowMs: number = 60 * 1000
): RateLimitResult {
  if (typeof window === "undefined") {
    return { allowed: true, remainingAttempts: maxAttempts, cooldownSeconds: 0 };
  }

  const storageKey = `hidi_ratelimit_${action}`;
  const now = Date.now();

  try {
    // Retrieve historical attempt timestamps
    const stored = localStorage.getItem(storageKey);
    let attempts: number[] = stored ? JSON.parse(stored) : [];

    if (!Array.isArray(attempts)) {
      attempts = [];
    }

    // Filter out attempts that fall outside the current sliding window
    attempts = attempts.filter((timestamp) => now - timestamp < windowMs);

    // If limits exceeded, deny and calculate cooldown
    if (attempts.length >= maxAttempts) {
      const oldestAttempt = attempts[0];
      const elapsedSinceOldest = now - oldestAttempt;
      const cooldownMs = windowMs - elapsedSinceOldest;
      const cooldownSeconds = Math.max(1, Math.ceil(cooldownMs / 1000));

      return {
        allowed: false,
        remainingAttempts: 0,
        cooldownSeconds,
      };
    }

    // Record the current attempt
    attempts.push(now);
    localStorage.setItem(storageKey, JSON.stringify(attempts));

    return {
      allowed: true,
      remainingAttempts: maxAttempts - attempts.length,
      cooldownSeconds: 0,
    };
  } catch (error) {
    console.warn("[RateLimiter] LocalStorage access failed, bypassing rate limit gracefully:", error);
    return { allowed: true, remainingAttempts: 1, cooldownSeconds: 0 };
  }
}

/**
 * Enforces rate limiting by throwing a clear error if the limits are exceeded.
 */
export function enforceRateLimit(
  action: string,
  maxAttempts: number = 5,
  windowMs: number = 60 * 1000
): void {
  const result = checkRateLimit(action, maxAttempts, windowMs);
  if (!result.allowed) {
    throw new Error(
      `Too many requests. Please wait ${result.cooldownSeconds} seconds before trying again.`
    );
  }
}
