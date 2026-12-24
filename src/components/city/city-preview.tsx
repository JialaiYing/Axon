"use client";

import * as React from "react";
import { cityAt } from "@/lib/city/city-at";
import { FOCUS_MAX_FLOORS } from "@/lib/city/rules";
import { SAMPLE_CITIES, type SampleCityId } from "@/lib/city/sample-cities";
import type { FocusSite } from "@/lib/city/site";
import type { CityRow } from "@/lib/city/types";
import { localDateKey } from "@/lib/goals-utils";
import { cn } from "@/lib/utils";
import { CityScene } from "./city-scene";
import { CityView } from "./city-view";
import { CITY_LOOKS, CITY_THEMES, type CityLook, type CityThemeId } from "./engine/catalog";

function Choices<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly { id: T; name: string }[];
  value: T;
  onChange: (id: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
      {options.map(({ id, name }) => (
        <button
          key={id}
          type="button"
          aria-pressed={id === value}
          onClick={() => onChange(id)}
          className={cn(
            "rounded-md border px-2.5 py-1 text-sm transition-colors",
            id === value
              ? "border-accent bg-accent-muted text-foreground"
              : "border-border text-muted hover:bg-card-hover hover:text-foreground"
          )}
        >
          {name}
        </button>
      ))}
    </div>
  );
}

const SITE: FocusSite = { id: "focus:preview", floors: FOCUS_MAX_FLOORS, subject: "Math" };

/** Development only. Every sample city in every look, without signing in. */
export function CityPreview() {
  const [sample, setSample] = React.useState<SampleCityId>("months");
  const [theme, setTheme] = React.useState<CityThemeId>("newyork");
  const [look, setLook] = React.useState<CityLook | "best" | "flat">("best");
  const [progress, setProgress] = React.useState<number | null>(null);
  const [added, setAdded] = React.useState<CityRow[]>([]);
  const [now, setNow] = React.useState<Date | null>(null);

  React.useEffect(() => setNow(new Date()), []);

  const build = (id: string) => {
    const at = new Date();
    const earnedAt = at.toISOString();
    setAdded((rows) => [
      ...rows,
      {
        id,
        source: "focus",
        subject: "Math",
        floors: FOCUS_MAX_FLOORS,
        streakBonus: 0,
        earnedAt,
        localDay: localDateKey(at),
        updatedAt: earnedAt,
      },
    ]);
    setNow(at);
  };

  const city = React.useMemo(
    () => (now ? cityAt([...SAMPLE_CITIES[sample].rows(now), ...added], now) : null),
    [sample, now, added]
  );

  return (
    <main className="mx-auto min-h-screen max-w-6xl space-y-4 px-4 py-6">
      <h1 className="text-lg font-semibold">City preview</h1>
      <Choices
        label="Size"
        options={Object.entries(SAMPLE_CITIES).map(([id, { label }]) => ({ id: id as SampleCityId, name: label }))}
        value={sample}
        onChange={(id) => {
          setAdded([]);
          setSample(id);
        }}
      />
      <Choices label="City" options={CITY_THEMES} value={theme} onChange={setTheme} />
      <Choices
        label="Light"
        options={[{ id: "best", name: "Best light" }, ...CITY_LOOKS, { id: "flat", name: "Flat fallback" }]}
        value={look}
        onChange={setLook}
      />
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <button type="button" className="underline" onClick={() => build(`focus:preview-${added.length}`)}>
          Add a building
        </button>
        <button type="button" className="underline" onClick={() => setProgress(progress === null ? 0 : null)}>
          {progress === null ? "Start a timer" : "Stop it"}
        </button>
        {progress !== null && (
          <>
            <input
              type="range"
              aria-label="Timer progress"
              min={0}
              max={100}
              value={progress * 100}
              onChange={(e) => setProgress(Number(e.target.value) / 100)}
            />
            <button
              type="button"
              className="underline"
              onClick={() => {
                setProgress(null);
                build(SITE.id);
              }}
            >
              Finish it
            </button>
          </>
        )}
      </div>
      {city && (
        <>
          <p className="text-sm text-muted">
            {city.standing.length} standing, {city.lost.length} lost
          </p>
          {look === "flat" ? (
            <CityScene city={city} />
          ) : (
            <CityView
              className="h-[36rem] rounded-xl"
              city={city}
              theme={theme}
              look={look === "best" ? null : look}
              site={progress === null ? null : SITE}
              progress={progress ?? 0}
            />
          )}
        </>
      )}
    </main>
  );
}
