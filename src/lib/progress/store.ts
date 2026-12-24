import { asArray, readLocalStorage, writeLocalStorage } from "@/hooks/use-local-storage";
import { POMODORO_SESSIONS_STORAGE_KEY } from "@/hooks/use-pomodoro-sessions";
import { localDateKey } from "@/lib/goals-utils";
import type { Objective, PomodoroSession } from "@/types";
import { computeCurrentStreak } from "./streak";
import { DAILY_ACTIVITY_BONUS_XP, focusSessionXp, objectiveCompletionXp } from "./xp-rules";
import { publishXpAward } from "./xp-events";
import { DEFAULT_PROGRESS_STATE, normalizeProgressState, type ProgressState } from "./state";

export { DEFAULT_PROGRESS_STATE, normalizeProgressState, type ProgressState };

export const PROGRESS_STORAGE_KEY = "axon:progress:v1";

function readSessions(): PomodoroSession[] {
  return asArray<PomodoroSession>(readLocalStorage(POMODORO_SESSIONS_STORAGE_KEY, []));
}

/**
 * Pays the once-per-day activity bonus if it hasn't already gone out today.
 * Uses the local calendar day (matching every other "is this today?" check
 * in the app — dashboard, goals, streak) rather than UTC, so the bonus
 * can't desync from what the dashboard's "+XP today" badge displays for
 * users outside UTC.
 */
function withDailyBonus(state: ProgressState): ProgressState {
  const key = localDateKey();
  if (state.lastBonusDate === key) return state;
  return { ...state, xp: state.xp + DAILY_ACTIVITY_BONUS_XP, lastBonusDate: key };
}

function write(updater: (prev: ProgressState) => ProgressState): ProgressState {
  return writeLocalStorage<ProgressState>(
    PROGRESS_STORAGE_KEY,
    (prev) => {
      const current = normalizeProgressState(prev);
      const next = updater(current);
      return next === current ? current : { ...next, updatedAt: new Date().toISOString() };
    },
    DEFAULT_PROGRESS_STATE
  );
}

/**
 * Credits XP for a newly completed objective. Idempotent — safe to call
 * from every code path that can transition an objective into "done"
 * (Kanban drag, the edit dialog, the Pomodoro finish flow, recycle-bin
 * restore) since it no-ops once that objective's id has already been paid.
 */
export function awardObjectiveCompletionXp(objective: Objective): number {
  let gained = 0;
  write((state) => {
    if (state.awardedObjectiveIds.includes(objective.id)) return state;
    const before = state.xp;
    const streak = computeCurrentStreak(readSessions());
    const xp = objectiveCompletionXp({
      priority: objective.priority,
      dueDate: objective.dueDate,
      completedAt: objective.completedAt ?? new Date().toISOString(),
      streak,
    });
    const next = withDailyBonus({
      ...state,
      xp: state.xp + xp,
      awardedObjectiveIds: [...state.awardedObjectiveIds, objective.id],
    });
    gained = next.xp - before;
    return next;
  });
  if (gained > 0) publishXpAward(gained);
  return gained;
}

/** Credits XP for a completed focus session and updates the persisted longest streak. */
export function awardFocusSessionXp(durationMinutes: number): number {
  if (durationMinutes <= 0) return 0;
  let gained = 0;
  write((state) => {
    const before = state.xp;
    const streak = computeCurrentStreak(readSessions());
    const xp = focusSessionXp(durationMinutes);
    const next = withDailyBonus({
      ...state,
      xp: state.xp + xp,
      intervalsCompleted: state.intervalsCompleted + 1,
      longestStreak: Math.max(state.longestStreak, streak),
    });
    gained = next.xp - before;
    return next;
  });
  if (gained > 0) publishXpAward(gained);
  return gained;
}
