import { asArray, readLocalStorage } from "@/hooks/use-local-storage";
import { OBJECTIVES_STORAGE_KEY } from "@/hooks/use-objectives";
import { POMODORO_SESSIONS_STORAGE_KEY } from "@/hooks/use-pomodoro-sessions";
import { localDateKey } from "@/lib/goals-utils";
import type { Objective, PomodoroSession } from "@/types";
import { focusFloors } from "./rules";
import { addCityRows, objectiveBuilding, objectiveRewarded, readCityRows } from "./store";
import type { CityRow } from "./types";

const START_ID = "start";

/**
 * Runs once per account, after a sync has brought its data down: builds from
 * work finished before the city existed, and saves the day the city began so
 * that earlier gaps never count as time away. Past work gets no streak extras.
 */
export function importPastWork(now: Date = new Date()): void {
  const ids = new Set(readCityRows().map((row) => row.id));
  if (ids.has(START_ID)) return;

  const updatedAt = now.toISOString();
  const rows: CityRow[] = [];
  const add = (row: Pick<CityRow, "id" | "source" | "subject" | "floors">, finished: string) => {
    const date = new Date(finished);
    if (Number.isNaN(date.getTime()) || date > now) return;
    rows.push({
      ...row,
      streakBonus: 0,
      earnedAt: date.toISOString(),
      localDay: localDateKey(date),
      updatedAt,
    });
  };

  const objectives = asArray<Objective>(readLocalStorage(OBJECTIVES_STORAGE_KEY, [])).filter(Boolean);
  const subjects = new Map(objectives.map((o) => [o.id, o.subject]));

  for (const session of asArray<PomodoroSession>(readLocalStorage(POMODORO_SESSIONS_STORAGE_KEY, []))) {
    if (!session?.completed || session.type !== "work" || !(session.durationMinutes > 0)) continue;
    add(
      {
        id: `focus:${session.id}`,
        source: "focus",
        subject: session.objectiveId ? subjects.get(session.objectiveId) : undefined,
        floors: focusFloors(session.durationMinutes),
      },
      session.date
    );
  }

  for (const objective of objectives) {
    // Finished tasks move to the recycle bin by themselves and keep `completedAt`.
    const finished = objective.status === "done" || objective.status === "recycled";
    if (!finished || !objective.completedAt || objectiveRewarded(objective.id, ids)) continue;
    add({ ...objectiveBuilding(objective), subject: objective.subject }, objective.completedAt);
  }

  // Last, so it never reaches the server before the rows it vouches for.
  add({ id: START_ID, source: "start", floors: 0 }, updatedAt);
  addCityRows(rows);
}
