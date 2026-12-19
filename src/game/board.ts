import type { Dungeon, GameState, Point, Room } from './types.ts';

export const DIRECTIONS: Point[] = [
  { x: 0, y: -1 }, { x: 1, y: 0 }, { x: 0, y: 1 }, { x: -1, y: 0 },
  { x: 1, y: -1 }, { x: 1, y: 1 }, { x: -1, y: 1 }, { x: -1, y: -1 },
];

export function at({ x, y }: Point): Point {
  return { x, y };
}

export function same(a: Point, b: Point): boolean {
  return a.x === b.x && a.y === b.y;
}

export function distance(a: Point, b: Point): number {
  return Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y));
}

export function direction(a: Point, b: Point): Point {
  return { x: Math.sign(b.x - a.x), y: Math.sign(b.y - a.y) };
}

export function along(a: Point, delta: Point, count = 1): Point {
  return { x: a.x + delta.x * count, y: a.y + delta.y * count };
}

export function inside(room: Room, p: Point, margin = 0): boolean {
  return p.x >= room.x - margin && p.y >= room.y - margin &&
    p.x < room.x + room.width + margin && p.y < room.y + room.height + margin;
}

export function floorAt(map: Dungeon, x: number, y: number): boolean {
  return map.tiles[y]?.[x] === 1;
}

/** One common rule for the player, enemy movement, melee attacks and the map solver. */
export function canStep(map: Dungeon, a: Point, b: Point): boolean {
  if (distance(a, b) !== 1 || !floorAt(map, b.x, b.y)) return false;
  return a.x === b.x || a.y === b.y ||
    (floorAt(map, a.x, b.y) && floorAt(map, b.x, a.y));
}

/** Trace the line between cell centers. A solid endpoint can still be seen. */
export function canSee(map: Dungeon, from: Point, to: Point): boolean {
  let { x, y } = from;
  const w = Math.abs(to.x - x), h = Math.abs(to.y - y);
  const dx = Math.sign(to.x - x), dy = Math.sign(to.y - y);
  let ix = 0, iy = 0;
  while (ix < w || iy < h) {
    const cross = (2 * ix + 1) * h - (2 * iy + 1) * w;
    if (cross === 0 && (!floorAt(map, x + dx, y) || !floorAt(map, x, y + dy))) return false;
    if (cross <= 0) { x += dx; ix++; }
    if (cross >= 0) { y += dy; iy++; }
    if ((x !== to.x || y !== to.y) && !floorAt(map, x, y)) return false;
  }
  return true;
}

export function updateVision({ map, player }: GameState): void {
  const room = map.rooms.find(r => inside(r, player));
  for (let y = 0; y < map.height; y++) {
    for (let x = 0; x < map.width; x++) {
      const p = { x, y };
      const near = distance(player, p) <= 5 || !!(room && inside(room, p, 1));
      const visible = near && canSee(map, player, p);
      map.visible[y]![x] = visible;
      if (visible) map.seen[y]![x] = true;
    }
  }
}

export function distanceField(map: Dungeon, start: Point): number[][] {
  const field = map.tiles.map(row => row.map(() => Infinity));
  const queue: Point[] = [start];
  field[start.y]![start.x] = 0;
  for (let i = 0; i < queue.length; i++) {
    const p = queue[i]!;
    const d = field[p.y]![p.x]! + 1;
    for (const delta of DIRECTIONS) {
      const q = along(p, delta);
      if (field[q.y]?.[q.x] !== Infinity || !canStep(map, p, q)) continue;
      field[q.y]![q.x] = d;
      queue.push(q);
    }
  }
  return field;
}
