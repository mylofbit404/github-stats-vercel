import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import handler from "../api/card.js";
import { clearRateLimits } from "../lib/rate-limit.js";
import { clearRenderCache } from "../lib/render-cache.js";
import {
  fixtureHandler,
  installFetch,
  invoke,
  loadFixture,
} from "./helpers.js";

function count(haystack: string, needle: string): number {
  return haystack.split(needle).length - 1;
}

beforeEach(() => {
  clearRenderCache();
  clearRateLimits();
  delete process.env.GITHUB_TOKEN;
});

afterEach(() => {
  vi.unstubAllGlobals();
  clearRenderCache();
  clearRateLimits();
  delete process.env.GITHUB_TOKEN;
});

describe("golden card from captured data", () => {
  it("reproduces the verified stats for the golden fixture", async () => {
    const fixture = loadFixture("nashzhee404");
    installFetch(fixtureHandler(fixture));

    const res = await invoke(handler, {
      query: { user: "nashzhee404" },
    });

    expect(res.statusCode).toBe(200);
    expect(res.headers["content-type"]).toBe(
      "image/svg+xml; charset=utf-8",
    );
    expect(res.body).toContain('width="840" height="384"');
    expect(res.body).toContain("@nashzhee404");

    expect(res.body).toContain(
      '<text class="n" x="38" y="84" font-size="26" fill="#f3f4f6">3,186</text>',
    );
    expect(res.body).toContain(
      '<text class="n" x="198.4" y="84" font-size="26" fill="#f3f4f6">317</text>',
    );
    expect(res.body).toContain(
      '<text class="n" x="358.8" y="84" font-size="26" fill="#f3f4f6">100</text>',
    );
    expect(res.body).toContain(
      '<text class="n" x="519.2" y="84" font-size="26" fill="#f3f4f6">0</text>',
    );
    expect(res.body).toContain(
      '<text class="n" x="679.6" y="84" font-size="26" fill="#f3f4f6">1</text>',
    );

    expect(res.body).toContain("38 DAYS STREAK");
    expect(res.body).toContain(
      "LONGEST STREAK 38  &#183;  95 ACTIVE DAYS",
    );
    expect(res.body).toContain("No public language data");
    expect(count(res.body, 'width="12" height="12"')).toBe(371);

    expect(res.body).not.toContain("undefined");
    expect(res.body).not.toContain("NaN");
    expect(res.body).not.toContain("<script");

    expect(res.headers["cache-control"]).toBe(
      "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400, stale-if-error=86400",
    );
    expect(res.headers["vercel-cdn-cache-control"]).toBe(
      "max-age=3600, stale-while-revalidate=86400",
    );
    expect(res.headers["access-control-allow-origin"]).toBe("*");
    expect(res.headers["x-robots-tag"]).toBe("noindex");
    expect(res.headers["x-content-type-options"]).toBe("nosniff");
    expect(res.headers["content-security-policy"]).toBe(
      "default-src 'none'; style-src 'unsafe-inline'",
    );
    expect(res.headers["content-length"]).toBe(
      String(Buffer.byteLength(res.body, "utf8")),
    );
  });
});
