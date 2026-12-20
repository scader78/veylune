import type { GameState } from '../game/types.ts'
import { LAST_FLOOR, MAX_CHARGE } from '../game/data.ts'
import { inThread, threadPath } from '../game/combat.ts'

/** Draw only discovered geometry. Unseen enemies never leak onto either map. */
export function paintMap(canvas: HTMLCanvasElement, s: GameState, large = false) {
  const { map, player } = s
  const context = canvas.getContext('2d')
  if (!context) return
  const g = context
  const n = large ? 22 : 10
  const thread = threadPath(player)
  const ready = player.charge === MAX_CHARGE
  canvas.width = (map.width + 2) * n
  canvas.height = (map.height + 2) * n
  g.translate(n, n)
  // A faint grid makes the remaining extent of an unexplored floor legible
  // without drawing the layout, stairs or loot beyond the player's knowledge.
  if (large) {
    g.strokeStyle = '#79b9d113'
    g.lineWidth = 1
    g.beginPath()
    for (let x=0; x<=map.width; x++) {
      g.moveTo(x*n+.5,0); g.lineTo(x*n+.5,map.height*n)
    }
    for (let y=0; y<=map.height; y++) {
      g.moveTo(0,y*n+.5); g.lineTo(map.width*n,y*n+.5)
    }
    g.stroke()
    g.strokeStyle = '#b5c9c933'
    g.strokeRect(.5,.5,map.width*n,map.height*n)
  }
  for (let y = 0; y < map.height; ++y) {
    for (let x = 0; x < map.width; ++x) {
      if (!map.seen[y][x]) continue
      const lit = map.visible[y][x]
      if (map.tiles[y][x] === 1) {
        g.fillStyle = lit ? '#6b9caf' : '#355370'
        g.fillRect(x*n, y*n, n, n)
        if (large) {
          g.fillStyle = ready && inThread(map,thread,{x,y}) ? '#3cbfb0' : lit ? '#6693a4' : '#304a62'
          g.fillRect(x*n+1, y*n+1, n-2, n-2)
        }
      } else {
        g.fillStyle = lit ? '#bcd6d5b3' : '#67757980'
        g.fillRect(x*n+1, y*n+1, n-2, n-2)
      }
    }
  }
  const seen = (p: {x: number; y: number}) => map.seen[p.y]?.[p.x]
  function dot(x: number, y: number, color: string, type: 'gem'|'foe'|'me'|'exit') {
    g.save()
    g.translate((x+.5)*n, (y+.5)*n)
    g.scale(n,n)
    g.fillStyle = color
    g.strokeStyle = '#091620'
    g.lineWidth = .19
    g.lineJoin = 'round'
    g.beginPath()
    if (type === 'me') {
      g.rotate(Math.atan2(player.facing.y, player.facing.x))
      g.moveTo(1,0); g.lineTo(-.66,-.73); g.lineTo(-.45,0); g.lineTo(-.66,.73)
    } else if (type === 'gem') {
      g.moveTo(0,-.65); g.lineTo(.56,0); g.lineTo(0,.65); g.lineTo(-.56,0)
    } else if (type === 'exit') {
      g.rect(-.7,-.7,1.4,1.4)
    } else g.arc(0,0,.54,0,Math.PI*2)
    g.closePath(); g.stroke(); g.fill()
    if (type === 'exit') {
      g.strokeStyle = '#1e453b'
      g.lineWidth = .15
      g.beginPath(); g.moveTo(-.5,-.36); g.lineTo(-.18,-.36); g.lineTo(-.18,0)
      g.lineTo(.15,0); g.lineTo(.15,.36); g.lineTo(.5,.36); g.stroke()
    }
    g.restore()
  }
  if (large) {
    for(const e of s.enemies) {
      if(!map.visible[e.y][e.x])continue
      for(const p of e.warning) {
        if(!map.visible[p.y]?.[p.x])continue
        g.fillStyle='#bc4739'
        g.fillRect(p.x*n+1,p.y*n+1,n-2,n-2)
        g.strokeStyle='#ffb27b'
        g.lineWidth=2
        g.strokeRect(p.x*n+2,p.y*n+2,n-4,n-4)
      }
    }
  }
  g.strokeStyle = ready?'#e4ffed':'#9af5ff'
  g.lineWidth = n*(large?.17:.27)
  g.lineJoin = g.lineCap = 'round'
  g.beginPath()
  for(const [i,p] of thread.entries()) {
    const x=(p.x+.5)*n, y=(p.y+.5)*n
    if(i===0)g.moveTo(x,y)
    else g.lineTo(x,y)
  }
  g.stroke()
  for (const item of s.loot) if (seen(item)) dot(item.x,item.y,'#ffda75','gem')
  if (s.floor < LAST_FLOOR && seen(map.stairs)) dot(map.stairs.x,map.stairs.y,'#8bffc2','exit')
  for (const e of s.enemies) if (map.visible[e.y][e.x]) dot(e.x,e.y,'#ff705d','foe')
  dot(player.x,player.y,'#fffdf4','me')
}
