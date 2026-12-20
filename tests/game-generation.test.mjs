import test from 'node:test';
import assert from 'node:assert/strict';
import { LAST_FLOOR, newGame } from '../src/game/index.ts';
import { canSee, canStep, distanceField } from '../src/game/board.ts';
import { generateFloor } from '../src/game/dungeon.ts';

const key = p => p.x + ',' + p.y;
const distance = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

// Independent of the engine's 8-way pathfinder. Reaching every cell by
// cardinal moves proves no path ever depends on squeezing through corners.
function solve(map, start) {
  const queue = [start], visited = new Set([key(start)]);
  for (let i = 0; i < queue.length; i++) {
    const { x, y } = queue[i];
    for (const next of [{ x, y: y - 1 }, { x: x - 1, y }, { x: x + 1, y }, { x, y: y + 1 }]) {
      if (map.tiles[next.y]?.[next.x] !== 1 || visited.has(key(next))) continue;
      queue.push(next);
      visited.add(key(next));
    }
  }
  return visited;
}

test('all walkable cells connect by cardinal moves, including every stair and spawn (128 seeds × 5 floors)', () => {
  const seeds = [0, 1, 0x80000000, 0xffffffff, ...Array.from({ length: 124 }, (_, i) => Math.imul(i + 2, 982451653) >>> 0)];
  const layouts = new Set();
  const locations = new Set();
  for (const seed of seeds) {
    const gear = new Set();
    for (let floor = 1; floor <= LAST_FLOOR; floor++) {
      const { player, map, loot, enemies, nextId } = generateFloor(seed, floor);
      const context = 'seed ' + seed + ', floor ' + floor;
      const reached = solve(map, player);
      assert.equal(reached.size, map.tiles.flat().filter(t => t === 1).length, context);
      const cells = [player, map.stairs, ...loot, ...enemies];
      for (const cell of cells) assert.ok(reached.has(key(cell)), context);
      assert.equal(new Set(cells.map(key)).size, cells.length, context);
      const ids = [...loot, ...enemies].map(e => e.id);
      assert.equal(new Set(ids).size, ids.length, context);
      assert.ok(ids.every(id => id > 0 && id < nextId), context);
      assert.equal(map.tiles.length, map.height);
      assert.ok(map.tiles.every((row, y) => row.length === map.width && row[0] === 0 && row.at(-1) === 0 &&
        row.every(tile => tile === 0 || (tile === 1 && y > 0 && y + 1 < map.height))), context);
      assert.ok(enemies.every(enemy => distance(enemy, player) >= 3), context);
      if (floor === LAST_FLOOR) {
        assert.deepEqual(enemies.map(enemy => enemy.kind), ['boss']);
        continue;
      }
      assert.equal(map.rooms.length, floor <= 2 ? 6 : 9);
      assert.ok(map.rooms.every(room => reached.has(key(room))), context);
      assert.ok(!map.tiles[map.stairs.y - 1][map.stairs.x], context);
      assert.ok(distanceField(map, player)[map.stairs.y][map.stairs.x] > 8, context);
      assert.ok(loot.some(l => l.kind === 'gear' && distance(l, player) === 1), context);
      assert.ok(loot.some(l => l.kind === 'item' && l.item === 'potion' && distance(l, player) === 2), context);
      assert.ok(enemies.some(e => distance(e, player) === 3), context);
      for (const piece of loot.filter(l => l.kind === 'gear')) gear.add(piece.slot + piece.index);
      if (floor === 1) {
        layouts.add(JSON.stringify(map.tiles));
        locations.add(key(player));
      }
    }
    // All six non-starter pieces can be collected in one run.
    assert.deepEqual([...gear].sort(), ['outfit1', 'outfit2', 'shield1', 'shield2', 'weapon1', 'weapon2']);
  }
  assert.equal(layouts.size, seeds.length);
  assert.ok(locations.size > 10);
});

test('generation and fog of war are reproducible, and the first encounter is visible', () => {
  for (const seed of [0, 7, 512, 12345, 4294967295]) {
    const a = newGame(seed), b = newGame(seed);
    assert.deepEqual(a, b);
    const { map, player } = a;
    assert.deepEqual(map.visible, map.seen);
    assert.ok(map.visible[player.y][player.x]);
    assert.ok(map.seen.flat().includes(false));
    assert.ok(a.loot.some(l => map.visible[l.y][l.x] && l.kind === 'gear'));
    assert.ok(a.enemies.some(e => map.visible[e.y][e.x]));
    const distances = distanceField(map, player);
    const exit = distances[map.stairs.y][map.stairs.x];
    assert.ok(Number.isFinite(exit) && exit > 0);
    assert.ok(map.rooms.every(room => distances[room.y][room.x] < Infinity));
  }
  for (const depth of [0, 1.5, LAST_FLOOR + 1, NaN]) assert.throws(() => generateFloor(0, depth), RangeError);
});

test('movement and line of sight share wall and diagonal corner rules', () => {
  const map = { tiles: [[1, 0, 1], [1, 1, 1], [1, 1, 1]] };
  const p = { x: 0, y: 0 }, q = { x: 1, y: 1 };
  assert.equal(canSee(map, p, { x: 1, y: 0 }), true); // The wall itself is visible.
  assert.equal(canStep(map, p, { x: 1, y: 0 }), false);
  assert.equal(canStep(map, p, { x: 0, y: -1 }), false);
  assert.equal(canStep(map, p, q), false);
  assert.equal(canSee(map, p, q), false);
  assert.equal(canSee(map, q, p), false);
  assert.equal(canSee(map, p, { x: 2, y: 0 }), false);
  map.tiles[0][1] = 1;
  assert.equal(canStep(map, p, q), true);
  assert.equal(canSee(map, q, p), true);
  assert.equal(canSee(map, p, { x: 2, y: 2 }), true);
});
