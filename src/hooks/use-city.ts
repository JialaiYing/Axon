"use client";

import * as React from "react";
import { useLocalStorage } from "@/hooks/use-local-storage";
import { cityAt } from "@/lib/city/city-at";
import { CITY_STORAGE_KEY, validCityRows } from "@/lib/city/store";
import type { CityRow } from "@/lib/city/types";
import { localDateKey } from "@/lib/goals-utils";

const NO_ROWS: CityRow[] = [];

/** The city as it stands today. Only the date matters, so it recalculates when the day changes. */
export function useCity() {
  const [rows, , hydrated] = useLocalStorage<CityRow[]>(CITY_STORAGE_KEY, NO_ROWS);
  const [today, setToday] = React.useState(() => localDateKey());

  React.useEffect(() => {
    const update = () => setToday(localDateKey());
    const interval = setInterval(update, 60_000);
    document.addEventListener("visibilitychange", update);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", update);
    };
  }, []);

  const city = React.useMemo(
    () => cityAt(validCityRows(rows), new Date(`${today}T12:00:00`)),
    [rows, today]
  );
  return { city, hydrated };
}
