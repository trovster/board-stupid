import type { Point } from './Boards.ts'
import { clamp } from './Noise.ts'

export const FEEL = {
  /** Fingers are measured in these: about the width of a phone, in pixels. */
  hand: 390,
  /** A flick this fast (in those a second) goes where you aimed, until it has got to know your own. */
  usual: 2.6, slowest: 0.62, quickest: 7, learn: 0.18,
  /** Slower than this and the dart stays in your hand. */
  least: 0.6,
  /** How much harder or softer than usual still counts as right, and how far it goes wrong after that. */
  even: 0.13, high: 2.1,
  /** The same for a crooked one, in radians. */
  straight: 0.05, wide: 2.2,
  /** Nobody's hand is that steady, in boards. */
  shake: 0.016,
  look: 0.05,
  /** The ring drifts this far at first, and this far when you've held it for `tire` seconds. */
  drift: 0.012, tired: 0.075, tire: 7,
}
/** How fast, and how far from straight up. */
export interface Flick { speed: number; angle: number }
/** Where the wall ends, as far as a dart is concerned, and where the green panelling starts. */
export const WALL = { x: 2.9, top: 2.6, bottom: -2.9, panel: -1.72 }

const bell = (random: () => number) => (random() + random() + random() + random() - 2) * 1.73
export const onWall = ({ x, y }: Point): Point => ({ x: clamp(x, -WALL.x, WALL.x), y: clamp(y, WALL.bottom, WALL.top) })
/** Too hard goes high, too soft drops, and crooked goes sideways. `usual` is how hard this person usually throws. */
export function land(aim: Point, { speed, angle }: Flick, usual: number, random: () => number): Point {
  const hard = Math.log(speed / usual), past = (v: number, free: number) => Math.sign(v) * Math.max(0, Math.abs(v) - free)
  return onWall({ x: aim.x + clamp(past(angle, FEEL.straight) * FEEL.wide, -1.3, 1.3) + bell(random) * FEEL.shake, y: aim.y + clamp(past(hard, FEEL.even) * FEEL.high, -1.5, 1.5) + bell(random) * FEEL.shake })
}
/** What went wrong, if anything did. */
export function why({ speed, angle }: Flick, usual: number): 'hard' | 'soft' | 'crooked' | undefined {
  const hard = (Math.abs(Math.log(speed / usual)) - FEEL.even) * FEEL.high, wide = (Math.abs(angle) - FEEL.straight) * FEEL.wide
  return Math.max(hard, wide) < 0.06 ? undefined : wide > hard ? 'crooked' : speed > usual ? 'hard' : 'soft'
}
/** About one in sixty finds a wire, and falls out. */
export const bounces = (off: number, random: () => number) => off < 0.006 && random() < 0.1
/** Everybody's flick is different, so what's usual slowly becomes theirs. */
export const learn = (usual: number, speed: number) => clamp(usual * (clamp(speed, usual * 0.5, usual * 2) / usual) ** FEEL.learn, FEEL.slowest, FEEL.quickest)
/** The keyboard: how full the meter is when it's let go of, from 0 to 1. This much is right. */
export const RIGHT = 0.72
export const pressed = (power: number, usual: number): Flick => ({ speed: usual * Math.exp((power - RIGHT) * 2.6), angle: 0 })
/** An arm gets tired. Where the ring is, from where you're pointing it. */
export function sway(time: number, held: number): Point { const k = FEEL.drift + (FEEL.tired - FEEL.drift) * clamp((held - 1) / FEEL.tire, 0, 1); return { x: (Math.sin(time * 1.3) + Math.sin(time * 2.17 + 1) * 0.6) * 0.62 * k, y: (Math.sin(time * 1.71 + 2) + Math.sin(time * 0.93) * 0.6) * 0.62 * k } }

interface Sample { t: number; x: number; y: number }
/** A dart in somebody's hand. Distances are in hands, with y going up. */
export class Arm {
  private path: Sample[] = []
  private low?: Sample
  get held() { return this.path.length > 0 }
  /** Where the finger is, from where it started. */
  get at(): Point { return this.path.at(-1) ?? { x: 0, y: 0 } }
  /** How far back it is, from 0 to 1. */
  get pull() { const last = this.path.at(-1); return last ? clamp(-last.y / 0.22, 0, 1) : 0 }
  start(t: number) { this.path = [{ t, x: 0, y: 0 }]; this.low = this.path[0] }
  /** It lets go by itself when it's a long way past where it started. */
  move(t: number, dx: number, dy: number): Flick | undefined {
    const last = this.path.at(-1)
    if (!last) return
    const now = { t, x: last.x + dx, y: last.y + dy }
    this.path.push(now); if (this.path.length > 120) this.path.splice(1, 1)
    if (now.y <= this.low!.y) this.low = now
    if (now.y - this.low!.y > 0.55) return this.end(t)
  }
  end(t: number): Flick | undefined {
    const { path, low } = this, last = path.at(-1); this.path = []; this.low = undefined
    if (!last || !low || t - last.t > 0.07 || last.y - low.y < 0.05) return
    // The fastest part of the way up, so that slowing down as the finger lifts doesn't count.
    const up = path.slice(path.indexOf(low)); let speed = 0
    for (let i = 1, j = 0; i < up.length; i++) { while (j < i - 1 && up[i]!.t - up[j + 1]!.t >= FEEL.look) j++; const dt = up[i]!.t - up[j]!.t; if (dt >= 0.012) speed = Math.max(speed, Math.hypot(up[i]!.x - up[j]!.x, up[i]!.y - up[j]!.y) / dt) }
    const angle = Math.atan2(last.x - low.x, last.y - low.y)
    return speed < FEEL.least || Math.abs(angle) > 1 ? undefined : { speed, angle }
  }
  drop() { this.path = []; this.low = undefined }
}
