/** Check final audio, held movement, and button bounds on an offline release. */
import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const browser = await chromium.launch({ headless:true, channel:'chromium', chromiumSandbox:true })
try {
  const page = await browser.newPage({ locale:'ja-JP', viewport:{width:1366,height:768} })
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  page.setDefaultTimeout(12_000)
  // Tap the final compressor in a disposable profile. Shipped code needs no debug API.
  await page.addInitScript(() => {
    window.AudioContext = class extends window.AudioContext {
      createDynamicsCompressor() {
        const compressor = super.createDynamicsCompressor()
        const analyser = this.createAnalyser()
        analyser.fftSize = 8192
        compressor.connect(analyser)
        window.measurePeak = () => {
          const samples = new Float32Array(analyser.fftSize)
          analyser.getFloatTimeDomainData(samples)
          return Math.max(...samples.map(v=>Math.abs(v)))
        }
        return compressor
      }
    }
  })
  await page.goto(new URL('../VEYLUNE.html',import.meta.url).href)
  const click = action => page.locator(`button[data-act="${action}"]:visible`).first().click()
  await click('settings')
  await page.waitForFunction(()=>window.measurePeak?.() > .001)
  await click('toggle:muted')
  await page.waitForTimeout(400)
  assert.ok(await page.evaluate(()=>window.measurePeak()) < .0001)
  await click('toggle:muted')
  await page.waitForFunction(()=>window.measurePeak?.() > .001)
  await click('back')
  await click('journal')
  await page.locator('#seed-form input').fill('93')
  await page.locator('#seed-form button').click()
  await page.locator('#play:not([inert]) #world').waitFor()
  const turn = () => page.evaluate(()=>JSON.parse(localStorage.getItem('veylune.run.v1')).turn)
  await page.keyboard.down('ArrowDown')
  await page.waitForTimeout(940)
  await page.keyboard.up('ArrowDown')
  assert.equal(await turn(),1,'held movement must stop at the first chest')
  await page.keyboard.press('Escape')
  await page.waitForTimeout(700)
  assert.equal(await turn(),1,'menus must freeze the turn')
  await page.keyboard.press('Escape')
  const clipped = selector => page.locator(selector).evaluateAll(nodes=>nodes.filter(e=>{
    const r=e.getBoundingClientRect()
    return r.width&&r.height&&(r.left < -1||r.right > innerWidth+1||r.top < -1||r.bottom > innerHeight+1)
  }).map(el=>el.dataset.act||el.dataset.dir))
  const sizes = [
    [320,568],[375,667],[390,844],[430,932],[768,1024],[820,1180],
    [568,320],[667,375],[844,390],[1024,768],[1366,768],[1920,1080],
  ]
  for (const [width,height] of sizes) {
    await page.setViewportSize({width,height})
    await page.waitForTimeout(120)
    assert.deepEqual(await clipped('.field-hud button'),[],`HUD at ${width}x${height}`)
    await page.keyboard.press('c')
    await page.locator('#wardrobe:not([inert]) #model').waitFor()
    assert.deepEqual(await clipped('.ward-head button,.studio-tools button'),[],`Studio at ${width}x${height}`)
    await page.keyboard.press('Escape')
  }
  assert.deepEqual(errors,[])
  console.log('Audio, mute, unmute, held movement, pause and controls at 12 screen sizes passed.')
} finally {
  await browser.close()
}
