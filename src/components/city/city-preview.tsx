"use client";

import * as React from "react";
import { cityAt } from "@/lib/city/city-at";
import { SAMPLE_CITIES, type SampleCityId } from "@/lib/city/sample-cities";
import { PALETTES } from "@/lib/palettes/catalog";
import { cn } from "@/lib/utils";
import { CityScene } from "./city-scene";

const THEMES = [...PALETTES.map(({ id, name }) => ({ id: id as string, name })), { id: "light", name: "Light" }];

function Choices<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { id: T; name: string }[];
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
            "rounded-md border px-3 py-1.5 text-sm transition-colors",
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

export function CityPreview() {
  const [sample, setSample] = React.useState<SampleCityId>("new");
  const [theme, setTheme] = React.useState("axon");
  const [now, setNow] = React.useState<Date | null>(null);

  React.useEffect(() => setNow(new Date()), []);

  // Set directly rather than through ThemeProvider, so locked palettes can be
  // checked and the saved theme isn't changed.
  React.useEffect(() => {
    const root = document.documentElement;
    const before = { theme: root.dataset.theme, palette: root.dataset.palette };
    root.dataset.theme = theme === "light" ? "light" : "dark";
    root.dataset.palette = theme === "light" ? "axon" : theme;
    return () => {
      root.dataset.theme = before.theme;
      root.dataset.palette = before.palette;
    };
  }, [theme]);

  const city = React.useMemo(() => (now ? cityAt(SAMPLE_CITIES[sample].rows(now), now) : null), [sample, now]);

  return (
    <main className="mx-auto min-h-screen max-w-5xl space-y-6 px-4 py-6">
      <h1 className="text-lg font-semibold">City preview</h1>
      <div className="space-y-2">
        <Choices
          label="City"
          options={Object.entries(SAMPLE_CITIES).map(([id, { label }]) => ({ id: id as SampleCityId, name: label }))}
          value={sample}
          onChange={setSample}
        />
        <Choices label="Theme" options={THEMES} value={theme} onChange={setTheme} />
      </div>
      {city && (
        <>
          <p className="text-sm text-muted">
            {city.standing.length} standing, {city.lost.length} lost
          </p>
          <CityScene city={city} />
        </>
      )}
    </main>
  );
}
