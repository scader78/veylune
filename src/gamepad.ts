// Button positions in the browser's Standard Gamepad layout.
export const padButton = {
  south:0, east:1, west:2, north:3, lb:4, rb:5, lt:6, rt:7,
  select:8, start:9, leftStick:10, up:12, down:13, left:14, right:15,
} as const

export function standardGamepad(current?:Gamepad):Gamepad|undefined {
  try {
    const pads=Array.from(navigator.getGamepads?.() ?? [])
      .filter(pad=>pad?.connected && pad.mapping==='standard')
    return pads.find(pad=>pad?.index===current?.index && pad?.id===current?.id) ?? pads[0] ?? undefined
  } catch {
    // The browser or the embedding page may block access to gamepads.
    return undefined
  }
}

export function padDirection(pad:Gamepad, hadDirection:boolean):number {
  const x=Number(!!pad.buttons[padButton.right]?.pressed)-Number(!!pad.buttons[padButton.left]?.pressed)
  const y=Number(!!pad.buttons[padButton.down]?.pressed)-Number(!!pad.buttons[padButton.up]?.pressed)
  if(x||y)return (y+1)*3+x+1
  const sx=pad.axes[0]??0, sy=pad.axes[1]??0
  if(Math.hypot(sx,sy)<(hadDirection?.35:.55))return 4
  const angle=Math.round(Math.atan2(sy,sx)/(Math.PI/4))*Math.PI/4
  return (Math.round(Math.sin(angle))+1)*3+Math.round(Math.cos(angle))+1
}

export function padButtons(pad:Gamepad):number {
  let mask=0
  for(const index of Object.values(padButton)) {
    const button=pad.buttons[index]
    if(index===padButton.lt||index===padButton.rt ? (button?.value??0)>=.5 : button?.pressed)mask|=1<<index
  }
  return mask
}
