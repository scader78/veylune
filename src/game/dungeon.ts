import { DIRECTIONS, along, at, distance, distanceField, floorAt, same } from './board.ts';
import { LAST_FLOOR, SLOTS } from './data.ts';
import { pick, roll, shuffle } from './random.ts';
import type { Dungeon, Enemy, EnemyKind, Item, Loot, Point, Room, Slot } from './types.ts';

type Spawn = { map: Dungeon; player: Point; enemies: Enemy[]; loot: Loot[]; nextId: number };
type Layout = Spawn & { rng: number; floor: number };

function blank(width: number, height: number): Dungeon {
  function grid<T>(value: T) {
    return Array.from({ length: height }, () => Array<T>(width).fill(value));
  }
  return {
    width, height, tiles: grid(0), seen: grid(false), visible: grid(false),
    stairs: { x: 0, y: 0 }, rooms: [],
  };
}

function carve(map: Dungeon, room: Room): void {
  for (let y = room.y; y < room.y + room.height; y++) {
    map.tiles[y]!.fill(1, room.x, room.x + room.width);
  }
}

function center(r: Room): Point {
  return { x: r.x + Math.floor(r.width / 2), y: r.y + Math.floor(r.height / 2) };
}

/** A 10-cell sector leaves a one-tile moat and gives every adjacent room a shared axis. */
function roomsAndCorridors(level: Layout, start: number, count: number): void {
  const { map } = level;
  const edges: [number, number][] = [];
  for (let i = 0; i < count; i++) {
    const side = () => i === start ? 7 + roll(level, 3) : 5 + roll(level, 5);
    const width = side(), height = side();
    const room: Room = {
      x: 1 + 10 * (i % 3) + roll(level, 10 - width),
      y: 1 + 10 * Math.floor(i / 3) + roll(level, 10 - height), width, height,
    };
    map.rooms.push(room);
    carve(map, room);
    if (i % 3 !== 2) edges.push([i, i + 1]);
    if (i + 3 < count) edges.push([i, i + 3]);
  }

  // Kruskal's algorithm, followed by a few cycles for alternate escape routes.
  const component = map.rooms.map((_, i) => i);
  let extra = 1 + roll(level, count > 6 ? 2 : 1);
  for (const [i, j] of shuffle(level, edges)) {
    const a = component[i]!, b = component[j]!;
    if (a === b) {
      if (extra <= 0) continue;
      extra--;
    } else {
      component.forEach((v, k) => { if (v === b) component[k] = a; });
    }
    const left = map.rooms[i]!, right = map.rooms[j]!;
    if (j === i + 1) {
      const y = Math.max(left.y, right.y);
      const span = Math.min(left.y + left.height, right.y + right.height) - y;
      carve(map, { x: left.x + left.width, y: y + roll(level, span), width: right.x - left.x - left.width, height: 1 });
    } else {
      const x = Math.max(left.x, right.x);
      const span = Math.min(left.x + left.width, right.x + right.width) - x;
      carve(map, { x: x + roll(level, span), y: left.y + left.height, width: 1, height: right.y - left.y - left.height });
    }
  }
  level.player = center(map.rooms[start]!);
  const field = distanceField(map, level.player);
  let far = -1;
  for (const room of map.rooms) {
    for (let x = room.x + 1; x < room.x + room.width - 1; x++) {
      if (floorAt(map, x, room.y - 1)) continue;
      const d = field[room.y]![x]!;
      if (d > far || (d === far && roll(level, 2))) {
        far = d;
        map.stairs = { x, y: room.y };
      }
    }
  }
}

function available(level: Layout, p: Point): boolean {
  return !same(level.player, p) && !same(level.map.stairs, p) &&
    !level.loot.some(item => same(item, p)) && !level.enemies.some(e => same(e, p));
}

function spot(level: Layout, room: Room, min = 0, max = Infinity): Point {
  const cells: Point[] = [];
  for (let y = room.y; y < room.y + room.height; y++) {
    for (let x = room.x; x < room.x + room.width; x++) {
      const p = { x, y }, d = distance(p, level.player);
      if (d >= min && d <= max && floorAt(level.map, x, y) && available(level, p)) cells.push(p);
    }
  }
  if (!cells.length) throw new Error('配置できる床がありません');
  return pick(level, cells);
}

const ENEMY_STATS: Record<EnemyKind, [number, number, number, number]> = {
  // HP, attack, defense, experience at depth 1
  slime: [11, 7, 0, 6],
  wisp: [12, 7, 0, 8],
  crab: [18, 9, 3, 11],
  fox: [15, 8, 1, 9],
  boss: [168, 21, 5, 50],
};

function spawn(level: Layout, kind: EnemyKind, cell: Point): void {
  const [base, attack, defense, xp] = ENEMY_STATS[kind];
  const depth = kind === 'boss' ? 0 : level.floor - 1;
  const hp = base + 5 * depth;
  level.enemies.push({
    ...at(cell), id: level.nextId++, kind, hp, maxHp: hp,
    attack: attack + 2 * depth, defense: defense + depth, xp: xp + 3 * depth,
    facing: { x: 0, y: 1 }, cooldown: 0, stunned: 0, warning: [], target: null, alert: 0,
  });
}

function placeItem(level: Layout, item: Item, p: Point): void {
  level.loot.push({ ...p, id: level.nextId++, kind: 'item', item });
}

function placeGear(level: Layout, slot: Slot, index: number, p: Point): void {
  level.loot.push({ ...p, id: level.nextId++, kind: 'gear', slot, index });
}

function populate(level: Layout, start: number, seed: number): void {
  const { floor, map } = level;
  const entry = map.rooms[start]!;
  const rooms = shuffle(level, map.rooms.filter(r => r !== entry));
  spawn(level, floor <= 2 ? 'slime' : 'fox', spot(level, entry, 3, 3));
  placeItem(level, 'potion', spot(level, entry, 2, 2));
  const tier = floor > 2 ? 2 : 1;
  const order = shuffle({ rng: (seed ^ (tier * 7919)) >>> 0 }, [...SLOTS]);
  const offset = floor % 2 === 1 ? 0 : 2;
  placeGear(level, order[offset]!, tier, pick(level, DIRECTIONS.map(d => along(level.player, d))));
  if (offset === 0) placeGear(level, order[1]!, tier, spot(level, rooms[0]!));
  else placeGear(level, order[roll(level, 2)]!, tier, spot(level, rooms[0]!));

  const pool: EnemyKind[] = ['slime', 'wisp', 'crab', 'fox'];
  rooms.forEach((room, i) => {
    const kind = i === 0 ? 'wisp' : pick(level, pool.slice(0, floor === 1 ? 3 : 4));
    spawn(level, kind, spot(level, room));
    if (i < floor - 1) spawn(level, pick(level, pool), spot(level, room));
    if (i % 2 === 0 || roll(level, 3) === 0) {
      const item = i === 0 ? 'seal' : i === 2 ? 'dew' : pick<Item>(level, ['potion', 'dew', 'seal']);
      placeItem(level, item, spot(level, room));
    }
  });
}

function sanctuary(level: Layout): void {
  const { map } = level;
  const hall = { x: 2, y: 2, width: 13, height: 11 };
  map.rooms.push(hall);
  carve(map, hall);
  map.stairs = { x: 8, y: 2 };
  level.player = { x: 8, y: 11 };
  const dx = 2 + roll(level, 2);
  for (const x of [8 - dx, 8 + dx]) {
    for (const y of [5, 9]) map.tiles[y]![x] = 0;
  }
  spawn(level, 'boss', { x: 8, y: 4 });
  placeItem(level, 'potion', spot(level, hall, 2, 4));
  placeItem(level, 'dew', spot(level, hall, 2, 4));
}

/** Independent per-floor seeds keep map layout stable even if combat choices change. */
export function generateFloor(seed: number, floor: number): Spawn {
  if (!Number.isInteger(floor) || floor < 1 || floor > LAST_FLOOR) throw new RangeError('階層が範囲外です');
  const count = floor <= 2 ? 6 : 9;
  const level: Layout = {
    floor, rng: (seed ^ Math.imul(floor, 0x9e3779b9)) >>> 0,
    map: floor === LAST_FLOOR ? blank(17, 15) : blank(31, 1 + (count / 3) * 10),
    player: { x: 0, y: 0 }, enemies: [], loot: [], nextId: floor * 1000,
  };
  if (floor === LAST_FLOOR) sanctuary(level);
  else {
    const start = roll(level, count);
    roomsAndCorridors(level, start, count);
    populate(level, start, seed);
  }
  const { map, player, enemies, loot, nextId } = level;
  return { map, player, enemies, loot, nextId };
}
