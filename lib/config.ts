export const CARD_WIDTH = 840;
export const CARD_HEIGHT = 384;
export const WEEKS = 53;
export const DAYS_PER_WEEK = 7;
export const GRID_X = 24;
export const GRID_Y = 160;
export const GRID_STEP = 15;
export const CELL_SIZE = 12;
export const LANG_BAR_WIDTH = 792;
export const MAX_LANGUAGES = 6;

export const SERVICE_NAME = "github-stats-card";
export const USER_AGENT = "github-stats-card-vercel";
export const GITHUB_API_BASE = "https://api.github.com";
export const GITHUB_API_VERSION = "2022-11-28";
export const CONTRIBUTIONS_API_BASE =
  "https://github-contributions-api.jogruber.de/v4";

export const LIMITS = {
  maxRepoPages: 3,
  repoPageSize: 100,
  maxLanguageRepos: 10,
  upstreamConcurrency: 4,
  upstreamTimeoutMs: 8_000,
  retryBackoffMs: 250,
  instanceCacheTtlMs: 5 * 60 * 1_000,
  instanceCacheMaxEntries: 500,
  handlerDeadlineMs: 20_000,
  rateLimitRequests: 240,
  rateLimitWindowMs: 60_000,
  rateLimitMaxKeys: 10_000,
} as const;

export const CACHE_SECONDS = {
  browser: 300,
  success: 3_600,
  staleWhileRevalidate: 86_400,
  staleIfError: 86_400,
  notFound: 300,
  error: 60,
} as const;
