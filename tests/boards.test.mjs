import assert from 'node:assert/strict'
import test from 'node:test'
import { BOARDS, hit, parts, route, wire } from '../src/sim/Boards.ts'

test('the middle of every part of every board scores what it should', () => { for (const b of BOARDS) for (const p of parts(b)) { const h = hit(b, p.at); assert.equal(h?.points, p.points, `${b.id} ${p.name}`); assert.equal(h.name, p.name); assert.equal(h.double, p.double) } })
test('either side of every wire is a different part, and the wire knows it', () => {
  for (const b of BOARDS) {
    for (const r of b.rings) { const y = r.outer; assert.notEqual(hit(b, { x: 0, y: y - 0.002 })?.ring, hit(b, { x: 0, y: y + 0.002 })?.ring); assert.ok(wire(b, { x: 0, y }) < 1e-9) }
    b.slices.forEach((n, i) => { const a = (i + 0.5) / b.slices.length * Math.PI * 2, at = d => ({ x: Math.sin(a + d) * 0.6, y: Math.cos(a + d) * 0.6 }); assert.equal(hit(b, at(-0.01)).points, n); assert.equal(hit(b, at(0.01)).points, b.slices[(i + 1) % b.slices.length]); assert.ok(wire(b, at(0)) < 1e-9) })
  }
})
test('the numbers, and the wall, score nothing', () => { for (const b of BOARDS) for (const r of [0.81, 0.95, 1.5]) assert.equal(hit(b, { x: r, y: 0 }), undefined) })
test('a real board', () => { const [classic, simple, yorkshire, fives] = BOARDS, at = (b, x, y) => hit(b, { x, y })?.name; assert.deepEqual([at(classic, 0, 0.46), at(classic, 0.46, 0), at(classic, 0, -0.76), at(classic, -0.6, 0), at(classic, 0, 0)], ['Treble 20', 'Treble 6', 'Double 3', '11', 'Bull']); assert.equal(at(yorkshire, 0, 0.46), '20'); assert.equal(at(simple, 0, 0.1), '50'); assert.equal(at(fives, 0, 0.76), 'Double 20') })
test('every suggested finish adds up, and ends on a double when it has to', () => {
  for (const b of BOARDS) for (const double of b.slices.length ? [false, true] : [false]) for (let left = 1; left <= 180; left++) for (const darts of [1, 2, 3]) { const way = route(b, left, darts, double); if (!way) continue; assert.ok(way.length <= darts); assert.equal(way.reduce((s, p) => s + p.points, 0), left); if (double) assert.ok(way.at(-1).double) }
  const names = (left, darts, double) => route(BOARDS[0], left, darts, double)?.map(p => p.short).join(); assert.equal(names(40, 3, true), 'D20'); assert.equal(names(170, 3, true), 'T20,T20,Bull'); assert.equal(names(169, 3, true), undefined); assert.equal(names(20, 3, false), '20')
})
