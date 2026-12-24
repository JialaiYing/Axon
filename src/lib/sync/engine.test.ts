import { beforeEach, describe, expect, it } from "vitest";
import { pullAll, pushAll, syncAll } from "@/lib/sync/engine";
import { FakeServer, resetDevices, store, stored, switchDevice } from "@/test/devices";

const PROGRESS = "axon:progress:v1";
const META = "axon:goals:meta";
const OBJECTIVES = "axon:kanban:objectives";
const USER = "user";

const T1 = "2026-01-01T00:00:00.000Z";
const T2 = "2026-01-02T00:00:00.000Z";
const T3 = "2026-01-03T00:00:00.000Z";

function progress(xp: number, updatedAt?: string, awardedObjectiveIds: string[] = []) {
  return { xp, longestStreak: 1, intervalsCompleted: 1, awardedObjectiveIds, updatedAt };
}

let server: FakeServer;
const serverPayload = (table: string) => server.rows(table)[0]?.payload as Record<string, unknown>;

beforeEach(() => {
  resetDevices();
  server = new FakeServer();
});

describe("progress", () => {
  async function serverHas500() {
    switchDevice("current");
    store(PROGRESS, progress(500, T2, ["a", "b"]));
    await syncAll(server.client, USER);
    switchDevice("old");
  }

  it.each([
    ["last saved earlier", T1],
    ["last saved later, after earning a little offline", T3],
    ["saved by a build without timestamps", undefined],
  ])("an out-of-date device can't lower XP: %s", async (_, updatedAt) => {
    for (const sync of [syncAll, pushAll]) {
      server = new FakeServer();
      resetDevices();
      await serverHas500();
      store(PROGRESS, progress(110, updatedAt, ["a", "c"]));

      await sync(server.client, USER);
      expect(serverPayload("progress").xp).toBe(500);

      await pullAll(server.client, USER);
      expect(stored(PROGRESS)).toMatchObject({ xp: 500, awardedObjectiveIds: ["a", "b", "c"] });
    }
  });

  it("sends newly earned XP", async () => {
    await serverHas500();
    await syncAll(server.client, USER);
    store(PROGRESS, progress(520, T3, ["a", "b"]));
    await pushAll(server.client, USER);
    expect(serverPayload("progress").xp).toBe(520);
  });

  it("sends nothing when nothing changed", async () => {
    await serverHas500();
    await syncAll(server.client, USER);
    server.upserts = [];
    await syncAll(server.client, USER);
    expect(server.upserts).toEqual([]);
  });
});

describe("goal periods", () => {
  it("keeps the later copy", async () => {
    store(META, { lastDailyKey: "2026-01-02", lastWeeklyKey: null, updatedAt: T2 });
    await syncAll(server.client, USER);

    store(META, { lastDailyKey: "2026-01-01", lastWeeklyKey: null, updatedAt: T1 });
    await pushAll(server.client, USER);
    expect(serverPayload("goals_meta").lastDailyKey).toBe("2026-01-02");

    store(META, { lastDailyKey: "2026-01-03", lastWeeklyKey: null, updatedAt: T3 });
    await syncAll(server.client, USER);
    expect(serverPayload("goals_meta").lastDailyKey).toBe("2026-01-03");
  });
});

describe("lists", () => {
  const task = (title: string, updatedAt: string) => ({ id: "task", title, updatedAt });

  it.each([
    ["full sync", syncAll],
    ["push", pushAll],
  ])("an out-of-date device can't overwrite a newer task: %s", async (_, sync) => {
    store(OBJECTIVES, [task("new", T2)]);
    await syncAll(server.client, USER);
    store(OBJECTIVES, [task("old", T1)]);
    await sync(server.client, USER);
    expect(serverPayload("objectives").title).toBe("new");
  });

  it("sends a newer edit", async () => {
    store(OBJECTIVES, [task("old", T1)]);
    await syncAll(server.client, USER);
    store(OBJECTIVES, [task("new", T2)]);
    await pushAll(server.client, USER);
    expect(serverPayload("objectives").title).toBe("new");
  });

  it("keeps every row of a list longer than one page", async () => {
    const many = Array.from({ length: 2500 }, (_, i) => ({ ...task("t", T1), id: `task-${i}` }));
    switchDevice("laptop");
    store(OBJECTIVES, many);
    await syncAll(server.client, USER);
    await syncAll(server.client, USER);
    expect(stored(OBJECTIVES)).toHaveLength(2500);

    switchDevice("phone");
    await syncAll(server.client, USER);
    expect(stored(OBJECTIVES)).toHaveLength(2500);
  });
});
