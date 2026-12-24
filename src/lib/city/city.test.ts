import { describe, expect, it } from "vitest";
import { localDateKey } from "@/lib/goals-utils";
import { cityAt } from "./city-at";
import { gridPosition } from "./layout";
import { TASK_FLOORS, earnsLandmark, focusFloors, streakBonus } from "./rules";
import type { City, CityRow } from "./types";

/** Local noon on the nth day of 2026, starting at 1. */
const on = (day: number, hour = 12) => new Date(2026, 0, day, hour);

function row(id: string, day: number, patch: Partial<CityRow> = {}): CityRow {
  const earnedAt = on(day).toISOString();
  return {
    id,
    source: "task",
    floors: 3,
    streakBonus: 0,
    earnedAt,
    localDay: localDateKey(on(day)),
    updatedAt: earnedAt,
    ...patch,
  };
}

/** `count` rewards on one day, a minute apart. */
const rowsOn = (day: number, count: number, prefix = "r") =>
  Array.from({ length: count }, (_, i) =>
    row(`${prefix}${i + 1}`, day, { earnedAt: new Date(on(day).getTime() + i * 60_000).toISOString() })
  );

const earned = (city: City) => city.standing.filter((b) => b.source !== "starter").map((b) => b.id);
const lost = (city: City) => city.lost.map((b) => b.id);

describe("rules", () => {
  it.each([[5, 2], [25, 2], [30, 3], [59, 5], [120, 12], [300, 12]])(
    "%i focus minutes build %i floors",
    (minutes, floors) => expect(focusFloors(minutes)).toBe(floors)
  );

  it("sizes tasks by priority", () => {
    expect(TASK_FLOORS).toEqual({ low: 2, medium: 3, high: 4, urgent: 5 });
  });

  it.each([[0, 0], [2, 0], [3, 1], [6, 1], [7, 2], [13, 2], [14, 3], [100, 3]])(
    "a %i-day streak adds %i floors",
    (days, floors) => expect(streakBonus(days)).toBe(floors)
  );

  it("gives a landmark every 7th streak day", () => {
    const days = Array.from({ length: 22 }, (_, i) => i).filter(earnsLandmark);
    expect(days).toEqual([7, 14, 21]);
  });
});

describe("earning", () => {
  it("starts a new user with 4 small buildings", () => {
    const city = cityAt([], on(1));
    expect(city.standing.map((b) => b.source)).toEqual(Array(4).fill("starter"));
    expect(city).toMatchObject({ lost: [], daysAway: 0 });
  });

  it("adds a building with its streak floors", () => {
    const city = cityAt([row("a", 1, { subject: "Math", streakBonus: 2 })], on(1));
    expect(city.standing[4]).toMatchObject({ id: "a", subject: "Math", floors: 5, order: 4 });
  });

  it("turns rewards after the 8th into floors, and starts again the next day", () => {
    const city = cityAt([...rowsOn(1, 11), row("next", 2)], on(2));
    expect(earned(city)).toEqual(["r1", "r2", "r3", "r4", "r5", "r6", "r7", "r8", "next"]);
    expect(city.standing.slice(-3).map((b) => b.floors)).toEqual([3, 6, 3]);
  });

  it("keeps landmarks out of the daily limit", () => {
    const landmark = row("mark", 1, { source: "streak", floors: 10, earnedAt: on(1, 13).toISOString() });
    const late = row("late", 1, { earnedAt: on(1, 14).toISOString() });
    const city = cityAt([...rowsOn(1, 8), landmark, late], on(1));
    expect(earned(city)).toHaveLength(9);
    expect(city.standing.find((b) => b.id === "mark")!.floors).toBe(10);
    expect(city.standing.find((b) => b.id === "r8")!.floors).toBe(4);
  });
});

describe("time away", () => {
  const rows = rowsOn(1, 8);

  // Last active on day 1, so on day 5 three full days have passed.
  it.each([
    [2, 0, false, 0],
    [5, 3, false, 0],
    [6, 4, true, 0],
    [12, 10, true, 0],
    [13, 11, true, 1],
    [62, 60, true, 8],
  ])("on day %i: %i days away, dark %s, %i lost", (day, daysAway, dark, count) => {
    const city = cityAt(rows, on(day));
    expect(city).toMatchObject({ daysAway, dark });
    expect(city.lost).toHaveLength(count);
    expect(city.standing.slice(0, 4).every((b) => b.source === "starter")).toBe(true);
  });

  it("loses the newest first", () => {
    expect(lost(cityAt(rows, on(14)))).toEqual(["r7", "r8"]);
  });

  it("changes at local midnight", () => {
    expect(cityAt(rows, new Date(2026, 0, 5, 23, 59)).dark).toBe(false);
    expect(cityAt(rows, new Date(2026, 0, 6, 0, 0)).dark).toBe(true);
    expect(cityAt(rows, new Date(2026, 0, 12, 23, 59)).lost).toHaveLength(0);
    expect(cityAt(rows, new Date(2026, 0, 13, 0, 0)).lost).toHaveLength(1);
  });

  it("a landmark alone doesn't count as being active", () => {
    const landmark = row("mark", 4, { source: "streak" });
    const city = cityAt([...rows, landmark], on(14));
    expect(city.daysAway).toBe(12);
    expect(lost(city)).toEqual(["r8", "mark"]);
  });
});

describe("stopping early", () => {
  const partial = (day: number) => row(`partial:${day}`, day, { source: "partial", floors: 0 });

  it("keeps the city as it is", () => {
    const rows = [...rowsOn(1, 8), partial(11), partial(20)];
    const city = cityAt(rows, on(22));
    expect(city).toMatchObject({ daysAway: 1, dark: false, lost: [] });
    expect(earned(city)).toHaveLength(8);
    expect(lost(cityAt(rows, on(32)))).toEqual(["r8"]);
  });

  it("stops a loss without restoring anything", () => {
    const city = cityAt([...rowsOn(1, 8), partial(15)], on(16));
    expect(lost(city)).toEqual(["r6", "r7", "r8"]);
  });

  it("saves the comeback bonus for the next finished work", () => {
    const city = cityAt([...rowsOn(1, 8), partial(15), row("back", 16)], on(16));
    expect(lost(city)).toEqual([]);
  });

  it("doesn't use up the daily limit", () => {
    expect(earned(cityAt([partial(1), ...rowsOn(1, 8)], on(1)))).toHaveLength(8);
  });
});

describe("coming back", () => {
  const rows = rowsOn(1, 8);
  const floorsOf = (city: City, id: string) => city.standing.find((b) => b.id === id)!.floors;

  it("restores 3 with the first reward, then 1 with each after it", () => {
    // Day 17 is after 15 full days away: r4 to r8 fall.
    const back = rowsOn(17, 2, "back");
    expect(lost(cityAt(rows, on(17)))).toEqual(["r4", "r5", "r6", "r7", "r8"]);
    expect(lost(cityAt([...rows, back[0]!], on(17)))).toEqual(["r7", "r8"]);

    const city = cityAt([...rows, ...back], on(17));
    expect(lost(city)).toEqual(["r8"]);
    expect(earned(city)).toEqual(["r1", "r2", "r3", "r4", "r5", "r6", "r7", "back1", "back2"]);
    expect(city).toMatchObject({ daysAway: 0, dark: false });
    expect(floorsOf(city, "back1")).toBe(3);
  });

  it("turns unused restores into extra floors, once", () => {
    const dark = cityAt([...rows, ...rowsOn(6, 2, "back")], on(6));
    expect([floorsOf(dark, "back1"), floorsOf(dark, "back2")]).toEqual([6, 3]);

    // One had fallen, so two restores are left over.
    const oneLost = cityAt([...rows, row("back", 13)], on(13));
    expect(oneLost.lost).toEqual([]);
    expect(floorsOf(oneLost, "back")).toBe(5);
  });

  it("gives no bonus after 3 days or fewer", () => {
    expect(floorsOf(cityAt([...rows, row("back", 5)], on(5)), "back")).toBe(3);
  });

  it("puts everything back in its old place, then just builds", () => {
    const before = cityAt(rows, on(1)).standing;
    const city = cityAt([...rows, ...rowsOn(17, 5, "back")], on(17));
    expect(city.lost).toEqual([]);
    expect(city.standing.slice(0, before.length)).toEqual(before);
    expect(earned(city)).toHaveLength(13);
  });

  it("starts the count again for the next absence", () => {
    const all = [...rows, row("back", 17)];
    expect(lost(cityAt(all, on(28)))).toEqual(["r7", "r8"]);
    expect(lost(cityAt(all, on(29)))).toEqual(["r7", "r8", "back"]);
  });
});

describe("clocks and syncing", () => {
  it("counts calendar days across both clock changes", () => {
    for (const month of [2, 9]) {
      for (let start = 1; start <= 28; start++) {
        const day = new Date(2026, month, start, 12);
        const one = row("a", 1, { earnedAt: day.toISOString(), localDay: localDateKey(day) });
        expect(cityAt([one], new Date(2026, month, start + 11, 23, 30)).lost).toHaveLength(0);
        expect(cityAt([one], new Date(2026, month, start + 12, 0, 30)).lost).toHaveLength(1);
      }
    }
  });

  it("copes with a clock set back or a day ahead", () => {
    expect(cityAt([row("a", 5)], on(4))).toMatchObject({ daysAway: 0, lost: [] });
  });

  it("holds back a row from a clock set far ahead", () => {
    const rows = [row("a", 1), row("future", 300)];
    expect(earned(cityAt(rows, on(1)))).toEqual(["a"]);
    expect(cityAt(rows, on(1)).lost).toEqual([]);
  });

  it("builds a reward once when two devices saved it", () => {
    const first = row("a", 1);
    const second = row("a", 2, { floors: 9 });
    expect(earned(cityAt([first, second], on(2)))).toEqual(["a"]);
    expect(cityAt([second, first], on(2))).toEqual(cityAt([first, second], on(2)));
  });

  it("gives the same city whatever order rows arrive in", () => {
    const rows = [...rowsOn(1, 10), ...rowsOn(9, 3, "b"), ...rowsOn(24, 2, "c"), row("b1", 9)];
    const expected = cityAt(rows, on(38));
    expect(expected.lost.length).toBeGreaterThan(0);
    for (let i = 1; i < rows.length; i++) {
      const shuffled = [...rows.slice(i), ...rows.slice(0, i)];
      expect(cityAt(shuffled, on(38))).toEqual(expected);
      expect(cityAt(shuffled.reverse(), on(38))).toEqual(expected);
    }
  });

  it("doesn't change the rows it's given", () => {
    const rows = Object.freeze(rowsOn(1, 10).map((r) => Object.freeze(r)));
    expect(() => cityAt(rows, on(40))).not.toThrow();
  });
});

describe("layout", () => {
  it("spirals out from the center, one square at a time, without overlaps", () => {
    const positions = Array.from({ length: 1000 }, (_, i) => gridPosition(i));
    expect(positions[0]).toEqual({ x: 0, y: 0 });
    expect(new Set(positions.map(({ x, y }) => `${x},${y}`)).size).toBe(1000);
    for (let i = 1; i < positions.length; i++) {
      const [a, b] = [positions[i - 1]!, positions[i]!];
      expect(Math.abs(a.x - b.x) + Math.abs(a.y - b.y)).toBe(1);
    }
    // 31 x 31 = 961 squares fill rings 0 to 15.
    expect(Math.max(...positions.slice(0, 961).map(({ x, y }) => Math.max(Math.abs(x), Math.abs(y))))).toBe(15);
  });
});
