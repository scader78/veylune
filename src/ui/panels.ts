import type { GameState, Item } from '../game/types.ts'
import { CONSUMABLES, ENEMIES, FLOOR_NAMES, ITEMS, LAST_FLOOR, MAX_CHARGE, stats } from '../game/data.ts'
import type { Preferences } from '../storage.ts'
import { history, hasPendingSave } from '../storage.ts'
import { icon, iconButton, keycap, divider } from './icons.ts'
import type { Icon } from './icons.ts'
import { paintMap } from './map.ts'
import { standingOnStairs } from './hud.ts'
import { todayInJapan } from '../game/daily.ts'
import { threadTargets } from '../game/combat.ts'

export type Panel = 'pause'|'bag'|'guide'|'map'|'log'|'settings'|'replace'|'records'|'result'|'failure'
const text = (value: string) => value.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const row = (act: string, ico: Icon, label: string, key = '') => `<button class="row-btn" data-act="${act}">${icon(ico)}<span>${label}</span>${key ? keycap(key) : icon('next')}</button>`
const confirm = (act:string,label:string,primary = true) => `<button class="${primary?'primary':'secondary'}" data-act="${act}">${label}</button>`
const keys = (names:string,desc:string) => `<dt>${names.split('/').map(keycap).join(' ')}</dt><dd>${desc}</dd>`

const steps = [
  ['星垂の参道','十五年前、妹の鈴は水鏡の向こうへ消えた。\n今夜、月のない湖から、鈴の声がする。'],
  ['翠雨の回廊','雨の中に、赤い緒がひとすじ。\nふたりの髪を結んでいた、母の組紐だ。'],
  ['深藍の庭','「姉さま。わたしのいた場所、覚えてる？」\n澪は歩いた道に光の糸を張った。'],
  ['鏡花の祭壇','欠片の奥に、月を支える妹の手が見えた。\n鈴はひとりで、夜空を縫いとめていた。'],
  ['月蝕の御座','神を倒し、ふたつの岸を糸でつなぐ。\n今度こそ、帰り道を見失わない。'],
]
export const chapters = steps.map(([,line])=>line)

function guide(tab: number) {
  const controls = `<div class="guide-copy">
    <h3>水底の五層を渡る</h3>
    <p>各階で緑に灯る階段を探し、上に立って「階段を降りる」を選びます。第五層で月蝕の主を倒し、月の欠片を取り戻しましょう。</p>
    <h3>澪が動くと、敵も一手動く</h3>
    <p>敵に向かって進むと攻撃。道具は歩いて拾えます。移動・攻撃・道具の使用・防御で1ターンが経過します。装備変更、メニュー、方向転換では経過しません。</p>
    <h3>宝箱を見つけたら</h3>
    <p>新しい品を拾うと「装備」に赤い「新」が付きます。開くとその品を試着します。能力値を比べて「装備する」で確定。試着だけなら着替えずに戻れます。</p>
    <h3>移動と防御</h3>
    <p>足元の周りをタップすると、その方角に一歩進みます。斜めの移動は両脇が床のときだけ。方向盤の中央を押してから方向を選ぶと向きだけを変更。防御はその場で待ち、受けるダメージを半減します。</p>
    <h3>セーブと再挑戦</h3>
    <p>行動ごとにこのブラウザへ自動保存します。倒れると今回集めた装備と道具を失い、初期状態から再出発します。冒険の記録から同じ地形にも挑戦できます。</p>
  </div>`
  const tactics = `<div class="guide-copy">
    <h3>月縫い　足跡を攻撃に変える</h3>
    <p>移動や攻撃で月の力を6つ満たすと使えます。いまの位置から直近4歩の糸を巻き戻し、軌跡とその周囲1マスを斬り、敵の動きを止めます。足跡がなくても周りを攻撃できます。</p>
    <p class="gold">敵を通路に誘い、引きつけてから巻き戻す。囲まれた場面では脱出にも使えます。月の力が満ちたら地図で水色の攻撃範囲と、視界内で巻き込める数を確認できます。</p>
    <h3>敵の予兆</h3>
    <p>赤いマスには次の敵の行動で攻撃が来ます。そこから予兆のないマスへ逃げると、月の力が合計2つたまります。凪の札で攻撃を中断することもできます。</p>
    ${Object.values(ENEMIES).map(e=>`<p><b>${e.name}　</b>${e.description}</p>`).join('')}</div>`
  const keyboard = `<dl class="controls-list">
    ${keys('↑ ↓ ← →/WASD','1マス移動・敵へ体当たり')}
    ${keys('テンキー/Ctrl＋矢印','8方向移動／斜め移動')}
    ${keys('Shift ＋ 方向','向きだけ変える')}
    ${keys('Z/Space','近くの敵を攻撃')}
    ${keys('X/.','防御して待機')}
    ${keys('E','月縫いを放つ')}
    ${keys('Q/1','月雫の薬で回復')}
    ${keys('2/3','星の露・凪の札を使う')}
    ${keys('C/I','装備・道具')}
    ${keys('Tab/L','地図・戦闘ログ')}
    ${keys('Enter','決定・階段を降りる')}
    ${keys('V/M/F','視点切替・消音・全画面')}
    ${keys('H/Esc','遊び方・メニュー／戻る')}
  </dl>`
  const gamepad = `<dl class="controls-list">
    ${keys('十字キー・左スティック','探索で8方向に移動。メニューでは項目を選択')}
    ${keys('下（A・×）','攻撃／メニューの決定')}
    ${keys('右（B・○）','防御して待機／メニューから戻る')}
    ${keys('左（X・□）/上（Y・△）','道具袋／月縫い')}
    ${keys('LB・L1 ＋ 方向/RB・R1','向きだけ変える／月雫の薬')}
    ${keys('LT・L2/RT・R2','装備／階段を降りる')}
    ${keys('View・Create/Menu・Options','地図／メニュー')}
    ${keys('左スティック押し込み','探索中の視点を切り替える')}
    ${keys('右スティック','説明や戦闘ログを上下にスクロール')}
    ${keys('LB・L1/RB・R1','装備・鑑賞画面で澪を回転')}
  </dl>`
  return `<div class="tabs">${['探索','月縫いと敵','操作キー','コントローラー'].map((name,i)=>`<button data-act="guide-tab:${i}" aria-pressed="${i===tab}">${name}</button>`).join('')}</div>
    <div class="scroll guide-scroll" tabindex="0">${[controls,tactics,keyboard,gamepad][tab]}</div>`
}

function settings(p:Preferences) {
  const range = (key:'music'|'effects', label:string) => `<label class="volume"><span>${label}</span>
    <input type="range" min="0" max="100" value="${p[key]}" data-option="${key}" aria-label="${label}"><output>${p[key]}</output></label>`
  const toggle = (key:keyof Preferences,label:string,active:boolean) => `<button data-act="toggle:${key}" class="setting" aria-pressed="${active}"><span>${label}</span>
    <b>${active?'オン':'オフ'}</b><i></i></button>`
  return `<div class="scroll settings-list">
    ${toggle('muted','消音',p.muted)}
    ${range('music','音楽') + range('effects','効果音')}
    ${typeof AudioContext === 'undefined' ? '<p>この環境では音声機能が利用できません。</p>' : ''}
    <div class="setting">視点の距離<div class="tabs">
      ${[.8,1,1.28].map((n,i)=>`<button data-act="distance:${n}" aria-pressed="${p.zoom===n}">${['遠い','標準','近い'][i]}</button>`).join('')}
    </div></div>
    ${toggle('motion','カットイン・画面の揺れ',p.motion)}
    ${toggle('fast','連続移動を速くする',p.fast)}
    ${toggle('pad','タッチ時の方向盤',p.pad)}
    ${row('records','history','冒険の記録')}
    <p class="fine">設定とプレイデータはこのブラウザに保存されます。</p></div>`
}

function bag(s:GameState) {
  const p = s.player
  return `<p class="bag-status">HP　${p.hp} / ${p.maxHp} <span>月縫い　${p.charge} / 6</span></p>
    <div class="scroll bag-list">${CONSUMABLES.map((item:Item,i)=>{
      return `<button class="supply" data-act="use:${item}" ${p.items[item]===0?'disabled':''}>
        <i class="item-icon ${item}">${icon(item)}</i><span><b>${ITEMS[item].name}　× ${p.items[item]}</b><small>${ITEMS[item].description}</small></span>
        <span class="use">使う ${keycap(String(i+1))}</span></button>`
    }).join('')}</div>
    <p class="fine">使うと1ターンが経過します。</p>${row('equip','outfit','装備を替える','C')}`
}

function records() {
  const rows = history()
  const daily = todayInJapan()
  const wins = rows.filter(r=>r.phase==='won')
  const best = Math.min(...wins.map(r=>r.turn))
  const todayBest = Math.min(...wins.filter(r=>r.seed===daily.seed).map(r=>r.turn))
  return `<button class="daily" data-act="seed:${daily.seed}">
    ${icon('skill')}<span>今宵の地図　<b>${daily.label}</b>
    <small>${Number.isFinite(todayBest)?'最短帰還　'+todayBest+'ターン':'日本時間の午前0時に更新'}　・　${daily.seed}</small></span>${icon('next')}</button>
    <p class="fine">${rows.length?`直近${rows.length}回で${wins.length}回帰還。${wins.length?'最短 '+best+'ターン。':''}`:'直近12回の結末を記録します。'}選んだ地図でもう一度挑戦できます。</p>
    <div class="scroll history-list">${rows.length ? rows.map(r=>`<button class="record" data-act="seed:${r.seed}">
      <b class="${r.phase==='won'?'gold':''}">${r.phase==='won'?'帰還':'敗北'}　B${r.floor}F</b>
      <small>Lv.${r.level}　${r.kills}体撃破　${r.turn}ターン<br>地図番号　${r.seed}</small>${icon('retry')}</button>`).join('') : '<p>まだ冒険の記録はありません。</p>'}</div>
    <form id="seed-form"><label>地図番号を指定<input name="seed" type="text" inputmode="numeric" aria-label="地図番号" maxlength="10" placeholder="0 〜 4294967295" pattern="[0-9]{1,10}" required></label>
    <button type="submit" class="secondary">挑戦</button></form>`
}

function result(s:GameState) {
  const win = s.phase==='won'
  return `<p class="epilogue">${win?'澪は最後の一針で、月と水鏡を縫い合わせた。水面に朝日が差す。十五年ぶりに、隣で妹の鈴が笑った。':'水面は静まり、糸はほどけた。けれど、鈴の声はまだ湖の向こうから聞こえている。'}</p>
    <div class="results"><span>到達階<b>B${s.floor}F</b></span><span>レベル<b>${s.player.level}</b></span><span>撃破数<b>${s.kills}</b></span><span>ターン<b>${s.turn}</b></span></div>
    <p class="fine">地図番号　${s.seed}</p>
    <div class="result-actions">${confirm('new','新しい迷宮に挑む')}${confirm('seed:'+s.seed,'同じ地図で再挑戦',false)}${confirm('home','タイトルへ',false)}</div>`
}

export function panelMarkup(panel: Panel, state: GameState | undefined, pref: Preferences, tab: number) {
  const s = state!
  switch (panel) {
    case 'guide': return ['遊び方', guide(tab)]
    case 'settings': return ['設定',settings(pref)]
    case 'bag': return ['道具袋',bag(s)]
    case 'records': return ['冒険の記録',records()]
    case 'pause': {
      const p = s.player, stat = stats(p)
      return ['ひと休み', `<div class="scroll pause-actions"><p class="gold">地下${s.floor}階　${FLOOR_NAMES[s.floor-1]}　／　${s.turn}ターン</p>
        <p class="fine">攻撃 ${stat.attack}　防御 ${stat.defense}　会心率 ${stat.crit}%　地図番号 ${s.seed}</p>
        ${row('back','play','探索を続ける','Esc')}
        ${row('bag','bag','道具','I')}${row('equip','outfit','装備','C')}
        ${row('map','map','地図','Tab')}${row('log','book','物語と戦闘ログ','L')}
        ${row('guide','info','遊び方','H')}${row('settings','gear','設定')}
        ${hasPendingSave()?'<p class="red">自動保存ができません。再読み込みやタブを閉じると未保存の進行を失います。</p>':''}
        ${row('home','home',hasPendingSave()?'タイトルへ戻る':'保存してタイトルへ')}</div>`]
    }
    case 'log': return ['物語と戦闘ログ', `<div class="scroll" tabindex="0">
      <h3>${FLOOR_NAMES[s.floor-1]}</h3><p class="epilogue">${chapters[s.floor-1]}</p>
      <div class="log-list">${s.log.slice().reverse().map(l=>`<p>${text(l)}</p>`).join('')}</div>
      <h3>これまでの物語</h3>${steps.slice(0,s.floor-1).reverse().map(([name,entry])=>`<p class="epilogue"><b>${name}</b><br>${entry}</p>`).join('')||'<p>水鏡を越えて、月宮の奥へ。</p>'}</div>`]
    case 'map': return [`B${s.floor}F　${FLOOR_NAMES[s.floor-1]}`, `<canvas id="big-map" aria-label="探索した地図"></canvas>
      <div class="map-key"><span>➤ 澪</span><span class="red">● 敵</span><span class="gold">◆ 拾得物</span>
      <span class="cyan">■ 階段</span></div>
      <p class="thread-key">${icon('skill')} ${s.player.charge===MAX_CHARGE?'水色が月縫いの範囲　視界内 '+threadTargets(s)+'体':'月縫い '+s.player.charge+' / '+MAX_CHARGE+'　光る線は直近の足跡'}${s.enemies.some(e=>e.warning.length&&s.map.visible[e.y][e.x])?'<span class="red">赤いマスは予兆</span>':''}</p>
      <p class="fine">${s.floor===LAST_FLOOR?'月蝕の主を倒し、月の欠片を取り戻す。':standingOnStairs(s)?'足元の階段から次の階へ進めます。':'部屋と通路を探索し、緑色の階段を探してください。'}</p>`]
    case 'replace': return ['新しい冒険',`<p>今の冒険のセーブデータを上書きし、最初から始めますか？</p>
      <div class="answers">${confirm('back','戻る',false)}${confirm('replace-ok','最初から始める')}</div>`]
    case 'result': return [s.phase==='won'?'月影の帰還':'冒険の終わり',result(s)]
    case 'failure': return ['描画を開始できません',`<p>3Dモデルの読み込みとWebGL 2の利用環境を確認してください。ブラウザの再読み込みで再試行できます。</p>
      <div class="answers">${confirm('home','タイトルへ',false)}${confirm('reload','再読み込み')}</div>`]
  }
}

export function showPanel(panel: Panel, state: GameState | undefined, pref: Preferences, tab=0, restore='') {
  const layer = document.getElementById('overlay')!
  const [title, content] = panelMarkup(panel,state,pref,tab)
  const showClose = panel!=='result' && panel!=='failure'
  layer.hidden = false
  layer.dataset.panel = panel
  layer.innerHTML = `<section class="panel panel-${panel}" role="dialog" aria-modal="true" aria-labelledby="panel-title">
    <header>${divider}<h2 id="panel-title">${title}</h2>${divider}${showClose ? iconButton('back','close','閉じる','Esc'):''}</header>
    ${content}</section>`
  if (panel==='map') paintMap(document.getElementById('big-map') as HTMLCanvasElement, state!, true)
  const fallback = layer.querySelector<HTMLButtonElement>('button:not(.icon-btn):not(:disabled),[tabindex="0"]') ?? layer.querySelector('button')
  const el = restore ? layer.querySelector<HTMLButtonElement>(`[data-act="${restore}"]`) : null
  ;(el ?? fallback)?.focus({preventScroll:true})
}
