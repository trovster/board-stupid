interface Does {
  /** Something was pressed here. Does it move the ring, or pick up the dart? */
  down: (t: number, x: number, y: number, mouse: boolean) => 'aim' | 'throw' | undefined
  /** The mouse is here. */
  point: (x: number, y: number) => void
  /** Times are in seconds, and distances in pixels, with y going up. */
  aim: (dx: number, dy: number) => void; pull: (t: number, dx: number, dy: number) => void; up: (t: number) => void
  /** Space was let go of. */
  release: () => void; cancel: () => void; pause: () => void; mute: () => void; touched: () => void
}
const ACROSS: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, KeyA: -1, KeyD: 1 }, UP: Record<string, number> = { ArrowDown: -1, ArrowUp: 1, KeyS: -1, KeyW: 1 }

/** Fingers, the mouse and the keyboard. One finger can aim while another throws. */
export class Input {
  /** Whether Shift is held, for small steps. */
  fine = false
  private held = new Set<string>()
  private fingers = new Map<number, { x: number; y: number; does: 'aim' | 'throw' }>()
  private controller = new AbortController()

  constructor(surface: HTMLElement, on: Does) {
    const { signal } = this.controller
    surface.addEventListener('pointerdown', e => {
      const mouse = e.pointerType === 'mouse'; if (!mouse) on.touched()
      if (e.button || (e.target as Element).closest('button')) return
      const does = on.down(e.timeStamp / 1000, e.clientX, e.clientY, mouse)
      if (does && ![...this.fingers.values()].some(f => f.does === does)) this.fingers.set(e.pointerId, { x: e.clientX, y: e.clientY, does })
    }, { signal })
    const move = (e: PointerEvent) => {
      const f = this.fingers.get(e.pointerId); if (!f) { if (e.pointerType === 'mouse' && !e.buttons) on.point(e.clientX, e.clientY); return }
      const dx = e.clientX - f.x, dy = f.y - e.clientY; if (!dx && !dy) return
      f.x = e.clientX; f.y = e.clientY; if (f.does === 'aim') on.aim(dx, dy); else on.pull(e.timeStamp / 1000, dx, dy)
    }
    addEventListener('pointermove', move, { signal })
    const up = (e: PointerEvent) => { const f = this.fingers.get(e.pointerId); if (!f) return; if (e.type === 'pointerup') { move(e); if (f.does === 'throw') on.up(e.timeStamp / 1000) } else if (f.does === 'throw') on.cancel(); this.fingers.delete(e.pointerId) }
    addEventListener('pointerup', up, { signal }); addEventListener('pointercancel', up, { signal })
    addEventListener('keydown', e => {
      this.fine = e.shiftKey
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if (e.code === 'Escape' && this.power) { this.held.clear(); on.cancel() }
      else if (e.code === 'KeyP' || e.code === 'Escape') { if (!e.repeat) on.pause() } else if (e.code === 'KeyM') { if (!e.repeat) on.mute() }
      else if (e.code in ACROSS || e.code in UP || e.code === 'Space' && !(e.target as Element).closest?.('button, input')) { if (!(e.target as Element).closest?.('input')) e.preventDefault(); if (!e.repeat) this.held.add(e.code) }
    }, { signal })
    addEventListener('keyup', e => { this.fine = e.shiftKey; const was = this.power; this.held.delete(e.code); if (was && !this.power) on.release() }, { signal })
    addEventListener('contextmenu', e => e.preventDefault(), { signal })
  }
  private sum(keys: Record<string, number>) { let x = 0; for (const k of this.held) x += keys[k] ?? 0; return x }
  get across() { return this.sum(ACROSS) }
  get rising() { return this.sum(UP) }
  /** Whether Space is held. */
  get power() { return this.held.has('Space') }
  clear() { this.held.clear(); this.fingers.clear() }
  dispose() { this.controller.abort() }
}
