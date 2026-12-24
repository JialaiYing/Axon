"use client";

import * as React from "react";
import type { FocusSite } from "@/lib/city/site";
import type { City } from "@/lib/city/types";
import { cn } from "@/lib/utils";
import { CityScene } from "./city-scene";
import type { CityLook, CityThemeId } from "./engine/catalog";
import type { CityViewHandle } from "./engine/view";

/** How many buildings this device has already shown, so only new ones rise. */
const SHOWN_KEY = "axon:city:shown";

function readShown(): number {
  try {
    return Number(window.localStorage.getItem(SHOWN_KEY)) || 0;
  } catch {
    return 0;
  }
}

function writeShown(count: number) {
  try {
    window.localStorage.setItem(SHOWN_KEY, String(count));
  } catch {
    /* The city just rises again next time. */
  }
}

/** Places used so far, counting lots whose building has fallen. */
function placesUsed(city: City): number {
  return [...city.standing, ...city.lost].reduce((most, b) => Math.max(most, b.order + 1), 0);
}

export function cityLabel(city: City): string {
  const count = `${city.standing.length} building${city.standing.length === 1 ? "" : "s"}`;
  const lost = city.lost.length > 0 ? `, ${city.lost.length} lost` : "";
  return `Your city: ${count}${lost}.${city.dark ? " The lights are out." : ""} Arrow keys turn and tilt it, plus and minus zoom.`;
}

interface CityViewProps {
  city: City;
  theme: CityThemeId;
  look: CityLook | null;
  site?: FocusSite | null;
  /** How much of the site is built, from 0 to 1. */
  progress?: number;
  /** The city fills the screen, so scrolling can tilt it. */
  wheelTilts?: boolean;
  /** Sits behind a timer: fewer frames. */
  calm?: boolean;
  /** Pixels at the bottom covered by something else. The city moves up out of the way. */
  insetBottom?: number;
  onSelect?: (buildingId: string | null) => void;
  handleRef?: React.MutableRefObject<CityViewHandle | null>;
  className?: string;
}

/** The live 3D city. Falls back to the flat drawing where 3D isn't available. */
export function CityView({
  city,
  theme,
  look,
  site = null,
  progress = 0,
  wheelTilts = false,
  calm = false,
  insetBottom = 0,
  onSelect,
  handleRef,
  className,
}: CityViewProps) {
  const hostRef = React.useRef<HTMLDivElement>(null);
  const [view, setView] = React.useState<CityViewHandle | null>(null);
  const [failed, setFailed] = React.useState(false);
  const onSelectRef = React.useRef(onSelect);
  onSelectRef.current = onSelect;
  const start = React.useRef({ theme, look });

  React.useEffect(() => {
    let handle: CityViewHandle | null = null;
    let left = false;
    import("./engine/view")
      .then(({ createCityView }) => {
        if (left || !hostRef.current) return;
        handle = createCityView(hostRef.current, {
          ...start.current,
          onSelect: (id) => onSelectRef.current?.(id),
          onLost: () => setFailed(true),
        });
        setView(handle);
        if (handleRef) handleRef.current = handle;
      })
      .catch(() => {
        if (!left) setFailed(true);
      });
    return () => {
      left = true;
      if (handleRef) handleRef.current = null;
      setView(null);
      handle?.dispose();
    };
  }, [handleRef]);

  // Rebuild only when something in the city really changed, not on every render.
  const latest = React.useRef({ city, site });
  latest.current = { city, site };
  const signature = React.useMemo(
    () =>
      [city.standing, city.lost]
        .map((list) => list.map((b) => `${b.order}:${b.id}:${b.floors}:${b.subject ?? ""}`).join())
        .join("|"),
    [city]
  );
  const siteKey = site ? `${site.id}:${site.floors}:${site.subject ?? ""}` : "";
  const drawn = React.useRef<{ view: CityViewHandle; theme: string; site: string | null } | null>(null);

  React.useEffect(() => {
    if (!view) return;
    // A finished timer clears its site just before its reward is saved. Waiting a moment draws both at once.
    const timeout = window.setTimeout(() => {
      const { city: now, site: building } = latest.current;
      const before = drawn.current?.view === view ? drawn.current : null;
      const places = placesUsed(now);
      const newest = now.standing.at(-1);
      const justBuilt = before?.site && newest?.id === before.site && newest.order === places - 1;
      const risingFrom =
        before && before.theme !== theme ? 0 : justBuilt ? places : Math.min(places, readShown());
      drawn.current = { view, theme, site: building?.id ?? null };
      void view.setCity(now, { theme, risingFrom, site: building });
      writeShown(places);
    }, 60);
    return () => window.clearTimeout(timeout);
  }, [view, signature, siteKey, theme]);

  React.useEffect(() => view?.setLook(look), [view, look]);
  React.useEffect(() => view?.setDark(city.dark), [view, city.dark]);
  React.useEffect(() => view?.setProgress(progress), [view, progress]);
  React.useEffect(() => view?.setWheelTilts(wheelTilts), [view, wheelTilts]);
  React.useEffect(() => view?.setCalm(calm), [view, calm]);
  React.useEffect(() => view?.setInset(insetBottom), [view, insetBottom]);
  const label = cityLabel(city);
  React.useEffect(() => view?.setLabel(label), [view, label]);

  if (failed) {
    return (
      <div className={cn("flex items-center justify-center overflow-hidden bg-card p-4", className)}>
        <CityScene city={city} />
      </div>
    );
  }
  return <div ref={hostRef} className={cn("overflow-hidden bg-[#0a0d1a]", className)} />;
}
