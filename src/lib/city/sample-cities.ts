import { localDateKey } from "@/lib/goals-utils";
import { LANDMARK_FLOORS, TASK_FLOORS, EVENT_FLOORS, FLASHCARD_FLOORS, earnsLandmark, focusFloors, streakBonus } from "./rules";
import type { CityRow, CitySource } from "./types";

/** Made-up cities for the development preview. */

const SUBJECTS = ["Math", "Physics", "English", "Biology", "Chemistry", "Geography"];
const PRIORITIES = ["low", "medium", "medium", "high", "urgent"] as const;
const MINUTES = [25, 25, 50, 50, 90, 120];

function randomFrom(seed: number) {
  let n = seed;
  return () => {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
    return n / 2 ** 32;
  };
}

/** `days` of work ending `daysAgo` days ago. `skip` is the chance of a day off. */
function history(now: Date, days: number, daysAgo: number, skip: number): CityRow[] {
  const random = randomFrom(days * 31 + 7);
  const pick = <T,>(list: readonly T[]) => list[Math.floor(random() * list.length)]!;
  const rows: CityRow[] = [];
  let streak = 0;
  for (let back = daysAgo + days - 1; back >= daysAgo; back--) {
    if (random() < skip) {
      streak = 0;
      continue;
    }
    streak += 1;
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() - back, 9);
    const localDay = localDateKey(day);
    const add = (source: CitySource, floors: number, minute: number, bonus = streakBonus(streak)) => {
      const earnedAt = new Date(day.getTime() + minute * 60_000).toISOString();
      rows.push({
        id: `${source}:${localDay}:${minute}`,
        source,
        subject: source === "streak" ? undefined : pick(SUBJECTS),
        floors,
        streakBonus: bonus,
        earnedAt,
        localDay,
        updatedAt: earnedAt,
      });
    };
    const rewards = 1 + Math.floor(random() * 4);
    for (let i = 0; i < rewards; i++) {
      const roll = random();
      if (i === 0 || roll < 0.4) add("focus", focusFloors(pick(MINUTES)), i * 60);
      else if (roll < 0.75) add("task", TASK_FLOORS[pick(PRIORITIES)], i * 60);
      else if (roll < 0.9) add("event", EVENT_FLOORS, i * 60);
      else add("flashcards", FLASHCARD_FLOORS, i * 60);
    }
    if (earnsLandmark(streak)) add("streak", LANDMARK_FLOORS, 600, 0);
  }
  return rows;
}

export const SAMPLE_CITIES = {
  new: { label: "New", rows: () => [] },
  week: { label: "1 week", rows: (now: Date) => history(now, 7, 0, 0) },
  months: { label: "3 months", rows: (now: Date) => history(now, 90, 0, 0.15) },
  year: { label: "1 year", rows: (now: Date) => history(now, 365, 0, 0.15) },
  dark: { label: "Lights out", rows: (now: Date) => history(now, 21, 6, 0.1) },
  shrinking: { label: "Shrinking", rows: (now: Date) => history(now, 21, 20, 0.1) },
} satisfies Record<string, { label: string; rows: (now: Date) => CityRow[] }>;

export type SampleCityId = keyof typeof SAMPLE_CITIES;
