import type { Preferences } from './storage.ts'
import type { GameEvent } from './game/types.ts'

type Cue = 'click'|'open'|'cancel'|'start'|'finish'|'strike'|'pick'|'deny'
const phrases = [
  [69,0,76,74,72,0,69,64,67,0,72,0,74,72,0,0],
  [65,0,69,0,72,74,76,0,79,0,76,74,72,0,69,0],
  [62,0,69,67,65,0,64,0,62,0,64,65,69,0,72,0],
  [64,0,69,0,71,72,76,0,74,0,71,0,68,0,0,0],
]
const hz = (midi:number) => 440 * Math.pow(2,(midi-69)/12)

/** Original plucked bell melody and action effects, synthesized locally. */
export class Soundscape {
  private ctx?: AudioContext
  private mix?: GainNode
  private music?: GainNode
  private effects?: GainNode
  private air?: AudioBuffer
  private next = 0
  private index = 0
  private floor = 0
  private prefs: Preferences

  constructor(prefs: Preferences) {
    this.prefs = prefs
    document.addEventListener('visibilitychange',()=>{
      if(document.hidden) void this.ctx?.suspend().catch(()=>{})
      else if(this.ctx) this.unlock()
    })
  }

  unlock() {
    if (typeof AudioContext==='undefined' || document.hidden || this.prefs.muted) return
    if (!this.ctx) {
      try {
        const ctx = new AudioContext()
        const master = ctx.createDynamicsCompressor()
        master.threshold.value = -16
        master.knee.value = 15
        master.ratio.value = 6
        master.connect(ctx.destination)
        this.mix = ctx.createGain()
        this.mix.connect(master)
        this.music = ctx.createGain()
        this.effects = ctx.createGain()
        this.music.connect(this.mix)
        this.effects.connect(this.mix)
        const delay = ctx.createDelay(1)
        const feedback = ctx.createGain()
        delay.delayTime.value = .414
        feedback.gain.value = .21
        this.music.connect(delay).connect(feedback)
        feedback.connect(this.mix)
        feedback.connect(delay)
        this.air = ctx.createBuffer(1, Math.floor(ctx.sampleRate*.4),ctx.sampleRate)
        const x = this.air.getChannelData(0)
        for (let i=0;i<x.length;i++) x[i]=2*Math.random()-1
        this.ctx = ctx
        this.configure()
      } catch { return }
    }
    if (this.ctx.state!=='running') void this.ctx.resume().catch(()=>{})
  }

  configure() {
    const ctx=this.ctx
    if (!ctx || !this.music || !this.effects) return
    const enabled = this.prefs.muted ? 0 : 1
    // Keep already scheduled notes and delay tails inside the mute envelope.
    this.mix?.gain.setTargetAtTime(enabled,ctx.currentTime,.009)
    this.music.gain.setTargetAtTime(enabled*this.prefs.music/100,ctx.currentTime,.025)
    this.effects.gain.setTargetAtTime(enabled*this.prefs.effects/100,ctx.currentTime,.02)
  }
  location(n:number) {
    if (this.floor===n) return
    this.floor=n
    this.index=0
    this.next=(this.ctx?.currentTime ?? 0)+.36
  }
  private tone(freq:number, life:number, volume:number, wave:OscillatorType='sine',
    offset=0, destination=this.effects, end?:number, attack=.009) {
    const c=this.ctx
    if (!c || !destination || this.prefs.muted) return
    const start=c.currentTime+offset
    const osc=c.createOscillator(), amp=c.createGain()
    osc.type=wave
    osc.frequency.setValueAtTime(freq,start)
    if (end) osc.frequency.exponentialRampToValueAtTime(end,start+life)
    amp.gain.setValueAtTime(.0001,start)
    amp.gain.linearRampToValueAtTime(volume,start+attack)
    amp.gain.exponentialRampToValueAtTime(.0001,start+life)
    osc.connect(amp).connect(destination)
    osc.start(start); osc.stop(start+life+.015)
  }
  private rustle(frequency:number, duration:number, gain:number, delay=0) {
    const ctx=this.ctx
    if (!ctx||!this.effects||!this.air||this.prefs.muted) return
    const start=ctx.currentTime+delay
    const effect=ctx.createBufferSource(), filter=ctx.createBiquadFilter(), volume=ctx.createGain()
    effect.buffer=this.air
    filter.type='bandpass'
    filter.frequency.setValueAtTime(frequency,start)
    filter.frequency.exponentialRampToValueAtTime(frequency*.23,start+duration)
    volume.gain.setValueAtTime(.0001,start)
    volume.gain.linearRampToValueAtTime(gain,start+duration*.17)
    volume.gain.exponentialRampToValueAtTime(.0001,start+duration)
    effect.connect(filter).connect(volume).connect(this.effects)
    effect.start(start); effect.stop(start+duration)
  }
  private chime(notes:number[], speed=.1, gain=.13) {
    notes.forEach((n,i)=>{
      this.tone(hz(n),.8,gain,'sine',speed*i)
      this.tone(hz(n)*2.01,.24,gain*.24,'sine',speed*i)
    })
  }
  frame() {
    const ctx=this.ctx
    if (!ctx||ctx.state!=='running'||this.prefs.muted||!this.prefs.music||this.next>ctx.currentTime+.09) return
    if (this.next<ctx.currentTime-.08) this.next=ctx.currentTime
    const offset=Math.max(0,this.next-ctx.currentTime)
    const beat=this.index%16, measure=Math.floor(this.index/16)%4
    const boss=this.floor===5
    const shift=boss?-5:this.floor>=3?-2:0
    const root=[45,41,38,40][measure]+shift
    if(beat%8===0) {
      this.tone(hz(root),4.6,.135,'sine',offset,this.music,undefined,.34)
      this.tone(hz(root+7),3.7,.059,'sine',offset,this.music,undefined,.58)
    }
    if (boss && beat%2===0) this.tone(113,.38,.2,'triangle',offset,this.music,43)
    const note=phrases[measure][beat]
    if(note && (this.index%128<64 || beat%2===0)) {
      const freq=hz(note+shift+(this.index%128>=64?-12:0))
      this.tone(freq,1.8,.088,'triangle',offset,this.music,undefined,.023)
      this.tone(freq*2.003,1.25,.031,'sine',offset,this.music)
      this.tone(freq*.998,2.3,.053,'sine',offset+.016,this.music)
    }
    this.next+=boss?.235:this.floor?.35:.425
    this.index++
  }
  cue(which: Cue) {
    if (which==='start') return this.chime([57,64,69,72,76],.117)
    if (which==='open') return this.chime([69,76],.075,.072)
    if (which==='cancel') return this.chime([69,64],.055,.06)
    if (which==='deny') return this.tone(196,.15,.063,'triangle',0,undefined,152)
    if (which==='finish') return this.chime([57,64,69,72,76,81,88],.19)
    if (which==='strike') return this.rustle(2300,.26,.33)
    if (which==='pick') return this.chime([76,83],.07,.11)
    this.tone(860,.09,.065,'sine',0,undefined,725)
  }
  react(events:GameEvent[],weapon:number) {
    const done=new Set<string>()
    for(const e of events) {
      const kind=e.type+(e.actor===0?'hero':'enemy')
      if(done.has(kind))continue
      done.add(kind)
      if (e.actor===0) switch(e.type) {
        case 'move': this.rustle(640,.108,.25); this.tone(135,.099,.055,'sine',.008,undefined,72);break
        case 'attack': this.rustle([2200,3300,1310][weapon]??900,.23,.53)
          this.tone([780,510,198][weapon]??132,.22,.10,'triangle',.034,undefined,86); break
        case 'damage': this.rustle(e.blocked?2400:400,.17,.38,.08)
          this.tone(e.blocked?830:135,.25,.15,'triangle',.07,undefined,e.blocked?455:42);break
        case 'equip': this.rustle(3400,.132,.28); this.chime([76,81],.07,.07);break
        case 'pickup': this.cue('pick'); break
        case 'level': this.chime([69,72,76,81],.115); break
        case 'guard': this.tone(310,.15,.09,'sine',0,undefined,208);break
        case 'use': this.chime([62,69,74],.06);break
        case 'skill': this.rustle(2700,.38,.23); this.chime([69,76,81,83,86,88],.052);break
        case 'stairs': this.chime([69,64,60,57],.15);break
        case 'lose': this.chime([64,62,57,45],.23);break
        case 'win': this.cue('finish');break
      }
      if(e.actor!==0 && e.type==='death') this.tone(560,.45,.081,'sine',.11,undefined,112)
      if(e.type==='damage' && e.critical) this.chime([88,83],.055,.094)
      if(e.type==='warning') this.tone(258,.36,.062,'triangle',.12,undefined,320)
    }
  }
}
