import { LIMITS } from "./config.js";
import type { CardResult } from "./types.js";

interface CacheEntry {
  expiresAt: number;
  result: CardResult;
}

const entries = new Map<string, CacheEntry>();
const inflight = new Map<string, Promise<CardResult>>();

export async function withRenderCache(
  key: string,
  produce: () => Promise<CardResult>,
): Promise<CardResult> {
  const now = Date.now();
  const hit = entries.get(key);
  if (hit && hit.expiresAt > now) {
    return hit.result;
  }

  const pending = inflight.get(key);
  if (pending) {
    return pending;
  }

  const promise = produce()
    .then((result) => {
      if (result.cacheable) {
        const now = Date.now();
        prune(now);
        entries.set(key, {
          expiresAt: now + LIMITS.instanceCacheTtlMs,
          result,
        });
        trim();
      }
      return result;
    })
    .finally(() => {
      inflight.delete(key);
    });

  inflight.set(key, promise);
  return promise;
}

export function clearRenderCache(): void {
  entries.clear();
  inflight.clear();
}

export function renderCacheSize(): number {
  return entries.size;
}

function prune(now: number): void {
  for (const [key, entry] of entries) {
    if (entry.expiresAt <= now) {
      entries.delete(key);
    }
  }
}

function trim(): void {
  while (entries.size > LIMITS.instanceCacheMaxEntries) {
    const oldest = entries.keys().next();
    if (oldest.done) {
      return;
    }
    entries.delete(oldest.value);
  }
}
