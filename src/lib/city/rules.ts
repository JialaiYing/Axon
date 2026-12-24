import type { Priority } from "@/types";

/** Every number that shapes the city. Explained in docs/roadmap/city.md. */

export const STARTER_FLOORS = [2, 1, 2, 1] as const;

export const FOCUS_MINUTES_PER_FLOOR = 10;
export const FOCUS_MIN_FLOORS = 2;
export const FOCUS_MAX_FLOORS = 12;
export const TASK_FLOORS: Record<Priority, number> = { low: 2, medium: 3, high: 4, urgent: 5 };
export const EVENT_FLOORS = 2;
export const FLASHCARD_FLOORS = 3;

/** Rewards past this many in a day each add a floor to that day's last building. */
export const BUILDINGS_PER_DAY = 8;
export const EXTRA_REWARD_FLOORS = 1;

/** Longest streak first. */
export const STREAK_BONUSES = [
  { days: 14, floors: 3 },
  { days: 7, floors: 2 },
  { days: 3, floors: 1 },
] as const;
export const LANDMARK_EVERY_DAYS = 7;
export const LANDMARK_FLOORS = 10;

/** After this many full days away, the lights go out. */
export const LIT_DAYS_AWAY = 3;
/** After this many, buildings start to fall. */
export const SAFE_DAYS_AWAY = 10;
export const LOST_PER_DAY = 1;
export const RESTORED_PER_REWARD = 1;
/** For the first reward after the lights went out. Any not needed become extra floors. */
export const RESTORED_ON_COMEBACK = 3;

export function focusFloors(minutes: number): number {
  const floors = Math.floor(minutes / FOCUS_MINUTES_PER_FLOOR);
  return Math.min(FOCUS_MAX_FLOORS, Math.max(FOCUS_MIN_FLOORS, floors));
}

/** Floors a streak adds to each new building. */
export function streakBonus(streak: number): number {
  return STREAK_BONUSES.find(({ days }) => streak >= days)?.floors ?? 0;
}

export function earnsLandmark(streak: number): boolean {
  return streak > 0 && streak % LANDMARK_EVERY_DAYS === 0;
}
