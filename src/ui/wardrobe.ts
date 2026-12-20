import type { Gear, Player, Slot, Stats } from '../game/types.ts'
import { EQUIPMENT, SLOTS, stats } from '../game/data.ts'
import { icon, iconButton, keycap } from './icons.ts'
import type { Icon } from './icons.ts'
import type { PortraitStudio } from './viewer.ts'
import type { HeroAction } from '../hero/index.ts'

const slotNames:Record<Slot,string> = {weapon:'武器',shield:'盾',outfit:'服'}
const display: [keyof Stats, string, Icon][] = [
  ['attack','攻撃','weapon'],['defense','防御','shield'],['range','射程','target'],['crit','会心','spark'],
]
const noGear = (slot:Slot) => ({name:slot==='weapon'?'素手':slot==='outfit'?'標準の狩衣':'盾なし',description:slot==='outfit'?'標準の衣装に戻ります。装備による能力の補正はありません。':'この装備を外します。',rarity:'標準',attack:0,defense:0,range:0,crit:0})
export function wardrobeMarkup() {
  return `<section id="wardrobe" class="screen" role="dialog" aria-modal="true" aria-label="澪の装い" hidden>
    <div class="studio-back"></div>
    <header class="ward-head">
      <h2 id="ward-title"></h2>
      <button class="dismiss" data-act="back">${icon('close')}閉じる ${keycap('Esc')}</button>
    </header>
    <div class="studio">
      <div class="ground"></div>
      <canvas id="model" aria-label="月城澪の3Dモデル。横にドラッグで回転"></canvas>
      <div class="studio-tools">
        ${iconButton('rotate-left','prev','左へ回転','←')}
        <button data-act="portrait" aria-label="顔と全身を切り替える">${icon('zoom')}<span>拡大</span></button>
        <button data-act="pose" aria-label="動きを見る">${icon('weapon')}<span>試し斬り</span></button>
        ${iconButton('rotate-right','next','右へ回転','→')}
      </div>
      <p class="drag-hint">${icon('rotate')} ドラッグで回転</p>
    </div>
    <div class="ward-sheet" id="sheet"></div>
  </section>`
}

export class Wardrobe {
  studio?: PortraitStudio
  private player!: Player
  private gear!: Gear
  private focus: Slot = 'weapon'
  private candidate = 0
  private gallery = false
  private version = 0
  get active() { return !document.getElementById('wardrobe')!.hidden }
  get preview() { return { ...this.gear, [this.focus]:this.candidate } }
  async open(p:Player, gallery:boolean) {
    const request=++this.version
    this.player=p
    this.gear={...p.gear}
    this.focus='weapon'
    this.candidate=this.gear.weapon
    this.gallery=gallery
    document.getElementById('wardrobe')!.hidden=false
    document.getElementById('ward-title')!.textContent=gallery?'澪の装い':'装備の変更'
    this.render()
    if(!this.studio) {
      const { PortraitStudio } = await import('./viewer.ts')
      const studio=await PortraitStudio.create(document.getElementById('model') as HTMLCanvasElement)
      if(this.version!==request){studio.dispose();return}
      this.studio=studio
    }
    this.studio.reset()
    this.render()
  }
  close() {
    ++this.version
    document.getElementById('wardrobe')!.hidden=true
  }
  showFace() {
    this.studio?.zoom()
  }
  equipped(p:Player) {
    this.player=p
    this.gear={...p.gear}
    this.candidate=p.gear[this.focus]
    this.render()
    this.studio?.play(this.focus==='shield'?'guard':'use')
  }
  select(slot:Slot) {
    this.focus=slot
    this.candidate=this.gear[slot]
    this.render('slot:'+slot)
  }
  previewItem(index:number) {
    if(index < -1 || index>2 || (!this.gallery && index!==-1 && !this.player.owned[this.focus].includes(index))) return
    this.candidate=index
    if(this.gallery) this.gear[this.focus]=index
    this.studio?.zoom(false)
    this.render('choice:'+index)
  }
  get selection() {return {slot:this.focus,index:this.candidate}}
  get pose():HeroAction {return this.focus==='shield'?'guard':this.focus==='outfit'?'victory':'attack'}
  get isGallery(){return this.gallery}
  render(restore='') {
    const slot=this.focus, preview=this.preview, index=this.candidate
    const current=this.gear[slot]
    const list=EQUIPMENT[slot]
    const piece=list[index] ?? noGear(slot)
    this.studio?.equip(preview)
    const numbers=stats(this.player,this.gallery?{weapon:0,shield:0,outfit:0}:this.gear)
    const next=stats(this.player,preview)
    const options=this.gallery?[0,1,2]:this.player.owned[slot]
    const panel=document.getElementById('sheet')!
    const poseButton=document.querySelector<HTMLElement>('[data-act=pose]')!
    poseButton.setAttribute('aria-label',slot==='weapon'?'試し斬り':slot==='shield'?'防御':'決め姿')
    poseButton.innerHTML=slot==='weapon'?icon('weapon')+'<span>試し斬り</span>':slot==='shield'?icon('shield')+'<span>防御</span>':icon('spark')+'<span>決め姿</span>'
    const traits=display.filter(([stat])=>piece[stat]>0).map(([stat,label])=>`${label} ${stat==='range'?'':'+'}${piece[stat]}${stat==='crit'?'%':''}`).join('　')
    panel.innerHTML=`<div class="ward-id">
        <h3>月城 澪</h3><span>${this.gallery?'つきしろ みお　／　25歳':'Lv. '+this.player.level+'　HP '+this.player.hp+' / '+this.player.maxHp}</span>
      </div>
      ${this.gallery?'<p class="bio">足跡を月の糸に変える縫い手。十五年前に姿を消した妹の声を追い、水底の宮を訪れた。</p>':''}
      <div class="ward-stats">${display.map(([stat,label,name])=>{
        const d=next[stat]-numbers[stat]
        return `<div><span>${icon(name)}${label}</span><strong>${next[stat]}${stat==='crit'?'%':''}</strong>${d ? `<small class="${d>0?'cyan':'red'}">${d>0?'+':''}${d}</small>`:''}</div>`
      }).join('')}</div>
      <div class="slot-tabs">${SLOTS.map(type=>`<button data-act="slot:${type}" aria-pressed="${type===slot}"><span>${icon(type)} ${slotNames[type]}</span><b>${EQUIPMENT[type][this.gear[type]]?.name??noGear(type).name}</b></button>`).join('')}</div>
      <div class="pieces">${list.map((candidate,i)=>{
        const owned=options.includes(i)
        const equipped=i===current
        return `<button class="piece rarity-${i}" data-act="choice:${i}" aria-pressed="${index===i}" ${owned?'':'disabled'}>
          ${icon(owned?slot:'gem')}<span>${owned?candidate.name:'未入手'}</span>
          <small>${equipped ? (this.gallery?'試着中':'装備中') : owned?candidate.rarity:''}</small>
        </button>`
      }).join('')}</div>
      <div class="piece-desc">
        <h4>${piece.name}<small>${piece.rarity}</small></h4>
        <strong>${traits}</strong><p>${piece.description}</p>
      </div>
      <div class="ward-foot">
      ${this.gallery ? `<span class="fine">鑑賞用の試着です。冒険には持ち込めません。</span><button class="secondary" data-act="reset-look">初期装備</button>` :
        `<button class="secondary" data-act="remove" ${current===-1?'disabled':''}>外す</button>
        <button class="primary" data-act="wear" ${index===current?'disabled':''}>${index===current?'装備中':'装備する'}</button>`}
      </div>`
    const selected=restore?panel.querySelector<HTMLButtonElement>(`[data-act="${restore}"]`):null
    if (selected) selected.focus({preventScroll:true})
    else if (!document.getElementById('wardrobe')!.contains(document.activeElement)) {
      panel.querySelector<HTMLButtonElement>('[aria-pressed=true]')?.focus({preventScroll:true})
    }
  }
  reset() {
    this.gear={weapon:0,shield:0,outfit:0}
    this.candidate=0
    this.studio?.reset()
    this.render()
  }
}
