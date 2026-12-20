/**
 * Fault injection is confined to disposable browser contexts on loopback.
 * No fixtures, test switches or privileged APIs are shipped with the game.
 * Run with node --test tools/recovery-test.mjs.
 */
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import test from 'node:test'
import { chromium } from 'playwright'
import { createServer } from 'vite'
import { newGame, saveGame, loadGame, step } from '../src/game/index.ts'

const root = resolve(import.meta.dirname, '..')
const run = 'veylune.run.v1'
const settings = 'veylune.settings.v1'
const records = 'veylune.records.v1'
const fixture = step(newGame(93), { type:'move', dx:0, dy:1 }).state
const original = saveGame(fixture)

const button = (page, id) => page.locator('button[data-act="' + id + '"]:visible').first()
const click = (page, id) => button(page, id).click()
const visible = (page, selector) => page.locator(selector).first().waitFor({state:'visible'})
const read = (page, key) => page.evaluate(k => localStorage.getItem(k), key)
const turn = async (page, n) => {
  await visible(page,'#play:not([inert]) #world')
  assert.equal(await page.locator('#turn').innerText(), n + ' ターン')
}
async function home(page) {
  await click(page,'pause')
  await click(page,'home')
  await visible(page,'#title-actions')
}

test('browser recovery under storage and resource failures', {timeout:210_000}, async t => {
  const server = await createServer({
    root, envDir:false, cacheDir:resolve(root,'.cache','recovery','vite'), logLevel:'silent',
    server:{ host:'127.0.0.1', port:0, open:false, hmr:false, watch:null },
  })
  t.after(() => server.close())
  await server.listen()
  const origin = 'http://127.0.0.1:' + server.httpServer.address().port
  const browser = await chromium.launch({ headless:true, channel:'chromium', chromiumSandbox:true, timeout:25_000 })
  t.after(() => browser.close())
  t.diagnostic('Chromium ' + browser.version())

  async function check(name, config, exercise) {
    await t.test(name, {timeout:40_000}, async sub => {
      const context = await browser.newContext({
        locale:'ja-JP', viewport:{width:1024,height:720}, serviceWorkers:'block',
        storageState:{cookies:[], origins:[{origin, localStorage:Object.entries(config.initial ?? {})
          .map(([name,value]) => ({name,value}))}]},
      })
      sub.after(() => context.close())
      const page = await context.newPage()
      page.setDefaultTimeout(12_000)
      const errors = []
      const requests = []
      const injected = []
      page.on('pageerror', e => errors.push(e.message))
      page.on('console', msg => {
        if (msg.type() !== 'error') return
        const message = msg.text()
        // Expected faults must reach the application error handler exactly once.
        // The browser and Three.js may report the same fault independently.
        if (config.expectedError && /^VEYLUNE /.test(message)) injected.push(message)
        else if (config.failPath && /Failed to load resource.*503/.test(message)) return
        else if (config.noWebGL && /THREE.*Error creating WebGL context/.test(message)) return
        else errors.push(message)
      })
      await page.route('**/*', route => {
        const target = new URL(route.request().url())
        if (target.origin !== origin) {
          errors.push('Unexpected request ' + target.origin)
          return route.abort()
        }
        if (config.failPath && target.pathname.endsWith(config.failPath)) {
          requests.push(target.pathname)
          if (requests.length === 1) {
            // A valid but empty glTF scene is parsed successfully. Only the
            // game's rig validator can reject this asset and invalidate it.
            if (config.emptyRig) return route.fulfill({
              contentType:'model/gltf+json',
              body:JSON.stringify({asset:{version:'2.0'},scene:0,scenes:[{nodes:[]}]}),
            })
            return route.fulfill({status:503, body:'Model unavailable'})
          }
        }
        return route.continue()
      })
      if (config.prepare) await page.addInitScript(config.prepare)
      assert.equal((await page.goto(origin))?.status(), 200)
      await visible(page,'#title-actions .chosen')
      await exercise(page)
      if (config.failPath) assert.equal(requests.length, 2, 'retry must request the asset again')
      if (config.expectedError) {
        assert.equal(injected.length, 1, 'only the injected error should be logged')
        assert.match(injected[0], config.expectedError)
      }
      assert.deepEqual(errors, [])
    })
  }

  await check('invalid data is kept until a replacement is explicitly confirmed', {
    initial:{
      [run]:'{"version":1,',
      [settings]:JSON.stringify({music:'loud',effects:-1,zoom:500,fast:'on'}),
      [records]:JSON.stringify([null, {phase:'won', seed:'<b>bad</b>'}]),
      'other.app':'retained',
    },
  }, async page => {
    assert.equal(await button(page,'continue').count(), 0)
    assert.match(await page.locator('#toast').textContent(), /保存/)
    await click(page,'settings')
    assert.equal(await page.locator('[data-option=music]').inputValue(), '35')
    assert.equal(await page.locator('[data-option=effects]').inputValue(), '60')
    assert.equal(await button(page,'toggle:fast').getAttribute('aria-pressed'), 'false')
    await click(page,'records')
    assert.equal(await page.locator('.history-list .record').count(), 0)
    await page.keyboard.press('Escape')
    await page.keyboard.press('Escape')
    await click(page,'new')
    await visible(page,'.panel-replace')
    await page.keyboard.press('Escape')
    assert.equal(await read(page,run), '{"version":1,')
    await click(page,'new')
    await click(page,'replace-ok')
    await turn(page, 0)
    assert.equal(loadGame(await read(page,run))?.phase, 'playing')
    assert.equal(await read(page,'other.app'), 'retained')
  })

  await check('failed preference writes do not hide a valid save, even without audio', {
    initial:{[run]:original},
    prepare: () => {
      Object.defineProperty(window,'AudioContext',{value:undefined})
      const write = Storage.prototype.setItem
      Storage.prototype.setItem = function (key,value) {
        if (key === 'veylune.settings.v1') throw new DOMException('Full', 'QuotaExceededError')
        return write.call(this,key,value)
      }
    },
  }, async page => {
    await click(page,'settings')
    assert.match(await page.locator('.panel-settings').innerText(), /音声/)
    await click(page,'toggle:fast')
    assert.equal(await button(page,'toggle:fast').getAttribute('aria-pressed'), 'true')
    assert.equal(await read(page,settings), null)
    await page.keyboard.press('Escape')
    await click(page,'continue')
    await turn(page, 1)
    assert.deepEqual(loadGame(await read(page,run)), fixture)
    await page.keyboard.press('x')
    await turn(page, 2)
    await home(page)
    assert.equal(loadGame(await read(page,run))?.turn, 2)
    await click(page,'continue')
    await turn(page, 2)
  })

  await check('memory progress survives a quota failure and is persisted on recovery', {
    initial:{[run]:original},
    prepare: () => {
      const write = Storage.prototype.setItem
      Storage.prototype.setItem = function (key,value) {
        if (key === 'veylune.run.v1' && !window.allowSave) throw new DOMException('Full','QuotaExceededError')
        return write.call(this,key,value)
      }
    },
  }, async page => {
    await click(page,'continue')
    await turn(page, 1)
    assert.match(await page.locator('#toast').textContent(), /保存/)
    await page.keyboard.press('x')
    await turn(page, 2)
    assert.equal(await read(page,run), original)
    await click(page,'pause')
    assert.match(await page.locator('.panel-pause').innerText(), /未保存/)
    assert.doesNotMatch(await button(page,'home').innerText(), /保存して/)
    await click(page,'home')
    await click(page,'continue')
    await turn(page, 2)
    await page.evaluate(() => { window.allowSave = true })
    await page.keyboard.press('x')
    await turn(page, 3)
    assert.equal(loadGame(await read(page,run))?.turn, 3)
    assert.match(await page.locator('#toast').innerText(), /自動保存を再開/)
    await page.evaluate(() => { window.allowSave = false })
    await page.keyboard.press('Shift+ArrowUp')
    assert.match(await page.locator('#toast').innerText(), /未保存/)
    await page.evaluate(() => { window.allowSave = true })
    await page.keyboard.press('Shift+ArrowRight')
    assert.deepEqual(loadGame(await read(page,run)).player.facing, {x:1,y:0})
    await page.reload()
    await click(page,'continue')
    await turn(page, 3)
  })

  await check('localStorage access denied at startup still permits play in the same page', {
    prepare: () => {
      Object.defineProperty(window,'localStorage',{get() { throw new DOMException('Disabled','SecurityError') }})
    },
  }, async page => {
    await click(page,'new')
    await turn(page, 0)
    assert.match(await page.locator('#toast').textContent(), /保存/)
    await page.keyboard.press('x')
    await turn(page, 1)
    await home(page)
    await click(page,'continue')
    await turn(page, 1)
    await page.reload()
    await visible(page,'#title-actions .chosen')
    assert.equal(await button(page,'continue').count(), 0)
  })

  for (const [gallery,emptyRig] of [[false,false],[true,false],[true,true]]) {
    const file = gallery ? 'mio.glb' : 'mio-field.glb'
    const fault = emptyRig ? 'invalid rig' : 'HTTP 503'
    await check(file + ' ' + fault + ' preserves the save and permits retry without reload', {
      initial:{[run]:original}, failPath:'/models/heroine/' + file,
      emptyRig, expectedError:emptyRig ? /Missing Mio equipment/ : /503/,
    }, async page => {
      if (gallery) await click(page,'gallery')
      else {
        await click(page,'new')
        await click(page,'replace-ok')
      }
      await visible(page,'.panel-failure')
      assert.match(await page.locator('.panel-failure').innerText(), /WebGL/)
      assert.equal(await button(page,'reload').isVisible(), true)
      await page.keyboard.press('Escape')
      assert.equal(await page.locator('.panel-failure').isVisible(), true)
      assert.equal(await read(page,run), original)
      await click(page,'home')
      if (gallery) {
        await click(page,'gallery')
        await visible(page,'#wardrobe:not([inert]) #model')
        await page.keyboard.press('Escape')
      }
      await click(page,'continue')
      await turn(page, 1)
      assert.deepEqual(loadGame(await read(page,run)), fixture)
    })
  }

  await check('a disabled WebGL 2 context gives recovery instructions without losing the save', {
    initial:{[run]:original}, noWebGL:true, expectedError:/Error creating WebGL context/,
    prepare: () => {
      const get = HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext = function (type,...options) {
        if (type === 'webgl2' && !window.enableWebGL) return null
        return get.call(this,type,...options)
      }
    },
  }, async page => {
    await click(page,'continue')
    await visible(page,'.panel-failure')
    assert.match(await page.locator('.panel-failure').innerText(), /WebGL 2/)
    assert.equal(await read(page,run), original)
    await click(page,'home')
    await page.evaluate(() => { window.enableWebGL = true })
    await click(page,'continue')
    await turn(page, 1)
    assert.deepEqual(loadGame(await read(page,run)), fixture)
  })
})
