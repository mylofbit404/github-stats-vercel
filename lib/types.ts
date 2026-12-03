export type LanguageStatus = "ok" | "partial" | "empty" | "unavailable";

export interface CardData {
  user: string;
  followers: number | null;
  commits: number | null;
  pullRequests: number | null;
  stars: number | null;
  contributions: number | null;
  currentStreak: number;
  longestStreak: number;
  activeDays: number;
  grid: number[][];
  languages: Record<string, number>;
  languageStatus: LanguageStatus;
}

export interface ContributionDay {
  date: string;
  count: number;
  level: number;
}

export interface ContributionCalendar {
  days: ContributionDay[];
  lastYearTotal: number | null;
}

export interface GitHubProfile {
  login: string;
  followers: number;
}

export interface GitHubRepo {
  name: string;
  fork: boolean;
  size: number;
  stars: number;
  languagesUrl: string | null;
}

export interface CalendarSummary {
  grid: number[][];
  total: number;
  currentStreak: number;
  longestStreak: number;
  activeDays: number;
}

export type SearchKind = "commits" | "issues";

export type ErrorCode =
  | "missing-user"
  | "invalid-user"
  | "user-not-found"
  | "rate-limited"
  | "too-many-requests"
  | "upstream-failure"
  | "unexpected";

export interface CardResult {
  svg: string;
  status: number;
  cacheSeconds: number;
  cacheable: boolean;
  kind: "card" | "error";
  errorCode?: ErrorCode;
}
