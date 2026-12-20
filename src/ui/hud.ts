import { EQUIPMENT, FLOOR_NAMES, LAST_FLOOR, MAX_CHARGE, stats } from '../game/data.ts'
import type { GameState } from '../game/types.ts'
import { icon, iconButton, keycap } from './icons.ts'
import type { Icon } from './icons.ts'
import { paintMap } from './map.ts'
import { threadTargets } from '../game/combat.ts'

export const dirs = [[-1,-1],[0,-1],[1,-1],[-1,0],[0,0],[1,0],[-1,1],[0,1],[1,1]]
const directionNames = ['左上','上','右上','左','向きを変える','右','左下','下','右下']
const shortcuts: [string, Icon, string, string][] = [
  ['equip','outfit','装備','C'], ['bag','bag','道具','I'], ['potion','potion','回復','Q'],
  ['wait','shield','防御','X'], ['skill','skill','月縫い','E'], ['attack','weapon','攻撃','Z'],
]

export function fieldMarkup() {
  return `<section id="play" class="screen" hidden aria-label="月宮を探索">
    <canvas id="world" aria-label="3Dダンジョン"></canvas>
    <div class="field-fade"></div>
    <div class="field-hud">
      <button class="vitals" data-act="equip" aria-label="澪のステータスと装備">
        <span class="portrait"></span>
        <div class="stat-lines">
          <div class="health-line"><b>月城 澪</b><span class="level" id="lv"></span></div>
          <div class="gauge"><i id="hp-fill"></i><span>HP</span><strong id="hp"></strong></div>
          <div class="gauge xp"><i id="xp-fill"></i><span>EXP</span><strong id="xp"></strong></div>
          <div class="mini-stats">${icon('weapon')}<span id="atk"></span>${icon('shield')}<span id="def"></span><span id="turn"></span></div>
        </div>
      </button>
      <div class="location"><b id="floor"></b><span id="floor-name"></span></div>
      <aside class="nav-map">
        <div class="quick-menu">
          ${iconButton('zoom','zoom','視点の距離を変更','V')}
          ${iconButton('guide','info','遊び方','H')}
          ${iconButton('pause','menu','メニュー','Esc')}
        </div>
        <button data-act="map" class="mini-map" title="地図を広げる (Tab)" aria-label="地図を広げる"><canvas id="mini"></canvas>${icon('map')}</button>
      </aside>
      <button class="latest" data-act="log" title="冒険の記録 (L)" aria-label="戦闘ログを開く">
        ${icon('log')}<span class="lines" id="lines" role="log" aria-live="polite"></span>
      </button>
      <div class="keytips keyboard-only">${keycap('WASD')} 移動　${keycap('Shift')} 向き　${keycap('Tab')} 地図</div>
      <div id="dpad" class="dpad" aria-label="8方向の移動">
        ${dirs.map(([x,y],i)=>i === 4 ? `<button data-act="face" aria-label="向きを変える" aria-pressed="false">${icon('face')}</button>` :
          `<button data-dir="${i}" aria-label="${directionNames[i]}に移動" style="--angle:${Math.atan2(x,-y)}rad">${icon('arrow')}</button>`).join('')}
      </div>
      <div class="commands">
      ${shortcuts.map(([act,name,label,key])=>`<button data-act="${act}" title="${label} (${key})" class="cmd cmd-${act}" aria-label="${label}">
        <span class="sigil">${icon(name)}${act === 'potion' ? '<em id="potion-count"></em>' : ''}${act === 'skill' ? '<em id="charge"></em>' : ''}</span>
        <span class="cmd-label">${label}${keycap(key)}</span>
      </button>`).join('')}
      </div>
      <button id="descend" class="primary" data-act="stairs" hidden>${icon('stairs')} 階段を降りる ${keycap('Enter')}</button>
      <div id="boss-bar" hidden><span>月蝕の主</span><div class="gauge"><i id="boss-fill"></i><strong id="boss-hp"></strong></div></div>
    </div>
    <div id="hit-flash"></div>
    <div id="announcement" class="announcement" hidden></div>
    <div id="skill-flash" aria-hidden="true" hidden><b>月 縫 い<small></small></b></div>
  </section>`
}

export function standingOnStairs(s: GameState) {
  return s.floor < LAST_FLOOR && s.player.x === s.map.stairs.x && s.player.y === s.map.stairs.y
}

export function renderHud(s: GameState) {
  const p = s.player
  const {attack, defense} = stats(p)
  const $ = (id: string) => document.getElementById(id)!
  $('hp').textContent = `${p.hp} / ${p.maxHp}`
  $('xp').textContent = `${p.xp} / ${p.nextXp}`
  $('hp-fill').style.width = p.hp / p.maxHp * 100 + '%'
  $('xp-fill').style.width = p.xp / p.nextXp * 100 + '%'
  $('play').classList.toggle('critical', p.hp <= p.maxHp / 4)
  $('atk').textContent = String(attack)
  $('def').textContent = String(defense)
  $('turn').textContent = `${s.turn} ターン`
  $('lv').textContent = `Lv. ${p.level}`
  $('floor').textContent = `B${s.floor}F`
  $('floor-name').textContent = FLOOR_NAMES[s.floor-1]
  $('potion-count').textContent = String(p.items.potion)
  $('charge').textContent = `${p.charge}/${MAX_CHARGE}`
  const skill = document.querySelector<HTMLButtonElement>('.cmd-skill')!
  skill.classList.toggle('charged',p.charge===MAX_CHARGE)
  const targets=threadTargets(s)
  skill.title=`月縫い (E)　直近${p.trail.length}歩の糸と周囲1マス　視界内の対象 ${targets}体`
  const skillName=skill.querySelector('.cmd-label')!.firstChild!
  skillName.textContent=p.charge===MAX_CHARGE&&targets?'月縫い ×'+targets:'月縫い'
  skill.style.setProperty('--progress', `${p.charge / MAX_CHARGE * 100}%`)
  $('descend').hidden = !standingOnStairs(s)
  const boss = s.enemies.find(e=>e.kind==='boss' && s.map.visible[e.y][e.x])
  $('boss-bar').hidden = !boss
  if (boss) {
    $('boss-fill').style.width = boss.hp / boss.maxHp * 100 + '%'
    $('boss-hp').textContent = `${boss.hp} / ${boss.maxHp}`
  }
  $('lines').replaceChildren(...s.log.slice(-3).map(line => {
    const child = document.createElement('span')
    child.textContent = line
    if (/から\d+ダメージ/.test(line)) child.className='red'
    if (/回復|満ちた|レベル/.test(line)) child.className='cyan'
    if (/を拾った|入手|に換えた|倒した|装備した/.test(line)) child.className='gold'
    return child
  }))
  const weapon = EQUIPMENT.weapon[p.gear.weapon]?.name ?? '素手'
  document.querySelector('.cmd-attack')!.setAttribute('title',`${weapon}で攻撃 (Z)`)
  paintMap($('mini') as HTMLCanvasElement,s)
}

let announceTimer = 0
export function announce(eyebrow: string, title: string, ms = 1600, line = '') {
  const box = document.getElementById('announcement')!
  clearTimeout(announceTimer)
  box.hidden = false
  box.innerHTML = `<small>${eyebrow}</small><b>${title}</b>${line?`<p>${line}</p>`:''}`
  box.classList.toggle('chapter',!!line)
  box.getAnimations().forEach(a=>{a.cancel();a.play()})
  announceTimer = window.setTimeout(()=>box.hidden=true, ms)
}
let toastTimer = 0
export function toast(text: string, ms = 2100) {
  clearTimeout(toastTimer)
  const el = document.getElementById('toast')!
  el.textContent = text
  el.hidden = !text
  toastTimer = window.setTimeout(()=>el.hidden = true, ms)
}
