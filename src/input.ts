import type { Action } from './game/types.ts'
import { dirs } from './ui/hud.ts'
import { padButton, padButtons, padDirection, standardGamepad } from './gamepad.ts'

type Handlers = {
  mode:()=> 'home'|'run'|'panel'|'studio'|'busy'
  command:(id:string)=>void
  action:(a:Action)=>boolean
  fast:()=>boolean
  pick:(x:number,y:number,face:boolean)=>void
  unlock:()=>void
}
const arrows:Record<string,number> = {
  ArrowUp:1,ArrowDown:7,ArrowLeft:3,ArrowRight:5, KeyW:1,KeyS:7,KeyA:3,KeyD:5,
  Numpad7:0,Numpad8:1,Numpad9:2,Numpad4:3,Numpad6:5,Numpad1:6,Numpad2:7,Numpad3:8,
}
const hotkeys:Record<string,string> = {
  Space:'attack', KeyZ:'attack', KeyX:'wait', Period:'wait', Numpad5:'wait',
  KeyE:'skill', KeyC:'equip',KeyI:'bag',KeyB:'bag', KeyQ:'potion', Digit1:'potion',Digit2:'use:dew',Digit3:'use:seal',
  KeyL:'log', KeyH:'guide', KeyV:'zoom', Tab:'map', Escape:'pause', Enter:'stairs', NumpadEnter:'stairs',
}
const diagonal:Record<number,number> = {1:2,5:8,7:6,3:0}
const selectables='button:not(:disabled),input:not(:disabled),[tabindex="0"]:not(:disabled)'

function focusable(root:HTMLElement) {
  return Array.from(root.querySelectorAll<HTMLElement>(selectables)).filter(el=>el.offsetWidth>0&&el.offsetHeight>0)
}

function moveFocus(root:HTMLElement,delta:number,gamepad=false) {
  const nodes=focusable(root)
  if (!nodes.length) return
  const focused = root.contains(document.activeElement) ? document.activeElement : root.querySelector('.chosen')
  const index = nodes.indexOf(focused as HTMLElement)
  const next=index===-1&&gamepad ? nodes[0] : nodes[(Math.max(index,0)+delta+nodes.length)%nodes.length]
  next.focus({preventScroll:true})
  next.scrollIntoView({block:'nearest',inline:'nearest'})
}

export function bindInput(events:Handlers) {
  const face=document.querySelector<HTMLButtonElement>('[data-act=face]')!
  let aiming=false
  let held:{code:string;button?:HTMLElement;pointer?:number;timer:number}|undefined
  function setAiming(value:boolean) {
    aiming=value
    face.setAttribute('aria-pressed',String(value))
  }
  function release() {
    if(!held) return
    clearTimeout(held.timer)
    held.button?.classList.remove('pressed')
    held=undefined
  }
  function start(i:number,code:string,turnOnly:boolean,button?:HTMLElement,pointer?:number) {
    if (held || events.mode()!=='run') return
    const [dx,dy]=dirs[i]
    if(turnOnly||aiming) {
      setAiming(false)
      events.action({type:'face',dx,dy})
      return
    }
    function run() {
      if (events.mode()!=='run' || !events.action({type:'move',dx,dy})) {release();return}
      if(held) held.timer=window.setTimeout(run,events.fast()?123:195)
    }
    if(!events.action({type:'move',dx,dy})) return
    button?.classList.add('pressed')
    held={code,pointer,button,timer:window.setTimeout(run,events.fast()?220:340)}
  }
  const page=document.documentElement
  let pad:Gamepad|undefined
  let previousButtons=0, previousDirection=4
  let previousMode:ReturnType<Handlers['mode']>|undefined
  let nextMenuMove=Infinity
  let requireNeutral=false
  const clearGamepadHint=()=>delete page.dataset.input
  function resetGamepad() {
    if(pad)requireNeutral=true
    if(held?.code==='gamepad')release()
    previousButtons=0
    previousDirection=4
    nextMenuMove=Infinity
  }
  function suspendInput() {
    resetGamepad()
    release()
  }
  window.addEventListener('blur',suspendInput)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)suspendInput()})
  window.addEventListener('gamepaddisconnected',e=>{
    if(e.gamepad.index!==pad?.index)return
    resetGamepad()
    pad=undefined
    clearGamepadHint()
  })
  window.addEventListener('keyup',e=>{if(e.code===held?.code)release()})
  const pointerUp=(e:PointerEvent)=>{if(e.pointerId===held?.pointer)release()}
  document.addEventListener('pointercancel',pointerUp,true)
  document.addEventListener('pointerup',pointerUp,true)
  document.addEventListener('pointerdown',e=>{
    clearGamepadHint()
    events.unlock()
    if(e.button!==0) return
    const target=(e.target as HTMLElement).closest<HTMLElement>('[data-dir]')
    if(!target || events.mode()!=='run') return
    e.preventDefault()
    target.setPointerCapture(e.pointerId)
    start(Number(target.dataset.dir),'pointer',e.shiftKey,target,e.pointerId)
  })
  document.addEventListener('click',e=>{
    const target = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-act]')
    if(!target || target.disabled || events.mode()==='busy')return
    release()
    if(target===face){setAiming(!aiming);return}
    setAiming(false)
    events.command(target.dataset.act!)
  })
  const canvas=document.getElementById('world')!
  canvas.addEventListener('click',e=>{
    if(events.mode()!=='run') return
    events.pick(e.clientX,e.clientY,e.shiftKey||aiming)
    setAiming(false)
  })
  canvas.addEventListener('contextmenu',e=>{
    e.preventDefault()
    if(events.mode()==='run')events.pick(e.clientX,e.clientY,true)
  })
  document.addEventListener('keydown',e=>{
    if(e.altKey||e.metaKey || e.isComposing) return
    if(e.ctrlKey && !e.code.startsWith('Arrow')) return
    clearGamepadHint()
    const mode=events.mode()
    if(mode==='busy') return
    const input=e.target instanceof HTMLInputElement
    if(input && e.code!=='Escape' && e.code!=='Tab')return
    events.unlock()
    if(e.code==='KeyM'||e.code==='KeyF') {
      if(!e.repeat)events.command(e.code==='KeyM'?'sound':'full')
      e.preventDefault()
      return
    }
    if(mode==='run') {
      const direction=arrows[e.code]
      if (direction!=null) {
        e.preventDefault()
        if(!e.repeat) start(e.ctrlKey?(diagonal[direction]??direction):direction,e.code,e.shiftKey)
      } else if(hotkeys[e.code]) {
        e.preventDefault()
        if(e.repeat)return
        release()
        setAiming(false)
        events.command(hotkeys[e.code])
      }
      return
    }
    if(mode==='home') {
      const nav=document.getElementById('title-actions')!
      if(e.code==='ArrowUp'||e.code==='ArrowDown') {
        e.preventDefault();moveFocus(nav,e.code==='ArrowUp'?-1:1)
      } else if(e.code==='Enter'||e.code==='Space'){
        if(e.target instanceof HTMLButtonElement) return
        e.preventDefault()
        if(!e.repeat) (nav.querySelector('.chosen') as HTMLButtonElement)?.click()
      } else if(e.code==='KeyH'&&!e.repeat)events.command('guide')
      else if(e.code==='KeyR'&&!e.repeat)events.command('journal')
      return
    }
    if (e.code==='Escape'||(mode==='studio' && e.code==='KeyC')) {
      e.preventDefault()
      if(!e.repeat)events.command('back')
      return
    }
    if(mode==='studio'&&(e.code==='ArrowRight'||e.code==='ArrowLeft')){
      e.preventDefault();events.command(e.code==='ArrowLeft'?'rotate-left':'rotate-right');return
    }
    const panel=document.getElementById('overlay')!.dataset.panel
    if(mode==='panel' && ((panel==='pause' && ['KeyI','KeyB','KeyC','Tab','KeyL','KeyH'].includes(e.code) && !e.shiftKey) ||
      (panel==='bag' && e.code==='KeyC'))) {
      e.preventDefault()
      if(!e.repeat)events.command(hotkeys[e.code])
      return
    }
    if (mode==='panel' && (panel==='map'&&e.code==='Tab' || panel==='bag'&&(e.code==='KeyI'||e.code==='KeyB') || panel==='guide'&&e.code==='KeyH'||panel==='log'&&e.code==='KeyL')) {
      e.preventDefault()
      if(!e.repeat)events.command('back')
      return
    }
    if (mode==='panel' && panel==='bag' && /^Digit[123]$/.test(e.code)){
      e.preventDefault(); if(!e.repeat)events.command(hotkeys[e.code]);return
    }
    if(e.code==='Tab'||e.code==='ArrowDown'||e.code==='ArrowUp'||e.code==='ArrowLeft'||e.code==='ArrowRight') {
      const root=document.getElementById(mode==='studio'?'wardrobe':'overlay')!
      if(e.code!=='Tab' && (e.target as HTMLElement).classList?.contains('scroll'))return
      e.preventDefault()
      moveFocus(root, (e.shiftKey||e.code==='ArrowUp'||e.code==='ArrowLeft')?-1:1)
    }
  })
  function pollGamepad(time:number, dt:number) {
    if(document.hidden||!document.hasFocus())return
    const current=standardGamepad(pad)
    if(pad&&(current?.index!==pad.index||current.id!==pad.id)) {
      resetGamepad()
      clearGamepadHint()
    }
    pad=current
    if(!pad)return

    const mode=events.mode()
    const buttons=padButtons(pad)
    const direction=padDirection(pad,previousDirection!==4)
    const directionChanged=direction!==previousDirection
    const justPressed=buttons&~previousButtons
    const facingChanged=!!((buttons^previousButtons)&(1<<padButton.lb))
    const pressed=(button:number)=>!!(justPressed&(1<<button))
    if(mode!==previousMode)nextMenuMove=Infinity
    previousButtons=buttons
    previousDirection=direction
    previousMode=mode
    if(requireNeutral) {
      if(!buttons&&direction===4)requireNeutral=false
      return
    }
    if(mode==='busy')return
    if(justPressed||(directionChanged&&direction!==4)) {
      page.dataset.input='gamepad'
      events.unlock()
    }

    if(mode==='run') {
      if((directionChanged||facingChanged)&&held?.code==='gamepad')release()
      const action=runPadCommands.find(([button])=>pressed(button))
      if(action) {
        release()
        setAiming(false)
        events.command(action[1])
      } else if(direction!==4&&(directionChanged||facingChanged)) {
        start(direction,'gamepad',!!(buttons&(1<<padButton.lb)))
      }
      return
    }

    const root=document.getElementById(mode==='home'?'title':mode==='studio'?'wardrobe':'overlay')!
    if(mode!=='home'&&(pressed(padButton.east)||pressed(padButton.start))) {
      events.command('back')
      return
    }
    if(mode==='studio'&&(pressed(padButton.lb)||pressed(padButton.rb))) {
      events.command(pressed(padButton.lb)?'rotate-left':'rotate-right')
      return
    }
    if(pressed(padButton.south)) {
      const active=document.activeElement
      const target=root.contains(active) ? active : root.querySelector('.chosen') ?? focusable(root)[0]
      if(target instanceof HTMLButtonElement&&!target.disabled)target.click()
      return
    }
    if(direction!==4&&(directionChanged||time>=nextMenuMove)) {
      nextMenuMove=time+(directionChanged?330:130)
      const [dx,dy]=dirs[direction]
      const active=document.activeElement
      if(dx&&!dy&&active instanceof HTMLInputElement&&active.type==='range'&&root.contains(active)) {
        dx<0 ? active.stepDown() : active.stepUp()
        active.dispatchEvent(new Event('input',{bubbles:true}))
      } else moveFocus(root,dy||dx,true)
    }
    const scroll=pad.axes[3]??0
    if(mode==='panel'&&Math.abs(scroll)>.3) {
      const active=document.activeElement
      const area=root.contains(active) ? active?.closest('.scroll') : null
      const target=area??root.querySelector('.scroll')
      target?.scrollBy(0,scroll*dt*570)
    }
  }

  return {releaseInput:()=>{release();setAiming(false)},pollGamepad}
}

const runPadCommands:[number,string][] = [
  [padButton.start,'pause'],[padButton.select,'map'],[padButton.lt,'equip'],[padButton.rt,'stairs'],
  [padButton.west,'bag'],[padButton.north,'skill'],[padButton.south,'attack'],[padButton.east,'wait'],
  [padButton.rb,'potion'],[padButton.leftStick,'zoom'],
]
