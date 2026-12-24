import { describe, expect, it } from "vitest";
import type { PomodoroSession } from "@/types";
import { computeStreak } from "./streak";

const on = (day: number, hour = 12) => new Date(2026, 0, day, hour);
const session = (day: number, patch: Partial<PomodoroSession> = {}): PomodoroSession => ({
  id: `s${day}`,
  date: on(day).toISOString(),
  durationMinutes: 25,
  type: "work",
  completed: true,
  ...patch,
});
const streak = (days: number[], today: number) => computeStreak(days.map((d) => session(d)), on(today));

describe("computeStreak", () => {
  it("starts at 0 with both rest days", () => {
    expect(streak([], 1)).toEqual({ days: 0, restDaysLeft: 2 });
  });

  it("counts days in a row, and waits for today to end", () => {
    expect(streak([1, 2, 3], 3)).toEqual({ days: 3, restDaysLeft: 2 });
    expect(streak([1, 2, 3], 4)).toEqual({ days: 3, restDaysLeft: 2 });
  });

  it("survives two days off without counting them", () => {
    expect(streak([1, 2, 3], 5)).toEqual({ days: 3, restDaysLeft: 1 });
    expect(streak([1, 2, 3], 6)).toEqual({ days: 3, restDaysLeft: 0 });
    expect(streak([1, 2, 3, 6], 6)).toEqual({ days: 4, restDaysLeft: 0 });
  });

  it("ends on the third day off, and starts fresh", () => {
    expect(streak([1, 2, 3], 7)).toEqual({ days: 0, restDaysLeft: 2 });
    expect(streak([1, 2, 3, 7], 7)).toEqual({ days: 1, restDaysLeft: 2 });
  });

  it("counts days off across any 7 days, not just in a row", () => {
    // Off on 2, 4 and 6.
    expect(streak([1, 3, 5, 7], 7)).toEqual({ days: 1, restDaysLeft: 2 });
  });

  it("gives a rest day back after 7 days", () => {
    // Off on 2 and 3, then on 9.
    expect(streak([1, 4, 5, 6, 7, 8], 8).restDaysLeft).toBe(0);
    expect(streak([1, 4, 5, 6, 7, 8], 9).restDaysLeft).toBe(1);
    expect(streak([1, 4, 5, 6, 7, 8, 10], 10)).toEqual({ days: 7, restDaysLeft: 1 });
  });

  it("allows every weekend off", () => {
    const weekdays = Array.from({ length: 28 }, (_, i) => i + 1).filter((d) => ![0, 6].includes(on(d).getDay()));
    expect(streak(weekdays, 28).days).toBe(20);
  });

  it("counts sessions stopped early, but not breaks or future dates", () => {
    const sessions = [
      session(1, { completed: false }),
      session(2, { type: "short-break" }),
      session(9),
    ];
    expect(computeStreak(sessions, on(2))).toEqual({ days: 1, restDaysLeft: 2 });
  });
});
