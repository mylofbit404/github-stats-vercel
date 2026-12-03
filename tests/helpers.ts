import { readFileSync } from "node:fs";
import type { VercelRequest, VercelResponse } from "../lib/vercel.js";
import { vi } from "vitest";
import type { CardData } from "../lib/types.js";

export interface FixtureRepo {
  name: string;
  fork: boolean;
  size: number;
  stargazers_count: number;
  languages_url: string;
}

export interface Fixture {
  capturedAt: string;
  source: string;
  user: { login: string; followers: number };
  repos: FixtureRepo[];
  commits: { total_count: number };
  pullRequests: { total_count: number };
  contributions: {
    contributions: Array<{ date: string; count: number; level: number }>;
    total?: { lastYear?: number };
  };
  languages: Record<string, Record<string, number>>;
}

export interface FakeResponse {
  statusCode: number;
  headers: Record<string, string>;
  body: string;
  setHeader(name: string, value: string | number | readonly string[]): FakeResponse;
  status(code: number): FakeResponse;
  send(body: unknown): FakeResponse;
  end(body?: string): FakeResponse;
}

export interface FetchCall {
  url: URL;
  headers: Record<string, string>;
}

export interface FixtureOptions {
  userResponse?: () => Response;
  contributionsResponse?: () => Response;
  languageStatus?: number;
}

export type Handler = (req: VercelRequest, res: VercelResponse) => unknown;

export function loadFixture(name: "nashzhee404" | "mylofbit404"): Fixture {
  const raw = readFileSync(
    new URL(`./fixtures/${name}.json`, import.meta.url),
    "utf8",
  );
  return JSON.parse(raw) as Fixture;
}

export function createResponse(): FakeResponse {
  const res: FakeResponse = {
    statusCode: 200,
    headers: {},
    body: "",
    setHeader(name, value) {
      res.headers[name.toLowerCase()] = Array.isArray(value)
        ? value.join(", ")
        : String(value);
      return res;
    },
    status(code) {
      res.statusCode = code;
      return res;
    },
    send(body) {
      res.body = typeof body === "string" ? body : JSON.stringify(body);
      return res;
    },
    end(body) {
      if (body !== undefined) {
        res.body = body;
      }
      return res;
    },
  };
  return res;
}

export async function invoke(
  handler: Handler,
  request: {
    method?: string;
    query?: Record<string, string | string[]>;
    headers?: Record<string, string | string[]>;
  } = {},
): Promise<FakeResponse> {
  const res = createResponse();
  await handler(
    {
      method: request.method ?? "GET",
      query: request.query ?? {},
      headers: request.headers ?? {},
    } as unknown as VercelRequest,
    res as unknown as VercelResponse,
  );
  return res;
}

export function installFetch(
  route: (url: URL) => Response,
): { calls: FetchCall[] } {
  const calls: FetchCall[] = [];
  const mock = vi.fn(async (input: unknown, init?: RequestInit) => {
    const url = toUrl(input);
    calls.push({
      url,
      headers: (init?.headers ?? {}) as Record<string, string>,
    });
    return route(url);
  });
  vi.stubGlobal("fetch", mock);
  return { calls };
}

export function fixtureHandler(
  fixture: Fixture,
  options: FixtureOptions = {},
): (url: URL) => Response {
  return (url) => {
    if (url.hostname === "api.github.com") {
      const path = url.pathname.toLowerCase();
      const login = fixture.user.login.toLowerCase();

      if (path === `/users/${login}`) {
        return options.userResponse ? options.userResponse() : json(fixture.user);
      }
      if (path === `/users/${login}/repos`) {
        return json(fixture.repos);
      }
      if (path === "/search/commits") {
        return json(fixture.commits);
      }
      if (path === "/search/issues") {
        return json(fixture.pullRequests);
      }
      if (url.pathname.endsWith("/languages")) {
        if (options.languageStatus !== undefined) {
          return json({}, options.languageStatus);
        }
        const mapped = fixture.languages[url.href];
        return json(mapped ?? {});
      }
      return json({ message: "Not Found" }, 404);
    }

    if (url.hostname === "github-contributions-api.jogruber.de") {
      return options.contributionsResponse
        ? options.contributionsResponse()
        : json(fixture.contributions);
    }

    return json({ message: "Blocked" }, 400);
  };
}

export function json(
  data: unknown,
  status = 200,
  headers: Record<string, string> = {},
): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json", ...headers },
  });
}

export function sampleCard(overrides: Partial<CardData> = {}): CardData {
  return {
    user: "mylofbit404",
    followers: 25_469,
    commits: 14_297,
    pullRequests: 8,
    stars: 21_549,
    contributions: 3_186,
    currentStreak: 38,
    longestStreak: 38,
    activeDays: 95,
    grid: Array.from({ length: 53 }, () => Array.from({ length: 7 }, () => 0)),
    languages: { CSS: 14_694, HTML: 3_983, JavaScript: 48 },
    languageStatus: "ok",
    ...overrides,
  };
}

function toUrl(input: unknown): URL {
  if (typeof input === "string") {
    return new URL(input);
  }
  if (input instanceof URL) {
    return input;
  }
  if (typeof input === "object" && input !== null && "url" in input) {
    return new URL(String((input as { url: unknown }).url));
  }
  throw new Error("Unsupported fetch input");
}
