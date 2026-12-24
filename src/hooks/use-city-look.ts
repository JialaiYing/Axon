"use client";

import * as React from "react";
import {
  CITY_LOOKS,
  CITY_THEMES,
  DEFAULT_CITY_THEME,
  type CityLook,
  type CityThemeId,
} from "@/components/city/engine/catalog";
import { useLocalStorage } from "@/hooks/use-local-storage";

/** Device-local, like the calendar view. Not synced. */
export const CITY_LOOK_KEY = "axon:city:look";

interface SavedLook {
  theme?: string;
  /** Missing means the time of day that suits the city best. */
  look?: string | null;
}

const NOTHING_SAVED: SavedLook = {};

export function useCityLook() {
  const [saved, setSaved, hydrated] = useLocalStorage<SavedLook>(CITY_LOOK_KEY, NOTHING_SAVED);
  const theme: CityThemeId =
    CITY_THEMES.find(({ id }) => id === saved?.theme)?.id ?? DEFAULT_CITY_THEME;
  const look: CityLook | null = CITY_LOOKS.find(({ id }) => id === saved?.look)?.id ?? null;

  /** A new city opens at its own best time of day. */
  const setTheme = React.useCallback((next: CityThemeId) => setSaved({ theme: next }), [setSaved]);
  const setLook = React.useCallback(
    (next: CityLook | null) => setSaved((prev) => ({ ...prev, look: next })),
    [setSaved]
  );
  return { theme, look, setTheme, setLook, hydrated };
}
