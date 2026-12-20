import { DIRECTIONS, along, at, canStep, direction, distance, same } from './board.ts';
import { ENEMIES, LOG_LIMIT, MAX_CHARGE, maxHealth, stats, xpThreshold } from './data.ts';
import { pick, roll } from './random.ts';
import type { Dungeon, Enemy, GameEvent, GameState, Item, Player, Point } from './types.ts';

export type Turn = { state: GameState; events: GameEvent[] };

export function note(state: GameState, text: string): void {
  state.log.push(text);
  if (state.log.length > LOG_LIMIT) state.log.shift();
}

export function heal({ state, events }: Turn, amount: number): number {
  const p = state.player;
  const hp = Math.min(p.maxHp - p.hp, amount);
  p.hp += hp;
  if (hp > 0) events.push({ type: 'heal', actor: 0, amount: hp, ...at(p) });
  return hp;
}

export function charge(state: GameState, count: number): void {
  const p = state.player;
  const before = p.charge;
  p.charge = Math.min(MAX_CHARGE, p.charge + count);
  if (before < MAX_CHARGE && p.charge === MAX_CHARGE) note(state, '月が満ちた。月縫いを放てる。');
}

function reward(turn: Turn, enemy: Enemy): void {
  const { state, events } = turn;
  const p = state.player;
  state.enemies.splice(state.enemies.indexOf(enemy), 1);
  state.kills++;
  events.push({ type: 'death', actor: enemy.id, ...at(enemy) });
  note(state, ENEMIES[enemy.kind].name + 'を倒した。経験値 +' + enemy.xp);
  p.xp += enemy.xp;
  if (p.gear.outfit === 1) heal(turn, 2);
  while (p.xp >= p.nextXp) {
    p.xp -= p.nextXp;
    p.level++;
    p.nextXp = xpThreshold(p.level);
    p.maxHp = maxHealth(p.level);
    heal(turn, 10);
    events.push({ type: 'level', actor: 0, amount: p.level, ...at(p) });
    note(state, '澪はレベル' + p.level + 'に上がった。');
  }
  if (enemy.kind === 'boss') {
    state.phase = 'won';
    events.push({ type: 'win', actor: 0, ...at(p) });
    note(state, '月の欠片が澪の掌に戻った。水鏡に夜明けが映る。');
  } else if (roll(state, 100) < 23 && !same(enemy, state.map.stairs) && !state.loot.some(l => same(l, enemy))) {
    const item = pick<Item>(state, ['potion', 'potion', 'dew', 'seal']);
    state.loot.push({ ...at(enemy), kind: 'item', id: state.nextId++, item });
  }
}

function hurtEnemy(turn: Turn, enemy: Enemy, amount: number, critical = false): void {
  const { state, events } = turn;
  const damage = Math.min(enemy.hp, Math.max(1, amount));
  enemy.hp -= damage;
  events.push({ type: 'damage', actor: enemy.id, amount: damage, critical, ...at(enemy) });
  note(state, (critical ? '会心！ ' : '') + ENEMIES[enemy.kind].name + 'に' + damage + 'ダメージ。');
  if (enemy.kind === 'boss' && enemy.hp > 0 && enemy.hp <= enemy.maxHp / 2 && enemy.hp + damage > enemy.maxHp / 2) {
    note(state, '月蝕の主の角が燃え、十字の予兆が広がる。');
  }
  if (!enemy.hp) reward(turn, enemy);
}

export function stun(turn: Turn, enemy: Enemy, turns: number): void {
  enemy.stunned = Math.max(enemy.stunned, turns);
  enemy.warning = [];
  turn.events.push({ type: 'stun', actor: enemy.id, amount: turns, ...at(enemy) });
}

export function hitPlayer(turn: Turn, enemy: Enemy, guarding: boolean, special = false): void {
  const { state, events } = turn;
  const p = state.player;
  const name = ENEMIES[enemy.kind].name;
  const enraged = enemy.kind === 'boss' && enemy.hp <= enemy.maxHp / 2;
  const bonus = enemy.kind === 'boss' ? 11 : state.floor >= 3 ? 7 : 4;
  const power = enemy.attack + (enraged ? 3 : 0) + (special ? bonus : 0) + roll(state, 3) - 1;
  let damage = Math.max(1, power - stats(p).defense);
  if (guarding) damage = Math.ceil(damage / 2);
  if (special && p.gear.shield === 2) damage = Math.ceil(damage / 2);
  damage = Math.min(p.hp, damage);
  const blocked = guarding || (special && p.gear.shield === 2);
  p.hp -= damage;
  events.push({ type: 'damage', actor: 0, amount: damage, blocked, ...at(p) });
  note(state, (blocked ? '防御。' : '') + name + 'から' + damage + 'ダメージ。');
  if (!p.hp) {
    state.phase = 'lost';
    events.push({ type: 'lose', actor: 0, ...at(p) });
    note(state, '澪の灯が、水の底に消えてゆく。');
    return;
  }
  if (guarding && p.gear.shield === 0) charge(state, 1);
  if (p.gear.shield === 1 && canStep(state.map, enemy, p)) hurtEnemy(turn, enemy, 3);
}

/** Auto-target the closest reachable enemy, using facing to break ties. */
function target(state: GameState): Enemy | undefined {
  const { player: p, map } = state;
  const directions = [p.facing, ...DIRECTIONS.filter(d => !same(d, p.facing))];
  const range = stats(p).range;
  for (let n = 1; n <= range; n++) {
    for (const delta of directions) {
      const q = along(p, delta, n);
      if (!canStep(map, along(p, delta, n - 1), q)) continue;
      if (n > 1 && !canStep(map, p, along(p, delta))) continue;
      const enemy = state.enemies.find(e => same(e, q));
      if (enemy) return enemy;
    }
  }
}

export function strike(turn: Turn, selected?: Enemy): boolean {
  const { state, events } = turn;
  const { player: p, map } = state;
  const enemy = selected ?? target(state);
  if (!enemy) return false;
  p.facing = direction(p, enemy);
  const { attack, crit } = stats(p);
  events.push({ type: 'attack', actor: 0, target: enemy.id, from: at(p), ...at(enemy) });
  const critical = roll(state, 100) < crit;
  const power = attack + roll(state, 3) - 1;
  hurtEnemy(turn, enemy, Math.round(power * (critical ? 1.7 : 1)) - enemy.defense, critical);
  if (p.gear.weapon === 1 && distance(p, enemy) === 1) {
    const beyond = along(enemy, p.facing);
    const second = state.enemies.find(e => same(e, beyond));
    if (second && canStep(map, enemy, beyond)) hurtEnemy(turn, second, attack - second.defense);
  }
  if (p.gear.weapon === 2) {
    for (const other of state.enemies.slice()) {
      if (other !== enemy && canStep(map, p, other)) {
        hurtEnemy(turn, other, Math.ceil((attack - other.defense) / 2));
      }
    }
  }
  charge(state, critical && p.gear.weapon === 0 ? 3 : 1);
  return true;
}

/** Reuse the exact hit geometry for the tactical map. Never expose hidden foes. */
export function threadPath(player: Player): Point[] {
  return [at(player), ...player.trail.slice().reverse()];
}

export function inThread(map: Dungeon, path: Point[], tile: Point): boolean {
  return path.some(cell => same(cell, tile) || canStep(map, cell, tile));
}

export function threadTargets(state: GameState): number {
  const path = threadPath(state.player);
  return state.enemies.filter(e => state.map.visible[e.y][e.x] && inThread(state.map, path, e)).length;
}

/** Rewind the four most recent footsteps. Walls also protect enemies from the thread. */
export function weave(turn: Turn): void {
  const { state, events } = turn;
  const p = state.player;
  const path = threadPath(p);
  const origin = at(p);
  const attack = stats(p).attack;
  p.charge = 0;
  p.trail = [];
  const skill: GameEvent = { type: 'skill', actor: 0, path, from: origin, ...origin };
  events.push(skill);
  note(state, '月縫い。踏みしめた道が、銀の糸になる。');
  for (const enemy of state.enemies.slice()) {
    if (!inThread(state.map, path, enemy)) continue;
    hurtEnemy(turn, enemy, attack * 2 + 2);
    if (enemy.hp > 0) stun(turn, enemy, 2);
  }
  // An enemy surviving on the first footprint must never overlap the player.
  const end = path.slice().reverse().find(cell => !state.enemies.some(e => same(e, cell))) ?? origin;
  if (!same(p, end)) p.facing = direction(end, origin);
  Object.assign(p, end);
  Object.assign(skill, end);
  if (p.gear.outfit === 2) heal(turn, 8);
}
