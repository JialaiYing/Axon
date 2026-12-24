import { asArray, readLocalStorage, writeLocalStorage } from "@/hooks/use-local-storage";
import { OBJECTIVES_STORAGE_KEY } from "@/hooks/use-objectives";
import { POMODORO_SESSIONS_STORAGE_KEY } from "@/hooks/use-pomodoro-sessions";
import { localDateKey } from "@/lib/goals-utils";
import { computeCurrentStreak } from "@/lib/progress/streak";
import type { Objective, PomodoroSession } from "@/types";
import {
  EVENT_FLOORS,
  FLASHCARD_FLOORS,
  LANDMARK_FLOORS,
  TASK_FLOORS,
  earnsLandmark,
  focusFloors,
  streakBonus,
} from "./rules";
import type { BuildingSource, CityRow, CitySource } from "./types";

export const CITY_STORAGE_KEY = "axon:city:buildings";
const NO_ROWS: CityRow[] = [];

const SOURCES = new Set<CitySource>([
  "focus",
  "task",
  "event",
  "flashcards",
  "streak",
  "partial",
  "start",
]);

/** Drops anything malformed, so one bad row can't break the whole city. */
export function validCityRows(value: unknown): CityRow[] {
  return asArray<CityRow>(value).filter(
    (row) =>
      row !== null &&
      typeof row === "object" &&
      typeof row.id === "string" &&
      (row.subject === undefined || typeof row.subject === "string") &&
      SOURCES.has(row.source) &&
      Number.isFinite(row.floors) &&
      Number.isFinite(row.streakBonus) &&
      typeof row.earnedAt === "string" &&
      typeof row.localDay === "string"
  );
}

export function readCityRows(): CityRow[] {
  return validCityRows(readLocalStorage<unknown>(CITY_STORAGE_KEY, NO_ROWS));
}

/** Adds rows whose ids aren't saved yet, and returns the ones it added. */
export function addCityRows(rows: CityRow[]): CityRow[] {
  const known = new Set(readCityRows().map((row) => row.id));
  const added = rows.filter((row) => !known.has(row.id) && known.add(row.id));
  if (added.length > 0) {
    writeLocalStorage<CityRow[]>(
      CITY_STORAGE_KEY,
      (prev) => [...asArray<CityRow>(prev), ...added],
      NO_ROWS
    );
  }
  return added;
}

type Listener = (row: CityRow) => void;
const listeners = new Set<Listener>();

/** Hears about each new building as it's earned. Not past work, or other devices' buildings. */
export function subscribeCityAwards(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function newRow(row: Pick<CityRow, "id" | "source" | "subject" | "floors" | "streakBonus">): CityRow {
  const now = new Date();
  return {
    ...row,
    earnedAt: now.toISOString(),
    localDay: localDateKey(now),
    updatedAt: now.toISOString(),
  };
}

function readStreak(): number {
  return computeCurrentStreak(
    asArray<PomodoroSession>(readLocalStorage(POMODORO_SESSIONS_STORAGE_KEY, []))
  );
}

/** Saves one building and announces it. Does nothing if that id was already rewarded. */
export function awardBuilding(input: {
  id: string;
  source: BuildingSource;
  subject?: string;
  floors: number;
  /** Defaults to the current streak's bonus. */
  streakBonus?: number;
}): void {
  const [row] = addCityRows([
    newRow({
      id: input.id,
      source: input.source,
      subject: input.subject?.trim() || undefined,
      floors: input.floors,
      streakBonus: input.streakBonus ?? streakBonus(readStreak()),
    }),
  ]);
  if (!row) return;
  listeners.forEach((listener) => {
    try {
      listener(row);
    } catch {
      /* ignore listener errors */
    }
  });
}

/** Call after the session is saved, so today counts toward the streak. */
export function awardFocusSession(session: {
  id: string;
  durationMinutes: number;
  completed: boolean;
  objectiveId?: string;
}): void {
  if (session.durationMinutes <= 0) return;
  if (!session.completed) {
    // Keeps the city as it is for today, without building anything.
    const id = `partial:${localDateKey()}`;
    addCityRows([newRow({ id, source: "partial", floors: 0, streakBonus: 0 })]);
    return;
  }

  const objectives = asArray<Objective>(readLocalStorage(OBJECTIVES_STORAGE_KEY, []));
  awardBuilding({
    id: `focus:${session.id}`,
    source: "focus",
    subject: session.objectiveId
      ? objectives.find((o) => o?.id === session.objectiveId)?.subject
      : undefined,
    floors: focusFloors(session.durationMinutes),
  });
  if (earnsLandmark(readStreak())) {
    awardBuilding({
      id: `streak:${localDateKey()}`,
      source: "streak",
      floors: LANDMARK_FLOORS,
      streakBonus: 0,
    });
  }
}

type FinishedObjective = Pick<Objective, "id" | "priority" | "showOnKanban">;

/** What a finished board task or calendar-only event builds. */
export function objectiveBuilding({ id, priority, showOnKanban }: FinishedObjective) {
  return showOnKanban === false
    ? { id: `event:${id}`, source: "event" as const, floors: EVENT_FLOORS }
    : { id: `task:${id}`, source: "task" as const, floors: TASK_FLOORS[priority] ?? TASK_FLOORS.medium };
}

/** True if it paid out before, even if it has since moved between board and calendar. */
export function objectiveRewarded(id: string, rowIds: ReadonlySet<string>): boolean {
  return rowIds.has(`task:${id}`) || rowIds.has(`event:${id}`);
}

export function awardObjective(objective: FinishedObjective & Pick<Objective, "subject">): void {
  if (objectiveRewarded(objective.id, new Set(readCityRows().map((row) => row.id)))) return;
  awardBuilding({ ...objectiveBuilding(objective), subject: objective.subject });
}

/** Once a day, however many sessions or tests are finished. */
export function awardFlashcards(subject?: string): void {
  awardBuilding({
    id: `flashcards:${localDateKey()}`,
    source: "flashcards",
    subject,
    floors: FLASHCARD_FLOORS,
  });
}
