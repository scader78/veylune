import test from 'node:test'
import assert from 'node:assert/strict'
import { newGame, step } from '../src/game/index.ts'
import { todayInJapan } from '../src/game/daily.ts'
import { inThread, threadPath, threadTargets } from '../src/game/combat.ts'

test('shared maps roll over at midnight in Japan across year and leap-day boundaries', () => {
  const date = iso => todayInJapan(Date.parse(iso))
  assert.equal(date('2026-12-31T14:59:59.999Z').seed, 20261231)
  assert.deepEqual(date('2026-12-31T15:00Z'), {label:'1月1日',seed:20270101})
  assert.equal(date('2028-02-28T15:00Z').seed, 20280229)
  assert.equal(date('2028-02-29T15:00Z').seed, 20280301)
})

test('thread preview counts only visible targets and matches the strike without revealing the hidden enemy', () => {
  const game = newGame(93)
  const {player, map, enemies} = game
  const { x, y } = player
  player.charge = 6
  player.trail = [{ x:x-2,y },{ x:x-1,y }]
  const visible = { ...enemies[0], x:x-2,y:y-1 }
  const hidden = { ...enemies[1], x:x-1,y:y+1 }
  game.enemies = [visible, hidden]
  map.visible[y-1][x-2] = true
  map.visible[y+1][x-1] = false
  const before = structuredClone(game)
  assert.equal(threadTargets(game),1)
  assert.deepEqual(game,before)
  const {events} = step(game,{type:'skill'})
  assert.deepEqual(events.filter(e=>e.type==='damage').map(e=>e.actor),[visible.id, hidden.id])
  assert.deepEqual(events.find(e=>e.type==='skill').path,threadPath(player))
})

test('the preview and hit test both block diagonal attacks through a corner', () => {
  const {player,map} = newGame(93)
  const { x, y } = player
  const path=threadPath(player)
  assert.equal(inThread(map,path,{x:x+1,y:y+1}),true)
  map.tiles[y][x+1] = 0
  assert.equal(inThread(map,path,{x:x+1,y:y+1}),false)
})
