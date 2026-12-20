import test from 'node:test';
import assert from 'node:assert/strict';
import { LAST_FLOOR, newGame, step } from '../src/game/index.ts';
import { chooseAction } from './game-bot.mjs';

// During ordinary unit tests use a small sample. Increase it when tuning the game.
const runs = Number(process.env.VEYLUNE_BALANCE_RUNS ?? 3);
const policies = [
  { name: 'direct + potion', treasure: 'none', skills: false },
  { name: 'seen gear + potion', treasure: 'seen', skills: false },
  { name: 'seen gear + all tools', treasure: 'seen', skills: true },
  { name: 'all gear + all tools', treasure: 'all', skills: true },
];

// Only the driver's observations are restricted. The actual game always receives
// its unchanged state, including all loot, charge, inventory and enemies.
function decide(s, policy) {
  const loot = policy.treasure === 'all' ? s.loot :
    policy.treasure === 'none' ? [] : s.loot.filter(l => s.map.seen[l.y][l.x]);
  const player = policy.skills ? s.player : {
    ...s.player, charge: 0, items: { potion: s.player.items.potion, seal: 0, dew: 0 },
  };
  return chooseAction({ ...s, loot, player });
}

test('different tactics reach a terminal result and collecting gear makes the boss beatable', t => {
  assert.ok(Number.isSafeInteger(runs) && runs > 0);
  for (const policy of policies) {
    let wins = 0, arrived = 0, damage = 0, totalTurns = 0, minHp = Infinity;
    let shortest = Infinity, longest = 0, shortSeed, longSeed;
    for (let seed = 0; seed < runs; seed++) {
      let s = newGame(seed);
      for (let i = 0; s.phase === 'playing' && i < 600; i++) {
        const out = step(s, decide(s, policy));
        assert.equal(out.reason, undefined, policy.name + ', seed ' + seed + ', turn ' + s.turn);
        if (s.floor === LAST_FLOOR) {
          for (const e of out.events) if (e.type === 'damage' && e.actor === 0) damage += e.amount;
        }
        s = out.state;
        minHp = Math.min(minHp, s.player.hp);
      }
      assert.notEqual(s.phase, 'playing', policy.name + ' stalled on seed ' + seed);
      if (s.floor === LAST_FLOOR) arrived++;
      if (s.phase === 'won') wins++;
      if (s.turn < shortest) { shortest = s.turn; shortSeed = seed; }
      if (s.turn > longest) { longest = s.turn; longSeed = seed; }
      totalTurns += s.turn;
    }
    t.diagnostic(JSON.stringify({
      policy: policy.name, runs, arrived, wins, minHp,
      meanBossDamage: arrived ? +(damage / arrived).toFixed(2) : null,
      meanTurns: +(totalTurns / runs).toFixed(2), shortest, shortSeed, longest, longSeed,
    }));
    if (policy.treasure === 'all') assert.equal(wins, runs, 'the integration driver needs to clear each test seed');
  }
});
