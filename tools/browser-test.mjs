/**
 * Release tests using only the production UI. Run npm run build first.
 * VEYLUNE_BROWSERS=chromium,chrome,edge,touch,webkit enables the whole matrix.
 * Pass --offline to exercise the portable file from disk without an HTTP server.
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { mkdir } from 'node:fs/promises'
import { preview } from 'vite'
import { chromium, webkit, devices } from 'playwright'

const root = resolve(import.meta.dirname, '..')
const portable = process.argv.includes('--offline')
const profiles = {
  chromium: { channel: 'chromium' },
  chrome: { channel: 'chrome' },
  edge: { channel: 'msedge' },
  touch: { mobile: true, channel: 'chromium' },
  webkit: { mobile: true, safariEngine: true },
}
const selection = (process.env.VEYLUNE_BROWSERS ?? 'chromium,touch').split(',')
const isFull = process.argv.includes('--matrix')
const key = 'veylune.run.v1'

async function exercise(page, mobile, name, output, t) {
  const press = k => page.keyboard.press(k)
  const hit = target => mobile ? target.tap() : target.click()
  const get = id => page.locator(`button[data-act="${id}"]:visible`).first()
  const act = id => hit(get(id))
  const check = async selector => page.locator(selector).first().waitFor({ state: 'visible' })
  const read = () => page.evaluate(k => JSON.parse(localStorage.getItem(k)), key)
  const ready = async selector => {
    await page.locator('#loading').waitFor({ state: 'hidden' })
    await check(selector)
  }
  const photo = async (id, ms = 250) => {
    await page.waitForTimeout(ms)
    await page.evaluate(async () => { await document.fonts.ready })
    await page.screenshot({ path: join(output, id + '.jpg'), quality: 95, type: 'jpeg', scale: 'css' })
  }
  const closePanel = async () => mobile ? act('back') : press('Escape')
  const checkButtons = async selector => {
    const clipped = await page.locator(selector).evaluateAll(nodes => nodes.filter(el => {
      const r = el.getBoundingClientRect()
      return r.width && r.height && (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1)
    }).map(el => el.dataset.act || el.dataset.dir || el.textContent))
    assert.deepEqual(clipped, [], 'controls clipped at the viewport edges')
  }
  await check('#title-actions .chosen')
  await photo('01-title', 1200)
  await checkButtons('#title button')
  await act('journal')
  await check('.daily')
  assert.match(await page.locator('.daily').innerText(), /今宵の地図/)
  await closePanel()
  await act('guide')
  await act('guide-tab:1')
  assert.match(await page.locator('.guide-copy').innerText(), /足跡/)
  await act('guide-tab:2')
  await closePanel()
  await act('gallery')
  await ready('#model')
  await checkButtons('.studio-tools button,.ward-head button')
  await photo('02-initial', 750)
  const pose = page.locator('#model')
  const size = await pose.boundingBox()
  assert.ok(size.height > 150 && size.width > 180)
  await act('portrait')
  await photo('03-face', 700)
  assert.equal(await get('portrait').getAttribute('aria-pressed'), 'true')
  if (!mobile) {
    await pose.hover()
    await page.mouse.wheel(0, 320)
    await page.waitForFunction(() => !document.querySelector('#wardrobe').classList.contains('portrait-mode'))
    assert.equal(await get('portrait').getAttribute('aria-pressed'), 'false')
  } else await act('portrait')
  const slots = ['weapon','shield','outfit']
  for (const [i, slot] of slots.entries()) {
    await act('reset-look')
    await act('slot:' + slot)
    await act('choice:2')
    await photo('0' + (4+i) + '-' + slot, 550)
    assert.equal(await get('choice:2').getAttribute('aria-pressed'), 'true')
  }
  await act('slot:shield')
  await act('choice:2')
  await act('slot:weapon')
  await act('choice:1')
  await photo('07-ceremony', 500)
  await act('pose')
  await act('rotate-right')
  if (!mobile) {
    const x = size.x + size.width/2, y = size.y + size.height/2
    await page.mouse.move(x,y)
    await page.mouse.down()
    await page.mouse.move(x+160,y,{steps:6})
    await page.mouse.up()
  }
  await photo('08-rotated', 800)
  await closePanel()
  assert.equal(await read(), null, 'gallery cannot modify a run')
  await act('settings')
  await act('toggle:fast')
  await act('toggle:muted')
  await act('records')
  await page.locator('#seed-form input').fill('93')
  await hit(page.locator('#seed-form button'))
  await ready('.field-hud')
  await photo('09-chapter', 500)
  await page.locator('#announcement').waitFor({state:'hidden'})
  await photo('09-dungeon', 200)
  assert.equal((await read()).seed, 93)
  await checkButtons('.field-hud button')
  if (mobile) {
    await act('face')
    await hit(page.locator('[data-dir="1"]'))
  } else await press('Shift+ArrowUp')
  const before = await read()
  assert.equal(before.turn, 0)
  assert.deepEqual(before.player.facing, {x:0,y:-1})
  if (mobile) await hit(page.locator('[data-dir="7"]'))
  else await press('ArrowDown')
  const moved = await read()
  assert.equal(moved.turn, 1)
  assert.deepEqual(moved.player.owned.weapon, [0,1])
  await check('.cmd-equip.new-gear')
  await act('equip')
  await ready('#wardrobe')
  assert.equal(await get('choice:1').getAttribute('aria-pressed'),'true','new loot is previewed first')
  assert.equal((await read()).player.gear.weapon,0)
  await act('choice:0')
  await act('choice:1')
  await photo('10-equipment', 550)
  assert.equal((await read()).player.gear.weapon, 0, 'preview is not an equip')
  await act('wear')
  assert.equal((await read()).player.gear.weapon, 1)
  assert.equal((await read()).turn, 1)
  await closePanel()
  await act('bag')
  await photo('11-bag')
  await act('use:dew')
  await ready('.field-hud')
  assert.equal((await read()).player.charge, 6)
  await act('map')
  assert.match(await page.locator('.thread-key').innerText(), /月縫いの範囲/)
  await photo('11-range')
  await closePanel()
  await page.waitForTimeout(300)
  await act('skill')
  await photo('12-weave', 160)
  await page.waitForTimeout(550)
  const woven = await read()
  assert.equal(woven.turn, 3)
  assert.equal(woven.player.charge, 0)
  await act('map')
  await photo('13-map')
  await closePanel()
  if (!mobile) {
    await press('Escape')
    await press('i')
    await check('.panel-bag')
    await press('c')
    await ready('#wardrobe')
    await closePanel()
    await check('.panel-bag')
    await closePanel()
    await closePanel()
  } else {
    await page.setViewportSize({width:844,height:390})
    await photo('14-landscape', 500)
    await checkButtons('.field-hud button')
    await act('equip')
    await ready('#model')
    await photo('15-landscape-equipment', 500)
    await checkButtons('.studio-tools button,.ward-head button')
    await closePanel()
    await page.setViewportSize({width:390,height:664})
    await photo('16-short-phone', 500)
    await checkButtons('.field-hud button')
  }
  await page.reload({waitUntil:'load'})
  await act('continue')
  await ready('.field-hud')
  assert.deepEqual(await read(), woven, 'save round trip includes gear, explored cells and RNG')
  assert.equal(await page.locator('#atk').innerText(), '10')
  await photo('17-return', 1950)
  await act('pause')
  await act('home')
  await act('new')
  await check('.panel-replace')
  await closePanel()
  assert.deepEqual(await read(), woven, 'cancelling a replacement keeps the save')
  await act('settings')
  assert.equal(await get('toggle:fast').getAttribute('aria-pressed'), 'true')
  await closePanel()
  await act('journal')
  const daily = Number((await page.locator('.daily').getAttribute('data-act')).split(':')[1])
  await hit(page.locator('.daily'))
  await act('replace-ok')
  await ready('.field-hud')
  assert.equal((await read()).seed, daily)
  assert.equal((await read()).turn, 0)
  const metrics = await page.evaluate(() => {
    const gl = document.getElementById('world').getContext('webgl2')
    return { audioAPI:typeof AudioContext!=='undefined', webgl2:!!gl, glError:gl?.getError(),
      resources:performance.getEntriesByType('resource').length }
  })
  assert.equal(metrics.glError, 0)
  t.diagnostic(JSON.stringify({name,...metrics}))
}

test(portable ? 'portable HTML' : 'static build', {timeout:480_000}, async t => {
  let url = pathToFileURL(join(root,'VEYLUNE.html')).href
  if (!portable) {
    const server = await preview({root, logLevel:'error', preview:{ host:'127.0.0.1',port:0,open:false }})
    t.after(() => server.close())
    url = 'http://127.0.0.1:' + server.httpServer.address().port + '/'
  }
  for (const name of isFull ? Object.keys(profiles) : selection) {
    await t.test(name, {timeout:120_000}, async sub => {
      const {mobile,channel,safariEngine} = profiles[name]
      const output = join(root,'.cache',portable?'offline':'browser',name)
      await mkdir(output,{recursive:true})
      const engine = safariEngine ? webkit : chromium
      const browser = await engine.launch({headless:true,...(safariEngine ? {}:{chromiumSandbox:true,channel})})
      sub.after(() => browser.close())
      sub.diagnostic(browser.version())
      const context = await browser.newContext({
        ...(mobile ? devices['iPhone 13'] : {}), locale:'ja-JP',
        viewport:mobile?{width:393,height:852}:{width:1440,height:900},
        deviceScaleFactor:mobile?2:1, serviceWorkers:'block',
      })
      const errors = []
      await context.route('**/*',route => {
        const target = route.request().url()
        if (target.startsWith('blob:') || target.startsWith('data:') ||
          (portable ? target === url : target.startsWith(url))) return route.continue()
        errors.push('external request: '+target.slice(0,160))
        return route.abort()
      })
      const page = await context.newPage()
      page.setDefaultTimeout(15_000)
      page.on('pageerror',e=>errors.push(e.message))
      page.on('console',msg=>{ if(msg.type()==='error')errors.push(msg.text().slice(0,300)) })
      page.on('response',resp=>{ if(resp.status()>=400)errors.push(resp.status()+' '+resp.url().slice(0,150)) })
      try {
        await page.goto(url)
        await exercise(page, mobile, name, output, sub)
        assert.deepEqual(errors, [])
      } catch (error) {
        await page.screenshot({path:join(output,'failure.png'),timeout:4000}).catch(()=>{})
        sub.diagnostic(JSON.stringify(errors.slice(0,8)))
        throw error
      }
    })
  }
})
