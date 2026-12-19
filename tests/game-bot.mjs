/**
 * Deterministic integration driver. Uses the public state (including unseen cells)
 * to test whole runs. It never mutates a game, creates loot or calls debug hooks.
 * Standalone so a browser test can run it against the last persisted snapshot.
 * @param {import('../src/game/index.ts').GameState} state
 * @returns {import('../src/game/index.ts').Action | null}
 */
export function chooseAction(state) {
  if (state.phase !== 'playing') return null;
  const { player: p, map, enemies, loot } = state;
  for (const slot of ['weapon', 'shield', 'outfit']) {
    const index = Math.max(...p.owned[slot]);
    if (p.gear[slot] !== index) return { type: 'equip', slot, index };
  }
  const distance = q => Math.max(Math.abs(q.x - p.x), Math.abs(q.y - p.y));
  const walkable = (a, b) => !!map.tiles[b.y]?.[b.x] &&
    (b.x === a.x || b.y === a.y || (map.tiles[b.y][a.x] && map.tiles[a.y][b.x]));
  const reachable = q => {
    if (distance(q) === 1) return walkable(p, q);
    if (p.gear.weapon !== 1 || distance(q) !== 2) return false;
    const middle = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
    return walkable(p, middle) && walkable(middle, q);
  };
  const boss = enemies.find(e => e.kind === 'boss');
  const close = enemies.filter(e => distance(e) === 1 && walkable(p, e));
  const danger = close.some(e => !e.stunned) || enemies.some(e => e.warning.some(q => !distance(q)));
  const use = item => ({ type: 'use', item });

  if (p.charge === 6 && close.length) return { type: 'skill' };
  if (danger && close.length && p.items.seal > 0 && (boss || close.length > 1 || p.hp < 16)) return use('seal');
  if (p.hp <= p.maxHp / 2 && p.items.potion > 0) return use('potion');
  if (boss && distance(boss) === 1 && p.charge <= 4 && p.items.dew) return use('dew');
  if (enemies.some(reachable)) return { type: 'attack' };
  if (!boss && !distance(map.stairs)) return { type: 'stairs' };

  const targets = loot.filter(l => l.kind === 'gear' && l.index > p.gear[l.slot]);
  if (!targets.length) targets.push(boss ?? map.stairs);
  const encode = q => q.y * map.width + q.x;
  const keys = new Set(targets.map(encode));
  const visited = new Set([encode(p)]);
  const queue = [{ cell: p, action: null }];
  for (let i = 0; i < queue.length; i++) {
    const { cell, action } = queue[i];
    if (keys.has(encode(cell))) return action;
    for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0], [-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const next = { x: cell.x + dx, y: cell.y + dy };
      const key = encode(next);
      if (visited.has(key) || !walkable(cell, next)) continue;
      visited.add(key);
      queue.push({ cell: next, action: action ?? { type: 'move', dx, dy } });
    }
  }
  throw new Error('No route for seed ' + state.seed + ', floor ' + state.floor);
}
