import * as React from "react";
import { act, cleanup, fireEvent, render, renderHook, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EventDetailPopover } from "@/components/calendar/event-detail-popover";
import { StudyView } from "@/components/flashcards/study-view";
import { useCity } from "@/hooks/use-city";
import { useObjectives } from "@/hooks/use-objectives";
import { usePomodoroSessions } from "@/hooks/use-pomodoro-sessions";
import { getScheduledEvent } from "@/lib/calendar-utils";
import { syncAll } from "@/lib/sync/engine";
import { FakeServer, resetDevices, store, stored, switchDevice } from "@/test/devices";
import type { Flashcard, FlashcardSet, Objective } from "@/types";
import { cityAt } from "./city-at";
import { importPastWork } from "./import-past-work";
import { awardFlashcards, readCityRows, subscribeCityAwards } from "./store";

const KEY = "axon:city:buildings";
const ids = () => readCityRows().map((row) => row.id);
const setDay = (day: number, hour = 12) => vi.setSystemTime(new Date(2026, 0, day, hour));

const openApp = () =>
  renderHook(() => ({ objectives: useObjectives(), sessions: usePomodoroSessions(), city: useCity() }))
    .result;
type App = ReturnType<typeof openApp>;

const focus = (app: App, id: string, patch = {}) =>
  act(() =>
    app.current.sessions.logSession({
      id,
      durationMinutes: 50,
      type: "work",
      completed: true,
      ...patch,
    })
  );

function addTask(app: App, patch = {}): string {
  let id = "";
  act(() => {
    id = app.current.objectives.addObjective({
      title: "Essay",
      subject: "English",
      priority: "high",
      status: "todo",
      progress: 0,
      labels: [],
      ...patch,
    }).id;
  });
  return id;
}

beforeEach(() => {
  vi.useFakeTimers();
  setDay(5);
  resetDevices();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("earning", () => {
  it("a focus session builds once, in its task's subject", () => {
    const app = openApp();
    const objectiveId = addTask(app);
    focus(app, "s1", { objectiveId });
    focus(app, "s1", { objectiveId });
    expect(readCityRows()).toMatchObject([
      { id: "focus:s1", source: "focus", subject: "English", floors: 5, localDay: "2026-01-05" },
    ]);
    expect(app.current.city.city.standing).toHaveLength(5);
  });

  it("breaks build nothing", () => {
    focus(openApp(), "s1", { type: "short-break" });
    expect(ids()).toEqual([]);
  });

  it("stopping early only marks the day, once", () => {
    const app = openApp();
    focus(app, "s1", { completed: false });
    focus(app, "s2", { completed: false });
    focus(app, "s3", { completed: false, durationMinutes: 0 });
    expect(readCityRows()).toMatchObject([{ id: "partial:2026-01-05", floors: 0 }]);
    expect(app.current.city.city.standing).toHaveLength(4);
  });

  it.each(["moveObjective", "updateObjective", "completeObjective"] as const)(
    "a task finished with %s builds once",
    (how) => {
      const app = openApp();
      const id = addTask(app);
      const finish = () =>
        act(() => {
          if (how === "moveObjective") app.current.objectives.moveObjective(id, "done");
          if (how === "updateObjective") app.current.objectives.updateObjective(id, { status: "done" });
          if (how === "completeObjective") app.current.objectives.completeObjective(id);
        });
      finish();
      const first = readCityRows();
      expect(first).toMatchObject([{ id: `task:${id}`, floors: 4, subject: "English" }]);
      setDay(6);
      act(() => app.current.objectives.moveObjective(id, "todo"));
      finish();
      expect(readCityRows()).toEqual(first);
    }
  );

  it("a calendar event builds once, even after moving to the board", () => {
    const app = openApp();
    const id = addTask(app, { showOnKanban: false });
    act(() => app.current.objectives.completeObjective(id));
    expect(readCityRows()).toMatchObject([{ id: `event:${id}`, source: "event", floors: 2 }]);
    act(() => app.current.objectives.updateObjective(id, { status: "todo", showOnKanban: true }));
    act(() => app.current.objectives.completeObjective(id));
    expect(ids()).toEqual([`event:${id}`]);
  });

  it("flashcards build once a day", () => {
    awardFlashcards("Biology");
    awardFlashcards("Math");
    setDay(6);
    awardFlashcards();
    expect(ids()).toEqual(["flashcards:2026-01-05", "flashcards:2026-01-06"]);
  });

  it("streaks add floors, and a landmark on day 7", () => {
    const app = openApp();
    for (let day = 5; day <= 12; day++) {
      setDay(day);
      focus(app, `s${day}`);
      if (day === 11) focus(app, "again");
    }
    const rows = readCityRows();
    expect(rows.filter((r) => r.id.startsWith("focus:s")).map((r) => r.streakBonus)).toEqual([
      0, 0, 1, 1, 1, 1, 2, 2,
    ]);
    expect(rows.filter((r) => r.source === "streak")).toMatchObject([
      { id: "streak:2026-01-11", floors: 10, streakBonus: 0 },
    ]);
  });

  it("announces only new buildings", () => {
    const heard: string[] = [];
    const stop = subscribeCityAwards((row) => heard.push(row.id));
    const app = openApp();
    focus(app, "s1", { completed: false });
    focus(app, "s2");
    focus(app, "s2");
    importPastWork();
    stop();
    expect(heard).toEqual(["focus:s2"]);
  });

  it("ignores damaged rows", () => {
    store(KEY, [null, { id: "x" }, { id: "y", source: "task", floors: "3" }]);
    expect(openApp().current.city.city.standing).toHaveLength(4);
  });
});

describe("screens", () => {
  const card = (id: string) => ({ id, front: `${id} front`, back: `${id} back` }) as Flashcard;
  const study = (cards: Flashcard[], onDone: () => void) => (
    <StudyView
      set={{ id: "set", title: "Set", subject: "Biology", cards } as FlashcardSet}
      reviewMode
      onReview={() => {}}
      onBack={() => {}}
      onCompletePass={onDone}
    />
  );
  const gradeCard = () => {
    fireEvent.keyDown(window, { key: " " });
    fireEvent.keyDown(window, { key: "1" });
  };

  it("a study session finishes when the last card is graded", () => {
    const onDone = vi.fn();
    render(study([card("a"), card("b")], onDone));
    gradeCard();
    expect(onDone).not.toHaveBeenCalled();
    gradeCard();
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it("deleting every card doesn't count as studying", () => {
    const onDone = vi.fn();
    const { rerender } = render(study([card("a")], onDone));
    rerender(study([], onDone));
    expect(onDone).not.toHaveBeenCalled();
  });

  it.each([["todo", 1], ["done", 0]])("a %s event shows Mark done %i times", (status, count) => {
    const onMarkDone = vi.fn();
    const noop = () => {};
    render(
      <EventDetailPopover
        event={getScheduledEvent({
          id: "e",
          title: "Lab",
          subject: "Biology",
          status,
          showOnKanban: false,
          scheduledStart: new Date().toISOString(),
        } as Objective)!}
        timers={[]}
        onStartFocusSession={noop}
        onResumeTimer={noop}
        onReschedule={noop}
        onUnschedule={noop}
        onMarkDone={onMarkDone}
        onViewEdit={noop}
        onClose={noop}
      />
    );
    const buttons = screen.queryAllByRole("button", { name: "Mark done" });
    expect(buttons).toHaveLength(count);
    buttons.forEach((button) => fireEvent.click(button));
    expect(onMarkDone).toHaveBeenCalledTimes(count);
  });
});

describe("two devices", () => {
  const sync = (server: FakeServer) => syncAll(server.client, "user");

  it("a building shows up on the other device, once", async () => {
    const server = new FakeServer();
    switchDevice("laptop");
    focus(openApp(), "s1");
    await sync(server);
    cleanup();

    switchDevice("phone");
    await sync(server);
    expect(ids()).toEqual(["focus:s1"]);
    expect(openApp().current.city.city.standing).toHaveLength(5);
  });

  it("keeps the first copy when both earn the same thing offline", async () => {
    const server = new FakeServer();
    switchDevice("laptop");
    awardFlashcards("Biology");
    switchDevice("phone");
    vi.advanceTimersByTime(60_000);
    awardFlashcards("Math");

    switchDevice("laptop");
    await sync(server);
    switchDevice("phone");
    await sync(server);
    expect(readCityRows()).toMatchObject([{ subject: "Biology" }]);
    expect(server.rows("city_buildings")).toHaveLength(1);
  });

  it("sends rows again if the server lost them, and nothing otherwise", async () => {
    const server = new FakeServer();
    awardFlashcards();
    await sync(server);
    server.upserts = [];
    await sync(server);
    expect(server.upserts).toEqual([]);

    server.tables.clear();
    await sync(server);
    expect(ids()).toHaveLength(1);
    expect(server.rows("city_buildings")).toHaveLength(1);
  });
});

describe("work from before the city", () => {
  const at = (day: number) => new Date(2025, 0, day, 12).toISOString();
  const pastWork = () => {
    store("axon:pomodoro:sessions", [
      { id: "a", type: "work", completed: true, durationMinutes: 50, date: at(1), objectiveId: "t" },
      { id: "b", type: "work", completed: false, durationMinutes: 50, date: at(1) },
      { id: "c", type: "short-break", completed: true, durationMinutes: 5, date: at(1) },
      { id: "d", type: "work", completed: true, durationMinutes: 25, date: at(200) },
    ]);
    store("axon:kanban:objectives", [
      { id: "t", subject: "Math", priority: "low", status: "done", completedAt: at(2) },
      { id: "binned", priority: "low", status: "recycled", completedAt: at(3) },
      { id: "event", showOnKanban: false, status: "done", completedAt: at(4) },
      { id: "open", priority: "low", status: "todo" },
      { id: "dropped", priority: "low", status: "recycled" },
    ]);
  };
  const imported = ["event:event", "focus:a", "focus:d", "start", "task:binned", "task:t"];

  it("is built once, and its gaps don't count", () => {
    pastWork();
    importPastWork();
    expect(ids().sort()).toEqual(imported);
    expect(readCityRows().find((r) => r.id === "focus:a")).toMatchObject({ subject: "Math" });

    const city = (day: number) => cityAt(readCityRows(), new Date(2026, 0, day, 12));
    expect(city(5)).toMatchObject({ lost: [], daysAway: 0, dark: false });
    expect(city(5).standing).toHaveLength(9);
    // Started on the 5th, so the usual count begins there.
    expect(city(9)).toMatchObject({ daysAway: 3, dark: false });
    expect(city(10)).toMatchObject({ daysAway: 4, dark: true, lost: [] });
    expect(city(17).lost).toHaveLength(1);
  });

  it("isn't imported again later", () => {
    importPastWork();
    pastWork();
    importPastWork();
    expect(ids()).toEqual(["start"]);
  });

  it("still arrives if something was earned before the first sync", () => {
    pastWork();
    awardFlashcards();
    importPastWork();
    expect(ids().sort()).toEqual([...imported, "flashcards:2026-01-05"].sort());
  });

  it("isn't doubled when two devices import it", async () => {
    const server = new FakeServer();
    for (const device of ["laptop", "phone"]) {
      switchDevice(device);
      pastWork();
      importPastWork();
    }
    for (const device of ["laptop", "phone", "laptop"]) {
      switchDevice(device);
      await syncAll(server.client, "user");
      expect(ids().sort()).toEqual(imported);
    }
    expect(stored<unknown[]>(KEY)).toHaveLength(imported.length);
  });
});
