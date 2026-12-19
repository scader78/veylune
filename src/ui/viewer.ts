import * as T from 'three'
import { createHero } from '../hero/index.ts'
import type { Hero, HeroAction } from '../hero/index.ts'
import type { Gear } from '../game/types.ts'

/** A second view of the shared, immutable GLB, with its own pose and lights. */
export class PortraitStudio {
  private renderer: T.WebGLRenderer
  private scene = new T.Scene()
  private camera = new T.PerspectiveCamera(27,1,.12,20)
  private avatar: Hero
  private canvas: HTMLCanvasElement
  private goal = -.31
  private yaw = -.31
  private magnify = 0
  private focus = 0
  private ratio = 1
  private dragging?: {id:number;x:number;y:number;goal:number}

  static async create(canvas:HTMLCanvasElement) {
    const avatar = await createHero()
    try { return new PortraitStudio(canvas,avatar) }
    catch(err) {avatar.dispose();throw err}
  }
  private constructor(canvas: HTMLCanvasElement, avatar: Hero) {
    this.avatar = avatar
    this.canvas = canvas
    this.renderer = new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'})
    this.renderer.setClearColor(0,0)
    const main = new T.DirectionalLight(0xffebd6,2.07)
    main.position.set(-2.4,4.2,4)
    const rim = new T.DirectionalLight(0x95eeff,3.4)
    rim.position.set(2,3.5,-3)
    const fill = new T.DirectionalLight(0xffdfcc,.65)
    fill.position.set(2.1,1.5,2.4)
    const ambient = new T.HemisphereLight(0xd5efff,0xbbaac1,1.55)
    this.scene.add(avatar.root,main,rim,fill,ambient)
    canvas.onpointerdown = e => {
      if (e.button !== 0) return
      this.dragging = {id:e.pointerId,x:e.clientX,y:e.clientY,goal:this.goal}
      canvas.setPointerCapture(e.pointerId)
    }
    canvas.onpointermove = e=>{
      const d = this.dragging
      if (d && d.id === e.pointerId) this.goal=d.goal+(e.clientX-d.x)*6/Math.max(220,canvas.clientWidth)
    }
    canvas.onlostpointercapture = ()=>{this.dragging=undefined}
    canvas.onwheel = e => {e.preventDefault();this.zoom(e.deltaY<0)}
    this.resize()
  }

  equip(gear: Gear) {this.avatar.equip(gear)}
  play(action: HeroAction) {this.avatar.play(action)}
  rotate(delta: number) {this.goal+=delta}
  zoom(yes = this.magnify === 0) {
    this.magnify = yes?1:0
    document.getElementById('wardrobe')!.classList.toggle('portrait-mode',yes)
    const btn=document.querySelector<HTMLButtonElement>('[data-act="portrait"]')
    if (btn) {
      btn.setAttribute('aria-pressed',String(yes))
      const label=btn.querySelector('span')
      if(label) label.textContent=yes?'全身':'拡大'
    }
  }
  reset() {
    this.dragging=undefined
    this.goal=this.yaw=-.31
    this.focus=0
    this.zoom(false)
    this.avatar.play('idle')
    this.resize()
  }
  resize() {
    const w=Math.max(1,this.canvas.clientWidth), h=Math.max(1,this.canvas.clientHeight)
    this.ratio = w/h
    this.renderer.setPixelRatio(Math.min(devicePixelRatio,2,Math.sqrt(2_800_000/(w*h))))
    this.renderer.setSize(w,h,false)
    this.camera.aspect=this.ratio
    this.camera.updateProjectionMatrix()
  }
  frame(dt: number) {
    const damp = document.documentElement.dataset.motion === 'off' ? 1 : 1-Math.exp(-dt*17)
    this.yaw+=(this.goal-this.yaw)*damp
    this.focus+=(this.magnify-this.focus)*damp
    this.avatar.root.rotation.y=this.yaw
    this.avatar.update(dt)
    const fullSpan=Math.max(2.16,2.15/this.ratio)
    const aim = T.MathUtils.lerp(.95,1.605,this.focus)
    const span=T.MathUtils.lerp(fullSpan,Math.max(.535,.5/this.ratio),this.focus)
    const center=-.105*(1-this.focus)
    this.camera.position.set(center,aim+.027,span/(2*Math.tan(Math.PI*27/360)))
    this.camera.lookAt(center,aim,0)
    this.renderer.render(this.scene,this.camera)
  }
  dispose() {
    this.avatar.dispose()
    this.renderer.dispose()
  }
}
