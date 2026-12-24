"use client";

import * as React from "react";
import { Plus, RotateCcw, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useGoals } from "@/hooks/use-goals";
import { cn } from "@/lib/utils";
import type { Goal } from "@/types";

/** Past this many, single blocks get too thin to count. */
const MAX_BLOCKS = 20;

/** One block per step, filling up like floors. */
function Blocks({ progress, target }: { progress: number; target: number }) {
  const done = progress >= target;
  const fill = done ? "bg-success" : "bg-accent";
  if (target > MAX_BLOCKS) {
    return (
      <div className="h-2.5 overflow-hidden rounded-sm bg-wash-strong" aria-hidden>
        <div
          className={cn("h-full transition-[width] duration-500", fill)}
          style={{ width: `${Math.min(100, (progress / target) * 100)}%` }}
        />
      </div>
    );
  }
  return (
    <div className="flex gap-1" aria-hidden>
      {Array.from({ length: target }, (_, i) => (
        <span
          key={i}
          className={cn(
            "h-2.5 flex-1 rounded-sm transition-colors duration-500",
            i < progress ? fill : "bg-wash-strong"
          )}
        />
      ))}
    </div>
  );
}

function GoalRow({ title, goal, children }: { title: string; goal: Goal; children?: React.ReactNode }) {
  return (
    <li className="py-3">
      <div className="mb-2 flex min-h-8 items-center gap-1">
        <span className="min-w-0 flex-1 truncate text-[15px] font-medium text-foreground">{title}</span>
        {children}
        <span
          className={cn(
            "shrink-0 pl-1 text-[14px] tabular-nums",
            goal.progress >= goal.target ? "font-medium text-success" : "text-muted-foreground"
          )}
        >
          {goal.progress} of {goal.target}
        </span>
      </div>
      <Blocks progress={goal.progress} target={goal.target} />
    </li>
  );
}

const ICON_BUTTON =
  "flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-wash hover:text-foreground disabled:opacity-40";

export function GoalsPanel() {
  const {
    dailyGoal,
    weeklyGoal,
    personalGoals,
    addPersonalGoal,
    deleteGoal,
    setManualProgress,
    hydrated,
  } = useGoals();
  const [adding, setAdding] = React.useState(false);
  const [title, setTitle] = React.useState("");
  const [type, setType] = React.useState<"daily" | "weekly">("daily");
  const [target, setTarget] = React.useState("1");

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const created = addPersonalGoal({
      title,
      type,
      target: Math.min(9999, Math.max(1, Number(target) || 1)),
    });
    if (!created) return;
    setTitle("");
    setTarget("1");
    setAdding(false);
  }

  return (
    <section aria-labelledby="goals-heading">
      <div className="mb-2 flex items-center justify-between">
        <h2 id="goals-heading" className="text-xl font-semibold tracking-tight text-foreground">
          Goals
        </h2>
        <button
          type="button"
          onClick={() => setAdding((v) => !v)}
          aria-expanded={adding}
          className="inline-flex h-9 items-center gap-1 rounded-md px-2 text-[14px] font-medium text-muted-foreground transition-colors hover:bg-wash hover:text-foreground"
        >
          {adding ? <X className="h-4 w-4" aria-hidden /> : <Plus className="h-4 w-4" aria-hidden />}
          {adding ? "Cancel" : "New goal"}
        </button>
      </div>

      {adding && (
        <form onSubmit={submit} className="mb-3 flex flex-wrap gap-2">
          <Input
            autoFocus
            value={title}
            maxLength={120}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Read 20 pages"
            aria-label="Goal"
            className="w-full shadow-none"
          />
          <Input
            type="number"
            min={1}
            max={9999}
            value={target}
            onChange={(e) => setTarget(e.target.value)}
            aria-label="How many times"
            className="w-20 shadow-none"
          />
          <select
            value={type}
            onChange={(e) => setType(e.target.value as "daily" | "weekly")}
            aria-label="How often"
            className="h-9 flex-1 rounded-md border border-border bg-transparent px-2 text-sm text-foreground [&_option]:text-black"
          >
            <option value="daily">times a day</option>
            <option value="weekly">times a week</option>
          </select>
          <Button type="submit" className="shadow-none" disabled={!title.trim()}>
            Add
          </Button>
        </form>
      )}

      {hydrated && (
        <ul className="divide-y divide-border/50 light:divide-border">
          {dailyGoal && <GoalRow title="Tasks today" goal={dailyGoal} />}
          {weeklyGoal && <GoalRow title="Tasks this week" goal={weeklyGoal} />}
          {personalGoals.map((goal) => (
            <GoalRow key={goal.id} title={goal.title} goal={goal}>
              <button
                type="button"
                className={ICON_BUTTON}
                aria-label={`Delete ${goal.title}`}
                onClick={() => deleteGoal(goal.id)}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                className={ICON_BUTTON}
                aria-label={`Start ${goal.title} over`}
                disabled={goal.progress === 0}
                onClick={() => setManualProgress(goal.id, 0)}
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                className={ICON_BUTTON}
                aria-label={`Add one to ${goal.title}`}
                disabled={goal.progress >= goal.target}
                onClick={() => setManualProgress(goal.id, goal.progress + 1)}
              >
                <Plus className="h-4 w-4" />
              </button>
            </GoalRow>
          ))}
        </ul>
      )}
    </section>
  );
}
