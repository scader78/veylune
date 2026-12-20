import './ui/base.css'
import './ui/title.css'
import './ui/panels.css'
import './ui/hud.css'
import './ui/mobile.css'
import './ui/wardrobe.css'
import { FLOOR_NAMES, newGame, step } from './game/index.ts'
import type { Action, GameState, Item, Slot } from './game/types.ts'
import { type Preferences, preferences, savedRun, hasUnreadableSave, saveRun, storePrefs, finish } from './storage.ts'
import { bindInput } from './input.ts'
import { Soundscape } from './audio.ts'
import { titleMarkup, titleChoices } from './ui/title.ts'
import { fieldMarkup, renderHud, standingOnStairs, announce, toast } from './ui/hud.ts'
import { wardrobeMarkup, Wardrobe } from './ui/wardrobe.ts'
import { chapters, showPanel, type Panel } from './ui/panels.ts'
import { icon } from './ui/icons.ts'
import type { World } from './world/index.ts'

const $ = (id:string) => document.getElementById(id)!
const pref = preferences()
const sound = new Soundscape(pref)
const dress = new Wardrobe()
const panels:Panel[] = []
let state:GameState|undefined
let recentGear:{slot:Slot,index:number}|undefined
let world:World|undefined
let loading=false, ending=false, saveWarning=false
let seed:number|undefined
let blockedUntil=0
let endingTimer=0, flashTimer=0
let tab=0

$('app').innerHTML=titleMarkup()+fieldMarkup()+wardrobeMarkup()+`
  <div id="overlay" hidden></div>
  <div id="toast" role="status" aria-live="polite" hidden></div>
  <div id="loading" hidden role="status"><div>${icon('skill')}水鏡をひらいています</div></div>`

const mode=()=> loading||ending?'busy':dress.active?'studio':panels.length?'panel':state?'run':'home'

function applyPrefs() {
  sound.configure()
  document.documentElement.dataset.motion=pref.motion?'on':'off'
  document.documentElement.dataset.pad=pref.pad?'on':'off'
  world?.setZoom(pref.zoom)
  const btn=document.querySelector<HTMLButtonElement>('[data-act=sound]')!
  btn.innerHTML=icon(pref.muted?'mute':'sound')
  const action=pref.muted?'音を出す':'消音'
  btn.setAttribute('aria-label',action)
  btn.setAttribute('aria-pressed',String(pref.muted))
  btn.title=action+' (M)'
}

function layers() {
  const panel=panels.length>0&&!dress.active
  $('title').hidden=!!state||dress.active
  $('play').hidden=!state||dress.active
  $('overlay').hidden=!panel
  $('loading').hidden=!loading
  $('title').inert=$('play').inert=panel||loading||ending
  $('wardrobe').inert=loading
}

function openPanel(name:Panel,restore='') {
  releaseInput()
  if(name!==panels.at(-1)) {
    if(name==='guide')tab=0
    panels.push(name)
  }
  layers()
  showPanel(name,state,pref,tab,restore)
  sound.cue('open')
}

function dismissAll() {
  panels.length=0
  if(dress.active)dress.close()
  layers()
  if(state)world?.resize()
  toast('')
}

function back() {
  if((panels.at(-1)==='result'||panels.at(-1)==='failure') && !dress.active)return
  sound.cue('cancel')
  const from=panels.at(-1)
  if(dress.active) dress.close()
  else panels.pop()
  const next=panels.at(-1)
  layers()
  if(next) showPanel(next,state,pref,tab,from)
  else if(state) world?.resize()
  else document.querySelector<HTMLButtonElement>('#title-actions .chosen')?.focus({preventScroll:true})
}

function home() {
  clearTimeout(endingTimer)
  ending=false
  state=undefined
  markNewGear()
  releaseInput()
  dismissAll()
  $('announcement').hidden=true
  $('skill-flash').hidden=true
  const save=savedRun()
  titleChoices(save ? {floor:save.floor,level:save.player.level} : null)
  sound.location(0)
}

function markNewGear(item?:{slot:Slot,index:number}) {
  recentGear=item
  const control=document.querySelector<HTMLButtonElement>('.cmd-equip')!
  control.classList.toggle('new-gear',!!item)
  control.setAttribute('aria-label',item?'装備　新しい品を確認':'装備')
  control.title=item?'新しい装備を試す (C)':'装備 (C)'
}

function store() {
  if(!state)return
  const ok=saveRun(state)
  if(!ok&&!saveWarning) toast('ブラウザへの保存ができません。再読み込みやタブを閉じると未保存の進行を失います。',5000)
  else if(ok&&saveWarning)toast('自動保存を再開しました。')
  saveWarning=!ok
}

function failure(reason: unknown) {
  console.error('VEYLUNE',reason)
  loading=false
  ending=false
  releaseInput()
  dismissAll()
  openPanel('failure')
}

async function enter(next:GameState, resume=false) {
  if(loading)return
  releaseInput()
  loading=true
  dismissAll()
  $('play').hidden=false
  sound.cue('start')
  try {
    const {createWorld}=await import('./world/index.ts')
    world??=await createWorld($('world') as HTMLCanvasElement)
    world.resize()
    world.setZoom(pref.zoom)
    world.sync(next,[])
    world.update(.016)
    state=next
    markNewGear()
    blockedUntil=0
    ending=false
    sound.location(state.floor)
    loading=false
    layers()
    store()
    renderHud(state)
    if(resume)announce('探索を再開　・　地下'+state.floor+'階',FLOOR_NAMES[state.floor-1])
    else announce('地下 一 階',FLOOR_NAMES[0],4900,chapters[0])
  } catch(error) {failure(error)}
}

async function outfit(gallery:boolean) {
  releaseInput()
  loading=true
  sound.cue('open')
  layers()
  try {
    await dress.open(gallery?newGame(0).player:state!.player,gallery)
    loading=false
    layers()
    if(!gallery&&recentGear) {
      dress.select(recentGear.slot)
      dress.previewItem(recentGear.index)
      markNewGear()
    } else {
      $('sheet').querySelector<HTMLButtonElement>('.slot-tabs [aria-pressed=true]')?.focus({preventScroll:true})
    }
  } catch(error) {failure(error)}
}

function act(action:Action):boolean {
  if(!state||state.phase!=='playing'||loading||ending||!world)return false
  const now=performance.now()
  if(now<blockedUntil && action.type!=='equip' && action.type!=='face' && action.type!=='use')return false
  const result=step(state,action)
  if (result.reason) {
    if(action.type!=='move') {
      toast(result.reason,1450)
      sound.cue('deny')
    }
    return false
  }
  const events=result.events
  for(const event of events) {
    const loot=event.loot
    if(loot?.kind==='gear'&&!state.player.owned[loot.slot].includes(loot.index)) {
      markNewGear({slot:loot.slot,index:loot.index})
    }
  }
  state=result.state
  if(action.type==='use')dismissAll()
  sound.react(events,state.player.gear.weapon)
  world.sync(state,events)
  renderHud(state)
  const hit = events.some(e=>e.type==='damage' && e.actor===0)
  const strike = events.some(e=>e.type==='attack' && e.actor===0)
  if(result.spent) {
    const duration = action.type==='skill' ? 540 : action.type==='stairs'?300 : strike||hit ? 203 : 87
    blockedUntil=now+duration*(pref.fast?.8:1)
  }
  if (hit&&pref.motion) {
    const el=$('hit-flash')
    el.classList.remove('flash')
    void el.offsetWidth
    el.classList.add('flash')
  }
  const levelUp=events.some(e=>e.type==='level')
  const cutIn=action.type==='skill' && pref.motion
  if (cutIn) {
    clearTimeout(flashTimer)
    $('skill-flash').querySelector('small')!.textContent=levelUp?'レベル '+state.player.level+' に上昇':''
    $('skill-flash').hidden=false
    flashTimer=window.setTimeout(()=>$('skill-flash').hidden=true,670)
  }
  if (action.type==='stairs') {
    sound.location(state.floor)
    announce(`地下 ${state.floor} 階`,FLOOR_NAMES[state.floor-1],4700,chapters[state.floor-1])
  } else if(levelUp&&!cutIn) announce('月の加護','レベル '+state.player.level,1250)
  else $('announcement').hidden=true
  if (state.phase!=='playing') {
    releaseInput()
    ending=true
    const savedResult=finish(state)
    $('announcement').hidden=true
    endingTimer=window.setTimeout(()=>{
      ending=false
      openPanel('result')
      if(!savedResult)toast('今回の結果をブラウザへ保存できませんでした。',4300)
    },pref.motion ? 1150:280)
    return false
  }
  store()
  if (action.type==='equip' && dress.active) dress.equipped(state.player)
  return !hit && !strike && !standingOnStairs(state) && !events.some(e=>e.type==='pickup'||e.type==='warning')
}

function chooseSeed(n?:number) {
  seed=n
  if (savedRun() || hasUnreadableSave()) openPanel('replace')
  else void enter(newGame(seed))
}
async function fullScreen() {
  try {
    if(document.fullscreenElement)await document.exitFullscreen()
    else if(document.fullscreenEnabled)await document.documentElement.requestFullscreen()
    else toast('このブラウザで全画面表示は使えません。')
  } catch {toast('全画面に切り替えられませんでした。')}
}

function command(id:string) {
  if(loading||ending)return
  const [name,arg] = id.split(':')
  switch(name) {
    case 'new':chooseSeed();break
    case 'seed':chooseSeed(Number(arg));break
    case 'replace-ok':void enter(newGame(seed));break
    case 'continue': {
      const game=savedRun()
      if (game) void enter(game,true)
      else {home();toast('保存された冒険を読み込めません。')}
      break
    }
    case 'home':home();break
    case 'journal':openPanel('records');break
    case 'back':back();break
    case 'pause':case 'guide':case 'bag':case 'map':case 'log':case 'settings':case 'records':
      openPanel(name);break
    case 'guide-tab':
      tab=Number(arg);showPanel('guide',state,pref,tab,id);break
    case 'gallery':case 'equip':void outfit(name==='gallery');break
    case 'attack':case 'wait':case 'skill':case 'stairs':act({type:name});break
    case 'potion':case 'use':act({type:'use',item:name==='potion'?'potion':arg as Item});break
    case 'slot':dress.select(arg as Slot);sound.cue('click');break
    case 'choice':dress.previewItem(Number(arg));sound.cue('pick');break
    case 'wear':case 'remove':
      act({type:'equip',...dress.selection,index:name==='remove'?-1:dress.selection.index});break
    case 'reset-look':dress.reset();sound.cue('cancel');break
    case 'pose':dress.studio?.play(dress.pose);sound.cue('strike');break
    case 'rotate-left':case 'rotate-right':dress.studio?.rotate(name==='rotate-left'?-.62:.62);break
    case 'portrait':dress.showFace();sound.cue('click');break
    case 'full':void fullScreen();break
    case 'sound':case 'toggle':case 'distance':case 'zoom': {
      if(name==='toggle') {
        const setting=arg as 'motion'|'pad'|'muted'|'fast'
        pref[setting]=!pref[setting]
      } else if(name==='distance') pref.zoom=Number(arg)
      else if(name==='zoom') pref.zoom=pref.zoom===1?1.28:pref.zoom===1.28?.8:1
      else pref.muted=!pref.muted
      storePrefs(pref);applyPrefs();sound.unlock();sound.cue('click')
      if(panels.at(-1)==='settings'&&!dress.active)showPanel('settings',state,pref,tab,id)
      if(name==='sound') toast(pref.muted?'消音にしました':'音をオンにしました',1100)
      break
    }
    case 'reload':location.reload();break
  }
}

const {releaseInput,pollGamepad}=bindInput({
  mode, command, action:act, fast:()=>pref.fast, unlock:()=>sound.unlock(),
  pick:(x,y,aim)=>{
    if(!state||!world)return
    const cell=world.pick(x,y)
    if(!cell)return
    const dx=cell.x-state.player.x,dy=cell.y-state.player.y
    if(!dx&&!dy) {act({type:standingOnStairs(state)?'stairs':'wait'});return}
    const ax=Math.abs(dx), ay=Math.abs(dy)
    act({type:aim?'face':'move', dx:ay>ax*2?0:Math.sign(dx),dy:ax>ay*2?0:Math.sign(dy)})
  },
})
$('overlay').addEventListener('input',e=>{
  const range=e.target as HTMLInputElement
  const key=range.dataset.option as keyof Preferences
  if(key!=='music'&&key!=='effects')return
  pref[key]=Number(range.value)
  range.nextElementSibling!.textContent=range.value
  storePrefs(pref);sound.configure()
})
$('overlay').addEventListener('click',e=>{
  if(e.target===$('overlay')&&panels.at(-1)!=='failure')back()
})
$('overlay').addEventListener('submit',e=>{
  e.preventDefault()
  const input=(e.target as HTMLFormElement).querySelector('input')!
  const n=Number(input.value)
  if(!input.value||!Number.isInteger(n)||n<0||n>4294967295){toast('0から4294967295の整数を入力してください。');return}
  chooseSeed(n)
})
document.addEventListener('fullscreenchange',()=>{
  const button=document.querySelector<HTMLButtonElement>('[data-act=full]')
  if(button){
    button.innerHTML=icon(document.fullscreenElement?'contract':'expand')
    button.setAttribute('aria-label',document.fullscreenElement?'全画面を解除':'全画面')
  }
})
function resize() {
  if(dress.active)dress.studio?.resize()
  else if(state)world?.resize()
}
window.addEventListener('resize',resize)
window.visualViewport?.addEventListener('resize',resize)
let previous=0
function tick(time:number) {
  const dt=Math.max(0,Math.min((time-previous)/1000,.12))
  previous=time
  sound.frame()
  try {
    pollGamepad(time,dt)
    if(!document.hidden && !loading) {
      if(dress.active)dress.studio?.frame(dt)
      else if(state&&!panels.length)world?.update(dt)
    }
  } catch (err) { failure(err) }
  requestAnimationFrame(tick)
}
applyPrefs()
home()
if (hasUnreadableSave())toast('保存データが読めません。「はじめから」で新しい冒険を選べます。',5000)
requestAnimationFrame(tick)
