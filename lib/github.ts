import {
  CONTRIBUTIONS_API_BASE,
  GITHUB_API_BASE,
  GITHUB_API_VERSION,
  LIMITS,
  USER_AGENT,
} from "./config.js";
import { languageTotal } from "./languages.js";
import { Semaphore } from "./semaphore.js";
import type {
  ContributionCalendar,
  ContributionDay,
  GitHubProfile,
  GitHubRepo,
  LanguageStatus,
  SearchKind,
} from "./types.js";

const upstreamSemaphore = new Semaphore(LIMITS.upstreamConcurrency);

export class GitHubError extends Error {
  readonly status: number;
  readonly rateLimited: boolean;
  readonly notFound: boolean;

  constructor(
    message: string,
    status: number,
    flags: { rateLimited?: boolean; notFound?: boolean } = {},
  ) {
    super(message);
    this.name = "GitHubError";
    this.status = status;
    this.rateLimited = flags.rateLimited ?? false;
    this.notFound = flags.notFound ?? false;
  }
}

export interface UpstreamContext {
  token?: string;
  deadline: number;
}

export interface LanguageFetchResult {
  languages: Record<string, number>;
  status: LanguageStatus;
}

interface FetchOptions {
  token?: string;
  deadline: number;
  timeoutMs?: number;
}

export function getGitHubToken(): string | undefined {
  const token = process.env.GITHUB_TOKEN?.trim();
  return token ? token : undefined;
}

export async function fetchProfile(
  user: string,
  context: UpstreamContext,
): Promise<GitHubProfile> {
  const data = await fetchJson(
    `${GITHUB_API_BASE}/users/${encodeURIComponent(user)}`,
    "api.github.com",
    context,
  );
  const record = asRecord(data);
  if (!record || typeof record.login !== "string" || record.login.length === 0) {
    throw new GitHubError("Unexpected profile response", 502);
  }
  return {
    login: record.login,
    followers: toCount(record.followers),
  };
}

export async function fetchRepos(
  user: string,
  context: UpstreamContext,
): Promise<GitHubRepo[]> {
  const repos: GitHubRepo[] = [];

  for (let page = 1; page <= LIMITS.maxRepoPages; page += 1) {
    if (page > 1 && Date.now() >= context.deadline) {
      break;
    }
    const query = new URLSearchParams({
      per_page: String(LIMITS.repoPageSize),
      page: String(page),
      type: "owner",
    });
    const data = await fetchJson(
      `${GITHUB_API_BASE}/users/${encodeURIComponent(user)}/repos?${query.toString()}`,
      "api.github.com",
      context,
    );
    if (!Array.isArray(data)) {
      throw new GitHubError("Unexpected repository response", 502);
    }

    for (const item of data) {
      const record = asRecord(item);
      if (!record) {
        continue;
      }
      repos.push({
        name: typeof record.name === "string" ? record.name : "unknown",
        fork: record.fork === true,
        size: toCount(record.size),
        stars: toCount(record.stargazers_count),
        languagesUrl:
          typeof record.languages_url === "string" ? record.languages_url : null,
      });
    }

    if (data.length < LIMITS.repoPageSize) {
      break;
    }
  }

  return repos;
}

export async function fetchSearchCount(
  kind: SearchKind,
  query: string,
  context: UpstreamContext,
): Promise<number> {
  const params = new URLSearchParams({ q: query, per_page: "1" });
  const data = await fetchJson(
    `${GITHUB_API_BASE}/search/${kind}?${params.toString()}`,
    "api.github.com",
    context,
  );
  const record = asRecord(data);
  if (!record) {
    throw new GitHubError(`Unexpected ${kind} search response`, 502);
  }
  return toCount(record.total_count);
}

export async function fetchLanguageBytes(
  repos: GitHubRepo[],
  context: UpstreamContext,
): Promise<LanguageFetchResult> {
  const candidates = repos
    .filter((repo) => !repo.fork && repo.size > 0 && repo.languagesUrl)
    .sort((left, right) => right.size - left.size)
    .slice(0, LIMITS.maxLanguageRepos);

  if (candidates.length === 0) {
    return { languages: {}, status: "empty" };
  }

  const results = await Promise.allSettled(
    candidates.map(async (repo) => {
      const data = await fetchJson(repo.languagesUrl as string, "api.github.com", {
        token: context.token,
        deadline: context.deadline,
      });
      return asRecord(data) ?? {};
    }),
  );

  const totals: Record<string, number> = Object.create(null) as Record<
    string,
    number
  >;
  let succeeded = 0;
  for (const result of results) {
    if (result.status !== "fulfilled") {
      continue;
    }
    succeeded += 1;
    for (const [name, bytes] of Object.entries(result.value)) {
      if (isReservedKey(name)) {
        continue;
      }
      const value = toCount(bytes);
      if (value <= 0) {
        continue;
      }
      const current = Object.hasOwn(totals, name) ? totals[name] : 0;
      totals[name] = current + value;
    }
  }

  const failed = results.length - succeeded;
  const hasData = languageTotal(totals) > 0;
  if (succeeded === 0) {
    return { languages: {}, status: "unavailable" };
  }
  if (!hasData) {
    return { languages: {}, status: failed > 0 ? "unavailable" : "empty" };
  }
  return {
    languages: totals,
    status: failed > 0 ? "partial" : "ok",
  };
}

export async function fetchContributions(
  user: string,
  deadline: number,
): Promise<ContributionCalendar> {
  const data = await fetchJson(
    `${CONTRIBUTIONS_API_BASE}/${encodeURIComponent(user)}?y=last`,
    "github-contributions-api.jogruber.de",
    { deadline },
  );
  const record = asRecord(data);
  if (!record || !Array.isArray(record.contributions)) {
    throw new GitHubError("Unexpected contributions response", 502);
  }

  const days: ContributionDay[] = [];
  for (const item of record.contributions) {
    const day = asRecord(item);
    if (!day || typeof day.date !== "string") {
      continue;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day.date)) {
      continue;
    }
    days.push({
      date: day.date,
      count: toCount(day.count),
      level: Math.min(4, Math.max(0, Math.trunc(toCount(day.level)))),
    });
  }

  const total = asRecord(record.total);
  const lastYear = total ? toCount(total.lastYear) : 0;

  return {
    days,
    lastYearTotal: lastYear > 0 ? lastYear : null,
  };
}

async function fetchJson(
  rawUrl: string,
  allowedHost: string,
  options: FetchOptions,
): Promise<unknown> {
  const url = assertAllowedUrl(rawUrl, allowedHost);
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": GITHUB_API_VERSION,
    "User-Agent": USER_AGENT,
  };
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }

  for (let attempt = 0; attempt <= 1; attempt += 1) {
    const remaining = options.deadline - Date.now();
    if (remaining <= 0) {
      throw new GitHubError("Handler deadline exceeded", 504);
    }
    const timeoutMs = Math.min(
      options.timeoutMs ?? LIMITS.upstreamTimeoutMs,
      remaining,
    );

    let response: Response;
    try {
      response = await upstreamSemaphore.run(() =>
        fetch(url, {
          headers,
          signal: AbortSignal.timeout(timeoutMs),
        }),
      );
    } catch (error) {
      if (isAbortError(error)) {
        throw new GitHubError(`Request timed out: ${url.hostname}`, 504);
      }
      if (attempt === 0 && (await waitForRetry(options.deadline))) {
        continue;
      }
      throw new GitHubError(`Network request failed: ${url.hostname}`, 502);
    }

    if (response.ok) {
      try {
        return await response.json();
      } catch {
        throw new GitHubError(`Invalid JSON from ${url.hostname}`, 502);
      }
    }

    const rateLimited = isRateLimited(response);
    if (response.status === 404) {
      throw new GitHubError(`Resource not found: ${url.pathname}`, 404, {
        notFound: true,
      });
    }
    if (rateLimited) {
      throw new GitHubError(`Rate limited by ${url.hostname}`, response.status, {
        rateLimited: true,
      });
    }
    if (response.status >= 500 && attempt === 0) {
      if (await waitForRetry(options.deadline)) {
        continue;
      }
    }
    throw new GitHubError(
      `Upstream ${response.status} from ${url.hostname}`,
      response.status,
    );
  }

  throw new GitHubError(`Request failed: ${url.hostname}`, 502);
}

function assertAllowedUrl(rawUrl: string, allowedHost: string): URL {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    throw new GitHubError("Malformed upstream URL", 502);
  }
  if (
    url.protocol !== "https:" ||
    url.hostname !== allowedHost ||
    (url.port !== "" && url.port !== "443") ||
    url.username !== "" ||
    url.password !== ""
  ) {
    throw new GitHubError("Blocked upstream URL", 502);
  }
  return url;
}

function isRateLimited(response: Response): boolean {
  return response.status === 403 || response.status === 429;
}

function isAbortError(error: unknown): boolean {
  return (
    error instanceof DOMException
      ? error.name === "AbortError" || error.name === "TimeoutError"
      : error instanceof Error && error.name === "AbortError"
  );
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return null;
  }
  return value as Record<string, unknown>;
}

function isReservedKey(name: string): boolean {
  return (
    name === "__proto__" || name === "constructor" || name === "prototype"
  );
}

function toCount(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) && value > 0
    ? Math.trunc(value)
    : 0;
}

async function waitForRetry(deadline: number): Promise<boolean> {
  if (deadline - Date.now() <= LIMITS.retryBackoffMs) {
    return false;
  }
  await sleep(LIMITS.retryBackoffMs);
  return true;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
