/**
 * Playwright survey of the dungeon renderer in isolation. The bot drives real turns.
 * Run with "node tools/world/survey.mjs" from the project root. No production hooks.
 */
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import { chromium, devices } from 'playwright'
import { createServer } from 'vite'
import { newGame, step } from '../../src/game/index.ts'
import { chooseAction } from '../../tests/game-bot.mjs'

const software = process.argv.includes('--software')
const only = process.argv.slice(2).filter(arg => !arg.startsWith('--'))
const output = resolve('.cache/world', software ? 'headless' : 'chromium')
await mkdir(output, { recursive: true })
const samples = new Map()
let state = newGame(93)
samples.set('start', { state, events: [] })
while (state.phase === 'playing' && state.turn < 300) {
  const before = state
  const action = chooseAction(state)
  const { events, state: next, reason } = step(state, action)
  assert.equal(reason, undefined)
  state = next
  const add = (id, live = false) => {
    if (!samples.has(id)) samples.set(id, { state, events: live ? events : [], before: live ? before : undefined })
  }
  if (events.some(e => e.type === 'damage' && e.actor !== 0) && action.type === 'attack') add('strike', true)
  if (action.type === 'skill') add('skill', true)
  if (!state.map.rooms.some(r => r.x <= state.player.x && state.player.x < r.x + r.width &&
      r.y <= state.player.y && state.player.y < r.y + r.height)) add('corridor')
  const stairs = state.map.stairs
  if (state.floor === 1 && state.player.x === stairs.x && state.player.y === stairs.y + 1) add('stairs')
  if (action.type === 'stairs') add('floor' + state.floor)
  if (state.enemies.some(e => e.warning.length)) add(state.floor === 5 ? 'finale' : 'warning')
  if (state.floor === 5 && state.enemies.some(e => Math.abs(e.y - state.player.y) <= 2)) add('boss')
}
assert.equal(state.phase, 'won')

const server = await createServer({
  configFile: false, envDir: false, logLevel: 'error', cacheDir: '.cache/world/vite',
  server: { host: '127.0.0.1', port: 0, hmr: false },
  optimizeDeps: { noDiscovery: true, include: ['three', 'three/addons/loaders/GLTFLoader.js'] },
})
try {
  await server.listen()
  const url = 'http://127.0.0.1:' + server.httpServer.address().port
  const browser = await chromium.launch({
    channel: software ? undefined : 'chromium', headless: true, timeout: 20000, chromiumSandbox: true,
  })
  try {
    for (const [name, config] of Object.entries({
      desktop: { viewport: { width: 1280, height: 720 } },
      mobile: devices['iPhone 13'],
    })) {
      const errors = []
      const page = await browser.newPage({ ...config, serviceWorkers: 'block' })
      page.setDefaultTimeout(20000)
      page.on('pageerror', e => errors.push(e.message))
      page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()) })
      page.on('requestfailed', req => errors.push(req.url()))
      await page.route('**/*', route => {
        const target = new URL(route.request().url())
        if (target.origin !== url) return route.abort()
        if (target.pathname !== '/') return route.continue()
        return route.fulfill({
          contentType: 'text/html',
          body: '<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1">' +
            '<link rel="icon" href="data:,"><body style="margin:0"><canvas style="display:block;width:100vw;height:100vh"></canvas>',
        })
      })
      await page.goto(url)
      console.log(name, browser.version(), await page.evaluate(async () => {
        const canvas = document.querySelector('canvas')
        const { createWorld } = await import('/src/world/index.ts')
        window.world = await createWorld(canvas)
        const gl = window.gl = canvas.getContext('webgl2')
        const info = gl.getExtension('WEBGL_debug_renderer_info')
        window.stats = { calls: 0, triangles: 0 }
        for (const method of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) {
          const original = gl[method].bind(gl)
          gl[method] = (...args) => {
            stats.calls++
            const count = method.includes('Elements') ? args[1] : args[2]
            if (args[0] === gl.TRIANGLES) stats.triangles += count * (method.includes('Instanced') ? args.at(-1) : 1) / 3
            return original(...args)
          }
        }
        return [canvas.width, canvas.height, info && gl.getParameter(info.UNMASKED_RENDERER_WEBGL)]
      }))
      for (const [id, sample] of samples) {
        if (only.length && !only.includes(id)) continue
        const result = await page.evaluate(async ({ state, before, events }) => {
          if (before) {
            world.sync(before, [])
            for (let i = 0; i < 4; i++) world.update(.15)
          }
          const start = performance.now()
          world.sync(state, events)
          const syncMs = performance.now() - start
          if (before) world.update(.105)
          else for (let i = 0; i < 3; i++) world.update(.15)
          stats.calls = stats.triangles = 0
          world.update(.086)
          const { x, y } = state.player
          // The boss encounter frames both actors. Check that the hero tile is
          // pickable and inside the space between the status and command bars.
          let heroCell = false
          for (let n=0; n<=20 && !heroCell; n++) {
            for (let m=0; m<=20; m++) {
              const point = world.pick(innerWidth * (.25 + n*.025), innerHeight * (.28 + m*.02))
              if (point?.x===x && point.y===y) { heroCell=true; break }
            }
          }
          return { ...stats, syncMs: +syncMs.toFixed(2), error: gl.getError(), heroCell,
            point: world.pick(innerWidth / 2, innerHeight / 2), outside: world.pick(-1, 0) }
        }, sample)
        console.log(name, id, JSON.stringify(result))
        assert.equal(result.error, 0)
        assert.equal(result.outside, null)
        assert.ok(result.calls > 0 && result.triangles > 1000)
        if (!sample.before) assert.equal(result.heroCell, true)
        if (!sample.before && sample.state.floor !== 5) {
          const { x, y } = sample.state.player
          assert.deepEqual(result.point, { x, y })
        }
        await page.screenshot({ path: resolve(output, name + '-' + id + '.png'), scale: 'css' })
        if (id === 'start') console.log(name, 'raf', await page.evaluate(async () => {
          const times = []
          for (let i = 0; i < 38; i++) {
            times.push(await new Promise(resolve => requestAnimationFrame(resolve)))
            stats.calls = stats.triangles = 0
            world.update(1 / 60)
          }
          const deltas = times.slice(8).map((value, i) => value - times[i + 7]).sort((a,b) => a - b)
          return { medianMs: +deltas[15].toFixed(1), p90Ms: +deltas[27].toFixed(1),
            width: gl.drawingBufferWidth, height: gl.drawingBufferHeight,
            calls: stats.calls, triangles: stats.triangles,
            meanFps: +(30000 / deltas.reduce((a,b) => a+b)).toFixed(1) }
        }))
      }
      await page.evaluate(() => { world.dispose(); world.dispose() })
      await page.close()
      assert.deepEqual(errors, [])
    }
  } finally { await browser.close() }
} finally { await server.close() }
