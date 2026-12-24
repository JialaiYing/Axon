/**
 * "streak" is the landmark for every 7th streak day. The rest are finished work.
 * "flashcards" can't be earned any more, but buildings from it still stand.
 */
export type BuildingSource = "focus" | "task" | "event" | "flashcards" | "streak";

/**
 * Two sources build nothing. "partial" is a focus session stopped early, which
 * keeps the city standing. "start" marks the day the city began.
 */
export type CitySource = BuildingSource | "partial" | "start";

/** One saved reward. Never edited or deleted once written. */
export interface CityRow {
  id: string;
  source: CitySource;
  subject?: string;
  floors: number;
  streakBonus: number;
  earnedAt: string;
  /** `YYYY-MM-DD` where the user was when they earned it. */
  localDay: string;
  updatedAt: string;
}

export interface CityBuilding {
  id: string;
  source: BuildingSource | "starter";
  subject?: string;
  /** Total height, including streak and daily extras. */
  floors: number;
  /** Place in the build order. Decides the grid position and never changes when others fall. */
  order: number;
  earnedAt?: string;
}

export interface City {
  /** In build order, starters first. */
  standing: CityBuilding[];
  /** In build order. */
  lost: CityBuilding[];
  /** Full days since the last active day. Today isn't counted until it's over. */
  daysAway: number;
  /** Lights out: away long enough to notice, usually before anything falls. */
  dark: boolean;
}
