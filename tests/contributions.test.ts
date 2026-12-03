import { describe, expect, it } from "vitest";
import {
  buildCalendar,
  latestEpochDay,
  toEpochDay,
} from "../lib/contributions.js";
import type { ContributionDay } from "../lib/types.js";

function at(date: string): number {
  const value = toEpochDay(date);
  if (value === null) {
    throw new Error(`Invalid date in test: ${date}`);
  }
  return value;
}

function day(date: string, count: number, level = count > 0 ? 1 : 0): ContributionDay {
  return { date, count, level };
}

describe("buildCalendar", () => {
  it("returns a 53 by 7 grid for an empty payload", () => {
    const summary = buildCalendar([], at("2026-11-01"));
    expect(summary.grid).toHaveLength(53);
    for (const week of summary.grid) {
      expect(week).toHaveLength(7);
    }
    expect(summary.total).toBe(0);
    expect(summary.currentStreak).toBe(0);
    expect(summary.longestStreak).toBe(0);
    expect(summary.activeDays).toBe(0);
  });

  it("starts the grid on the Sunday 52 weeks before the current week", () => {
    const summary = buildCalendar([day("2025-11-02", 1)], at("2026-11-01"));
    expect(summary.grid[0][0]).toBe(1);
  });

  it("places a Monday in row 1, Sunday first", () => {
    const summary = buildCalendar([day("2026-10-26", 1)], at("2026-11-01"));
    expect(summary.grid[51][1]).toBe(1);
    expect(summary.grid[51][0]).toBe(0);
  });

  it("puts the current Sunday in the last week", () => {
    const summary = buildCalendar([day("2026-11-01", 1)], at("2026-11-01"));
    expect(summary.grid[52][0]).toBe(1);
    expect(summary.grid[52][6]).toBe(0);
  });

  it("ignores dates before the window", () => {
    const summary = buildCalendar([day("2025-11-01", 5)], at("2026-11-01"));
    expect(summary.total).toBe(0);
    expect(summary.activeDays).toBe(0);
    expect(summary.grid.flat().every((level) => level === 0)).toBe(true);
  });

  it("lets the last duplicate date win", () => {
    const summary = buildCalendar(
      [day("2026-11-01", 1, 1), day("2026-11-01", 3, 4)],
      at("2026-11-01"),
    );
    expect(summary.grid[52][0]).toBe(4);
    expect(summary.total).toBe(3);
    expect(summary.activeDays).toBe(1);
  });

  it("clamps levels to the 0 to 4 range", () => {
    const high = buildCalendar([day("2026-11-01", 1, 9)], at("2026-11-01"));
    const low = buildCalendar([day("2026-11-01", 0, -3)], at("2026-11-01"));
    expect(high.grid[52][0]).toBe(4);
    expect(low.grid[52][0]).toBe(0);
  });

  it("does not break a streak when today has no activity yet", () => {
    const summary = buildCalendar(
      [day("2026-10-31", 2), day("2026-11-01", 1), day("2026-11-02", 0)],
      at("2026-11-02"),
    );
    expect(summary.currentStreak).toBe(2);
    expect(summary.longestStreak).toBe(2);
    expect(summary.activeDays).toBe(2);
  });

  it("counts a single active day", () => {
    const summary = buildCalendar([day("2026-11-01", 7)], at("2026-11-01"));
    expect(summary.currentStreak).toBe(1);
    expect(summary.longestStreak).toBe(1);
    expect(summary.activeDays).toBe(1);
  });

  it("resets the run at a gap", () => {
    const summary = buildCalendar(
      [
        day("2026-01-01", 1),
        day("2026-01-02", 1),
        day("2026-01-03", 1),
        day("2026-01-05", 1),
        day("2026-01-06", 1),
      ],
      at("2026-01-06"),
    );
    expect(summary.longestStreak).toBe(3);
    expect(summary.currentStreak).toBe(2);
  });

  it("handles a streak across a year boundary", () => {
    const summary = buildCalendar(
      [
        day("2025-12-30", 1),
        day("2025-12-31", 1),
        day("2026-01-01", 1),
        day("2026-01-02", 1),
      ],
      at("2026-01-02"),
    );
    expect(summary.currentStreak).toBe(4);
    expect(summary.longestStreak).toBe(4);
  });

  it("reports no current streak for a zero today and zero yesterday", () => {
    const summary = buildCalendar(
      [day("2025-12-30", 1), day("2025-12-31", 1), day("2026-01-01", 1)],
      at("2026-01-10"),
    );
    expect(summary.currentStreak).toBe(0);
    expect(summary.longestStreak).toBe(3);
  });

  it("handles a week boundary at the end of the grid", () => {
    const summary = buildCalendar(
      [day("2026-10-31", 1), day("2026-11-01", 1)],
      at("2026-11-01"),
    );
    expect(summary.currentStreak).toBe(2);
    expect(summary.grid[51][6]).toBe(1);
    expect(summary.grid[52][0]).toBe(1);
  });
});

describe("latestEpochDay", () => {
  it("uses the maximum date in the payload", () => {
    const latest = latestEpochDay(
      [day("2026-10-01", 0), day("2026-11-01", 0)],
      at("2026-12-02"),
    );
    expect(latest).toBe(at("2026-11-01"));
  });

  it("falls back when the payload is empty", () => {
    expect(latestEpochDay([], at("2026-12-02"))).toBe(at("2026-12-02"));
  });
});
