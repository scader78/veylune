import { DIRECTIONS, along, at, canSee, canStep, direction, distance, distanceField, floorAt, same } from './board.ts';
import { hitPlayer, note } from './combat.ts';
import type { Turn } from './combat.ts';
import { ENEMIES } from './data.ts';
import { pick, roll } from './random.ts';
import type { Enemy, GameState, Point } from './types.ts';

function neighbors(state: GameState, e: Enemy): Point[] {
  return DIRECTIONS.map(d => along(e, d)).filter(p =>
    canStep(state.map, e, p) && !same(p, state.player) && !state.enemies.some(other => same(p, other)));
}

function move(turn: Turn, e: Enemy, cell: Point): void {
  const from = at(e);
  e.facing = direction(e, cell);
  Object.assign(e, cell);
  const visible = turn.state.map.visible;
  if (visible[e.y]?.[e.x] || visible[from.y]?.[from.x]) {
    turn.events.push({ type: 'move', actor: e.id, ...cell, from });
  }
}

function patrol(turn: Turn, e: Enemy): void {
  const state = turn.state;
  if (roll(state, 3) !== 0) return;
  const cells = neighbors(state, e);
  if (!cells.length) return;
  const ahead = cells.find(q => same(q, along(e, e.facing)));
  move(turn, e, ahead && roll(state, 4) !== 0 ? ahead : pick(state, cells));
}

function telegraph(turn: Turn, e: Enemy, cells: Point[]): void {
  const { player: p, map } = turn.state;
  e.warning = cells.filter(q => floorAt(map, q.x, q.y) && canSee(map, e, q));
  e.facing = direction(e, p);
  turn.events.push({ type: 'warning', actor: e.id, ...at(e), path: e.warning.map(at) });
  note(turn.state, ENEMIES[e.kind].name + 'が力を溜めている。予兆を避けよう。');
}

function special(turn: Turn, e: Enemy, d: number): boolean {
  if (e.cooldown > 0) return false;
  const p = turn.state.player;
  if (e.kind === 'wisp' && d >= 2 && d <= 4) {
    telegraph(turn, e, [at(p)]);
  } else if (e.kind === 'crab' && d === 1) {
    telegraph(turn, e, DIRECTIONS.map(delta => along(e, delta)));
  } else if (e.kind === 'boss' && d <= 5) {
    // A close-range shockwave or a cross focused on the player's previous position.
    const pattern = d === 1 ? DIRECTIONS.map(delta => along(e, delta)) :
      [at(p), ...DIRECTIONS.slice(0, 4).map(delta => along(p, delta))];
    if (e.hp <= e.maxHp / 2 && d > 1) {
      pattern.push(...DIRECTIONS.slice(0, 4).map(delta => along(p, delta, 2)));
    }
    telegraph(turn, e, pattern);
  } else return false;
  return true;
}

function resolveSpecial(turn: Turn, e: Enemy, guarding: boolean): void {
  const { player: p, map } = turn.state;
  const hit = e.warning.some(cell => same(cell, p));
  const destination = hit ? p : e.warning[0]!;
  if (hit || map.visible[e.y]?.[e.x]) {
    turn.events.push({ type: 'attack', actor: e.id, from: at(e), ...at(destination),
      path: e.warning.map(at), ...(hit ? { target: 0 } : {}) });
  }
  e.cooldown = e.kind === 'boss' && e.hp <= e.maxHp / 2 ? 2 : 3;
  e.warning = [];
  if (hit) hitPlayer(turn, e, guarding, true);
  else if (map.visible[e.y]?.[e.x]) note(turn.state, ENEMIES[e.kind].name + 'の大技をかわした。');
}

/** Stable spawn order. The shared distance field is built only once per player turn. */
export function enemyPhase(turn: Turn, guarding: boolean): void {
  const { state, events } = turn;
  const { player: p, map } = state;
  let field: number[][] | undefined;
  for (const e of state.enemies.slice()) {
    if (state.phase !== 'playing') return;
    if (e.stunned > 0) { e.stunned--; continue; }
    if (e.warning.length) { resolveSpecial(turn, e, guarding); continue; }
    if (e.cooldown > 0) e.cooldown--;
    const d = distance(e, p);
    const sight = (d <= 5 || e.kind === 'boss') && canSee(map, e, p);
    if (sight || e.kind === 'boss') {
      e.target = at(p);
      e.alert = 5;
    } else if (e.alert > 0 && e.target && !same(e, e.target)) {
      e.alert--;
    } else {
      e.target = null;
      e.alert = 0;
      patrol(turn, e);
      continue;
    }

    if (sight && special(turn, e, d)) continue;
    if (canStep(map, e, p)) {
      e.facing = direction(e, p);
      events.push({ type: 'attack', actor: e.id, target: 0, from: at(e), ...at(p) });
      hitPlayer(turn, e, guarding);
      continue;
    }
    const dash = e.kind === 'fox' && sight && d >= 3 && e.cooldown === 0;
    const steps = dash ? 2 : 1;
    if (dash) e.cooldown = 3;
    for (let i = 0; i < steps; i++) {
      const cells = neighbors(state, e);
      if (!cells.length) break;
      const goal = e.target!;
      if (sight || e.kind === 'boss') field ??= distanceField(map, p);
      const score = (q: Point) => {
        const path = (sight || e.kind === 'boss') ? field![q.y]![q.x]! : distance(q, goal);
        // Prefer a straight approach over zig-zagging along equal-cost diagonals.
        return path * 100 + Math.abs(goal.x - q.x) + Math.abs(goal.y - q.y);
      };
      const next = cells.reduce((a, b) => score(b) < score(a) ? b : a);
      if (score(next) >= score(e)) break;
      move(turn, e, next);
      if (canStep(map, e, p)) break;
    }
  }
}
