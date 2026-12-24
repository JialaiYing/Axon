import { remainingSecondsOf, sessionIdForRun } from "@/hooks/use-pomodoro-timers";
import { localDateKey } from "@/lib/goals-utils";
import { isAwaitingPhaseTransition } from "@/lib/pomodoro-utils";
import type { PomodoroTimerInstance } from "@/types";
import { BUILDINGS_PER_DAY, focusFloors, streakBonus } from "./rules";
import type { CityRow } from "./types";

export interface FocusSite {
  /** The id the finished session's reward will be saved under. */
  id: string;
  floors: number;
  subject?: string;
}

/** Rewards that use up a day's building places. */
export function buildingsEarnedOn(rows: readonly CityRow[], day: string): number {
  return rows.filter(
    (row) => row.localDay === day && !["streak", "partial", "start"].includes(row.source)
  ).length;
}

/**
 * What this timer will build if it runs to the end. Null for breaks, for a timer
 * that isn't counting, and once today's rewards only add floors to the last building.
 */
export function siteForTimer(
  timer: PomodoroTimerInstance | null | undefined,
  { rows, streak, subject, now = new Date() }: {
    rows: readonly CityRow[];
    streak: number;
    subject?: string;
    now?: Date;
  }
): FocusSite | null {
  if (!timer || timer.status === "finished" || (timer.phase ?? "work") !== "work") return null;
  if (isAwaitingPhaseTransition(timer)) return null;
  const id = `focus:${sessionIdForRun(timer)}`;
  if (rows.some((row) => row.id === id)) return null;
  if (buildingsEarnedOn(rows, localDateKey(now)) >= BUILDINGS_PER_DAY) return null;
  return {
    id,
    floors: focusFloors(Math.round(timer.durationSeconds / 60)) + streakBonus(streak),
    subject,
  };
}

export function siteProgress(timer: PomodoroTimerInstance, now: number = Date.now()): number {
  return Math.min(1, Math.max(0, 1 - remainingSecondsOf(timer, now) / timer.durationSeconds));
}
