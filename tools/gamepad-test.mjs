import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const browser = await chromium.launch({ channel:'chromium', chromiumSandbox:true })
try {
  const page = await browser.newPage({ viewport:{width:1100,height:650}, reducedMotion:'reduce' })
  page.setDefaultTimeout(15_000)
  const errors = []
  page.on('pageerror',error=>errors.push(error.message))
  await page.addInitScript(()=>{
    let axes = [0,0,0,0], pressed = [], mapping = '', connected = false
    window.virtualPad = (buttons, sticks, layout, online) => {
      pressed = buttons
      axes = sticks
      mapping = layout
      connected = online
    }
    Object.defineProperty(navigator,'getGamepads',{value:()=>{
      if(!connected)return [null]
      return [{ id:'Test controller', index:0, connected:true, mapping, axes,
        buttons:Array.from({length:17},(_,index)=>{
          const down = pressed.includes(index)
          return {pressed:down, value:Number(down)}
        }) }]
    }})
  })
  await page.goto(new URL('../VEYLUNE.html',import.meta.url).href)
  const pad = (buttons=[], axes=[0,0,0,0], mapping='standard', connected=true) =>
    page.evaluate(async args=>{
      window.virtualPad(...args)
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
    },[buttons,axes,mapping,connected])
  const tap = async (...buttons) => { await pad(buttons); await pad() }
  const selected = act => page.waitForFunction(id=>document.activeElement?.dataset.act===id,act)
  const visible = selector => page.locator(selector).waitFor({state:'visible'})
  const action = id => page.locator(`button[data-act="${id}"]:visible`).first()
  const read = () => page.evaluate(()=>JSON.parse(localStorage.getItem('veylune.run.v1')))

  await pad([0],undefined,'')
  assert.equal(await read(),null,'unmapped controllers are ignored')
  assert.equal(await page.locator('html').getAttribute('data-input'),null)
  await tap(13) // D-pad down selects the gallery from the initial title choice.
  await selected('gallery')
  await visible('.gamepad-keys')
  await tap(0)
  await visible('#wardrobe:not([inert])')
  await selected('slot:weapon')
  await tap(15)
  await selected('slot:shield')
  await tap(0)
  assert.equal(await action('slot:shield').getAttribute('aria-pressed'),'true')
  await tap(5) // Rotate in the wardrobe.
  await tap(1)
  await visible('#title')

  // Enter a reproducible seed using the existing text field.
  await action('journal').click()
  await page.locator('#seed-form input').fill('93')
  await tap(13)
  assert.equal(await page.evaluate(()=>document.activeElement?.type),'submit')
  await tap(0)
  await visible('#play:not([inert])')
  await pad([4],[.72,-.72,0,0]) // Face diagonally without spending a turn.
  await pad()
  assert.deepEqual((await read()).player.facing,{x:1,y:-1})
  assert.equal((await read()).turn,0)
  await pad([],[.25,.2,0,0])
  assert.equal((await read()).turn,0,'neutral stick drift must not cause movement')
  await pad([13])
  await page.waitForTimeout(550)
  assert.equal((await read()).turn,1,'holding direction stops when collecting the chest')
  assert.deepEqual((await read()).player.owned.weapon,[0,1])
  await pad()

  await tap(6)
  await visible('#wardrobe:not([inert])')
  await selected('choice:1')
  await tap(13) // The unowned weapon is skipped.
  await selected('remove')
  await tap(13)
  await selected('wear')
  await tap(0)
  assert.equal((await read()).player.gear.weapon,1)
  assert.equal((await read()).turn,1)
  await tap(1)
  await tap(2)
  await visible('.panel-bag')
  await tap(1)
  await tap(8)
  await visible('.panel-map')
  await tap(1)

  await pad([9,13]) // Holding down while opening the menu must not change selection.
  await visible('.panel-pause')
  await page.waitForTimeout(480)
  await selected('back')
  await pad()
  for(let i=0;i<6;i++)await tap(13)
  await selected('settings')
  await tap(0)
  await visible('.panel-settings')
  await tap(13)
  await tap(15)
  assert.equal(await page.locator('[data-option=music]').inputValue(),'36')
  await tap(1)
  await tap(1)

  await pad([1])
  await page.waitForTimeout(550)
  assert.equal((await read()).turn,2,'a held defense button spends one turn')
  await pad([],undefined,'standard',false)
  await pad([1])
  assert.equal((await read()).turn,2,'a still-held button is ignored on reconnect')
  await pad()
  await tap(1)
  assert.equal((await read()).turn,3,'controller works again once released')

  await page.keyboard.press('Escape')
  await visible('.panel-pause')
  assert.equal(await page.locator('html').getAttribute('data-input'),null)
  await tap(1)
  await tap(2)
  await visible('.panel-bag')
  await tap(13)
  await selected('use:dew')
  await tap(0)
  assert.equal((await read()).player.charge,6)
  await page.waitForTimeout(250) // Wait out the item use and nearby enemies' attack animations.
  await tap(3)
  assert.equal((await read()).player.charge,0,'north button spends the charge on Moon Thread')
  assert.equal((await read()).turn,5)

  // Start a normal saved run from an actual stair tile to exercise the trigger
  // without forcing the browser test to navigate the whole map.
  const stairSave=await read()
  Object.assign(stairSave.player,stairSave.map.stairs,{trail:[]})
  stairSave.enemies=stairSave.enemies.filter(e=>e.x!==stairSave.player.x||e.y!==stairSave.player.y)
  stairSave.loot=stairSave.loot.filter(item=>item.x!==stairSave.player.x||item.y!==stairSave.player.y)
  await page.evaluate(save=>localStorage.setItem('veylune.run.v1',JSON.stringify(save)),stairSave)
  await page.reload()
  await visible('#title')
  await tap(0)
  await visible('#play:not([inert])')
  await tap(7)
  assert.equal((await read()).floor,2,'right trigger descends the stairs')
  assert.deepEqual(errors,[])
  console.log('Gamepad verified: menus, equipment, movement, held inputs, reconnection, Moon Thread and stairs.')
} finally {
  await browser.close()
}
