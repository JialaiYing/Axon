import { dayNumber, localDateKey } from "@/lib/goals-utils";
import type { PomodoroSession } from "@/types";

/** Days off allowed in any 7 days in a row without ending the streak. */
export const REST_DAYS = 2;
const REST_WINDOW_DAYS = 7;

export interface Streak {
  /** Days with focus time. Rest days keep the streak going but don't add to it. */
  days: number;
  /** Rest days still available today. */
  restDaysLeft: number;
}

/**
 * The app's one definition of a streak: days with focused work time, with up
 * to two rest days in any 7. A third day off ends it. Today is never a day off
 * until it's over. Sessions stopped early count, because the same minutes
 * already count toward "Focus today" and goals.
 */
export function computeStreak(sessions: PomodoroSession[], now: Date = new Date()): Streak {
  const today = dayNumber(localDateKey(now));
  const activeDays = new Set<number>();
  for (const session of sessions) {
    if (session.type !== "work" || session.durationMinutes <= 0) continue;
    const day = dayNumber(localDateKey(new Date(session.date)));
    if (day <= today) activeDays.add(day);
  }

  let days = 0;
  let rests: number[] = [];
  let previous: number | null = null;
  const within = (day: number) => rests.filter((rest) => rest > day - REST_WINDOW_DAYS);

  function restUntil(day: number) {
    for (let off = previous! + 1; off < day && days > 0; off++) {
      rests = within(off);
      if (rests.length >= REST_DAYS) {
        days = 0;
        rests = [];
      } else {
        rests.push(off);
      }
    }
  }

  for (const day of [...activeDays].sort((a, b) => a - b)) {
    if (previous !== null) restUntil(day);
    days += 1;
    previous = day;
  }
  if (previous !== null) restUntil(today);

  return { days, restDaysLeft: REST_DAYS - within(today).length };
}

export function computeCurrentStreak(sessions: PomodoroSession[]): number {
  return computeStreak(sessions).days;
}
