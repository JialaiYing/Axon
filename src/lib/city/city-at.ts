import { dayNumber, localDateKey } from "@/lib/goals-utils";
import {
  BUILDINGS_PER_DAY,
  EXTRA_REWARD_FLOORS,
  LIT_DAYS_AWAY,
  LOST_PER_DAY,
  RESTORED_ON_COMEBACK,
  RESTORED_PER_REWARD,
  SAFE_DAYS_AWAY,
  STARTER_FLOORS,
} from "./rules";
import type { BuildingSource, City, CityBuilding, CityRow } from "./types";

function compareRows(a: CityRow, b: CityRow): number {
  return (
    compare(a.localDay, b.localDay) ||
    compare(a.earnedAt, b.earnedAt) ||
    compare(a.id, b.id) ||
    b.floors + b.streakBonus - (a.floors + a.streakBonus)
  );
}

function compare(a: string, b: string): number {
  return a === b ? 0 : a < b ? -1 : 1;
}

/**
 * Replays every reward up to `now` and returns the city. Gives the same answer
 * on every device, whatever order the rows arrive in.
 */
export function cityAt(rows: readonly CityRow[], now: Date): City {
  const today = dayNumber(localDateKey(now));

  const buildings: CityBuilding[] = STARTER_FLOORS.map((floors, order) => ({
    id: `starter-${order + 1}`,
    source: "starter",
    floors,
    order,
  }));
  /** Most recently fallen last. */
  const fallen: CityBuilding[] = [];
  const isFallen = new Set<CityBuilding>();

  let lastActiveDay: number | null = null;
  let lostThisAbsence = 0;
  /** Waiting for the first reward after the lights went out. */
  let comeback = false;
  let rewardsToday = 0;
  let lastBuildingToday: CityBuilding | null = null;

  // Work from before the city existed can have long gaps. They never count.
  const startDays = rows
    .filter((row) => row.source === "start")
    .map((row) => dayNumber(row.localDay))
    .filter((day) => day <= today + 1);
  const startDay = startDays.length > 0 ? Math.min(...startDays) : -Infinity;

  const daysAwayOn = (day: number) =>
    lastActiveDay === null ? 0 : Math.max(0, day - Math.max(lastActiveDay, startDay) - 1);

  function dropBuildings(day: number) {
    const due = Math.max(0, daysAwayOn(day) - SAFE_DAYS_AWAY) * LOST_PER_DAY;
    for (; lostThisAbsence < due; lostThisAbsence++) {
      const newest = buildings.findLast((b) => b.source !== "starter" && !isFallen.has(b));
      if (!newest) return;
      isFallen.add(newest);
      fallen.push(newest);
    }
  }

  function build(row: CityRow, source: BuildingSource): CityBuilding {
    const building: CityBuilding = {
      id: row.id,
      source,
      subject: row.subject,
      floors: row.floors + row.streakBonus,
      order: buildings.length,
      earnedAt: row.earnedAt,
    };
    buildings.push(building);
    return building;
  }

  const seen = new Set<string>();
  for (const row of [...rows].sort(compareRows)) {
    if (row.source === "start") continue;
    const day = dayNumber(row.localDay);
    // A row can be a day ahead after flying west. Further ahead means a wrong
    // clock, so it waits for its day instead of counting as a long absence.
    if (Number.isNaN(day) || day > today + 1 || seen.has(row.id)) continue;
    seen.add(row.id);

    dropBuildings(day);

    // Landmarks come on top of finished work: they don't end an absence,
    // restore anything or use up the daily limit.
    if (row.source === "streak") {
      build(row, row.source);
      continue;
    }

    if (day !== lastActiveDay) {
      if (daysAwayOn(day) > LIT_DAYS_AWAY) comeback = true;
      lastActiveDay = day;
      lostThisAbsence = 0;
      rewardsToday = 0;
      lastBuildingToday = null;
    }

    // Stopping early keeps the city as it is: nothing falls, nothing is added.
    if (row.source === "partial") continue;

    const restores = comeback ? RESTORED_ON_COMEBACK : RESTORED_PER_REWARD;
    const restored = Math.min(restores, fallen.length);
    for (let i = 0; i < restored; i++) isFallen.delete(fallen.pop()!);

    rewardsToday += 1;
    if (rewardsToday > BUILDINGS_PER_DAY && lastBuildingToday) {
      lastBuildingToday.floors += EXTRA_REWARD_FLOORS;
    } else {
      lastBuildingToday = build(row, row.source);
    }
    if (comeback) {
      lastBuildingToday.floors += restores - restored;
      comeback = false;
    }
  }

  dropBuildings(today);

  return {
    standing: buildings.filter((b) => !isFallen.has(b)),
    lost: buildings.filter((b) => isFallen.has(b)),
    daysAway: daysAwayOn(today),
    dark: daysAwayOn(today) > LIT_DAYS_AWAY,
  };
}
