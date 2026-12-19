import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, step, saveGame, loadGame, LAST_FLOOR, MAX_CHARGE } from '../src/game/index.ts';
import { chooseAction } from './game-bot.mjs';

function verifyState(state) {
  const { map, player: p, enemies, loot } = state;
  const key = q => q.y * map.width + q.x;
  assert.equal(new Set([p, ...enemies].map(key)).size, enemies.length + 1);
  assert.equal(new Set([p, ...loot].map(key)).size, loot.length + 1);
  for (const q of [p, ...enemies, ...loot]) assert.equal(map.tiles[q.y][q.x], 1);
  assert.ok(map.seen[p.y][p.x] && map.visible[p.y][p.x]);
  assert.ok(p.hp >= 0 && p.hp <= p.maxHp);
  assert.ok(p.xp >= 0 && p.xp < p.nextXp);
  assert.ok(p.charge >= 0 && p.charge <= MAX_CHARGE);
  assert.ok(p.trail.length <= 4);
  assert.ok(state.log.length <= 48);
  for (const slot of ['weapon', 'shield', 'outfit']) {
    assert.ok(p.gear[slot] === -1 || p.owned[slot].includes(p.gear[slot]));
  }
}

function testAdventure(seed, reloadEveryTurn = false) {
  let s = newGame(seed);
  const floors = new Set(), events = new Set();
  let steps = 0, previousSeen = 0;
  while (s.phase === 'playing' && steps++ < 600) {
    floors.add(s.floor);
    const action = chooseAction(s);
    const result = step(s, action);
    assert.equal(result.reason, undefined, 'seed ' + seed + ' at turn ' + s.turn + ' rejected ' + JSON.stringify(action));
    assert.equal(result.state.turn, s.turn + Number(result.spent));
    for (const event of result.events) events.add(event.type);
    const after = result.state;
    if (s.floor !== after.floor) {
      assert.equal(after.floor, s.floor + 1);
      assert.deepEqual(after.player.gear, s.player.gear);
      assert.deepEqual(after.player.owned, s.player.owned);
      assert.deepEqual(after.player.items, s.player.items);
      assert.deepEqual(after.player.trail, []);
      previousSeen = 0;
    }
    verifyState(after);
    if (reloadEveryTurn || ['stairs', 'equip'].includes(action.type) || after.phase !== 'playing') {
      const data = saveGame(after);
      const loaded = loadGame(data);
      assert.deepEqual(loaded, after, 'save round trip failed at turn ' + after.turn + ', seed ' + seed);
      if (after.phase === 'playing') {
        const next = chooseAction(after);
        assert.deepEqual(step(loaded, next), step(after, next));
      }
      s = loaded;
    } else s = after;
    if (reloadEveryTurn) {
      const seen = s.map.seen.flat().filter(Boolean).length;
      assert.ok(seen >= previousSeen);
      previousSeen = seen;
    }
  }
  assert.equal(s.phase, 'won', 'seed ' + seed + ' failed after ' + s.turn + ' turns');
  assert.equal(s.floor, LAST_FLOOR);
  assert.deepEqual([...floors], [1, 2, 3, 4, 5]);
  assert.ok(s.kills > 0 && s.player.level > 1 && s.player.hp > 0);
  assert.equal(s.enemies.some(e => e.kind === 'boss'), false);
  assert.equal(chooseAction(s), null);
  assert.equal(step(s, { type: 'wait' }).state, s);
  for (const type of ['move', 'pickup', 'equip', 'attack', 'damage', 'death', 'skill', 'stairs', 'level', 'win']) {
    assert.ok(events.has(type), 'seed ' + seed + ' missing event ' + type);
  }
  return s;
}

test('complete run survives a save/reload after every action without changing later rolls', () => {
  const resumed = testAdventure(3, true);
  assert.deepEqual(resumed, testAdventure(3));
});

test('full runs win across multiple seeds with no debug state modifications', () => {
  for (const seed of [0, 1, 25, 93, 138, 246, 654321, 0x7fffffff, 0xffffffff]) {
    testAdventure(seed);
  }
});

test('loss is terminal, remains terminal after loading, and retry starts a clean run', () => {
  const first = newGame(73);
  let s = first;
  let count = 0;
  const recorded = [];
  while (s.phase === 'playing' && count++ < 100) {
    const out = step(s, { type: 'wait' });
    recorded.push(...out.events);
    s = out.state;
  }
  assert.equal(s.phase, 'lost');
  assert.equal(s.player.hp, 0);
  assert.equal(recorded.filter(e => e.type === 'lose').length, 1);
  assert.equal(recorded.at(-1).type, 'lose');
  const saved = loadGame(saveGame(s));
  assert.deepEqual(saved, s);
  assert.equal(chooseAction(s), null);
  for (const action of [{ type: 'wait' }, { type: 'skill' }, { type: 'use', item: 'potion' }]) {
    const out = step(saved, action);
    assert.equal(out.state, saved);
    assert.equal(out.spent, false);
    assert.deepEqual(out.events, []);
  }
  const retry = newGame(73);
  assert.deepEqual(retry, first);
  assert.equal(retry.turn, 0);
  assert.equal(retry.kills, 0);
  assert.equal(retry.player.hp, retry.player.maxHp);
  assert.deepEqual(retry.player.gear, { weapon: 0, shield: 0, outfit: 0 });
  assert.notDeepEqual(newGame(74).map.tiles, retry.map.tiles);
});

test('malformed saves are rejected without exceptions or reusing the last save', () => {
  const original = newGame(55), data = saveGame(original);
  for (const raw of [null, 8, {}, '', '{', 'null', '[]', data.slice(0, -1), data + ' '.repeat(512_000)]) {
    assert.equal(loadGame(raw), null);
  }
  for (const corrupt of [
    s => { s.version = 2; },
    s => { s.seed++; },
    s => { s.rng = -1; },
    s => { s.floor = 0; },
    s => { s.turn = NaN; },
    s => { s.phase = 'won'; },
    s => { s.phase = 'lost'; },
    s => { s.log = ['<b>unsafe</b>']; },
    s => { s.map.stairs.x++; },
    s => { s.map.tiles[0][0] = 1; },
    s => { s.map.rooms.pop(); },
    s => { s.map.seen.length = 0; },
    s => { s.map.visible[0][0] = 'yes'; },
    s => { s.player.hp = 0; },
    s => { s.player.hp++; },
    s => { s.player.x = 0; },
    s => { s.player.facing = { x: 0, y: 0 }; },
    s => { s.player.trail = [s.map.stairs]; },
    s => { s.player.charge = 7; },
    s => { s.player.items.potion = -1; },
    s => { s.player.owned.weapon.push(0); },
    s => { s.player.gear.shield = 1; },
    s => { s.player.gear.outfit = '0'; },
    s => { s.player.xp = s.player.nextXp; },
    s => { s.enemies[0].hp = 0; },
    s => { s.enemies[0].kind = 'invisible'; },
    s => { s.enemies[0].kind = ['slime']; },
    s => { s.enemies[0].kind = 'boss'; },
    s => { s.enemies[1].id = s.enemies[0].id; },
    s => { s.enemies[0].warning = [{ x: 0, y: 0 }]; },
    s => { s.enemies[0].warning = [s.map.stairs, s.map.stairs]; },
    s => { s.loot[0].item = 'unknown'; },
    s => { s.loot[1].index = 9; },
    s => { s.loot[0].id = s.enemies[0].id; },
    s => { s.loot[0].x = s.player.x; s.loot[0].y = s.player.y; },
    s => { s.enemies[0].x = s.player.x; s.enemies[0].y = s.player.y; },
  ]) {
    const altered = structuredClone(original);
    corrupt(altered);
    assert.equal(loadGame(JSON.stringify(altered)), null, String(corrupt));
  }
  assert.deepEqual(loadGame(data), original);
});
