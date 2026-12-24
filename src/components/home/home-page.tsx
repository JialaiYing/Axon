"use client";

import * as React from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { useDisplayName } from "@/hooks/use-display-name";
import { useObjectives } from "@/hooks/use-objectives";
import { usePomodoroSessions } from "@/hooks/use-pomodoro-sessions";
import { usePomodoroTimers } from "@/hooks/use-pomodoro-timers";
import { useUserStats } from "@/hooks/use-user-stats";
import { computeStreak } from "@/lib/progress/streak";
import { CityHero } from "./city-hero";
import { GoalsPanel } from "./goals-panel";
import { TodayList } from "./today-list";

/** Ticks once a minute and on return, so lists move on past midnight. */
function useNow(): Date {
  const [now, setNow] = React.useState(() => new Date());
  React.useEffect(() => {
    const tick = () => {
      if (document.visibilityState === "visible") setNow(new Date());
    };
    const id = window.setInterval(tick, 60_000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, []);
  return now;
}

export function HomePage() {
  const { objectives, completeObjective, updateObjective, hydrated: objectivesHydrated } = useObjectives();
  const { sessions, todayFocusMinutes, hydrated: sessionsHydrated } = usePomodoroSessions();
  const { progression, rank, hydrated: statsHydrated } = useUserStats();
  const { displayName } = useDisplayName();
  const { timers } = usePomodoroTimers();
  const now = useNow();
  const streak = React.useMemo(() => computeStreak(sessions, now), [sessions, now]);

  if (!objectivesHydrated || !sessionsHydrated || !statsHydrated) {
    return (
      <div className="space-y-8">
        <Skeleton className="h-[clamp(24rem,64dvh,44rem)] rounded-xl" />
        <Skeleton className="h-48 rounded-md" />
      </div>
    );
  }

  const hour = now.getHours();
  const hello = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  return (
    <div className="space-y-8">
      <CityHero
        greeting={displayName ? `${hello}, ${displayName}` : hello}
        timerActive={timers.some((t) => t.status === "running" || t.status === "paused")}
        streak={streak.days}
        restDaysLeft={streak.restDaysLeft}
        focusMinutes={todayFocusMinutes}
        rank={rank}
        level={progression.level}
        levelPercent={progression.progressPercent}
        objectives={objectives}
        sessions={sessions}
      />
      <div className="grid gap-10 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <TodayList
          objectives={objectives}
          now={now}
          onComplete={completeObjective}
          onReopen={(id) => updateObjective(id, { status: "todo" })}
        />
        <GoalsPanel />
      </div>
    </div>
  );
}
