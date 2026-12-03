import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchLanguageBytes } from "../lib/github.js";
import { languageTotal } from "../lib/languages.js";
import type { GitHubRepo } from "../lib/types.js";
import { installFetch, json } from "./helpers.js";

const LANGUAGES_HOST = "api.github.com";

function repo(name: string, size = 100): GitHubRepo {
  return {
    name,
    fork: false,
    size,
    stars: 0,
    languagesUrl: `https://${LANGUAGES_HOST}/repos/mylofbit404/${name}/languages`,
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

const CONTEXT = { deadline: Date.now() + 60_000 };

describe("fetchLanguageBytes", () => {
  it("returns empty when no repository can expose languages", async () => {
    const { calls } = installFetch(() => json({ message: "nope" }, 500));
    const result = await fetchLanguageBytes(
      [repo("a", 0), { ...repo("b"), fork: true }],
      CONTEXT,
    );
    expect(result).toEqual({ languages: {}, status: "empty" });
    expect(calls).toHaveLength(0);
  });

  it("blocks upstream URLs with non-standard ports or credentials", async () => {
    installFetch(() => json({ TypeScript: 100 }));
    const malicious: GitHubRepo = {
      name: "a",
      fork: false,
      size: 100,
      stars: 0,
      languagesUrl: "https://api.github.com:8443/repos/mylofbit404/a/languages",
    };
    const withUserinfo: GitHubRepo = {
      ...malicious,
      languagesUrl: "https://user:pass@api.github.com/repos/mylofbit404/a/languages",
    };
    expect(await fetchLanguageBytes([malicious], CONTEXT)).toEqual({
      languages: {},
      status: "unavailable",
    });
    expect(await fetchLanguageBytes([withUserinfo], CONTEXT)).toEqual({
      languages: {},
      status: "unavailable",
    });
  });

  it("returns unavailable when every lookup fails", async () => {
    installFetch(() => json({ message: "error" }, 500));
    const result = await fetchLanguageBytes([repo("a"), repo("b")], CONTEXT);
    expect(result).toEqual({ languages: {}, status: "unavailable" });
  });

  it("returns partial when some lookups fail", async () => {
    installFetch((url) => {
      if (url.pathname.endsWith("/a/languages")) {
        return json({ message: "error" }, 500);
      }
      return json({ TypeScript: 100 });
    });
    const result = await fetchLanguageBytes([repo("a"), repo("b")], CONTEXT);
    expect(result.status).toBe("partial");
    expect(result.languages.TypeScript).toBe(100);
  });

  it("returns empty when repositories have no code", async () => {
    installFetch(() => json({}));
    const result = await fetchLanguageBytes([repo("a")], CONTEXT);
    expect(result).toEqual({ languages: {}, status: "empty" });
  });

  it("does not pollute prototype keys", async () => {
    installFetch(
      () =>
        new Response(
          '{"__proto__":10,"constructor":5,"prototype":5,"TypeScript":100}',
          { status: 200, headers: { "content-type": "application/json" } },
        ),
    );
    const result = await fetchLanguageBytes([repo("a")], CONTEXT);
    expect(result.status).toBe("ok");
    expect(result.languages.TypeScript).toBe(100);
    expect(
      Object.prototype.hasOwnProperty.call(result.languages, "__proto__"),
    ).toBe(false);
    expect(Object.getPrototypeOf(result.languages)).toBeNull();
    expect(languageTotal(result.languages)).toBe(100);
  });
});
