import { asArray } from "@/hooks/use-local-storage";

/**
 * Internal bookkeeping for lifetime XP. Kept separate from the public
 * `UserStats` shape (types/index.ts) so award logic can track things like
 * "which objectives already paid out" without leaking storage details into
 * the type every consumer imports.
 */
export interface ProgressState {
  xp: number;
  longestStreak: number;
  intervalsCompleted: number;
  /** Ids of objectives already credited, so recycling/restoring one (which
   *  re-sets its "done" status) can never double-pay XP. */
  awardedObjectiveIds: string[];
  /** yyyy-mm-dd of the last day the daily activity bonus was paid. */
  lastBonusDate?: string;
  /** Last local change. Used by cloud sync. */
  updatedAt?: string;
}

export const DEFAULT_PROGRESS_STATE: ProgressState = {
  xp: 0,
  longestStreak: 0,
  intervalsCompleted: 0,
  awardedObjectiveIds: [],
  lastBonusDate: undefined,
};

export function normalizeProgressState(value: unknown): ProgressState {
  if (!value || typeof value !== "object") return { ...DEFAULT_PROGRESS_STATE };
  const v = value as Partial<ProgressState>;
  return {
    xp: typeof v.xp === "number" && Number.isFinite(v.xp) ? Math.max(0, v.xp) : 0,
    longestStreak: typeof v.longestStreak === "number" && Number.isFinite(v.longestStreak) ? Math.max(0, v.longestStreak) : 0,
    intervalsCompleted:
      typeof v.intervalsCompleted === "number" && Number.isFinite(v.intervalsCompleted)
        ? Math.max(0, v.intervalsCompleted)
        : 0,
    awardedObjectiveIds: asArray<string>(v.awardedObjectiveIds).filter((id) => typeof id === "string"),
    lastBonusDate: typeof v.lastBonusDate === "string" ? v.lastBonusDate : undefined,
    updatedAt: typeof v.updatedAt === "string" ? v.updatedAt : undefined,
  };
}

function later(a: string | undefined, b: string | undefined): string | undefined {
  if (!a || !b) return a ?? b;
  return a >= b ? a : b;
}

/**
 * Combines two devices' copies of progress. None of these totals ever go down
 * in normal use, so the higher value wins whichever copy was saved last. XP
 * earned on two offline devices at once is not added together.
 */
export function mergeProgress(local: unknown, remote: unknown): ProgressState {
  const a = normalizeProgressState(local);
  const b = normalizeProgressState(remote);
  return {
    xp: Math.max(a.xp, b.xp),
    longestStreak: Math.max(a.longestStreak, b.longestStreak),
    intervalsCompleted: Math.max(a.intervalsCompleted, b.intervalsCompleted),
    awardedObjectiveIds: [...new Set([...b.awardedObjectiveIds, ...a.awardedObjectiveIds])],
    lastBonusDate: later(a.lastBonusDate, b.lastBonusDate),
    updatedAt: later(a.updatedAt, b.updatedAt),
  };
}
