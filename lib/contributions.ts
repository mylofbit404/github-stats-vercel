import { DAYS_PER_WEEK, WEEKS } from "./config.js";
import type { CalendarSummary, ContributionDay } from "./types.js";

const MS_PER_DAY = 86_400_000;

export function todayEpochDay(): number {
  return Math.floor(Date.now() / MS_PER_DAY);
}

export function toEpochDay(value: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return null;
  }
  const parsed = Date.parse(`${value}T00:00:00Z`);
  if (!Number.isFinite(parsed)) {
    return null;
  }
  return Math.floor(parsed / MS_PER_DAY);
}

export function latestEpochDay(
  days: ContributionDay[],
  fallback = todayEpochDay(),
): number {
  let latest: number | null = null;
  for (const day of days) {
    const parsed = toEpochDay(day.date);
    if (parsed !== null && (latest === null || parsed > latest)) {
      latest = parsed;
    }
  }
  return latest ?? fallback;
}

export function emptyGrid(): number[][] {
  return Array.from({ length: WEEKS }, () =>
    Array.from({ length: DAYS_PER_WEEK }, () => 0),
  );
}

export function buildCalendar(
  days: ContributionDay[],
  today: number,
): CalendarSummary {
  const counts = new Map<number, number>();
  const levels = new Map<number, number>();

  for (const day of days) {
    const parsed = toEpochDay(day.date);
    if (parsed === null) {
      continue;
    }
    counts.set(parsed, Math.max(0, Math.trunc(day.count)));
    levels.set(parsed, Math.min(4, Math.max(0, Math.trunc(day.level))));
  }

  const currentWeekStart = today - dayOfWeek(today);
  const start = currentWeekStart - (WEEKS - 1) * DAYS_PER_WEEK;
  const grid = emptyGrid();

  for (const [day, level] of levels) {
    const offset = day - start;
    if (offset >= 0 && offset < WEEKS * DAYS_PER_WEEK) {
      const week = Math.floor(offset / DAYS_PER_WEEK);
      const weekday = offset % DAYS_PER_WEEK;
      grid[week][weekday] = level;
    }
  }

  let total = 0;
  let activeDays = 0;
  let longestStreak = 0;
  let running = 0;
  let previous: number | null = null;

  const sortedDays = [...counts.keys()].sort((left, right) => left - right);
  for (const day of sortedDays) {
    if (day < start || day > today) {
      continue;
    }
    const count = counts.get(day) ?? 0;
    total += count;
    if (count > 0) {
      activeDays += 1;
      running = previous !== null && day === previous + 1 ? running + 1 : 1;
      longestStreak = Math.max(longestStreak, running);
    } else {
      running = 0;
    }
    previous = day;
  }

  let currentStreak = 0;
  let cursor = today;
  if ((counts.get(today) ?? 0) === 0) {
    cursor -= 1;
  }
  while ((counts.get(cursor) ?? 0) > 0) {
    currentStreak += 1;
    cursor -= 1;
  }

  return { grid, total, currentStreak, longestStreak, activeDays };
}

function dayOfWeek(day: number): number {
  return new Date(day * MS_PER_DAY).getUTCDay();
}
