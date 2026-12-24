import * as React from "react";
import type { City, CityBuilding } from "@/lib/city/types";
import { gridPosition } from "@/lib/city/layout";
import { cn } from "@/lib/utils";
import { Building, drawnFloors } from "./building";
import { BLOCK, FLOOR_H, alongAxis, hashId, path, project, rect } from "./geometry";

/** A full 10 x 10 square, which the spiral fills exactly. */
export const DISTRICT_SIZE = 100;

/** Blocks always shown either side of the middle one, so a new city has room to grow. */
const MIN_BLOCKS = 1;
/** Ground around the outer blocks, in lots. */
const EDGE = 0.45;
const SLAB_DEPTH = 12;

interface Lot {
  key: string;
  x: number;
  y: number;
  building?: CityBuilding;
  lost: boolean;
}

function layOutDistrict(buildings: readonly { building: CityBuilding; lost: boolean }[]) {
  const taken = new Map<string, { building: CityBuilding; lost: boolean }>();
  let min = -MIN_BLOCKS;
  let max = MIN_BLOCKS;
  for (const entry of buildings) {
    const { x, y } = gridPosition(entry.building.order % DISTRICT_SIZE);
    taken.set(`${x},${y}`, entry);
    min = Math.min(min, Math.floor(x / BLOCK), Math.floor(y / BLOCK));
    max = Math.max(max, Math.floor(x / BLOCK), Math.floor(y / BLOCK));
  }

  const lots: Lot[] = [];
  for (let x = min * BLOCK; x < (max + 1) * BLOCK; x++) {
    for (let y = min * BLOCK; y < (max + 1) * BLOCK; y++) {
      const entry = taken.get(`${x},${y}`);
      lots.push({ key: `${x},${y}`, x, y, building: entry?.building, lost: entry?.lost ?? false });
    }
  }
  // Back to front.
  lots.sort((a, b) => a.x + a.y - (b.x + b.y) || a.x - b.x);
  return { lots, min, max };
}

function Tree({ x, y, size }: { x: number; y: number; size: number }) {
  const [cx, cy] = project(x, y);
  return (
    <>
      <ellipse cx={cx} cy={cy} rx={5 * size} ry={2.5 * size} fill="var(--city-shadow)" />
      <path d={`M${cx} ${cy}v${-5 * size}`} stroke="var(--city-trunk)" strokeWidth={1.6} />
      <circle cx={cx} cy={cy - 9 * size} r={5.2 * size} fill="var(--city-tree)" />
      <circle cx={cx - 1.4 * size} cy={cy - 10.6 * size} r={3 * size} fill="var(--city-tree-light)" />
    </>
  );
}

function OpenLot({ seedKey }: { seedKey: string }) {
  const seed = hashId(seedKey);
  const spots = [
    [-0.22, -0.2],
    [0.22, -0.12],
    [-0.1, 0.22],
  ] as const;
  return (
    <>
      {spots.map(([x, y], i) =>
        (seed >>> (i * 3)) % 3 === 0 ? null : (
          <Tree key={i} x={x} y={y} size={0.8 + ((seed >>> (i * 4 + 9)) % 5) / 10} />
        )
      )}
    </>
  );
}

function LostLot() {
  return (
    <path
      d={rect(-0.36, -0.36, 0.36, 0.36)}
      fill="var(--city-dirt)"
      stroke="var(--color-muted)"
      strokeWidth={1.2}
      strokeDasharray="4 3"
    />
  );
}

function shadowOf({ x, y, building, lost }: Lot): string {
  if (!building || lost) return "";
  const cx = alongAxis(x) + 0.5;
  const cy = alongAxis(y) + 0.5;
  const reach = Math.min(0.5, 0.12 + drawnFloors(building.floors) * 0.04);
  return rect(cx - 0.36, cy - 0.36 - reach / 2, cx + 0.36 + reach, cy + 0.36);
}

function Ground({ min, max }: { min: number; max: number }) {
  const from = alongAxis(min * BLOCK) - EDGE;
  const to = alongAxis(max * BLOCK) + BLOCK + EDGE;
  const blocks: React.ReactNode[] = [];
  const lines: string[] = [];
  for (let bx = min; bx <= max; bx++) {
    const x = alongAxis(bx * BLOCK);
    if (bx < max) {
      const road = (x + BLOCK + alongAxis((bx + 1) * BLOCK)) / 2;
      const [ax, ay] = project(road, from);
      const [bX, bY] = project(road, to);
      const [cx, cy] = project(from, road);
      const [dx, dy] = project(to, road);
      lines.push(`M${ax} ${ay}L${bX} ${bY}`, `M${cx} ${cy}L${dx} ${dy}`);
    }
    for (let by = min; by <= max; by++) {
      const y = alongAxis(by * BLOCK);
      blocks.push(
        <path key={`${bx},${by}`} d={rect(x, y, x + BLOCK, y + BLOCK)} fill="var(--city-grass)" stroke="var(--city-kerb)" strokeWidth={2} strokeLinejoin="round" />
      );
    }
  }
  return (
    <>
      <path
        d={path([project(from, to), project(to, to), project(to, to, -SLAB_DEPTH), project(from, to, -SLAB_DEPTH)])}
        fill="var(--city-slab-left)"
      />
      <path
        d={path([project(to, to), project(to, from), project(to, from, -SLAB_DEPTH), project(to, to, -SLAB_DEPTH)])}
        fill="var(--city-slab-right)"
      />
      <path d={rect(from, from, to, to)} fill="var(--city-road)" />
      <path d={lines.join("")} fill="none" stroke="var(--city-line)" strokeWidth={1.2} strokeDasharray="6 6" />
      {blocks}
    </>
  );
}

const District = React.memo(function District({
  buildings,
  label,
  dark,
}: {
  buildings: readonly { building: CityBuilding; lost: boolean }[];
  label: string;
  dark: boolean;
}) {
  const { lots, min, max } = React.useMemo(() => layOutDistrict(buildings), [buildings]);

  const from = alongAxis(min * BLOCK) - EDGE;
  const to = alongAxis(max * BLOCK) + BLOCK + EDGE;
  const halfWidth = project(to, from)[0] + 4;
  const bottom = project(to, to)[1] + SLAB_DEPTH + 4;
  // Highest thing drawn, including roofs and spires.
  const top = lots.reduce((highest, { x, y, building, lost }) => {
    if (!building || lost) return highest;
    const ground = project(alongAxis(x) + 0.5, alongAxis(y) + 0.5)[1];
    return Math.min(highest, ground - drawnFloors(building.floors) * FLOOR_H - 36);
  }, project(from, from)[1] - 20);
  const width = halfWidth * 2;
  const height = bottom - top;

  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`${-halfWidth} ${top} ${width} ${height}`}
      data-dark={dark || undefined}
      className="city-scene mx-auto block w-full"
      style={{ maxWidth: width * 1.35, aspectRatio: `${width} / ${height}` }}
    >
      <Ground min={min} max={max} />
      {/* All shadows first, so none falls across a building. */}
      <path d={lots.map(shadowOf).join("")} fill="var(--city-shadow)" />
      {lots.map(({ key, x, y, building, lost }) => {
        const [cx, cy] = project(alongAxis(x) + 0.5, alongAxis(y) + 0.5);
        return (
          <g key={key} transform={`translate(${cx} ${cy})`}>
            {!building ? (
              <OpenLot seedKey={key} />
            ) : lost ? (
              <LostLot />
            ) : (
              <Building building={building} />
            )}
          </g>
        );
      })}
    </svg>
  );
});

function count(n: number, word: string) {
  return `${n} ${word}${n === 1 ? "" : "s"}`;
}

/** The whole city, one district per 100 buildings, newest first. */
export function CityScene({ city, className }: { city: City; className?: string }) {
  const districts = React.useMemo(() => {
    const all = [
      ...city.standing.map((building) => ({ building, lost: false })),
      ...city.lost.map((building) => ({ building, lost: true })),
    ];
    const groups: (typeof all)[] = [];
    for (const entry of all) {
      (groups[Math.floor(entry.building.order / DISTRICT_SIZE)] ??= []).push(entry);
    }
    return groups
      .map((buildings, index) => ({
        number: index + 1,
        buildings,
        standing: buildings.filter((entry) => !entry.lost).length,
      }))
      .reverse();
  }, [city]);

  return (
    <div className={cn("space-y-8", className)}>
      {districts.map(({ number, buildings, standing }) => {
        const lost = buildings.length - standing;
        const label = `District ${number}: ${count(standing, "building")}${lost ? `, ${lost} lost` : ""}${city.dark ? ", lights out" : ""}`;
        return (
          // Off-screen districts aren't painted.
          <section key={number} style={{ contentVisibility: "auto", containIntrinsicSize: "auto 420px" }}>
            {districts.length > 1 && (
              <h2 className="mb-2 text-sm font-medium text-muted">District {number}</h2>
            )}
            <District buildings={buildings} label={label} dark={city.dark} />
          </section>
        );
      })}
    </div>
  );
}
