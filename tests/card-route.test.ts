import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import handler from "../api/card.js";
import { clearRateLimits } from "../lib/rate-limit.js";
import { clearRenderCache } from "../lib/render-cache.js";
import {
  fixtureHandler,
  installFetch,
  invoke,
  json,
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

describe("GET /api/card", () => {
  it("renders a card with language data", async () => {
    const fixture = loadFixture("mylofbit404");
    installFetch(fixtureHandler(fixture));

    const res = await invoke(handler, { query: { user: "mylofbit404" } });

    expect(res.statusCode).toBe(200);
    expect(res.headers["content-type"]).toContain("image/svg+xml");
    expect(res.body).toContain("@mylofbit404");
    expect(res.body).toContain("25,469");
    expect(res.body).toContain("14,297");
    expect(res.body).toContain("CSS");
    expect(res.body).not.toContain("No public language data");
    expect(count(res.body, 'width="12" height="12"')).toBe(371);
  });

  it("uses the canonical login from the profile response", async () => {
    const fixture = loadFixture("nashzhee404");
    installFetch(fixtureHandler(fixture));

    const res = await invoke(handler, {
      query: { user: "NASHZHEE404" },
    });

    expect(res.statusCode).toBe(200);
    expect(res.body).toContain("GITHUB | @nashzhee404");
    expect(res.body).not.toContain("@NASHZHEE404");
  });

  it("returns an SVG error card for an unknown user", async () => {
    const fixture = loadFixture("nashzhee404");
    installFetch(
      fixtureHandler(fixture, {
        userResponse: () => json({ message: "Not Found" }, 404),
      }),
    );

    const res = await invoke(handler, {
      query: { user: "this-user-does-not-exist-xyz-123" },
    });

    expect(res.statusCode).toBe(200);
    expect(res.headers["content-type"]).toBe(
      "image/svg+xml; charset=utf-8",
    );
    expect(res.body).toContain("User not found");
    expect(res.body).toContain(
      "@this-user-does-not-exist-xyz-123 does not exist on GitHub.",
    );
    expect(res.headers["cache-control"]).toContain("s-maxage=300");
    expect(res.body).not.toContain("undefined");
  });

  it("returns a rate limit card with a short cache", async () => {
    const fixture = loadFixture("nashzhee404");
    installFetch(
      fixtureHandler(fixture, {
        userResponse: () =>
          json(
            { message: "API rate limit exceeded" },
            403,
            { "x-ratelimit-remaining": "0" },
          ),
      }),
    );

    const res = await invoke(handler, {
      query: { user: "nashzhee404" },
    });

    expect(res.statusCode).toBe(200);
    expect(res.body).toContain("GitHub rate limit");
    expect(res.headers["cache-control"]).toContain("s-maxage=60");
    expect(res.headers["vercel-cdn-cache-control"]).toBe("max-age=60");
  });

  it("degrades to an empty heatmap when contributions fail", async () => {
    const fixture = loadFixture("nashzhee404");
    installFetch(
      fixtureHandler(fixture, {
        contributionsResponse: () => json({ message: "error" }, 500),
      }),
    );

    const res = await invoke(handler, {
      query: { user: "nashzhee404" },
    });

    expect(res.statusCode).toBe(200);
    expect(res.body).toContain(
      '<text class="n" x="38" y="84" font-size="26" fill="#f3f4f6">--</text>',
    );
    expect(res.body).toContain("LONGEST STREAK 0  &#183;  0 ACTIVE DAYS");
    expect(count(res.body, 'width="12" height="12"')).toBe(371);
    expect(res.body).toContain('fill="rgba(255,255,255,0.14)"');
  });

  it("shows a distinct language state when lookups fail", async () => {
    const fixture = loadFixture("mylofbit404");
    installFetch(
      fixtureHandler(fixture, { languageStatus: 500 }),
    );

    const res = await invoke(handler, { query: { user: "mylofbit404" } });

    expect(res.statusCode).toBe(200);
    expect(res.body).toContain("Language data unavailable");
    expect(res.body).not.toContain("No public language data");
  });

  it("marks partial language data when some lookups fail", async () => {
    const fixture = loadFixture("mylofbit404");
    installFetch((url) => {
      const base = fixtureHandler(fixture);
      if (url.pathname.endsWith("/git-consortium/languages")) {
        return json({ message: "error" }, 500);
      }
      return base(url);
    });

    const res = await invoke(handler, { query: { user: "mylofbit404" } });

    expect(res.statusCode).toBe(200);
    expect(res.body).toContain("TOP LANGUAGES BY CODE SIZE (PARTIAL)");
    expect(res.body).toContain("CSS");
  });

  it("rate limits a noisy client with a 429 card", async () => {
    const fixture = loadFixture("mylofbit404");
    installFetch(fixtureHandler(fixture));

    const request = {
      query: { user: "mylofbit404" },
      headers: { "x-real-ip": "203.0.113.9" },
    };
    let status = 200;
    for (let index = 0; index < 1_000; index += 1) {
      const res = await invoke(handler, request);
      status = res.statusCode;
      if (status === 429) {
        expect(res.body).toContain("Too many requests");
        expect(res.headers["retry-after"]).toBeDefined();
        expect(res.headers["cache-control"]).toContain("max-age=60");
        break;
      }
    }
    expect(status).toBe(429);
  });

  it("rejects a missing user without calling upstream", async () => {
    const { calls } = installFetch(() => {
      throw new Error("upstream should not be called");
    });

    const res = await invoke(handler, { query: {} });

    expect(res.statusCode).toBe(400);
    expect(res.body).toContain("No username");
    expect(res.body).toContain("/api/card?user=mylofbit404");
    expect(calls).toHaveLength(0);
  });

  it("rejects an invalid user without calling upstream", async () => {
    const { calls } = installFetch(() => {
      throw new Error("upstream should not be called");
    });

    const res = await invoke(handler, {
      query: { user: "not a user!" },
    });

    expect(res.statusCode).toBe(400);
    expect(res.body).toContain("Invalid username");
    expect(calls).toHaveLength(0);
  });

  it("answers HEAD with headers and no body", async () => {
    const fixture = loadFixture("mylofbit404");
    installFetch(fixtureHandler(fixture));

    const res = await invoke(handler, {
      method: "HEAD",
      query: { user: "mylofbit404" },
    });

    expect(res.statusCode).toBe(200);
    expect(res.body).toBe("");
    expect(Number(res.headers["content-length"])).toBeGreaterThan(1000);
    expect(res.headers["content-type"]).toContain("image/svg+xml");
  });

  it("rejects other methods with 405", async () => {
    const { calls } = installFetch(() => {
      throw new Error("upstream should not be called");
    });

    const res = await invoke(handler, {
      method: "POST",
      query: { user: "mylofbit404" },
    });

    expect(res.statusCode).toBe(405);
    expect(res.headers.allow).toBe("GET, HEAD");
    expect(res.headers["cache-control"]).toBe("no-store");
    expect(res.body).toBe("");
    expect(calls).toHaveLength(0);
  });

  it("sends the token upstream and never returns it", async () => {
    process.env.GITHUB_TOKEN = "ghp_test_secret_value";
    const fixture = loadFixture("nashzhee404");
    const { calls } = installFetch(fixtureHandler(fixture));

    const res = await invoke(handler, {
      query: { user: "nashzhee404" },
    });

    const githubCalls = calls.filter(
      (call) => call.url.hostname === "api.github.com",
    );
    expect(githubCalls.length).toBeGreaterThan(0);
    for (const call of githubCalls) {
      expect(call.headers.Authorization).toBe("Bearer ghp_test_secret_value");
    }

    const contributionsCall = calls.find(
      (call) =>
        call.url.hostname === "github-contributions-api.jogruber.de",
    );
    expect(contributionsCall?.headers.Authorization).toBeUndefined();
    expect(res.body).not.toContain("ghp_test_secret_value");
  });

  it("serves a repeated request from the in-instance cache", async () => {
    const fixture = loadFixture("mylofbit404");
    const { calls } = installFetch(fixtureHandler(fixture));

    const first = await invoke(handler, { query: { user: "mylofbit404" } });
    const firstCount = calls.length;
    const second = await invoke(handler, { query: { user: "mylofbit404" } });

    expect(first.statusCode).toBe(200);
    expect(second.statusCode).toBe(200);
    expect(second.body).toBe(first.body);
    expect(calls.length).toBe(firstCount);
  });
});
