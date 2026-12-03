import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LIMITS } from "../lib/config.js";
import {
  clearRenderCache,
  renderCacheSize,
  withRenderCache,
} from "../lib/render-cache.js";
import type { CardResult } from "../lib/types.js";

function okResult(svg = "ok"): CardResult {
  return {
    svg,
    status: 200,
    cacheSeconds: 3600,
    cacheable: true,
    kind: "card",
  };
}

beforeEach(() => {
  clearRenderCache();
});

afterEach(() => {
  clearRenderCache();
  vi.useRealTimers();
});

describe("withRenderCache", () => {
  it("coalesces concurrent requests for the same key", async () => {
    let calls = 0;
    const produce = async () => {
      calls += 1;
      return okResult();
    };
    const [first, second] = await Promise.all([
      withRenderCache("k", produce),
      withRenderCache("k", produce),
    ]);
    expect(calls).toBe(1);
    expect(first).toBe(second);
  });

  it("caches only cacheable results", async () => {
    let calls = 0;
    await withRenderCache("k", async () => {
      calls += 1;
      return { ...okResult(), cacheable: false };
    });
    await withRenderCache("k", async () => {
      calls += 1;
      return { ...okResult(), cacheable: false };
    });
    expect(calls).toBe(2);
    expect(renderCacheSize()).toBe(0);
  });

  it("evicts expired entries", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(0);
    await withRenderCache("k", async () => okResult());
    expect(renderCacheSize()).toBe(1);
    vi.setSystemTime(LIMITS.instanceCacheTtlMs + 1);
    await withRenderCache("other", async () => okResult());
    expect(renderCacheSize()).toBe(1);
    let called = false;
    await withRenderCache("k", async () => {
      called = true;
      return okResult();
    });
    expect(called).toBe(true);
  });

  it("caps the number of retained entries", async () => {
    const total = LIMITS.instanceCacheMaxEntries + 25;
    for (let index = 0; index < total; index += 1) {
      await withRenderCache(`k${index}`, async () => okResult(`v${index}`));
    }
    expect(renderCacheSize()).toBe(LIMITS.instanceCacheMaxEntries);
    expect(renderCacheSize()).toBeLessThanOrEqual(
      LIMITS.instanceCacheMaxEntries,
    );
  });
});
