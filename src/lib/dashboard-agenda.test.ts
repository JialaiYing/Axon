import { describe, expect, it } from "vitest";
import type { Objective } from "@/types";
import { todayTasks } from "./dashboard-agenda";

const now = new Date();
const at = (days: number, hour = 12) =>
  new Date(now.getFullYear(), now.getMonth(), now.getDate() + days, hour).toISOString();

const task = (id: string, patch: Partial<Objective> = {}) =>
  ({ id, title: id, subject: "Math", priority: "medium", status: "todo", progress: 0, labels: [], createdAt: at(-9), updatedAt: at(-9), ...patch }) as Objective;

const open = (tasks: Objective[]) => todayTasks(tasks, now).open.map((t) => t.objective.id);

describe("today's tasks", () => {
  it("lists late work first, and leaves out later, finished and binned work", () => {
    const tasks = [
      task("doing", { status: "in-progress" }),
      task("today", { dueDate: at(0, 23) }),
      task("late", { dueDate: at(-2) }),
      task("later", { dueDate: at(3) }),
      task("done", { status: "done", completedAt: at(0, 0) }),
      task("binned", { status: "recycled", dueDate: at(0, 23) }),
    ];
    expect(open(tasks)).toEqual(["late", "today", "doing"]);
    expect(todayTasks(tasks, now).open[0]).toMatchObject({ late: true });
    expect(todayTasks(tasks, now).done.map((o) => o.id)).toEqual(["done"]);
  });

  it("shows a task once when it's both due and scheduled today", () => {
    expect(open([task("both", { dueDate: at(0, 23), scheduledStart: at(0, 23), scheduledDurationMinutes: 30 })])).toEqual(["both"]);
  });

  it("offers undated board work when nothing else is on", () => {
    expect(open([task("someday")])).toEqual(["someday"]);
    expect(todayTasks([], now)).toEqual({ open: [], done: [], more: 0 });
  });
});
