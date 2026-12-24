export interface GridPosition {
  x: number;
  y: number;
}

/**
 * Grid square for the nth building, counting from 0. Squares spiral out from
 * the center, each one next to the last, so growth never moves a building.
 */
export function gridPosition(order: number): GridPosition {
  if (order <= 0) return { x: 0, y: 0 };
  const ring = Math.ceil((Math.sqrt(order + 1) - 1) / 2);
  const side = ring * 2;
  const offset = order - (side - 1) ** 2;
  const step = offset % side;
  switch (Math.floor(offset / side)) {
    case 0:
      return { x: ring, y: step + 1 - ring };
    case 1:
      return { x: ring - 1 - step, y: ring };
    case 2:
      return { x: -ring, y: ring - 1 - step };
    default:
      return { x: step + 1 - ring, y: -ring };
  }
}
