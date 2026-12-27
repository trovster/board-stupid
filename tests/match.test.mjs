import assert from 'node:assert/strict'
import test from 'node:test'
import { BOARDS, hit, parts } from '../src/sim/Boards.ts'
import { understand } from '../src/sim/Duel.ts'
import { Match, TURNS } from '../src/sim/Match.ts'
import { mulberry32 } from '../src/sim/Noise.ts'
import { LEVELS, RIVALS, target, throwAt } from '../src/sim/Rival.ts'
import { match as play } from './bots.mjs'

const [classic, simple, , fives] = BOARDS, down = { kind: 'down', double: false }, doubles = { kind: 'down', double: true }, part = (short, b = classic) => short === '-' ? undefined : parts(b).find(p => p.short === short)
/** Throws these from `left`, and says how it ended. */
const turn = (left, rules, darts, b) => { const m = new Match(b ?? classic, rules, 2); m.scores[0] = left; m.clear(); m.before = left; let v; for (const d of darts.split(' ')) v = m.dart(part(d, b)); return [m.scores[0], v.bust, v.won, m.who] }

test('turns', () => {
  for (const [left, rules, darts, want] of [
    [301, down, 'T20 T20 T20', [121, false, false, 1]], [301, down, '- - -', [301, false, false, 1]], [40, down, 'D20', [0, false, true, 0]], [20, down, '- - 20', [0, false, true, 0]],
    [10, down, '20', [10, true, false, 1]], [30, down, '20 20', [30, true, false, 1]], [50, down, '20 20 20', [50, true, false, 1]], [21, down, '20', [1, false, false, 0]],
    [40, doubles, 'D20', [0, false, true, 0]], [50, doubles, 'Bull', [0, false, true, 0]], [20, doubles, '20', [20, true, false, 1]], [21, doubles, '20', [21, true, false, 1]], [22, doubles, '20 D1', [0, false, true, 0]],
  ]) assert.deepEqual(turn(left, rules, darts), want, `${left}: ${darts}`)
  assert.deepEqual(turn(25, doubles, '20', fives), [25, true, false, 1], 'nobody can finish 5 on a double')
})
test('High score is five turns each, and can be a draw', () => { const m = new Match(classic, { kind: 'high', double: true }, 2, 1); assert.equal(m.rules.double, false); for (let i = 0; i < TURNS * 6; i++) { assert.equal(m.over, false); if (m.dart(part('20')).next) m.clear() } assert.equal(m.over, true); assert.deepEqual(m.scores, [300, 300]); assert.equal(m.winner, undefined) })
test('Simple has no doubles to finish on', () => assert.equal(new Match(simple, doubles, 1).rules.double, false))
test('every game ends, on every board, and Hard beats Medium and Medium beats Easy', () => {
  const n = 60; for (const board of BOARDS) for (const rules of [down, doubles, { kind: 'high', double: false }]) for (const [a, b] of [['medium', 'easy'], ['hard', 'medium']]) { const l = Array.from({ length: n }, (_, i) => play(board, rules, a, b, i + 1)); assert.ok(l.every(x => x.over)); if (rules.kind === 'down' || a === 'hard') assert.ok(l.filter(x => x.winner === 0).length > n * 0.6, `${board.id} ${rules.kind} ${a}`) }
})
test('two devices agree all the way through a match', () => {
  const random = mulberry32(4), post = m => understand(JSON.parse(JSON.stringify(m))), { start } = post({ start: { round: 1, first: 1, board: 'fives', kind: 'down', double: true } }), a = new Match(fives, start, 2, start.first), b = new Match(fives, start, 2, start.first)
  while (!a.over) { const at = throwAt(target(fives, a, RIVALS[LEVELS[a.who + 1]]).at, RIVALS.medium, random), { dart } = post({ dart: { ...at, out: random() < 0.05 } }); for (const m of [a, b]) { m.dart(dart.out ? undefined : hit(fives, dart)).next && m.clear() } assert.deepEqual(b.scores, a.scores) }
  assert.ok(b.over)
})
test('nonsense from the other device is ignored', () => {
  for (const m of [{}, { dart: {} }, { dart: { x: 'a', y: 1 } }, { start: {} }, { start: { round: 1, board: 'nope' } }, { pause: 3 }]) assert.deepEqual(understand(m), {}, JSON.stringify(m))
  const { dart } = understand({ dart: { x: 1e9, y: -1e9 } }); assert.ok(Math.abs(dart.x) < 4 && dart.y > -4 && dart.out === false)
})
