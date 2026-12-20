import assert from 'node:assert/strict'
import test from 'node:test'
import { newGame, saveGame, step } from '../src/game/index.ts'

const run = 'veylune.run.v1'
const records = 'veylune.records.v1'

// Isolate the module's page-lifetime cache and never use Node's real Web Storage.
async function freshPage(t) {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  const data = new Map()
  const deny = new Set()
  const guard = key => { if (deny.has(key)) throw new Error('storage unavailable') }
  Object.defineProperty(globalThis, 'localStorage', {
    configurable:true,
    value:{
      getItem(key) { guard('read'); return data.get(key) ?? null },
      setItem(key, value) { guard(key); data.set(key, value) },
      removeItem(key) { guard(key); data.delete(key) },
    },
  })
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous)
    else delete globalThis.localStorage
  })
  const store = await import('../src/storage.ts#' + encodeURIComponent(t.name))
  return { store, data, deny }
}

function loss() {
  let s = newGame(73)
  for (let i = 0; i < 100 && s.phase === 'playing'; i++) s = step(s, {type:'wait'}).state
  assert.equal(s.phase, 'lost')
  return s
}

test('a temporarily inaccessible save uses the last value read, then returns to normal', async t => {
  const {store,data,deny} = await freshPage(t)
  const prior = newGame(0), next = newGame(93)
  data.set(run, saveGame(prior))
  assert.deepEqual(store.savedRun(), prior)
  deny.add('read')
  assert.deepEqual(store.savedRun(), prior)
  deny.add(run)
  assert.equal(store.saveRun(next), false)
  deny.clear()
  assert.deepEqual(store.savedRun(), next, 'a newer pending write takes priority over stale data')
  assert.equal(store.hasPendingSave(), true)
  assert.equal(store.saveRun(next), true)
  assert.equal(store.hasPendingSave(), false)
  assert.equal(data.get(run), saveGame(next))
  data.delete(run)
  assert.equal(store.savedRun(), null, 'a successful read must observe external deletion')
})

test('a failed history write still clears the finished run and preserves its record in memory', async t => {
  const {store,data,deny} = await freshPage(t)
  const s = newGame(73)
  store.saveRun(s)
  store.finish(s)
  assert.deepEqual(store.savedRun(), s, 'an ongoing game cannot be finalized')
  assert.deepEqual(store.history(), [])
  deny.add(records)
  const result = loss()
  assert.equal(store.finish(result), false)
  assert.equal(data.has(run), false)
  assert.equal(data.has(records), false)
  assert.equal(store.hasPendingSave(), false)
  assert.equal(store.savedRun(), null)
  assert.deepEqual(store.history().map(r => r.seed), [73])
  deny.clear()
  assert.equal(store.finish({...result,seed:94}), true)
  assert.deepEqual(JSON.parse(data.get(records)).map(r => r.seed), [94,73])
})

test('a failed save removal cannot resurrect a completed adventure in the same page', async t => {
  const {store,data,deny} = await freshPage(t)
  const s = newGame(73)
  store.saveRun(s)
  deny.add(run)
  assert.equal(store.finish(loss()), false)
  assert.equal(store.hasPendingSave(), true)
  assert.equal(data.get(run), saveGame(s))
  assert.equal(store.history()[0].phase, 'lost')
  deny.clear()
  assert.equal(store.savedRun(), null, 'a pending removal hides the old value')
  assert.equal(store.hasUnreadableSave(), false)
  const next = newGame(0xffffffff)
  assert.equal(store.saveRun(next), true)
  assert.equal(store.hasPendingSave(), false)
  assert.deepEqual(store.savedRun(), next)
})

test('history rejects malformed records, retains twelve entries and preserves the seed range', async t => {
  const {store,data} = await freshPage(t)
  const row = {phase:'won', seed:0xffffffff, turn:191, kills:20, level:8, floor:5, date:10}
  data.set(records, JSON.stringify([null, {}, {...row,seed:2**32}, {...row,date:8e15},
    {...row,turn:-2}, {...row,kills:'<script>'}, {...row,phase:'playing'}, row]))
  assert.deepEqual(store.history(), [row])
  const result = loss()
  for (let i=0; i<13; i++) store.finish({...result,seed:i})
  const expected = Array.from({length:12}, (_,i) => 12-i)
  assert.deepEqual(store.history().map(r=>r.seed), expected)
  assert.deepEqual(JSON.parse(data.get(records)).map(r=>r.seed), expected)
})
