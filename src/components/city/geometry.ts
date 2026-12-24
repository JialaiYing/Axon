/** Isometric projection. One lot is 1 x 1; x runs down-right, y runs down-left. */

export const TILE_W = 64;
export const TILE_H = 32;
export const FLOOR_H = 9;

/** Width of the road between two blocks, in lots. */
const ROAD = 0.55;
/** Lots along each side of a block. */
export const BLOCK = 2;

export type Point = readonly [number, number];

export function project(x: number, y: number, z = 0): Point {
  return [((x - y) * TILE_W) / 2, ((x + y) * TILE_H) / 2 - z];
}

/** Lot number along one axis to ground distance, leaving a road after every block. */
export function alongAxis(lot: number): number {
  return lot + Math.floor(lot / BLOCK) * ROAD;
}

export function path(points: readonly Point[]): string {
  return `M${points.map(([x, y]) => `${round(x)} ${round(y)}`).join("L")}Z`;
}

function round(n: number): number {
  return Math.round(n * 10) / 10;
}

export function rect(x0: number, y0: number, x1: number, y1: number, z = 0): string {
  return path([project(x0, y0, z), project(x1, y0, z), project(x1, y1, z), project(x0, y1, z)]);
}

export interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  z0: number;
  z1: number;
}

/** The three visible sides of a box. */
export function boxFaces({ x0, y0, x1, y1, z0, z1 }: Box) {
  return {
    top: rect(x0, y0, x1, y1, z1),
    left: path([project(x0, y1, z1), project(x1, y1, z1), project(x1, y1, z0), project(x0, y1, z0)]),
    right: path([project(x1, y1, z1), project(x1, y0, z1), project(x1, y0, z0), project(x1, y1, z0)]),
  };
}

/** Same id, same number, on every device. */
export function hashId(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  h ^= h >>> 15;
  h = Math.imul(h, 2246822507);
  return (h ^ (h >>> 13)) >>> 0;
}
