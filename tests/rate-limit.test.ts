import { beforeEach, describe, expect, it } from "vitest";
import { LIMITS } from "../lib/config.js";
import {
  clearRateLimits,
  clientKey,
  consumeRateLimit,
} from "../lib/rate-limit.js";

beforeEach(() => {
  clearRateLimits();
});

describe("consumeRateLimit", () => {
  it("allows requests up to the configured limit", () => {
    const now = 1_000_000;
    for (let index = 0; index < LIMITS.rateLimitRequests; index += 1) {
      expect(consumeRateLimit("ip", now).allowed).toBe(true);
    }
    const blocked = consumeRateLimit("ip", now);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
    expect(blocked.retryAfterSeconds).toBeLessThanOrEqual(
      LIMITS.rateLimitWindowMs / 1_000,
    );
  });

  it("tracks keys independently", () => {
    const now = 1_000_000;
    for (let index = 0; index < LIMITS.rateLimitRequests; index += 1) {
      consumeRateLimit("a", now);
    }
    expect(consumeRateLimit("a", now).allowed).toBe(false);
    expect(consumeRateLimit("b", now).allowed).toBe(true);
  });

  it("resets after the window elapses", () => {
    const now = 1_000_000;
    for (let index = 0; index < LIMITS.rateLimitRequests; index += 1) {
      consumeRateLimit("ip", now);
    }
    expect(consumeRateLimit("ip", now).allowed).toBe(false);
    expect(
      consumeRateLimit("ip", now + LIMITS.rateLimitWindowMs).allowed,
    ).toBe(true);
  });
});

describe("clientKey", () => {
  it("prefers x-real-ip", () => {
    expect(
      clientKey({ "x-real-ip": "203.0.113.7", "x-forwarded-for": "1.1.1.1" }),
    ).toBe("203.0.113.7");
  });

  it("falls back to the first forwarded address", () => {
    expect(
      clientKey({ "x-forwarded-for": "198.51.100.2, 10.0.0.1" }),
    ).toBe("198.51.100.2");
  });

  it("handles array header values", () => {
    expect(clientKey({ "x-real-ip": ["192.0.2.9"] })).toBe("192.0.2.9");
  });

  it("falls back to a shared unknown key", () => {
    expect(clientKey({})).toBe("unknown");
  });
});
