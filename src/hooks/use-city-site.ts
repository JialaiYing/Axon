"use client";

import * as React from "react";
import { useLocalStorage } from "@/hooks/use-local-storage";
import { useObjectives } from "@/hooks/use-objectives";
import { usePomodoroSessions } from "@/hooks/use-pomodoro-sessions";
import { usePomodoroTimers } from "@/hooks/use-pomodoro-timers";
import { siteForTimer, siteProgress, type FocusSite } from "@/lib/city/site";
import { CITY_STORAGE_KEY, validCityRows } from "@/lib/city/store";
import type { CityRow } from "@/lib/city/types";
import { computeCurrentStreak } from "@/lib/progress/streak";

const NO_ROWS: CityRow[] = [];

/** The building the current focus timer is putting up, and how far along it is. */
export function useCitySite(): { site: FocusSite | null; progress: number } {
  const { timers } = usePomodoroTimers();
  const { objectives } = useObjectives();
  const { sessions } = usePomodoroSessions();
  const [rows] = useLocalStorage<CityRow[]>(CITY_STORAGE_KEY, NO_ROWS);
  const timer = timers[0];

  const valid = React.useMemo(() => validCityRows(rows), [rows]);
  const streak = React.useMemo(() => computeCurrentStreak(sessions), [sessions]);
  const subject = objectives.find((o) => o.id === timer?.objectiveId)?.subject;
  const site = siteForTimer(timer, { rows: valid, streak, subject });
  return { site, progress: site && timer ? siteProgress(timer) : 0 };
}
