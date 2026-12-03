import { LIMITS } from "./config.js";

interface Bucket {
  count: number;
  resetAt: number;
}

export interface RateLimitDecision {
  allowed: boolean;
  retryAfterSeconds: number;
}

const buckets = new Map<string, Bucket>();

export function clientKey(
  headers: Record<string, string | string[] | undefined>,
): string {
  const realIp = firstHeaderValue(headers["x-real-ip"]);
  if (realIp) {
    return realIp;
  }
  const forwarded = firstHeaderValue(headers["x-forwarded-for"]);
  if (forwarded) {
    return forwarded.split(",")[0].trim();
  }
  return "unknown";
}

export function consumeRateLimit(
  key: string,
  now = Date.now(),
): RateLimitDecision {
  const existing = buckets.get(key);
  if (!existing || existing.resetAt <= now) {
    if (buckets.size >= LIMITS.rateLimitMaxKeys) {
      prune(now);
      if (buckets.size >= LIMITS.rateLimitMaxKeys) {
        evictOldest();
      }
    }
    buckets.set(key, {
      count: 1,
      resetAt: now + LIMITS.rateLimitWindowMs,
    });
    return { allowed: true, retryAfterSeconds: 0 };
  }

  if (existing.count >= LIMITS.rateLimitRequests) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(
        1,
        Math.ceil((existing.resetAt - now) / 1_000),
      ),
    };
  }

  existing.count += 1;
  return { allowed: true, retryAfterSeconds: 0 };
}

export function clearRateLimits(): void {
  buckets.clear();
}

function firstHeaderValue(
  value: string | string[] | undefined,
): string | undefined {
  if (Array.isArray(value)) {
    return value[0]?.trim() || undefined;
  }
  return value?.trim() || undefined;
}

function prune(now: number): void {
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) {
      buckets.delete(key);
    }
  }
}

function evictOldest(): void {
  const oldest = buckets.keys().next();
  if (!oldest.done) {
    buckets.delete(oldest.value);
  }
}
