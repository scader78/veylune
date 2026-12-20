import { canSee, canStep, distance, floorAt, updateVision } from './board.ts';
import { CONSUMABLES, ENEMIES, LAST_FLOOR, LOG_LIMIT, MAX_CHARGE, SLOTS, TRAIL_LENGTH, maxHealth, xpThreshold } from './data.ts';
import { generateFloor } from './dungeon.ts';
import type { GameState, Point } from './types.ts';

export function saveGame(state: GameState): string {
  return JSON.stringify(state);
}

const integer = (n: number, min = 0, max = 0xffffffff) => Number.isInteger(n) && n >= min && n <= max;
const facing = (q: Point) => integer(q.x, -1, 1) && integer(q.y, -1, 1) && !!(q.x || q.y);
const unique = (ids: number[]) => ids.length === new Set(ids).size;

function valid(state: GameState): boolean {
  const { player: p, map, enemies, loot, floor, phase } = state;
  if (state.version !== 1 || !integer(state.seed) || !integer(state.rng) || !integer(floor, 1, LAST_FLOOR) ||
    !integer(state.kills) || !integer(state.turn) || !integer(state.nextId, floor * 1000, (floor + 1) * 1000 - 1) ||
    !['playing', 'won', 'lost'].includes(phase)) return false;
  if (!Array.isArray(state.log) || state.log.length > LOG_LIMIT ||
    !state.log.every(line => typeof line === 'string' && line.length <= 256 && !/[<>]/.test(line))) return false;

  // Terrain never changes. Require the exact geometry, spawn layout and stairs for the seed.
  const expected = generateFloor(state.seed, floor).map;
  const flags = (cells: boolean[][]) => Array.isArray(cells) && cells.length === expected.height &&
    cells.every(row => Array.isArray(row) && row.length === expected.width && row.every(cell => typeof cell === 'boolean'));
  if (map.width !== expected.width || map.height !== expected.height ||
    JSON.stringify(map.tiles) !== JSON.stringify(expected.tiles) ||
    JSON.stringify(map.rooms) !== JSON.stringify(expected.rooms) ||
    JSON.stringify(map.stairs) !== JSON.stringify(expected.stairs) || !flags(map.seen) || !flags(map.visible)) return false;

  const onFloor = (cell: Point) => integer(cell.x) && integer(cell.y) && floorAt(map, cell.x, cell.y);
  if (!onFloor(p) || !facing(p.facing) || !integer(p.level, 1, 100) ||
    p.maxHp !== maxHealth(p.level) || !integer(p.hp, 0, p.maxHp) || (phase === 'lost') !== (p.hp === 0) ||
    p.nextXp !== xpThreshold(p.level) || !integer(p.xp, 0, p.nextXp - 1) ||
    !integer(p.charge, 0, MAX_CHARGE)) return false;
  if (!Array.isArray(p.trail) || p.trail.length > TRAIL_LENGTH ||
    !p.trail.every((cell, i) => onFloor(cell) && canStep(map, cell, p.trail[i + 1] ?? p))) return false;
  if (!CONSUMABLES.every(item => integer(p.items[item], 0, 999))) return false;
  for (const slot of SLOTS) {
    const owned = p.owned[slot];
    if (!Array.isArray(owned) || owned.length > 3 || !owned.includes(0) || !unique(owned) ||
      !owned.every(n => integer(n, 0, 2)) || (p.gear[slot] !== -1 && !owned.includes(p.gear[slot]))) return false;
  }

  if (!Array.isArray(enemies) || enemies.length > 32 || !Array.isArray(loot) || loot.length > 100) return false;
  const ids = [...enemies, ...loot].map(entry => entry.id);
  if (!unique(ids) || !ids.every(id => integer(id, floor * 1000, state.nextId - 1))) return false;
  const key = (q: Point) => q.y * map.width + q.x;
  if (!unique([p, ...enemies].map(key)) || !unique([p, ...loot].map(key))) return false;
  for (const e of enemies) {
    if (!onFloor(e) || typeof e.kind !== 'string' || !Object.hasOwn(ENEMIES, e.kind) || !facing(e.facing) ||
      !integer(e.maxHp, 1, 1000) || !integer(e.hp, 1, e.maxHp) || !integer(e.attack, 1, 100) ||
      !integer(e.defense, 0, 100) || !integer(e.xp, 0, 100) || !integer(e.cooldown, 0, 10) ||
      !integer(e.stunned, 0, 10) || !integer(e.alert, 0, 10) || (e.target !== null && !onFloor(e.target)) ||
      !Array.isArray(e.warning) || e.warning.length > 9 || !unique(e.warning.map(key)) ||
      !e.warning.every(cell => onFloor(cell) && distance(e, cell) <= 7 && canSee(map, e, cell))) return false;
  }
  const bosses = enemies.filter(e => e.kind === 'boss').length;
  if (bosses !== (floor === LAST_FLOOR && phase !== 'won' ? 1 : 0) ||
    (phase === 'won' && floor !== LAST_FLOOR)) return false;
  return loot.every(l => onFloor(l) && (
    l.kind === 'gear' ? SLOTS.includes(l.slot) && integer(l.index, 0, 2) :
      l.kind === 'item' && CONSUMABLES.includes(l.item)
  ));
}

/** Invalid, truncated and mismatched-version data must never break the title screen. */
export function loadGame(json: string): GameState | null {
  try {
    if (typeof json !== 'string' || json.length > 512_000) return null;
    const state = JSON.parse(json) as GameState;
    if (!valid(state)) return null;
    updateVision(state);
    return state;
  } catch {
    return null;
  }
}
