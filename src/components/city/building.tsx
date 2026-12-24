import * as React from "react";
import type { CityBuilding } from "@/lib/city/types";
import { colorForSubject } from "@/lib/subject-colors";
import { FLOOR_H, boxFaces, hashId, path, project, type Box } from "./geometry";

/** Up to here every floor is drawn. Taller buildings grow more slowly, so one busy day can't hide a district. */
const FULL_HEIGHT_FLOORS = 16;
const MAX_DRAWN_FLOORS = 24;

export function drawnFloors(floors: number): number {
  if (floors <= FULL_HEIGHT_FLOORS) return Math.max(1, floors);
  return Math.min(MAX_DRAWN_FLOORS, FULL_HEIGHT_FLOORS + Math.floor((floors - FULL_HEIGHT_FLOORS) / 4));
}

/** Box around the middle of the lot, measured in lots and floors. */
function block(halfX: number, halfY: number, from: number, to: number, dx = 0, dy = 0): Box {
  return { x0: dx - halfX, x1: dx + halfX, y0: dy - halfY, y1: dy + halfY, z0: from * FLOOR_H, z1: to * FLOOR_H };
}

function Walls({ box, floors, seed }: { box: Box; floors: number; seed: number }) {
  const faces = boxFaces(box);
  return (
    <>
      <path d={faces.left} fill="var(--wall-left)" />
      <path d={faces.right} fill="var(--wall-right)" />
      <path d={faces.top} fill="var(--wall-top)" />
      <Windows box={box} floors={floors} seed={seed} />
    </>
  );
}

function Windows({ box, floors, seed }: { box: Box; floors: number; seed: number }) {
  const lit: string[] = [];
  const dark: string[] = [];
  const height = (box.z1 - box.z0) / floors;
  let n = seed;
  const add = (corner: (t: number, z: number) => readonly [number, number], width: number) => {
    const count = Math.max(1, Math.round(width / 0.2));
    for (let floor = 0; floor < floors; floor++) {
      const low = box.z0 + floor * height + height * 0.25;
      const high = low + height * 0.5;
      for (let i = 0; i < count; i++) {
        const from = (i + 0.25) / count;
        const to = (i + 0.75) / count;
        n = (Math.imul(n, 1103515245) + 12345) >>> 0;
        const d = path([corner(from, high), corner(to, high), corner(to, low), corner(from, low)]);
        ((n >>> 16) % 5 < 2 ? lit : dark).push(d);
      }
    }
  };
  add((t, z) => project(box.x0 + (box.x1 - box.x0) * t, box.y1, z), box.x1 - box.x0);
  add((t, z) => project(box.x1, box.y1 - (box.y1 - box.y0) * t, z), box.y1 - box.y0);
  return (
    <>
      <path d={dark.join("")} fill="var(--window-dark)" />
      <path d={lit.join("")} fill="var(--window-lit)" />
    </>
  );
}

function PitchedRoof({ box, rise }: { box: Box; rise: number }) {
  const { x0, x1, y0, y1, z1 } = box;
  const e = 0.04;
  const mid = (y0 + y1) / 2;
  const near = project(x1 + e, mid, z1 + rise);
  const far = project(x0 - e, mid, z1 + rise);
  return (
    <>
      <path d={path([far, near, project(x1 + e, y0 - e, z1), project(x0 - e, y0 - e, z1)])} fill="var(--roof-dark)" />
      <path d={path([near, project(x1, y1, z1), project(x1, y0, z1)])} fill="var(--wall-right)" />
      <path d={path([far, near, project(x1 + e, y1 + e, z1), project(x0 - e, y1 + e, z1)])} fill="var(--roof)" />
    </>
  );
}

function Pyramid({ box, rise }: { box: Box; rise: number }) {
  const { x0, x1, y0, y1, z1 } = box;
  const tip = project((x0 + x1) / 2, (y0 + y1) / 2, z1 + rise);
  return (
    <>
      <path d={path([tip, project(x0, y1, z1), project(x1, y1, z1)])} fill="var(--roof)" />
      <path d={path([tip, project(x1, y1, z1), project(x1, y0, z1)])} fill="var(--roof-dark)" />
    </>
  );
}

function House({ floors, seed }: { floors: number; seed: number }) {
  const box = block(0.34, 0.28, 0, floors);
  return (
    <>
      <Walls box={box} floors={floors} seed={seed} />
      <PitchedRoof box={box} rise={9} />
    </>
  );
}

/** Flat roof with a small plant room. */
function Slab({ floors, seed }: { floors: number; seed: number }) {
  const wide = seed % 2 === 0;
  const box = block(wide ? 0.38 : 0.28, wide ? 0.28 : 0.38, 0, floors);
  const hut = boxFaces(block(0.1, 0.1, floors, floors + 0.6, -0.06, -0.06));
  return (
    <>
      <Walls box={box} floors={floors} seed={seed} />
      <path d={hut.left} fill="var(--wall-left)" />
      <path d={hut.right} fill="var(--wall-right)" />
      <path d={hut.top} fill="var(--wall-top)" />
    </>
  );
}

/** Narrows once on the way up. */
function Setback({ floors, seed }: { floors: number; seed: number }) {
  const base = Math.max(1, Math.round(floors * 0.55));
  return (
    <>
      <Walls box={block(0.38, 0.38, 0, base)} floors={base} seed={seed} />
      <Walls box={block(0.24, 0.24, base, floors)} floors={floors - base} seed={seed + 1} />
    </>
  );
}

/** A tall half behind a low half. */
function Stepped({ floors, seed }: { floors: number; seed: number }) {
  const low = Math.max(1, Math.round(floors * 0.45));
  return (
    <>
      <Walls box={block(0.36, 0.19, 0, floors, 0, -0.18)} floors={floors} seed={seed} />
      <Walls box={block(0.36, 0.18, 0, low, 0, 0.19)} floors={low} seed={seed + 1} />
    </>
  );
}

/** Slim, with a pointed roof. */
function Tower({ floors, seed }: { floors: number; seed: number }) {
  const box = block(0.26, 0.26, 0, floors);
  return (
    <>
      <Walls box={box} floors={floors} seed={seed} />
      <Pyramid box={box} rise={12} />
    </>
  );
}

/** Three tiers and a spire. */
function Landmark({ floors, seed }: { floors: number; seed: number }) {
  const first = Math.max(1, Math.round(floors * 0.4));
  const second = Math.max(first + 1, Math.round(floors * 0.75));
  const top = block(0.15, 0.15, second, floors);
  const [x, y] = project(0, 0, floors * FLOOR_H + 14);
  return (
    <>
      <Walls box={block(0.42, 0.42, 0, first)} floors={first} seed={seed} />
      <Walls box={block(0.29, 0.29, first, second)} floors={second - first} seed={seed + 1} />
      <Walls box={top} floors={Math.max(1, floors - second)} seed={seed + 2} />
      <Pyramid box={top} rise={16} />
      <path d={`M${x} ${y}V${y - 16}`} stroke="var(--roof)" strokeWidth={1.5} />
      <circle cx={x} cy={y - 17} r={2.2} fill="var(--window-lit)" />
    </>
  );
}

const TALL_SHAPES = [Slab, Setback, Stepped, Tower];
const LOW_SHAPES = [House, Slab, Stepped];

function shapeFor(building: CityBuilding, floors: number, seed: number) {
  if (building.source === "streak") return Landmark;
  if (building.source === "starter") return House;
  const shapes = floors <= 3 ? LOW_SHAPES : TALL_SHAPES;
  return shapes[(seed >>> 8) % shapes.length]!;
}

function baseColor({ source, subject }: CityBuilding): string {
  if (source === "streak") return "var(--color-accent)";
  if (source === "starter") return "#e3d6bf";
  return colorForSubject(subject ?? "");
}

/** Drawn around 0,0, the middle of its lot at ground level. */
export const Building = React.memo(function Building({ building }: { building: CityBuilding }) {
  const seed = hashId(building.id);
  const floors = drawnFloors(building.floors);
  const Shape = shapeFor(building, floors, seed);
  return (
    <g className="city-building" data-source={building.source} style={{ "--building": baseColor(building) } as React.CSSProperties}>
      <Shape floors={floors} seed={seed} />
    </g>
  );
});
