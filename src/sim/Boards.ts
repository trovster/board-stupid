/** Every distance is in boards: 1 is from the middle to the outside of the numbers. x goes right, and y up. */
export interface Point { x: number; y: number }
/** A ring from `inner` to `outer`. It's worth `points`, or its slice's number so many `times`. */
export interface Ring { inner: number; outer: number; name: string; points?: number; times?: 1 | 2 | 3; /** Counts as a double, for finishing. */ double?: boolean }
export interface Board { id: string; name: string; line: string; /** Clockwise from the top. None: only rings. */ slices: readonly number[]; rings: readonly Ring[]; from: number }

const BULL: Ring = { inner: 0, outer: 0.05, name: 'Bull', points: 50, double: true }, OUTER: Ring = { inner: 0.05, outer: 0.115, name: '25', points: 25 }
const DOUBLE: Ring = { inner: 0.72, outer: 0.8, name: 'Double', times: 2, double: true }, TREBLE: Ring = { inner: 0.42, outer: 0.5, name: 'Treble', times: 3 }
const single = (inner: number, outer: number): Ring => ({ inner, outer, name: '', times: 1 })
const CLOCK = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5]

/** The middle is a little bigger than a real one, and the rings are fatter, for thumbs. */
export const BOARDS: readonly [Board, ...Board[]] = [
  { id: 'classic', name: 'Classic', line: 'One to twenty, in the usual silly order.', slices: CLOCK, from: 301, rings: [{ ...BULL, outer: 0.055 }, { ...OUTER, inner: 0.055 }, single(0.115, 0.42), TREBLE, single(0.5, 0.72), DOUBLE] },
  { id: 'simple', name: 'Simple', line: 'Five rings. The middle’s best. That’s it.', slices: [], from: 300, rings: [50, 40, 30, 20, 10].map((points, i) => ({ inner: i * 0.16, outer: (i + 1) * 0.16, name: String(points), points })) },
  { id: 'yorkshire', name: 'Yorkshire', line: 'No trebles. They don’t hold with them.', slices: CLOCK, from: 301, rings: [{ ...BULL, outer: 0.055 }, { ...OUTER, inner: 0.055 }, single(0.115, 0.72), DOUBLE] },
  { id: 'fives', name: 'Fives', line: 'London Fives. Big slices, and only four numbers.', slices: [20, 5, 15, 10, 20, 5, 15, 10, 20, 5, 15, 10], from: 305, rings: [{ ...BULL, outer: 0.055 }, { ...OUTER, inner: 0.055 }, single(0.115, 0.42), TREBLE, single(0.5, 0.72), DOUBLE] },
]
/** What there is to hit: what it's worth, what it's called, and the middle of it. */
export interface Part { points: number; name: string; short: string; double: boolean; ring: Ring; slice: number; at: Point }

const part = (board: Board, ring: Ring, slice: number): Part => {
  const n = board.slices[slice] ?? 0, r = ring.inner ? (ring.inner + ring.outer) / 2 : 0, a = slice / (board.slices.length || 1) * Math.PI * 2, spread = ring.times !== undefined
  return { points: ring.points ?? n * ring.times!, name: spread ? `${ring.name} ${n}`.trim() : ring.name, short: spread ? `${['', '', 'D', 'T'][ring.times!]}${n}` : ring.name === 'Bull' ? 'Bull' : ring.name, double: !!ring.double, ring, slice: spread ? slice : -1, at: spread ? { x: Math.sin(a) * r, y: Math.cos(a) * r } : { x: 0, y: r } }
}
const known = new Map<Board, Part[]>()
/** Every part of a board. */
export function parts(board: Board) { let all = known.get(board); if (!all) { all = board.rings.flatMap(ring => ring.times ? board.slices.map((_, i) => part(board, ring, i)) : [part(board, ring, -1)]); known.set(board, all) } return all }
/** What a point on the board scores, or nothing. */
export function hit(board: Board, { x, y }: Point): Part | undefined {
  const r = Math.hypot(x, y), ring = board.rings.find(g => r < g.outer)
  if (!ring) return
  const n = board.slices.length; return part(board, ring, ring.times ? Math.round((Math.atan2(x, y) / (Math.PI * 2) + 1) * n) % n : -1)
}
/** How far a point is from the nearest wire. */
export function wire(board: Board, { x, y }: Point) {
  const r = Math.hypot(x, y), n = board.slices.length, rings = Math.min(...board.rings.map(g => Math.abs(g.outer - r)))
  if (!n || r < board.rings[1]!.outer || r > 0.8) return rings
  const turn = (Math.atan2(x, y) / (Math.PI * 2) + 1) * n + 0.5, off = Math.abs(turn - Math.round(turn)) / n * Math.PI * 2
  return Math.min(rings, off * r)
}

/** One way to get from `left` to nothing with this many darts: the fewest, and then the easiest. */
export function route(board: Board, left: number, darts: number, double: boolean): Part[] | undefined {
  const hard = (p: Part) => (p.ring.outer - p.ring.inner < 0.1 ? p.ring.times ? p.ring.times + 1 : 6 : 1) + (p.points === 25 ? 3 : 0), all = parts(board).filter((p, i, l) => l.findLastIndex(q => q.points === p.points && q.name === p.name) === i)
  const last = new Map<number, Part>(); for (const p of all) if ((!double || p.double) && (!last.has(p.points) || hard(p) < hard(last.get(p.points)!))) last.set(p.points, p)
  const easiest = (paths: Part[][]) => paths.sort((a, b) => a.reduce((s, p) => s + hard(p), 0) - b.reduce((s, p) => s + hard(p), 0) || b[0]!.points - a[0]!.points)[0]
  const one = (n: number) => { const p = last.get(n); return p ? [p] : undefined }
  if (left <= 0 || darts < 1) return
  if (one(left)) return one(left)
  if (darts < 2) return
  const two = (n: number) => easiest(all.flatMap(p => { const end = p.points < n ? one(n - p.points) : undefined; return end ? [[p, ...end]] : [] }))
  const pair = two(left); if (pair || darts < 3) return pair
  return easiest(all.flatMap(p => { const end = p.points < left ? two(left - p.points) : undefined; return end ? [[p, ...end]] : [] }))
}
