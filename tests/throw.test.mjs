import assert from 'node:assert/strict'
import test from 'node:test'
import { BOARDS, wire } from '../src/sim/Boards.ts'
import { mulberry32 } from '../src/sim/Noise.ts'
import { Arm, FEEL, RIGHT, WALL, bounces, land, learn, pressed, sway, why } from '../src/sim/Throw.ts'

const still = () => 0.5, aim = { x: 0.1, y: 0.2 }, usual = FEEL.usual
/** Pulls down for 0.2 seconds, then flicks up this fast, with a touch every `gap` seconds. `drop` leaves one out. */
const flick = ({ speed = 2.6, lean = 0, gap = 1 / 60, drop = -1, wait = 0 } = {}) => { const arm = new Arm(); arm.start(0); let t = 0, out; const at = t => t < 0.2 ? { x: 0, y: -t } : { x: (t - 0.2) * speed * Math.sin(lean), y: -0.2 + (t - 0.2) * speed * Math.cos(lean) }; let was = at(0), i = 0; while (t < 0.32) { t += gap; if (i++ === drop) continue; const now = at(t); out ??= arm.move(t, now.x - was.x, now.y - was.y); was = now } return out ?? arm.end(t + wait) }

test('the same finger gives the same throw at 60 or 120 touches a second, or with one missing', () => { const a = flick(); assert.ok(Math.abs(a.speed - 2.6) < 0.05 && Math.abs(a.angle) < 0.01); for (const b of [flick({ gap: 1 / 120 }), flick({ drop: 15 }), flick({ drop: 13 })]) assert.ok(Math.abs(b.speed / a.speed - 1) < 0.08, String(b.speed)) })
test('putting it back, pulling it down, or stopping first throws nothing', () => { assert.equal(flick({ speed: 0.35 }), undefined); assert.equal(flick({ wait: 0.2 }), undefined); const arm = new Arm(); arm.start(0); arm.move(0.1, 0, -0.2); assert.equal(arm.pull > 0.8, true); assert.equal(arm.end(0.11), undefined); assert.equal(arm.held, false) })
test('too hard goes high, too soft drops, crooked goes sideways, and nearly right is right', () => {
  const at = (speed, angle = 0) => land(aim, { speed, angle }, usual, still); assert.deepEqual(at(usual), aim); assert.deepEqual(at(usual * 1.12), aim); assert.deepEqual(at(usual * 0.9), aim)
  assert.ok(at(usual * 1.5).y > 0.5); assert.ok(at(usual * 0.6).y < -0.4); assert.ok(at(usual, 0.2).x > 0.35); assert.ok(at(usual, -0.2).x < -0.15); assert.equal(why({ speed: usual, angle: 0 }, usual), undefined); assert.equal(why({ speed: usual * 1.5, angle: 0 }, usual), 'hard'); assert.equal(why({ speed: usual * 0.6, angle: 0.02 }, usual), 'soft'); assert.equal(why({ speed: usual, angle: 0.3 }, usual), 'crooked')
  for (const s of [0.01, 1e6]) for (const a of [-1, 1]) { const p = at(s, a); assert.ok(Math.abs(p.x) <= WALL.x && p.y <= WALL.top && p.y >= WALL.bottom) }
})
test('it gets to know how hard you throw', () => { let u = usual; for (let i = 0; i < 25; i++) u = learn(u, 4); assert.ok(Math.abs(u - 4) < 0.1); assert.ok(learn(u, 1e9) <= FEEL.quickest) })
test('the meter is right where it says it is', () => { for (const p of [0.67, RIGHT, 0.77]) assert.equal(why(pressed(p, 3), 3), undefined, String(p)); assert.equal(why(pressed(0.95, 3), 3), 'hard'); assert.equal(why(pressed(0.4, 3), 3), 'soft') })
test('an arm gets tired', () => { const far = held => Math.max(...Array.from({ length: 400 }, (_, i) => { const p = sway(i / 10, held); return Math.hypot(p.x, p.y) })); assert.ok(far(0) < 0.025); assert.ok(far(9) > far(0) * 4) })
test('about one in sixty hits a wire', () => { const r = mulberry32(8), n = 40000; let out = 0; for (let i = 0; i < n; i++) { const a = r() * 6.283, d = 0.8 * Math.sqrt(r()); if (bounces(wire(BOARDS[0], { x: Math.cos(a) * d, y: Math.sin(a) * d }), r)) out++ } assert.ok(n / out > 40 && n / out < 90, String(n / out)) })
