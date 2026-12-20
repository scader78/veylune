import { loadGame, saveGame } from './game/index.ts'
import type { GameState } from './game/types.ts'

export type Preferences = {
  muted: boolean
  music: number
  effects: number
  zoom: number
  motion: boolean
  pad: boolean
  fast: boolean
}
export type RecordEntry = {
  phase: 'won' | 'lost'
  turn: number
  kills: number
  seed: number
  floor: number
  level: number
  date: number
}
const file = 'veylune.run.v1'
const prefs = 'veylune.settings.v1'
const records = 'veylune.records.v1'
// A full quota or restricted storage may affect just one key. Prefer its
// pending value until a subsequent write succeeds, keeping other saves visible.
const pending = new Map<string, string | null>()
const memory = new Map<string, string | null>()

function read(key: string) {
  if (pending.has(key)) return pending.get(key) ?? null
  try {
    const data = localStorage.getItem(key)
    memory.set(key, data)
    return data
  } catch { return memory.get(key) ?? null }
}
function write(key: string, data: string | null) {
  memory.set(key, data)
  try {
    if (data == null) localStorage.removeItem(key)
    else localStorage.setItem(key, data)
    pending.delete(key)
    return true
  } catch {
    pending.set(key, data)
    return false
  }
}
function parse(key: string) {
  try { return JSON.parse(read(key) ?? 'null') }
  catch { return null }
}
export function preferences(): Preferences {
  const p = parse(prefs) ?? {}
  const volume = (v: unknown, defaultLevel: number) =>
    typeof v === 'number' && v >= 0 && v <= 100 ? v : defaultLevel
  return {
    music: volume(p.music, 35),
    effects: volume(p.effects, 60),
    muted: p.muted === true,
    zoom: [.8, 1, 1.28].includes(p.zoom) ? p.zoom : 1,
    motion: typeof p.motion === 'boolean' ? p.motion : !matchMedia('(prefers-reduced-motion: reduce)').matches,
    pad: typeof p.pad === 'boolean' ? p.pad : true,
    fast: p.fast === true,
  }
}
export const storePrefs = (settings: Preferences) => write(prefs, JSON.stringify(settings))
export function savedRun() {
  const saved = loadGame(read(file) ?? '')
  return saved?.phase === 'playing' ? saved : null
}
export const hasUnreadableSave = () => Boolean(read(file)) && !savedRun()
export const saveRun = (s: GameState) => write(file, s.phase === 'playing' ? saveGame(s) : null)
export const hasPendingSave = () => pending.has(file)

export function history(): RecordEntry[] {
  const data = parse(records)
  if (!Array.isArray(data)) return []
  return data.filter(row => (row?.phase === 'won' || row?.phase === 'lost') &&
    [row.turn, row.kills, row.seed, row.floor, row.level, row.date].every(x =>
      Number.isSafeInteger(x) && x >= 0) && row.date < 8e15 && row.seed <= 4294967295).slice(0, 12)
}
export function finish(s: GameState) {
  if (s.phase === 'playing') return
  const entry: RecordEntry = {
    phase: s.phase, seed: s.seed, turn: s.turn, kills: s.kills, floor: s.floor,
    level: s.player.level, date: Date.now(),
  }
  const cleared = saveRun(s)
  const recorded = write(records, JSON.stringify([entry, ...history().slice(0, 11)]))
  return cleared && recorded
}
