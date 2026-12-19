const strokes = {
  sound: 'M3 12h5l7-6v20l-7-6H3z M20 11q5 5 0 10 M24 6q10 10 0 20',
  mute: 'M3 12h5l7-6v20l-7-6H3z M20 12l8 8m0-8l-8 8',
  expand: 'M4 12V5h8 M20 5h8v7 M28 20v7h-8 M12 27H4v-7',
  contract: 'M12 4v8H4m16-8v8h8m-8 16v-8h8m-16 8v-8H4',
  menu: 'M4 8h24 M4 16h24 M4 24h24',
  close: 'M6 6l20 20 M26 6L6 26',
  back: 'M16 5L5 16l11 11M5 16h23',
  next: 'M10 4l12 12-12 12',
  prev: 'M22 4L10 16l12 12',
  plus: 'M5 16h22M16 5v22',
  minus: 'M5 16h22',
  sun: 'M22 16a6 6 0 1 1-12 0 6 6 0 1 1 12 0 M16 2v4m0 20v4M2 16h4m20 0h4M6 6l3 3m14 14 3 3m0-20-3 3M9 23l-3 3',
  skill: 'M18 3A13 13 0 1 0 29 19 11 11 0 0 1 18 3z M22 4Q22 11 29 12 22 13 22 20 21 13 15 12 21 11 22 4Z',
  weapon: 'M11 19 24 5l5-2-2 6-14 13M7 15l10 10M4 25l6-6 3 3-6 6zm-2 1 4 4 M15 18 26 7',
  shield: 'M16 3C12 6 7 7 4 7c0 11 3 17 12 22C25 24 28 18 28 7c-3 0-8-1-12-4ZM16 8l5 7-5 9-5-9zM16 3v5m-12-1 7 8m17-8-7 8',
  outfit: 'M11 4h10l8 7-4 8-4-3 3 12H8l3-12-4 3-4-8zM11 4l10 11m0-11L11 15m0 0h10m-11 4h12m-6 0-2 9',
  bag: 'M11 8V6q0-3 5-3t5 3v2M6 11q0-4 10-4t10 4l2 12q0 5-6 5H10q-6 0-6-5zM6 12l10 5 10-5M11 16v7m10-7v7M14 19h4',
  map: 'M3 7l9-4 8 4 9-4v22l-9 4-8-4-9 4z M12 3v22M20 7v22M6 16l3-2m6 1 2 1m6 0 3-3',
  stairs: 'M3 7h9v5h6v5h6v5h5v5H3zM19 5l9 9m0-7v7h-7',
  shrine: 'M2 5c5 2 23 2 28 0l-1 3c-8 1-18 1-26 0zM4 13h24v2H4zM8 9 7 28h3l1-19M21 9l1 19h3L24 9M15 9v4m2-4v4M6 27h5M21 27h5',
  potion: 'M11 3h10v4H11zM12 7v5c-10 5-8 17 4 17s14-12 4-17V7M7 19q4-2 9 0t9 0M13 24h6M16 21v6',
  dew: 'M16 2c0 6-10 12-10 18a10 10 0 0 0 20 0C26 14 16 8 16 2ZM10 19q-1 5 4 6M24 3v7M21 6h6',
  seal: 'M13 2l14 5-8 23-14-5zM15 7l6 2-1 3-6-2zM17 14l-4 10m-1-8 7 3m-9 1 7 3',
  book: 'M16 8Q10 4 3 5v20q7-1 13 3 6-4 13-3V5q-7-1-13 3zM16 8v20M7 10l5 2m-5 3 5 2M25 10l-5 2m5 3-5 2',
  check: 'M5 16l7 7L27 8',
  retry: 'M6 12a11 11 0 1 1-1 8M6 4v8h8',
  history: 'M4 13a12 12 0 1 1 1 9M4 5v8h8M16 8v9l5 3',
  gear: 'M14 3h4l1 4 3 1 4-2 2 4-3 3 1 3 4 2-2 4-4-1-2 2v4l-5 2-2-4-3-1-4 2-3-4 2-3-1-3-4-2 1-4h5l2-3V4zM21 16a5 5 0 1 1-10 0 5 5 0 1 1 10 0',
  gem: 'M16 2 28 15 16 30 4 15zM16 8l5 7-5 8-5-8z',
  eye: 'M2 16q14-19 28 0Q16 35 2 16Zm19 0a5 5 0 1 1-10 0 5 5 0 1 1 10 0',
  zoom: 'M22 13a9 9 0 1 0-18 0 9 9 0 1 0 18 0Zm-2 7 8 8M8 13h10m-5-5v10',
  rotate: 'M5 11q-7 6 2 10 11 5 20-1 6-4 0-9M6 17l1 4-4 2M16 5l6 3v7l-6 3-6-3V8zM10 8l6 3 6-3m-6 3v7',
  heart: 'M16 28C14 25 3 18 3 11 3 3 13 3 16 9 19 3 29 3 29 11 29 18 18 25 16 28Z',
  target: 'M26 16A10 10 0 1 1 6 16a10 10 0 1 1 20 0ZM16 2v7m0 14v7M2 16h7m14 0h7m-14-2 2 2-2 2-2-2z',
  turn: 'M6 3h20M6 29h20M9 3v4q0 6 7 9 7-3 7-9V3M9 29v-4q0-6 7-9 7 3 7 9v4M10 9h12M12 25l4-4 4 4Z',
  arrow: 'M16 4 27 24 16 19 5 24z',
  footprint: 'M8 16c-5-2-4-12 1-12 6 0 6 9 3 13zM7 20l5 1q-1 6-5 3ZM20 21c-4-4-3-13 2-13 6 0 6 9 3 12zM20 25l5-1q2 6-4 5Z',
  play: 'M8 4l19 12L8 28z',
  info: 'M29 16a13 13 0 1 1-26 0 13 13 0 1 1 26 0M11 12a5 5 0 1 1 7 4q-2 1-2 4m0 4h.1',
  save: 'M5 4h17l5 5v19H5zM10 4v8h11V4M10 28V17h12v11',
  thread: 'M4 24q6-7 13-3t11-7q0-11-10-9Q6 7 10 14t12-3M8 6l18 21M4 3l5 2-2 3z',
  home: 'M3 15 16 4l13 11M7 12v15h6v-9h6v9h6V12',
  spark: 'M16 2Q17 15 30 16 17 17 16 30 15 17 2 16 15 15 16 2Z',
  chest: 'M4 14V9q0-4 5-4h14q5 0 5 4v5M3 14h26v13H3zM13 13h6v6h-6zM9 5v9m14-9v9M8 14v13m16-13v13',
  log: 'M6 4h20v24H6zM10 10h12m-12 6h12m-12 6h7',
  face: 'M4 24C8 14 12 10 23 8M18 3l6 5-4 7M3 27q13-8 24 0',
} as const

export type Icon = keyof typeof strokes
export function icon(name: Icon, className = ''): string {
  return `<svg class="ico ${className}" viewBox="0 0 32 32" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"><path d="${strokes[name]}"/></svg>`
}

export function iconButton(action: string, name: Icon, label: string, key = '') {
  return `<button class="icon-btn" type="button" data-act="${action}" aria-label="${label}" title="${label}${key ? ' (' + key + ')' : ''}">${icon(name)}</button>`
}

export const keycap = (label: string) => `<kbd>${label}</kbd>`
export const divider = '<i class="gilt-line" aria-hidden="true"></i>'
export const mark = '<i class="marker" aria-hidden="true"></i>'
