"use client";

import * as React from "react";
import Link from "next/link";
import {
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Minimize2,
  Minus,
  Play,
  Plus,
  RotateCcw,
  RotateCw,
  Timer,
  Trophy,
} from "lucide-react";
import { CityView } from "@/components/city/city-view";
import {
  CITY_LOOKS,
  CITY_THEMES,
  CITY_THEME_GROUPS,
  type CityLook,
  type CityThemeId,
} from "@/components/city/engine/catalog";
import type { CityViewHandle } from "@/components/city/engine/view";
import { useShellChrome } from "@/components/layout/shell-chrome";
import { StreakFlame } from "@/components/ui/streak-flame";
import { useCity } from "@/hooks/use-city";
import { useCityLook } from "@/hooks/use-city-look";
import { useCitySite } from "@/hooks/use-city-site";
import { LOST_PER_DAY, SAFE_DAYS_AWAY } from "@/lib/city/rules";
import { rankTrophyClass } from "@/lib/progress/ranks";
import { cn } from "@/lib/utils";
import type { Objective, PomodoroSession } from "@/types";
import { describeBuilding } from "./describe-building";

// The city brings its own light, so what sits on it keeps one look in every theme.
const CHIP = "rounded-lg bg-black/55 text-white backdrop-blur-md";
const CONTROL =
  "flex h-9 min-w-9 items-center justify-center rounded-md px-2 text-white/80 transition-colors hover:bg-white/15 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70";
const SELECT =
  "h-9 cursor-pointer rounded-md bg-transparent px-2 text-[13px] font-medium text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70 [&_optgroup]:text-black [&_option]:text-black";

interface CityHeroProps {
  greeting: string;
  timerActive: boolean;
  streak: number;
  restDaysLeft: number;
  focusMinutes: number;
  rank: { label: string; rankIndex: number };
  level: number;
  levelPercent: number;
  objectives: Objective[];
  sessions: PomodoroSession[];
}

export function CityHero({
  greeting,
  timerActive,
  streak,
  restDaysLeft,
  focusMinutes,
  rank,
  level,
  levelPercent,
  objectives,
  sessions,
}: CityHeroProps) {
  const { city, hydrated } = useCity();
  const { theme, look, setTheme, setLook, hydrated: lookHydrated } = useCityLook();
  const { site, progress } = useCitySite();
  const [full, setFull] = React.useState(false);
  const { setFocusLock } = useShellChrome();
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const handle = React.useRef<CityViewHandle | null>(null);

  // The sidebar would sit on top of a full-screen city.
  React.useEffect(() => {
    setFocusLock(full);
    return () => setFocusLock(false);
  }, [full, setFocusLock]);

  React.useEffect(() => {
    if (!full) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setFull(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [full]);

  const selected = city.standing.find((b) => b.id === selectedId);
  const info = selected && describeBuilding(selected, objectives, sessions);
  const daysToFall = SAFE_DAYS_AWAY + 1 - city.daysAway;
  const notice = !city.dark
    ? null
    : daysToFall > 0
      ? "The lights are out. Finish anything to turn them back on."
      : `${city.lost.length} building${city.lost.length === 1 ? "" : "s"} fell, ${LOST_PER_DAY} a day. Finish anything to start winning them back.`;

  const step = (by: number) => {
    const at = CITY_THEMES.findIndex((t) => t.id === theme);
    setTheme(CITY_THEMES[(at + by + CITY_THEMES.length) % CITY_THEMES.length]!.id);
  };

  return (
    <section
      aria-label="Your city"
      className={cn(
        "isolate overflow-hidden bg-[#0a0d1a]",
        full
          ? "fixed inset-0 z-[60] m-0"
          : "relative h-[clamp(24rem,64dvh,44rem)] rounded-xl"
      )}
    >
      {hydrated && lookHydrated && (
        <CityView
          className="absolute inset-0"
          city={city}
          theme={theme}
          look={look}
          site={site}
          progress={progress}
          wheelTilts={full}
          onSelect={setSelectedId}
          handleRef={handle}
        />
      )}

      <div className="pointer-events-none absolute inset-0 flex flex-col justify-between p-3 sm:p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <h1 className={cn(CHIP, "px-3 py-2 text-[15px] font-semibold tracking-tight sm:text-lg")}>
            {greeting}
          </h1>
          <div className="flex flex-wrap items-center gap-2 text-[13px] font-medium">
            <span
              className={cn(CHIP, "flex h-9 items-center gap-1.5 px-2.5")}
              title={
                streak > 0
                  ? `${restDaysLeft} rest day${restDaysLeft === 1 ? "" : "s"} left`
                  : undefined
              }
            >
              <StreakFlame days={streak} size="sm" />
              <span className="tabular-nums">
                {streak} day{streak === 1 ? "" : "s"}
              </span>
            </span>
            <span className={cn(CHIP, "flex h-9 items-center gap-1.5 px-2.5 tabular-nums")}>
              <Timer className="h-3.5 w-3.5 text-white/70" aria-hidden />
              {focusMinutes} min today
            </span>
            <Link
              href="/analytics"
              className={cn(
                CHIP,
                "pointer-events-auto flex h-9 items-center gap-2 px-2.5 transition-colors hover:bg-black/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
              )}
              aria-label={`${rank.label}, level ${level}. ${Math.round(levelPercent)}% of the way to the next level.`}
            >
              <Trophy className={cn("h-3.5 w-3.5", rankTrophyClass(rank.rankIndex))} aria-hidden />
              {rank.label}
              <span className="h-1.5 w-14 overflow-hidden rounded-full bg-white/20" aria-hidden>
                <span
                  className="block h-full rounded-full bg-white"
                  style={{ width: `${Math.min(100, Math.max(0, levelPercent))}%` }}
                />
              </span>
            </Link>
          </div>
        </div>

        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex max-w-sm flex-col items-start gap-2">
            {info ? (
              <p className={cn(CHIP, "px-3 py-2 text-[13px]")} role="status">
                <span className="block font-semibold">{info.title}</span>
                <span className="text-white/75">{info.detail}</span>
              </p>
            ) : (
              notice && <p className={cn(CHIP, "px-3 py-2 text-[13px]")}>{notice}</p>
            )}
            <Link
              href="/pomodoro"
              className="pointer-events-auto inline-flex h-12 items-center gap-2 rounded-lg bg-white px-5 text-[15px] font-semibold text-[#10131f] shadow-lg transition-transform hover:scale-[1.02] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-black"
            >
              <Play className="h-4 w-4 fill-current" aria-hidden />
              {timerActive ? "Open timer" : "Start focus"}
            </Link>
          </div>

          <div className={cn(CHIP, "pointer-events-auto flex items-center p-1")}>
            {full && (
              <>
                <button type="button" className={CONTROL} aria-label="Zoom out" onClick={() => handle.current?.zoomBy(1 / 1.4)}>
                  <Minus className="h-4 w-4" />
                </button>
                <button type="button" className={CONTROL} aria-label="Zoom in" onClick={() => handle.current?.zoomBy(1.4)}>
                  <Plus className="h-4 w-4" />
                </button>
                <button type="button" className={cn(CONTROL, "hidden sm:flex")} aria-label="Turn left" onClick={() => handle.current?.turn(1)}>
                  <RotateCcw className="h-4 w-4" />
                </button>
                <button type="button" className={cn(CONTROL, "hidden sm:flex")} aria-label="Turn right" onClick={() => handle.current?.turn(-1)}>
                  <RotateCw className="h-4 w-4" />
                </button>
                <select
                  className={SELECT}
                  aria-label="Time of day"
                  value={look ?? ""}
                  onChange={(e) => setLook((e.target.value || null) as CityLook | null)}
                >
                  <option value="">Best light</option>
                  {CITY_LOOKS.map(({ id, name }) => (
                    <option key={id} value={id}>
                      {name}
                    </option>
                  ))}
                </select>
              </>
            )}
            <button type="button" className={cn(CONTROL, "hidden sm:flex")} aria-label="Previous city" onClick={() => step(-1)}>
              <ChevronLeft className="h-4 w-4" />
            </button>
            <select
              className={SELECT}
              aria-label="City"
              value={theme}
              onChange={(e) => setTheme(e.target.value as CityThemeId)}
            >
              {CITY_THEME_GROUPS.map((group) => (
                <optgroup key={group} label={group}>
                  {CITY_THEMES.filter((t) => t.group === group).map(({ id, name }) => (
                    <option key={id} value={id}>
                      {name}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
            <button type="button" className={cn(CONTROL, "hidden sm:flex")} aria-label="Next city" onClick={() => step(1)}>
              <ChevronRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              className={CONTROL}
              aria-label={full ? "Close full screen" : "Full screen"}
              onClick={() => setFull((v) => !v)}
            >
              {full ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
