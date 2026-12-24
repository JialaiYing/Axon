"use client";

import * as React from "react";
import { CityView } from "@/components/city/city-view";
import { useCity } from "@/hooks/use-city";
import { useCityLook } from "@/hooks/use-city-look";
import { useCitySite } from "@/hooks/use-city-site";

/** The city behind a timer. The building goes up as the session runs. */
export function FocusCity({ children }: { children: React.ReactNode }) {
  const { city, hydrated } = useCity();
  const { theme, look, hydrated: lookHydrated } = useCityLook();
  const { site, progress } = useCitySite();
  const panel = React.useRef<HTMLDivElement>(null);
  const [covered, setCovered] = React.useState(0);

  React.useEffect(() => {
    if (!panel.current) return;
    const watch = new ResizeObserver(([entry]) => {
      setCovered(Math.round(entry!.target.getBoundingClientRect().height) + 24);
    });
    watch.observe(panel.current);
    return () => watch.disconnect();
  }, []);

  return (
    <div className="absolute inset-0 isolate flex items-end justify-center overflow-hidden bg-[#0a0d1a] p-3 sm:p-6">
      {hydrated && lookHydrated && (
        <CityView
          className="absolute inset-0"
          city={city}
          theme={theme}
          look={look}
          site={site}
          progress={progress}
          insetBottom={covered}
          calm
        />
      )}
      <div
        ref={panel}
        className="relative max-h-full w-full max-w-lg overflow-y-auto rounded-xl border border-border/60 bg-background/90 p-4 shadow-xl backdrop-blur-md sm:p-5"
      >
        {children}
      </div>
    </div>
  );
}
