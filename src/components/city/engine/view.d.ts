import type { City } from "@/lib/city/types";
import type { FocusSite } from "@/lib/city/site";
import type { CityLook, CityThemeId } from "./catalog";

export interface CityViewOptions {
  theme?: CityThemeId;
  /** Null uses the time of day that suits the city best. */
  look?: CityLook | null;
  onSelect?: (buildingId: string | null) => void;
  onReady?: () => void;
  /** The browser took the graphics away. The view can't recover from this. */
  onLost?: () => void;
}

export interface CityViewHandle {
  setCity(
    city: Pick<City, "standing" | "lost">,
    options?: {
      theme?: CityThemeId;
      /** Buildings from this place in the build order on rise out of the ground. */
      risingFrom?: number;
      site?: FocusSite | null;
    }
  ): Promise<void>;
  setLook(look: CityLook | null): void;
  /** Lights out. */
  setDark(dark: boolean): void;
  /** How much of the site is built, from 0 to 1. */
  setProgress(progress: number): void;
  /** Fewer frames, for when the city sits behind something. */
  setCalm(calm: boolean): void;
  /** Pixels at the bottom covered by something else. */
  setInset(bottom: number): void;
  /** Off lets the page scroll over the city. On makes scrolling tilt it. */
  setWheelTilts(on: boolean): void;
  setLabel(label: string): void;
  zoomBy(factor: number): void;
  turn(direction: 1 | -1): void;
  tilt(amount: number): void;
  home(): void;
  dispose(): void;
}

/** Throws if the browser has no 3D support. */
export function createCityView(host: HTMLElement, options?: CityViewOptions): CityViewHandle;
