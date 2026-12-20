import { at, canStep, distance, same, updateVision } from './board.ts';
import { charge, heal, note, strike, stun, weave } from './combat.ts';
import type { Turn } from './combat.ts';
import { CONSUMABLES, EQUIPMENT, FLOOR_NAMES, ITEMS, LAST_FLOOR, MAX_CHARGE, SLOTS, TRAIL_LENGTH, maxHealth, xpThreshold } from './data.ts';
import { generateFloor } from './dungeon.ts';
import { enemyPhase } from './enemies.ts';
import type { Action, GameState, Item, Player, StepResult } from './types.ts';

export function newGame(seed = Math.floor(Math.random() * 4294967296)): GameState {
  seed >>>= 0;
  const floor = generateFloor(seed, 1);
  const player: Player = {
    ...floor.player, facing: { x: 0, y: 1 }, hp: maxHealth(1), maxHp: maxHealth(1),
    level: 1, xp: 0, nextXp: xpThreshold(1), gear: { weapon: 0, shield: 0, outfit: 0 },
    owned: { weapon: [0], shield: [0], outfit: [0] }, items: { potion: 2, dew: 1, seal: 1 },
    charge: 3, trail: [],
  };
  const state: GameState = {
    version: 1, seed, rng: seed, floor: 1, turn: 0, kills: 0, phase: 'playing',
    ...floor, player, log: ['水鏡の奥へ。最深部で月の欠片を取り戻そう。', '隣の宝箱まで歩いて、装備を手に入れよう。'],
  };
  updateVision(state);
  return state;
}

function collect({ state, events }: Turn): void {
  const p = state.player;
  const index = state.loot.findIndex(l => same(l, p));
  if (index === -1) return;
  const loot = state.loot.splice(index, 1)[0]!;
  events.push({ type: 'pickup', actor: 0, ...at(p), loot });
  if (loot.kind === 'item') {
    p.items[loot.item]++;
    note(state, ITEMS[loot.item].name + 'を拾った。');
  } else {
    const owned = p.owned[loot.slot];
    const name = EQUIPMENT[loot.slot][loot.index]!.name;
    if (owned.includes(loot.index)) {
      p.items.potion++;
      note(state, name + 'を月雫の薬に換えた。');
    } else {
      owned.push(loot.index);
      owned.sort((a, b) => a - b);
      note(state, name + 'を入手。装備画面で身につけられる。');
    }
  }
}

function useItem(turn: Turn, item: Item): string | undefined {
  const { state, events } = turn;
  const { player: p, map } = state;
  if (!CONSUMABLES.includes(item) || p.items[item] <= 0) return 'その道具は持っていない。';
  if (item === 'potion' && p.hp === p.maxHp) return 'HPはすでに満ちている。';
  if (item === 'dew' && p.charge === MAX_CHARGE) return 'すでに月縫いを放てる。';
  const targets = state.enemies.filter(e => distance(e, p) <= 3 && map.visible[e.y]?.[e.x]);
  if (item === 'seal' && !targets.length) return '周囲3マスに敵がいない。';
  p.items[item]--;
  events.push({ type: 'use', actor: 0, item, ...at(p) });
  if (item === 'potion') {
    const restored = heal(turn, Math.ceil(p.maxHp / 2));
    note(state, ITEMS.potion.name + 'でHPを' + restored + '回復した。');
  } else if (item === 'dew') {
    note(state, '星の露を飲んだ。');
    charge(state, MAX_CHARGE);
  } else {
    for (const e of targets) stun(turn, e, 2);
    note(state, '凪の札が' + targets.length + '体の時を止めた。');
  }
}

function descend(turn: Turn): void {
  const { state, events } = turn;
  const p = state.player;
  state.floor++;
  const next = generateFloor(state.seed, state.floor);
  state.map = next.map;
  state.enemies = next.enemies;
  state.loot = next.loot;
  state.nextId = next.nextId;
  Object.assign(p, next.player);
  p.trail = [];
  p.facing = { x: 0, y: 1 };
  events.push({ type: 'stairs', actor: 0, amount: state.floor, ...at(p) });
  const recovered = heal(turn, Math.ceil(p.maxHp / 3));
  note(state, '地下' + state.floor + '階　' + FLOOR_NAMES[state.floor - 1] +
    (recovered ? '。HPを' + recovered + '回復した。' : '。'));
  if (state.floor === LAST_FLOOR) note(state, '月蝕の主を倒せば、欠片を取り戻せる。');
}

/** Deterministic, synchronous reducer. Animation and input throttling belong to the client. */
export function step(previous: GameState, action: Action): StepResult {
  const reject = (reason: string): StepResult => ({ state: previous, events: [], spent: false, reason });
  if (previous.phase !== 'playing') return reject('冒険は終了した。');
  if (!action || typeof action !== 'object') return reject('その行動は選べない。');
  const state = structuredClone(previous);
  const turn: Turn = { state, events: [] };
  const { events } = turn;
  const { player: p, map } = state;
  switch (action.type) {
    case 'face':
    case 'move': {
      const { dx, dy } = action;
      if (![dx, dy].every(n => Number.isInteger(n) && Math.abs(n) <= 1) || (!dx && !dy)) {
        return reject('方向を選ぼう。');
      }
      p.facing = { x: dx, y: dy };
      if (action.type === 'face') return { state, events, spent: false };
      const dest = { x: p.x + dx, y: p.y + dy };
      if (!canStep(map, p, dest)) return reject('その方向には進めない。');
      const enemy = state.enemies.find(e => same(e, dest));
      if (enemy) strike(turn, enemy);
      else {
        const from = at(p);
        p.trail.push(from);
        if (p.trail.length > TRAIL_LENGTH) p.trail.shift();
        events.push({ type: 'move', actor: 0, ...dest, from });
        Object.assign(p, dest);
        // A single bonus per step, even when several warnings overlap.
        const threatened = (q: typeof from) => state.enemies.some(e => e.warning.some(cell => same(cell, q)));
        const escaped = threatened(from) && !threatened(dest);
        if (escaped && p.charge < MAX_CHARGE - 1) note(state, '予兆を抜けた。月の力がさらに1つ満ちる。');
        charge(state, escaped ? 2 : 1);
        collect(turn);
        if (same(p, map.stairs) && state.floor < LAST_FLOOR) note(state, '階段を見つけた。ここから下へ進める。');
      }
      break;
    }
    case 'attack':
      if (!strike(turn)) return reject('攻撃が届く敵がいない。');
      break;
    case 'wait':
      events.push({ type: 'guard', actor: 0, ...at(p) });
      note(state, '身を守り、機をうかがう。');
      break;
    case 'use': {
      const reason = useItem(turn, action.item);
      if (reason) return reject(reason);
      break;
    }
    case 'equip': {
      const { slot, index } = action;
      if (!SLOTS.includes(slot) || (index !== -1 && !p.owned[slot].includes(index))) {
        return reject('その装備は持っていない。');
      }
      const old = p.gear[slot];
      if (old === index) return reject('装備は変わっていない。');
      p.gear[slot] = index;
      events.push({ type: 'equip', actor: 0, ...at(p) });
      note(state, index === -1 ? EQUIPMENT[slot][old]!.name + 'を外した。' :
        EQUIPMENT[slot][index]!.name + 'を装備した。');
      return { state, events, spent: false };
    }
    case 'skill':
      if (p.charge < MAX_CHARGE) return reject('移動や攻撃で月の力を満たそう。');
      weave(turn);
      collect(turn);
      break;
    case 'stairs':
      if (state.floor >= LAST_FLOOR) return reject('月蝕の主を倒そう。');
      if (!same(p, map.stairs)) return reject('階段の上に立とう。');
      descend(turn);
      break;
    default:
      return reject('その行動は選べない。');
  }
  state.turn++;
  if (action.type === 'move' || action.type === 'skill' || action.type === 'stairs') updateVision(state);
  if (state.phase === 'playing' && action.type !== 'stairs') enemyPhase(turn, action.type === 'wait');
  return { state, events, spent: true };
}
