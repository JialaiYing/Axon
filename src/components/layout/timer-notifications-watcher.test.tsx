import * as React from "react";
import { act, cleanup, render, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useObjectives } from "@/hooks/use-objectives";
import { usePomodoroSessions } from "@/hooks/use-pomodoro-sessions";
import { usePomodoroTimers } from "@/hooks/use-pomodoro-timers";
import type { ProgressState } from "@/lib/progress/store";
import { syncAll } from "@/lib/sync/engine";
import { FakeServer, resetDevices, store, stored, switchDevice } from "@/test/devices";
import type { Objective, PomodoroSession, PomodoroTimerInstance } from "@/types";
import { TimerNotificationsWatcher } from "./timer-notifications-watcher";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

const USER = "user";
const MINUTE = 60_000;

const sessions = () => stored<PomodoroSession[] | null>("axon:pomodoro:sessions") ?? [];
const timers = () => stored<PomodoroTimerInstance[] | null>("axon:pomodoro:timers") ?? [];
const progress = () => stored<ProgressState | null>("axon:progress:v1");
const objectives = () => stored<Objective[]>("axon:kanban:objectives");

/** Mounts what the app shell mounts, plus the hooks a page would use. */
function openApp() {
  render(<TimerNotificationsWatcher />);
  return renderHook(() => ({
    timers: usePomodoroTimers(),
    sessions: usePomodoroSessions(),
    objectives: useObjectives(),
  })).result;
}

const wait = (minutes: number) => act(() => vi.advanceTimersByTime(minutes * MINUTE + 1000));

function start(app: ReturnType<typeof openApp>, objectiveId?: string) {
  act(() => {
    app.current.timers.startTimer({
      source: objectiveId ? "objective" : "personal",
      label: "Essay",
      objectiveId,
      durationSeconds: 25 * 60,
    });
  });
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 0, 5, 12));
  resetDevices();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("focus sessions", () => {
  it("logs a finished session once and pays XP", () => {
    const app = openApp();
    start(app);
    wait(25);
    expect(sessions()).toMatchObject([{ completed: true, type: "work", durationMinutes: 25 }]);
    expect(progress()).toMatchObject({ intervalsCompleted: 1, updatedAt: expect.any(String) });

    const { xp } = progress()!;
    wait(5);
    expect(sessions()).toHaveLength(1);
    expect(progress()!.xp).toBe(xp);
  });

  it("logs each run of the same timer", () => {
    const app = openApp();
    start(app);
    wait(25);
    act(() => app.current.timers.restartTimer(timers()[0]!.id));
    wait(25);
    act(() => app.current.timers.extendTimer(timers()[0]!.id, 600));
    wait(10);
    act(() => app.current.timers.advancePhase(timers()[0]!.id, "start-break"));
    wait(30);
    act(() => app.current.timers.advancePhase(timers()[0]!.id, "start-work"));
    wait(60);
    expect(sessions().map((s) => s.type)).toEqual(["work", "short-break", "work", "work", "work"]);
    expect(new Set(sessions().map((s) => s.id)).size).toBe(5);
    expect(progress()!.intervalsCompleted).toBe(4);
  });

  it("stopping early logs no completed session and pays nothing", () => {
    const app = openApp();
    start(app);
    wait(10);
    act(() => {
      // Same calls as the Pomodoro page's stop button.
      const minutes = app.current.timers.stopTimer(timers()[0]!.id);
      app.current.sessions.logSession({ durationMinutes: minutes, type: "work", completed: false });
    });
    wait(30);
    expect(sessions()).toMatchObject([{ completed: false, durationMinutes: 10 }]);
    expect(progress()).toBeNull();
  });

  it("survives a refresh mid-timer", async () => {
    const first = openApp();
    start(first);
    wait(10);
    const { runId } = timers()[0]!;
    cleanup();

    // A refresh forgets which timers were started in this tab.
    const saved = timers();
    act(() => first.current.timers.removeTimer(saved[0]!.id));
    store("axon:pomodoro:timers", saved);

    const app = openApp();
    expect(timers()[0]).toMatchObject({ status: "paused", runId });
    expect(timers()[0]!.pausedRemainingSeconds).toBeCloseTo(15 * 60, -1);
    expect(sessions()).toHaveLength(0);

    act(() => app.current.timers.resumeTimer(saved[0]!.id));
    wait(15);
    expect(sessions()).toMatchObject([{ completed: true, durationMinutes: 25 }]);
    expect(progress()!.intervalsCompleted).toBe(1);
  });
});

describe("the same timer on two devices", () => {
  const task = {
    id: "task",
    title: "Essay",
    priority: "medium",
    status: "in-progress",
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  };

  it.each([
    ["both see it end while offline", false],
    ["the second hears about the first one's session", true],
  ])("records it once: %s", async (_, secondSyncsFirst) => {
    const server = new FakeServer();
    const sync = () => syncAll(server.client, USER);

    switchDevice("laptop");
    store("axon:kanban:objectives", [task]);
    start(openApp(), "task");
    await sync();

    // The phone downloads the running timer, then goes offline.
    cleanup();
    const running = timers();
    switchDevice("phone");
    await sync();
    expect(timers()).toEqual(running);

    switchDevice("laptop");
    openApp();
    wait(25);
    expect(sessions()).toHaveLength(1);
    const { xp } = progress()!;
    await sync();
    cleanup();

    switchDevice("phone");
    if (secondSyncsFirst) {
      await sync();
      // The timer row can lag behind the session it logged.
      store("axon:pomodoro:timers", running);
    }
    openApp();
    wait(1);
    expect(timers()[0]!.loggedCompletion).toBe(true);
    await sync();
    cleanup();

    switchDevice("laptop");
    await sync();
    for (const device of ["laptop", "phone"]) {
      switchDevice(device);
      expect(sessions()).toHaveLength(1);
      expect(progress()).toMatchObject({ xp, intervalsCompleted: 1 });
      expect(objectives()[0]!.studySessions).toHaveLength(1);
    }
    expect(server.rows("pomodoro_sessions")).toHaveLength(1);
  });
});

describe("tasks", () => {
  it("finishing a task twice pays once", () => {
    const app = openApp();
    let id = "";
    act(() => {
      id = app.current.objectives.addObjective({ title: "Essay", priority: "medium" } as never).id;
    });
    act(() => app.current.objectives.moveObjective(id, "done"));
    const first = progress()!;
    expect(first.xp).toBeGreaterThan(0);

    vi.advanceTimersByTime(MINUTE);
    act(() => app.current.objectives.moveObjective(id, "todo"));
    act(() => app.current.objectives.moveObjective(id, "done"));
    expect(progress()).toEqual(first);
  });
});
