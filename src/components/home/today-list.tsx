"use client";

import * as React from "react";
import Link from "next/link";
import { Check, Play, Plus } from "lucide-react";
import { objectiveBuilding } from "@/lib/city/store";
import { todayTasks } from "@/lib/dashboard-agenda";
import { colorForSubject } from "@/lib/subject-colors";
import { cn } from "@/lib/utils";
import type { Objective } from "@/types";

interface TodayListProps {
  objectives: Objective[];
  now: Date;
  onComplete: (id: string) => void;
  onReopen: (id: string) => void;
}

/** What to do today, in one list. Ticking something off builds it in the city above. */
export function TodayList({ objectives, now, onComplete, onReopen }: TodayListProps) {
  const { open, done, more } = React.useMemo(() => todayTasks(objectives, now), [objectives, now]);

  return (
    <section aria-labelledby="today-heading">
      <div className="mb-2 flex items-center justify-between">
        <h2 id="today-heading" className="text-xl font-semibold tracking-tight text-foreground">
          Today
        </h2>
        <Link
          href="/kanban?new=1"
          className="inline-flex h-9 items-center gap-1 rounded-md px-2 text-[14px] font-medium text-muted-foreground transition-colors hover:bg-wash hover:text-foreground"
        >
          <Plus className="h-4 w-4" aria-hidden /> New task
        </Link>
      </div>

      {open.length === 0 && done.length === 0 && (
        <p className="py-6 text-[15px] text-muted-foreground">Nothing left today.</p>
      )}

      <ul className="divide-y divide-border/50 light:divide-border">
        {open.map(({ objective, when, late }) => {
          const { floors } = objectiveBuilding(objective);
          return (
            <li key={objective.id} className="flex items-center gap-3 py-2">
              <button
                type="button"
                onClick={() => onComplete(objective.id)}
                aria-label={`Finish ${objective.title}`}
                className="group flex h-9 w-9 shrink-0 items-center justify-center rounded-md hover:bg-wash focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
              >
                <span
                  className="flex h-5 w-5 items-center justify-center rounded border-2"
                  style={{ borderColor: colorForSubject(objective.subject) }}
                >
                  <Check className="h-3.5 w-3.5 text-foreground opacity-0 group-hover:opacity-60" aria-hidden />
                </span>
              </button>
              <Link
                href={objective.showOnKanban === false ? "/calendar" : "/kanban"}
                className="min-w-0 flex-1 rounded-sm"
              >
                <span className="block truncate text-[15px] font-medium text-foreground">
                  {objective.title}
                </span>
                {when && (
                  <span className={cn("block truncate text-[13px]", late ? "text-danger" : "text-muted-foreground")}>
                    {when}
                  </span>
                )}
              </Link>
              <span className="shrink-0 text-[13px] tabular-nums text-muted-foreground">
                {floors} floor{floors === 1 ? "" : "s"}
              </span>
              {objective.showOnKanban !== false && (
                <Link
                  href={`/pomodoro?task=${encodeURIComponent(objective.id)}`}
                  aria-label={`Focus on ${objective.title}`}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-wash hover:text-foreground"
                >
                  <Play className="h-4 w-4" aria-hidden />
                </Link>
              )}
            </li>
          );
        })}
        {done.map((objective) => (
          <li key={objective.id} className="flex items-center gap-3 py-2">
            <button
              type="button"
              onClick={() => onReopen(objective.id)}
              aria-label={`Not finished: ${objective.title}`}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md hover:bg-wash focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
            >
              <span
                className="flex h-5 w-5 items-center justify-center rounded"
                style={{ backgroundColor: colorForSubject(objective.subject) }}
              >
                <Check className="h-3.5 w-3.5 text-white" strokeWidth={3} aria-hidden />
              </span>
            </button>
            <span className="min-w-0 flex-1 truncate text-[15px] text-muted-foreground line-through">
              {objective.title}
            </span>
          </li>
        ))}
      </ul>
      {more > 0 && (
        <Link
          href="/kanban"
          className="mt-2 inline-block rounded-sm px-1 py-1 text-[14px] font-medium text-muted-foreground hover:text-foreground"
        >
          {more} more
        </Link>
      )}
    </section>
  );
}
