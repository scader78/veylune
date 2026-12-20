import test from 'node:test';
import assert from 'node:assert/strict';
import { EQUIPMENT, MAX_CHARGE, newGame, saveGame, loadGame, stats, step } from '../src/game/index.ts';
import { along, canStep, same, updateVision } from '../src/game/board.ts';
import { maxHealth, SLOTS } from '../src/game/data.ts';
import { generateFloor } from '../src/game/dungeon.ts';

const move = (dx, dy) => ({ type: 'move', dx, dy });
const use = item => ({ type: 'use', item });
const equip = (slot, index) => ({ type: 'equip', slot, index });
const east = move(1, 0), west = move(-1, 0);
const attack = { type: 'attack' }, skill = { type: 'skill' }, wait = { type: 'wait' };
const effects = (out, type) => out.events.filter(e => e.type === type);
const position = ({ x, y }) => ({ x, y });

function sandbox() {
  const s = newGame(12);
  s.enemies.length = s.loot.length = 0;
  for (const slot of SLOTS) s.player.owned[slot] = [0, 1, 2];
  return s;
}

function spawn(s, dx, dy, props = {}) {
  const at = { x: s.player.x + dx, y: s.player.y + dy };
  assert.equal(s.map.tiles[at.y][at.x], 1, 'test creature needs an open cell');
  const actor = { ...newGame(42).enemies[0], ...at, id: s.nextId++, ...props };
  s.enemies.push(actor);
  return actor;
}

function denied(s, action) {
  const out = step(s, action);
  assert.equal(out.state, s);
  assert.equal(out.spent, false);
  assert.deepEqual(out.events, []);
  assert.ok(out.reason);
}

test('free actions and invalid input do not advance time, roll the RNG or let an enemy attack', () => {
  const s = newGame(0);
  const copy = structuredClone(s);
  for (const action of [
    move(0, 0), move(2, 0), move(0.5, 1), move(-1, NaN), move(-2, Infinity),
    null, undefined, { type: 'stairs' }, { type: 'nope' }, skill, attack, use('potion'), use('invalid'),
    equip('weapon', 1), equip('outfit', 0), equip('shield', -2), equip('weapon', 0.5), equip('invalid', 2),
  ]) denied(s, action);
  const face = step(s, { type: 'face', dx: -1, dy: 1 });
  assert.deepEqual(face.state.player.facing, { x: -1, y: 1 });
  assert.equal(face.spent, false);
  assert.deepEqual(face.state.enemies, s.enemies);
  assert.equal(face.state.turn, s.turn);
  assert.equal(face.state.rng, s.rng);
  assert.deepEqual(s, copy);
  const adjacent = sandbox();
  spawn(adjacent, 1, 0);
  const unarmed = step(adjacent, equip('weapon', -1));
  assert.equal(unarmed.spent, false);
  assert.equal(unarmed.state.player.gear.weapon, -1);
  assert.equal(unarmed.state.player.hp, adjacent.player.hp);
  assert.equal(effects(unarmed, 'equip').length, 1);
  assert.equal(unarmed.state.turn, 0);
  assert.equal(unarmed.state.rng, adjacent.rng);
  assert.deepEqual(unarmed.state.enemies, adjacent.enemies);
});

test('one step consumes exactly one turn, updates the trail, collects loot and preserves previous state', () => {
  const s = newGame(8), p = s.player;
  const item = s.loot.find(l => l.kind === 'gear' && Math.max(Math.abs(l.x - p.x), Math.abs(l.y - p.y)) === 1);
  const copy = structuredClone(s);
  const action = move(item.x - p.x, item.y - p.y);
  const out = step(s, action), after = out.state;
  assert.ok(out.spent);
  assert.equal(after.turn, 1);
  assert.deepEqual(position(after.player), position(item));
  assert.deepEqual(after.player.trail, [position(p)]);
  assert.ok(after.player.owned[item.slot].includes(item.index));
  assert.equal(after.player.gear[item.slot], 0);
  assert.equal(after.loot.some(l => l.id === item.id), false);
  assert.equal(after.player.charge, p.charge + 1);
  assert.deepEqual(effects(out, 'pickup')[0].loot, item);
  assert.equal(effects(out, 'move').filter(e => e.actor === 0).length, 1);
  assert.deepEqual(s, copy);
  assert.deepEqual(out, step(s, action));
});

test('a wall blocks movement, diagonal attacks and movement around closed corners', () => {
  const s = sandbox(), p = s.player;
  s.map.tiles[p.y][p.x + 1] = 0;
  spawn(s, 1, 1);
  denied(s, east);
  denied(s, move(1, 1));
  denied(s, attack);
  const out = step(s, wait);
  assert.equal(out.state.player.hp, p.hp);
  assert.equal(out.state.turn, 1);
});

test('duplicate treasure turns into one potion without duplicating or changing the equipped item', () => {
  const s = sandbox(), p = s.player;
  s.loot.push({ kind: 'gear', slot: 'weapon', index: 1, x: p.x + 1, y: p.y, id: s.nextId++ });
  const out = step(s, east);
  assert.equal(out.state.player.items.potion, p.items.potion + 1);
  assert.deepEqual(out.state.player.owned, p.owned);
  assert.deepEqual(out.state.player.gear, p.gear);
  assert.equal(out.state.loot.length, 0);
  const again = step(step(out.state, west).state, east);
  assert.equal(again.state.player.items.potion, p.items.potion + 1);
  assert.equal(effects(again, 'pickup').length, 0);
});

test('target selection follows facing among equally close enemies, while a bump selects a specific enemy', () => {
  const s = sandbox(), first = spawn(s, 0, -1), second = spawn(s, 1, 0);
  s.player.facing = { x: 1, y: 0 };
  assert.equal(step(s, attack).events[0].target, second.id);
  const out = step(s, move(0, -1));
  assert.equal(out.events[0].target, first.id);
  assert.deepEqual(position(out.state.player), position(s.player));
  assert.equal(out.state.turn, 1);
  assert.equal(out.state.player.trail.length, 0);
});

test('each of the 27 weapon/shield/outfit combinations changes only its own slot and survives play and reload', () => {
  let s = sandbox();
  for (let weapon = 0; weapon < 3; weapon++) for (let shield = 0; shield < 3; shield++) for (let outfit = 0; outfit < 3; outfit++) {
    const combination = { weapon, shield, outfit };
    for (const slot of SLOTS) {
      const before = { ...s.player.gear };
      const next = step(s, equip(slot, combination[slot]));
      assert.equal(next.spent, false);
      assert.deepEqual(next.state.player.gear, { ...before, [slot]: combination[slot] });
      assert.deepEqual(s.player.gear, before);
      s = next.state;
    }
    const pieces = SLOTS.map(slot => EQUIPMENT[slot][combination[slot]]);
    const sum = stat => pieces.reduce((n, entry) => n + entry[stat], 0);
    assert.deepEqual(stats(s.player), {
      attack: 4 + sum('attack'), defense: 1 + sum('defense'), range: weapon === 1 ? 2 : 1, crit: 5 + sum('crit'),
    });
    const after = step(s, east).state;
    assert.equal(after.turn, 1);
    const restored = loadGame(saveGame(after));
    assert.deepEqual(restored, after);
    assert.deepEqual(restored.player.gear, combination);
    spawn(restored, 1, 0, { hp: 1, maxHp: 1 });
    const result = step(restored, attack);
    assert.equal(result.state.kills, 1);
    assert.deepEqual(result.state.player.gear, combination);
  }
  for (const slot of SLOTS) s = step(s, equip(slot, -1)).state;
  assert.deepEqual(stats(s.player), { attack: 4, defense: 1, range: 1, crit: 5 });
  assert.deepEqual(loadGame(saveGame(s)).player.gear, { weapon: -1, outfit: -1, shield: -1 });
  assert.equal(s.turn, 0);
});

test('spear pierces two aligned enemies, reaches the second tile and cannot pass through a wall', () => {
  const s = sandbox();
  s.player.gear.weapon = 1;
  const far = spawn(s, 2, 0);
  assert.equal(step(s, attack).events[0].target, far.id);
  const near = spawn(s, 1, 0);
  const out = step(s, east);
  assert.deepEqual(effects(out, 'damage').filter(e => e.actor).map(e => e.actor), [near.id, far.id]);
  s.enemies.pop();
  s.map.tiles[s.player.y][s.player.x + 1] = 0;
  denied(s, attack);
});

test('greatsword cleaves adjacent targets only, jade outfit heals per kill, leveling updates max HP and stats', () => {
  const s = sandbox();
  s.player.hp = 8;
  s.player.gear.weapon = 2;
  s.player.gear.outfit = 1;
  const before = stats(s.player);
  spawn(s, 1, 0, { hp: 1 });
  spawn(s, -1, 0, { hp: 1 });
  const other = spawn(s, 0, -2);
  const out = step(s, east);
  assert.equal(effects(out, 'death').length, 2);
  assert.equal(effects(out, 'level').length, 1);
  assert.equal(out.state.player.level, 2);
  assert.equal(out.state.player.maxHp, maxHealth(2));
  assert.equal(out.state.player.hp, 8 + 4 + 10);
  assert.equal(out.state.kills, 2);
  assert.equal(stats(out.state.player).attack, before.attack + 2);
  assert.deepEqual(out.state.enemies.map(e => e.id), [other.id]);
  assert.equal(out.state.enemies[0].hp, other.hp);
});

test('different shields charge on guard, retaliate after an adjacent hit, or halve incoming special damage', () => {
  const s = sandbox();
  const attacker = spawn(s, 1, 0, { attack: 19 });
  const guarded = step(s, wait);
  assert.ok(effects(guarded, 'damage')[0].blocked);
  assert.equal(guarded.state.player.charge, s.player.charge + 1);
  s.player.gear.shield = 1;
  attacker.hp = 3;
  const counter = step(s, wait);
  assert.equal(counter.state.kills, 1);
  assert.equal(counter.state.enemies.length, 0);
  attacker.hp = 11;
  attacker.warning = [position(s.player)];
  s.player.gear.shield = 2;
  const defended = effects(step(s, wait), 'damage')[0];
  attacker.warning = [];
  const basic = effects(step(s, wait), 'damage')[0];
  assert.ok(defended.blocked);
  assert.equal(defended.amount, Math.ceil((basic.amount + 2) / 2));
});

test('items respect available targets, restore bounded resources and consume only valid turns', () => {
  const s = sandbox(), p = s.player;
  denied(s, use('potion'));
  denied(s, use('seal'));
  p.hp = 3;
  const healed = step(s, use('potion'));
  assert.equal(healed.state.player.hp, 3 + Math.ceil(p.maxHp / 2));
  assert.equal(healed.state.player.items.potion, p.items.potion - 1);
  assert.equal(healed.state.turn, s.turn + 1);
  const charged = step(s, use('dew'));
  assert.equal(charged.state.player.charge, MAX_CHARGE);
  assert.equal(charged.state.player.items.dew, 0);
  denied(charged.state, use('dew'));
  const creature = spawn(s, 1, 0, { warning: [position(p)] });
  const stilled = step(s, use('seal'));
  assert.equal(stilled.state.enemies[0].stunned, 1);
  assert.equal(effects(stilled, 'stun')[0].actor, creature.id);
  assert.deepEqual(stilled.state.enemies[0].warning, []);
  const safe = step(stilled.state, wait).state;
  assert.equal(safe.enemies[0].stunned, 0);
  assert.equal(safe.player.hp, p.hp);
  assert.ok(step(safe, wait).state.player.hp < p.hp);
});

test('moon thread follows the last four steps, never hits twice on a loop and never overlaps a survivor', () => {
  let s = sandbox();
  const start = position(s.player);
  for (const action of [east, east, west, west, east]) s = step(s, action).state;
  assert.equal(s.player.trail.length, 4);
  assert.equal(s.player.charge, MAX_CHARGE);
  const eastOfStart = { x: start.x + 1, y: start.y };
  assert.deepEqual(s.player.trail[0], eastOfStart);
  s.player.gear.outfit = 2;
  s.player.hp = 15;
  const target = spawn(s, 0, 1, { hp: 100, maxHp: 100 });
  const result = step(s, skill);
  assert.equal(effects(result, 'damage').filter(e => e.actor === target.id).length, 1);
  assert.equal(result.state.player.hp, 23);
  assert.equal(result.state.player.charge, 0);
  assert.equal(result.state.player.trail.length, 0);
  assert.equal(effects(result, 'skill')[0].path.length, 5);
  assert.equal(result.state.enemies[0].stunned, 1);

  s = sandbox();
  s.player.charge = MAX_CHARGE;
  for (const action of [east, east]) s = step(s, action).state;
  const blocker = spawn(s, -2, 0, { hp: 100, maxHp: 100 });
  const jump = step(s, skill);
  assert.ok(!same(jump.state.player, blocker));
  assert.deepEqual(position(jump.state.player), eastOfStart);
  assert.ok(canStep(jump.state.map, jump.state.player, blocker));
  assert.equal(jump.state.turn, s.turn + 1);
});

test('the thread cannot cross a closed corner or charge itself on an empty activation', () => {
  const s = sandbox(), p = s.player;
  p.charge = MAX_CHARGE;
  s.map.tiles[p.y][p.x + 1] = 0;
  const hidden = spawn(s, 1, 1);
  updateVision(s);
  const out = step(s, skill);
  assert.equal(effects(out, 'damage').length, 0);
  assert.equal(out.state.enemies[0].hp, hidden.hp);
  assert.equal(out.state.player.charge, 0);
  denied(out.state, skill);
});

test('patrol and pursuit respect time, fox dash stops adjacent, foes cannot occupy each other', () => {
  const s = sandbox();
  const fox = spawn(s, 3, 0, { kind: 'fox' });
  spawn(s, 3, 1, { kind: 'slime' });
  const out = step(s, wait);
  assert.equal(effects(out, 'move').filter(e => e.actor === fox.id).length, 2);
  assert.deepEqual(position(out.state.enemies[0]), along(s.player, { x: 1, y: 0 }));
  assert.ok(!same(out.state.enemies[0], out.state.enemies[1]));
  assert.equal(out.state.player.hp, s.player.hp);
  assert.ok(out.state.enemies.every(e => e.target && same(e.target, s.player)));
});

test('telegraphed attack resolves next turn, can be dodged or cancelled, and cannot hit after death', () => {
  const s = sandbox();
  const wisp = spawn(s, 3, 0, { kind: 'wisp' });
  const first = step(s, wait);
  assert.equal(effects(first, 'warning')[0].actor, wisp.id);
  assert.ok(first.state.enemies[0].warning.some(q => same(q, s.player)));
  assert.equal(first.state.player.hp, s.player.hp);
  const dodge = step(first.state, west);
  assert.equal(dodge.state.player.hp, s.player.hp);
  assert.equal(dodge.state.player.charge, s.player.charge + 2);
  assert.deepEqual(dodge.state.enemies[0].warning, []);
  const hit = step(first.state, wait);
  assert.ok(hit.state.player.hp < s.player.hp);
  const cancel = step(first.state, use('seal'));
  assert.equal(cancel.state.player.hp, s.player.hp);
  assert.equal(cancel.state.player.charge, s.player.charge);
  assert.equal(cancel.state.enemies[0].warning.length, 0);
  const crab = sandbox();
  spawn(crab, 1, 0, { kind: 'crab', hp: 1 });
  const wave = step(crab, wait);
  assert.equal(wave.state.enemies[0].warning.length, 8);
  const killed = step(wave.state, attack);
  assert.equal(killed.state.player.hp, crab.player.hp);
  assert.equal(killed.state.enemies.length, 0);
});

test('a clean dodge grants just one extra charge, even when several attacks resolve at once', () => {
  const s = sandbox();
  const p = s.player;
  spawn(s, 3, 0, { kind: 'wisp', warning: [position(p)] });
  const second = spawn(s, 2, 1, { kind: 'wisp', warning: [position(p)] });
  const both = step(s, west);
  assert.equal(both.state.player.charge, p.charge + 2);
  assert.equal(both.state.player.hp, p.hp);
  second.warning = [{ x: p.x - 1, y: p.y }];
  const risky = step(s, west);
  assert.equal(risky.state.player.charge, p.charge + 1);
  assert.ok(risky.state.player.hp < p.hp);
  p.charge = MAX_CHARGE - 1;
  assert.equal(step(s, east).state.player.charge, MAX_CHARGE);
});

test('the boss expands its cross, strikes harder and shortens cooldown at half health', () => {
  const s = sandbox(), room = generateFloor(s.seed, 5);
  Object.assign(s, { ...room, floor: 5, player: { ...s.player, x: 8, y: 7 }, loot: [] });
  updateVision(s);
  const boss = s.enemies[0];
  const warn = step(s, wait).state;
  assert.equal(warn.enemies[0].warning.length, 5);
  assert.deepEqual(loadGame(saveGame(warn)), warn);
  const hit = step(warn, use('dew')).state;
  assert.equal(hit.enemies[0].cooldown, 3);
  assert.ok(s.player.hp - hit.player.hp >= 27);
  boss.hp = boss.maxHp / 2;
  const enraged = step(s, wait).state;
  assert.equal(enraged.enemies[0].warning.length, 9);
  assert.deepEqual(loadGame(saveGame(enraged)), enraged);
  const punished = step(enraged, use('dew')).state;
  assert.equal(punished.enemies[0].cooldown, 2);
  assert.equal(punished.player.hp, hit.player.hp - 3);
  const dodge = step(enraged, move(1, 1));
  assert.equal(dodge.state.player.hp, s.player.hp);
  assert.equal(dodge.state.player.charge, s.player.charge + 2);
  const blocked = step(enraged, wait).state;
  assert.equal(s.player.hp - blocked.player.hp, Math.ceil((s.player.hp - punished.player.hp) / 2));
  s.player.y = 5;
  boss.hp++;
  const melee = step(s, attack).state;
  assert.ok(melee.log.some(line => line.includes('角が燃え')));
  assert.equal(melee.enemies[0].warning.length, 8);
  assert.equal(melee.player.hp, s.player.hp);
});

test('stairs spend one turn, preserve gear, restore HP and replace the floor without an immediate enemy turn', () => {
  const s = sandbox();
  s.player.gear = { weapon: 2, shield: 1, outfit: 0 };
  s.player.hp = 5;
  Object.assign(s.player, s.map.stairs);
  const next = generateFloor(s.seed, s.floor + 1);
  const out = step(s, { type: 'stairs' });
  assert.equal(out.state.floor, 2);
  assert.equal(out.state.turn, s.turn + 1);
  assert.deepEqual(out.state.player.gear, s.player.gear);
  assert.deepEqual(out.state.player.trail, []);
  assert.equal(out.state.player.hp, 5 + Math.ceil(s.player.maxHp / 3));
  assert.deepEqual(out.state.enemies, next.enemies);
  assert.deepEqual(out.state.map.tiles, next.map.tiles);
  assert.equal(effects(out, 'stairs')[0].amount, 2);
  assert.deepEqual(loadGame(saveGame(out.state)), out.state);
});
