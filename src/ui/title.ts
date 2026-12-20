import { iconButton, keycap } from './icons.ts'
import { assetURL } from '../resources.ts'

/** A custom vector wordmark. Letterforms, eclipse and glints scale together. */
function wordmark() {
  const star = 'M0-15Q1-1 9 0Q1 1 0 15Q-1 1-9 0Q-1-1 0-15Z'
  const letterE = 'M0 0H65L68 17H66Q61 4 48 4H21V39H42Q50 39 51 30H53V52H51Q50 43 42 43H21V83H49Q64 83 70 68H72L67 87H0V85Q10 85 10 77V10Q10 2 0 2Z'
  return `<h1 aria-label="VEYLUNE　月影の水鏡">
  <svg class="wordmark" viewBox="0 0 735 225" aria-hidden="true">
    <defs>
      <linearGradient id="silver" x1="0" x2="0" y1="0" y2="1">
        <stop stop-color="#fff9de"/><stop offset=".28" stop-color="#fff7e9"/>
        <stop offset=".57" stop-color="#f5d99d"/><stop offset=".85" stop-color="#cfa765"/><stop offset="1" stop-color="#e6c58e"/>
      </linearGradient>
      <linearGradient id="halo" x2="1" y2="0">
        <stop stop-color="#bf904a"/><stop offset=".5" stop-color="#ffe7ae"/><stop offset="1" stop-color="#c79857"/>
      </linearGradient>
    </defs>
    <g transform="translate(367 62)" fill="url(#halo)">
      <path d="M-12-46A45 45 0 1 0 43 16A51 51 0 1 1-12-46Z"/>
      <g stroke="url(#halo)" fill="none" stroke-width="1">
        <path d="M-44 40A60 60 0 0 1-10-59 M11-59A60 60 0 0 1 54 26" opacity=".8"/>
        <path d="M-103 8H-56M-91 4h29M50 8h49M55 4h25"/>
        <path d="M0-54V38M-16-4H16 M-24-29L23 18 M23-29L-24 18" opacity=".7"/>
        <circle r="16" cy="-5" stroke-dasharray="1 3"/>
      </g>
      <path d="${star}" transform="translate(0 -5) scale(1.9 2.1)"/>
      <path d="${star}" transform="translate(33 -20) scale(.52)"/>
      <path d="${star}" transform="translate(-26 -25) scale(.36)"/>
      <path d="${star}" transform="translate(103 8) scale(.62)"/>
      <path d="${star}" transform="translate(-107 8) scale(.62)"/>
      <path d="M0-60l4 7-4 8-4-8Z"/>
    </g>
    <g fill="url(#silver)" transform="translate(8 111)">
      <path transform="translate(0 -17)" d="M0 0h46v2Q30 3 35 15l34 79 31-76Q106 2 88 2V0h51v2Q114 2 104 22L64 120H61L14 13Q11 3 0 2Z"/>
      <path transform="translate(127)" d="${letterE}"/>
      <path transform="translate(211)" d="M0 0h40v2Q27 2 33 12l24 36 23-36Q86 2 72 2V0h32v2Q94 2 87 13L58 55v22q0 8 12 8v2H35v-2q12 0 12-8V55L16 11Q9 2 0 2Z"/>
      <path transform="translate(328)" d="M0 0H36V2Q21 2 21 11v72h26q23 0 33-21h2l-7 25H0v-2q10 0 10-8V11Q10 2 0 2Z"/>
      <path transform="translate(410)" d="M0 0h36v2Q23 2 23 12v41q0 31 28 31 30 0 30-31V12Q81 2 68 2V0h32v2Q86 2 86 12v41q0 37-37 37-37 0-37-37V12Q12 2 0 2Z"/>
      <path transform="translate(524)" d="M0-3h4L86 70V12Q86 2 71 2V0h34v2Q91 2 91 12v79h-3L16 25v51q0 9 15 9v2H-3v-2q14 0 14-9V20Q10 8 0 0Z"/>
      <path transform="translate(645)" d="${letterE}"/>
    </g>
    <path fill="#fff7d9" d="${star}" transform="translate(127 96) scale(.5)"/>
  </svg>
  <span class="subtitle"><i></i><span>月影の水鏡</span><i></i></span></h1>`
}

function embers() {
  return Array.from({length: 34}, (_, i) => {
    const n = (i * 61 + 7) % 101
    return `<i style="left:${n}%;top:${(i * 17 + 49) % 97 + 2}%;animation-delay:-${(i * 9.1) % 14}s;animation-duration:${9 + i % 8}s;--size:${1.3 + (i % 4) * .53}px"></i>`
  }).join('')
}

const pointer = `<svg viewBox="0 0 60 32" fill="none" stroke="currentColor" aria-hidden="true">
 <path d="M1 16H48M6 12h18m-6 8h6M23 16 37 2l14 14-14 14Z"/>
 <path d="M32 16 38 9l6 7-6 7Z" fill="currentColor"/>
 <path d="M45 6l10 10-10 10" stroke-width="1.6"/>
</svg>`

export function titleMarkup() {
  const cover=assetURL('images/veylune.png').href
  if(cover.startsWith('blob:')) {
    document.documentElement.style.setProperty('--cover',`url("${cover}")`)
    document.documentElement.style.setProperty('--shrine',`url("${assetURL('images/shrine.png').href}")`)
  }
  return `<section id="title" class="screen">
    <img class="key-art" src="${cover}" fetchpriority="high" alt="" draggable="false">
    <div class="title-shade"></div><div class="embers" aria-hidden="true">${embers()}</div>
    <div class="title-tools">
      ${iconButton('journal','history','冒険の記録と日替わりの地図','R')}
      ${iconButton('sound','sound','消音','M')}
      ${document.fullscreenEnabled ? iconButton('full','expand','全画面','F') : ''}
    </div>
    <div class="title-stack">
      ${wordmark()}
      <nav id="title-actions" aria-label="タイトルメニュー"></nav>
    </div>
    <div class="title-keys keyboard-only"><span>${keycap('↑')}${keycap('↓')} 選択</span><span>${keycap('Enter')} 決定</span></div>
    <div class="title-keys gamepad-keys"><span>十字キー／左スティックで選択</span><span>下のボタンで決定</span></div>
    <span class="version">Ver. 1.0</span>
  </section>`
}

export function titleChoices(save: {floor: number; level: number}|null) {
  const nav = document.querySelector<HTMLElement>('#title-actions')!
  const options = [
    ...(save ? [['continue','つづきから']] : []),
    ['new','はじめから'],
    ['gallery','澪の装い'],
    ['guide','遊び方'],
    ['settings','設定'],
  ]
  nav.innerHTML = options.map(([action, label], i) => `<button type="button" data-act="${action}" class="choice${!i ? ' chosen' : ''}">
    <span class="choice-inner">${pointer}<span>${label}</span>${pointer}</span>
  </button>`).join('')
  if (save) nav.querySelector('button')!.title = `地下${save.floor}階　Lv.${save.level}から再開`
  nav.querySelectorAll('button').forEach(el => {
    const select = () => {
      nav.querySelector('.chosen')?.classList.remove('chosen')
      el.classList.add('chosen')
    }
    el.onpointerenter = select
    el.onfocus = select
  })
}
