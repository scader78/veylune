/**
 * A real keyboard and mouse run. The solver can read the map in the save,
 * including unexplored tiles, but never writes to storage or injects game code.
 * Run with node tools/playthrough.mjs, optionally against VEYLUNE_URL on loopback.
 */
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import test from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { isDeepStrictEqual } from 'node:util';
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { EQUIPMENT, LAST_FLOOR, newGame, stats, step } from '../src/game/index.ts';
import { chooseAction } from '../tests/game-bot.mjs';

const project = resolve(import.meta.dirname, '..');
const output = join(project, '.cache', 'playthrough');
const seed = 93;
const keys = [
  ['Numpad7', 'ArrowUp', 'Numpad9'],
  ['ArrowLeft', null, 'ArrowRight'],
  ['Numpad1', 'ArrowDown', 'Numpad3'],
];

async function serve(t) {
  if (process.env.VEYLUNE_URL) {
    const url = new URL(process.env.VEYLUNE_URL);
    assert.ok(['http:', 'https:'].includes(url.protocol) &&
      ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname) && !url.username && !url.password,
    'Supply a local test server URL');
    return url;
  }
  const server = await createServer({
    root: project, envDir: false, cacheDir: join(output, 'vite'), logLevel: 'error',
    server: { host: '127.0.0.1', port: 0, open: false, hmr: false, watch: null },
  });
  t.after(() => server.close());
  await server.listen();
  return new URL('http://127.0.0.1:' + server.httpServer.address().port);
}

async function openBrowser(t, url) {
  // The full Chromium channel can use the installed GPU. The headless shell
  // can fall back to software WebGL even on a machine with a discrete GPU.
  const browser = await chromium.launch({
    headless: true, channel: 'chromium', chromiumSandbox: true, timeout: 25_000,
  });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' });
  t.diagnostic('Chromium ' + browser.version() + ', 1440×900');
  page.setDefaultTimeout(15_000);
  const errors = [];
  await page.route('**/*', route =>
    new URL(route.request().url()).origin === url.origin ? route.continue() : route.abort());
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  page.on('requestfailed', r => errors.push(r.failure()?.errorText + ' ' + r.url()));
  page.on('response', r => { if (r.status() >= 400) errors.push(r.status() + ' ' + r.url()); });
  assert.equal((await page.goto(url.href))?.status(), 200);
  return { page, errors };
}

const actionButton = (page, name) => page.locator(`button[data-act="${name}"]:visible`);
const ready = page => page.locator('#play:not([inert]) #world').waitFor({ state: 'visible' });
const readSave = async page => JSON.parse(await page.evaluate(() => localStorage.getItem('veylune.run.v1')));
const readRecords = page => page.evaluate(() => JSON.parse(localStorage.getItem('veylune.records.v1')));
const capture = (page, name) => page.screenshot({ path: join(output, name + '.png'), scale: 'css' });

// Cross-check the rendered stats and the persisted state after every action.
// The independent Node instance of the reducer is only an oracle for assertions.
async function checkState(page, expected, label) {
  const { persisted, hud } = await page.evaluate(() => ({
    persisted: localStorage.getItem('veylune.run.v1'),
    hud: Object.fromEntries(['floor', 'turn', 'hp', 'xp', 'lv', 'atk', 'def', 'charge', 'potion-count']
      .map(id => [id, document.getElementById(id).textContent])),
  }));
  const saved = JSON.parse(persisted);
  const { player: p, floor, turn } = expected;
  const where = `${label} at B${floor}F, turn ${turn}`;
  assert.ok(isDeepStrictEqual(saved, expected.phase === 'playing' ? expected : null),
    `Save mismatch after ${where}. Browser turn ${saved?.turn}, HP ${saved?.player.hp}.`);
  const attributes = stats(p);
  assert.deepEqual(hud, {
    floor: `B${floor}F`, turn: turn + ' ターン', hp: `${p.hp} / ${p.maxHp}`,
    xp: `${p.xp} / ${p.nextXp}`, lv: 'Lv. ' + p.level, charge: p.charge + '/6',
    atk: String(attributes.attack), def: String(attributes.defense), 'potion-count': String(p.items.potion),
  }, 'HUD mismatch after ' + where);
  return saved ?? expected;
}

async function openEquipment(page) {
  await page.keyboard.press('c');
  await page.locator('#wardrobe:not([inert]) #model').waitFor({ state: 'visible' });
}

async function changeGear(page, { slot, index }, prior, expected, preview = false) {
  await actionButton(page, 'slot:' + slot).click();
  if (index === -1) await actionButton(page, 'remove').click();
  else {
    await actionButton(page, 'choice:' + index).click();
    assert.equal(await actionButton(page, 'choice:' + index).getAttribute('aria-pressed'), 'true');
    assert.ok(isDeepStrictEqual(await readSave(page), prior), 'A preview may not change the current save');
    if (preview) await capture(page, 'equip-preview');
    await actionButton(page, 'wear').click();
  }
  const defaults = { weapon: '素手', shield: '盾なし', outfit: '標準の狩衣' };
  for (const [key, piece] of Object.entries(expected.player.gear)) {
    const name = await actionButton(page, 'slot:' + key).locator('b').textContent();
    assert.equal(name, EQUIPMENT[key][piece]?.name ?? defaults[key], 'Slot ' + key + ' out of sync');
  }
  const { attack, defense, range, crit } = stats(expected.player);
  assert.deepEqual(await page.locator('.ward-stats strong').allTextContents(),
    [String(attack), String(defense), String(range), crit + '%']);
}

// All nine pieces have now been found through play. Unequip everything and
// traverse the 3×3×3 combinations in an order that changes one slot at a time.
async function cycleGear(page, state, t) {
  await openEquipment(page);
  const slots = ['weapon', 'shield', 'outfit'];
  let combinations = [[]];
  for (const _slot of slots) {
    combinations = [0, 1, 2].flatMap(index =>
      (index === 1 ? combinations.slice().reverse() : combinations).map(row => [index, ...row]));
  }
  const checked = new Set();
  let changes = 0;
  for (const row of [[-1, -1, -1], ...combinations]) {
    for (const [i, slot] of slots.entries()) {
      if (state.player.gear[slot] === row[i]) continue;
      const action = { type: 'equip', slot, index: row[i] };
      const expected = step(state, action);
      assert.equal(expected.reason, undefined);
      assert.equal(expected.spent, false);
      await changeGear(page, action, state, expected.state);
      state = await checkState(page, expected.state, 'gear ' + row.join('/'));
      changes++;
    }
    assert.deepEqual(slots.map(slot => state.player.gear[slot]), row);
    if (row[0] !== -1) checked.add(row.join('/'));
  }
  assert.equal(checked.size, 27);
  assert.deepEqual(state.player.gear, { weapon: 2, shield: 2, outfit: 2 });
  await delay(450);
  await capture(page, 'all-upgrades');
  await page.keyboard.press('Escape');
  await ready(page);
  const errors = await page.evaluate(() =>
    ['world', 'model'].map(id => document.getElementById(id).getContext('webgl2').getError()));
  assert.deepEqual(errors, [0, 0]);
  t.diagnostic(`${checked.size} combinations and all slots empty, ${changes} equipment changes on turn ${state.turn}`);
  return state;
}

async function playOne(page, before, action, counts) {
  const { state, events, reason, spent } = step(before, action);
  assert.equal(reason, undefined, `Invalid planned action ${JSON.stringify(action)} on turn ${before.turn}`);
  switch (action.type) {
    case 'move':
      await page.keyboard.press(keys[action.dy + 1][action.dx + 1]);
      break;
    case 'equip':
      await openEquipment(page);
      await changeGear(page, action, before, state, !counts.equip);
      await page.keyboard.press('Escape');
      await ready(page);
      break;
    case 'use':
      await page.keyboard.press('i');
      await actionButton(page, 'use:' + action.item).click();
      await ready(page);
      break;
    case 'stairs':
      await actionButton(page, 'stairs').click();
      assert.deepEqual(state.player.gear, before.player.gear);
      break;
    case 'attack': await page.keyboard.press('z'); break;
    case 'skill': await page.keyboard.press('e'); break;
    case 'wait': await page.keyboard.press('x'); break;
    default: assert.fail('Unhandled action ' + action.type);
  }
  const actual = await checkState(page, state, JSON.stringify(action));
  if (action.type === 'attack' && !counts.attack) {
    await delay(125);
    await capture(page, 'strike');
  }
  if (action.type === 'skill' && !counts.skill) {
    await delay(195);
    await capture(page, 'moon-thread');
  }
  for (const event of events) counts[event.type] = (counts[event.type] || 0) + 1;
  // Pace real input past the movement / strike / cast animation locks. No clock mocking.
  const impact = events.some(e => e.actor === 0 && ['attack', 'damage'].includes(e.type));
  if (spent) await delay(action.type === 'skill' ? 590 : action.type === 'stairs' ? 350 : impact ? 240 : 110);
  return actual;
}

async function checkResult(page, state, win) {
  const panel = page.locator('.panel-result:visible');
  await panel.waitFor({ state: 'visible' });
  assert.equal(await panel.locator('h2').textContent(), win ? '月影の帰還' : '冒険の終わり');
  assert.deepEqual(await panel.locator('.results b').allTextContents(),
    ['B' + state.floor + 'F', ...[state.player.level, state.kills, state.turn].map(String)]);
  const [{ date, ...last }] = await readRecords(page);
  assert.ok(Number.isSafeInteger(date));
  assert.deepEqual(last, {
    phase: win ? 'won' : 'lost', seed, turn: state.turn, level: state.player.level,
    floor: state.floor, kills: state.kills,
  });
  await delay(280);
  await capture(page, win ? 'victory' : 'defeat');
}

async function winAdventure(page, t) {
  await actionButton(page, 'settings').click();
  await actionButton(page, 'records').click();
  await page.locator('#seed-form input').fill(String(seed));
  await page.locator('#seed-form button').click();
  await ready(page);
  let current = await checkState(page, newGame(seed), 'start');
  const renderer = await page.locator('#world').evaluate(canvas => {
    const gl = canvas.getContext('webgl2');
    const debug = gl?.getExtension('WEBGL_debug_renderer_info');
    return debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : gl?.getParameter(gl.RENDERER);
  });
  assert.ok(renderer, 'The dungeon canvas needs WebGL2');
  t.diagnostic('WebGL2 ' + renderer);
  const counts = {}, upgrades = [];
  const floors = new Set([current.floor]);
  let wall = false, resumed = false, battle = false, boss = false;
  for (let i = 0; current.phase === 'playing' && i < 600; i++) {
    const { player: p, map } = current;
    if (!wall) {
      const blocked = [[1, 0], [-1, 0], [0, 1], [0, -1]].find(([x, y]) => !map.tiles[p.y + y][p.x + x]);
      if (blocked) {
        await page.keyboard.press(keys[blocked[1] + 1][blocked[0] + 1]);
        await checkState(page, current, 'blocked by wall');
        wall = true;
      }
    }
    const action = chooseAction(current);
    if (!battle && action.type === 'attack' && current.floor >= 2) {
      await capture(page, 'battle');
      battle = true;
    }
    if (!boss && current.floor === LAST_FLOOR && current.enemies.some(e => e.warning.length)) {
      await page.locator('#boss-bar').waitFor({ state: 'visible' });
      await capture(page, 'boss');
      boss = true;
    }
    current = await playOne(page, current, action, counts);
    if (!floors.has(current.floor)) {
      floors.add(current.floor);
      t.diagnostic('Entered B' + current.floor + 'F on turn ' + current.turn);
    }
    if (action.type === 'equip') {
      upgrades.push(action.slot + action.index);
      if (Object.values(current.player.gear).every(v => v === 2) && !resumed) {
        current = await cycleGear(page, current, t);
        await page.reload();
        await actionButton(page, 'continue').click();
        await ready(page);
        current = await checkState(page, current, 'reload and resume with all three final pieces');
        resumed = true;
      }
    }
  }
  assert.deepEqual([...floors], [1, 2, 3, 4, 5]);
  assert.deepEqual(upgrades.sort(), ['outfit1', 'outfit2', 'shield1', 'shield2', 'weapon1', 'weapon2']);
  assert.ok(wall && resumed && battle && boss);
  assert.equal(current.phase, 'won');
  assert.ok(current.player.level > 1 && current.kills > 0);
  for (const type of ['move', 'pickup', 'equip', 'attack', 'damage', 'death', 'use', 'level', 'skill', 'warning', 'stairs', 'win']) {
    assert.ok(counts[type] > 0, 'Missing event ' + type);
  }
  await checkResult(page, current, true);
  t.diagnostic(JSON.stringify({ seed, result: current.phase, turns: current.turn,
    kills: current.kills, level: current.player.level, counts }));
}

async function loseAndRetry(page, t) {
  await actionButton(page, 'seed:' + seed).click();
  await ready(page);
  let current = await checkState(page, newGame(seed), 'retry after victory');
  const counts = {};
  for (let i = 0; current.phase === 'playing' && i < 100; i++) {
    const heal = !counts.use && current.player.hp <= current.player.maxHp / 2;
    current = await playOne(page, current, heal ? { type: 'use', item: 'potion' } : { type: 'wait' }, counts);
  }
  assert.equal(current.phase, 'lost');
  assert.equal(current.player.hp, 0);
  assert.equal(counts.use, 1);
  assert.equal(counts.heal, 1);
  assert.equal(counts.lose, 1);
  await checkResult(page, current, false);
  await actionButton(page, 'seed:' + seed).click();
  await ready(page);
  await checkState(page, newGame(seed), 'retry after defeat');
  assert.deepEqual((await readRecords(page)).map(r => r.phase), ['lost', 'won']);
  t.diagnostic(JSON.stringify({ seed, result: current.phase, turns: current.turn, counts, retry: 'ok' }));
}

test('VEYLUNE / five floors, 27 gear sets, reload, victory, defeat and retries via the browser UI',
  { timeout: 400_000 }, async t => {
    await mkdir(output, { recursive: true });
    const url = await serve(t);
    const { page, errors } = await openBrowser(t, url);
    try {
      await winAdventure(page, t);
      await loseAndRetry(page, t);
      assert.deepEqual(errors, []);
    } catch (error) {
      await capture(page, 'failure').catch(() => {});
      if (errors.length) t.diagnostic(errors.join('\n'));
      throw error;
    }
  });
