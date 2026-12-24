import { describe, expect, it } from "vitest";
import type { PomodoroTimerInstance } from "@/types";
import { siteForTimer, siteProgress } from "./site";
import type { CityRow } from "./types";

const now = new Date(2026, 0, 5, 12);

const timer = (patch: Partial<PomodoroTimerInstance> = {}) =>
  ({
    id: "t",
    runId: "r",
    source: "personal",
    label: "Reading",
    phase: "work",
    cycleIndex: 0,
    status: "running",
    durationSeconds: 50 * 60,
    endAt: now.getTime() + 25 * 60_000,
    pausedRemainingSeconds: null,
    createdAt: now.toISOString(),
    ...patch,
  }) as PomodoroTimerInstance;

const row = (id: string, source: CityRow["source"] = "task") =>
  ({ id, source, floors: 2, streakBonus: 0, localDay: "2026-01-05" }) as CityRow;

const site = (patch?: Partial<PomodoroTimerInstance>, rows: CityRow[] = [], streak = 0) =>
  siteForTimer(timer(patch), { rows, streak, subject: "Math", now });

describe("the building a timer puts up", () => {
  it("has the id and floors its reward will have", () => {
    expect(site()).toEqual({ id: "focus:session:t:r", floors: 5, subject: "Math" });
    expect(site({}, [], 7)?.floors).toBe(7);
  });

  it("stays while paused, and goes up with the time", () => {
    expect(site({ status: "paused", endAt: null, pausedRemainingSeconds: 600 })).not.toBeNull();
    expect(siteProgress(timer(), now.getTime())).toBe(0.5);
    expect(siteProgress(timer(), now.getTime() + 60 * 60_000)).toBe(1);
  });

  it("isn't there for breaks, finished timers or rewarded sessions", () => {
    expect(siteForTimer(null, { rows: [], streak: 0, now })).toBeNull();
    expect(site({ phase: "short-break" })).toBeNull();
    expect(site({ status: "finished" })).toBeNull();
    expect(site({}, [row("focus:session:t:r", "focus")])).toBeNull();
  });

  it("isn't there once the day's eight buildings are up", () => {
    const rows = Array.from({ length: 7 }, (_, i) => row(`task:${i}`));
    const extras = [row("streak:2026-01-05", "streak"), row("partial:2026-01-05", "partial")];
    expect(site({}, [...rows, ...extras])).not.toBeNull();
    expect(site({}, [...rows, row("task:8")])).toBeNull();
  });
});
