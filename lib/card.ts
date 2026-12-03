import { CACHE_SECONDS, LIMITS } from "./config.js";
import { buildCalendar, emptyGrid, latestEpochDay } from "./contributions.js";
import {
  fetchContributions,
  fetchLanguageBytes,
  fetchProfile,
  fetchRepos,
  fetchSearchCount,
  getGitHubToken,
  GitHubError,
} from "./github.js";
import { renderErrorCard } from "./svg/error-card.js";
import { renderSvg } from "./svg/render.js";
import type {
  CardData,
  CardResult,
  ErrorCode,
  LanguageStatus,
} from "./types.js";

const NOT_FOUND_CODES: ReadonlySet<ErrorCode> = new Set(["user-not-found"]);

export async function buildCard(username: string): Promise<CardResult> {
  const token = getGitHubToken();
  const deadline = Date.now() + LIMITS.handlerDeadlineMs;
  const context = { token, deadline };

  const [profile, repos, contributions, commits, pullRequests] =
    await Promise.allSettled([
      fetchProfile(username, context),
      fetchRepos(username, context),
      fetchContributions(username, deadline),
      fetchSearchCount("commits", `author:${username}`, context),
      fetchSearchCount("issues", `author:${username} is:pr`, context),
    ]);

  if (profile.status === "rejected") {
    logFailure("profile", profile.reason);
    if (profile.reason instanceof GitHubError && profile.reason.notFound) {
      return errorResult("user-not-found", username);
    }
    if (profile.reason instanceof GitHubError && profile.reason.rateLimited) {
      return errorResult("rate-limited");
    }
  }

  const repoList = repos.status === "fulfilled" ? repos.value : [];
  if (repos.status === "rejected") {
    logFailure("repositories", repos.reason);
  }

  let contributionsValue: number | null = null;
  let grid = emptyGrid();
  let currentStreak = 0;
  let longestStreak = 0;
  let activeDays = 0;

  if (contributions.status === "fulfilled") {
    const calendar = contributions.value;
    const summary = buildCalendar(calendar.days, latestEpochDay(calendar.days));
    contributionsValue = calendar.lastYearTotal ?? summary.total;
    grid = summary.grid;
    currentStreak = summary.currentStreak;
    longestStreak = summary.longestStreak;
    activeDays = summary.activeDays;
  } else {
    logFailure("contributions", contributions.reason);
  }

  if (commits.status === "rejected") {
    logFailure("commits", commits.reason);
  }
  if (pullRequests.status === "rejected") {
    logFailure("pull requests", pullRequests.reason);
  }

  let languages: Record<string, number> = {};
  let languageStatus: LanguageStatus = "unavailable";
  if (repos.status === "fulfilled") {
    const languageData = await fetchLanguageBytes(repoList, context);
    languages = languageData.languages;
    languageStatus = languageData.status;
  }

  const card: CardData = {
    user:
      profile.status === "fulfilled" ? profile.value.login : username,
    followers:
      profile.status === "fulfilled" ? profile.value.followers : null,
    commits:
      commits.status === "fulfilled" ? commits.value : null,
    pullRequests:
      pullRequests.status === "fulfilled" ? pullRequests.value : null,
    stars:
      repos.status === "fulfilled"
        ? repoList
            .filter((repo) => !repo.fork)
            .reduce((total, repo) => total + repo.stars, 0)
        : null,
    contributions: contributionsValue,
    currentStreak,
    longestStreak,
    activeDays,
    grid,
    languages,
    languageStatus,
  };

  return {
    svg: renderSvg(card),
    status: 200,
    cacheSeconds: CACHE_SECONDS.success,
    cacheable: true,
    kind: "card",
  };
}

export function errorResult(code: ErrorCode, username = "user"): CardResult {
  const { title, message, hint } = errorCopy(code, username);
  return {
    svg: renderErrorCard(title, message, hint),
    status:
      code === "missing-user" || code === "invalid-user"
        ? 400
        : code === "too-many-requests"
          ? 429
          : 200,
    cacheSeconds: NOT_FOUND_CODES.has(code)
      ? CACHE_SECONDS.notFound
      : CACHE_SECONDS.error,
    cacheable: false,
    kind: "error",
    errorCode: code,
  };
}

function errorCopy(
  code: ErrorCode,
  username: string,
): { title: string; message: string; hint: string } {
  switch (code) {
    case "missing-user":
      return {
        title: "No username",
        message: "Add a user query parameter.",
        hint: "Example: /api/card?user=mylofbit404",
      };
    case "invalid-user":
      return {
        title: "Invalid username",
        message: "That username is not valid.",
        hint: "Use 1 to 39 letters, numbers, or single hyphens.",
      };
    case "user-not-found":
      return {
        title: "User not found",
        message: `@${username} does not exist on GitHub.`,
        hint: "Check the spelling and try again.",
      };
    case "rate-limited":
      return {
        title: "GitHub rate limit",
        message: "GitHub is rate limiting this card.",
        hint: "Try again in a few minutes.",
      };
    case "too-many-requests":
      return {
        title: "Too many requests",
        message: "This client is requesting cards too quickly.",
        hint: "Try again in a minute.",
      };
    case "upstream-failure":
      return {
        title: "Upstream unavailable",
        message: "GitHub could not be reached.",
        hint: "Try again in a moment.",
      };
    case "unexpected":
      return {
        title: "Card unavailable",
        message: "Something went wrong rendering this card.",
        hint: "Try again in a moment.",
      };
  }
}

function logFailure(source: string, reason: unknown): void {
  const message = reason instanceof Error ? reason.message : "unknown error";
  console.warn(`[card] ${source} failed: ${message}`);
}
