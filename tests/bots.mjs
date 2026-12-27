// Whole matches between computers, on every board: node tests/bots.mjs [matches]. Prints who wins, how many turns it takes and how much hits the wall.
import { fileURLToPath } from 'node:url'
import { BOARDS, hit } from '../src/sim/Boards.ts'
import { Match } from '../src/sim/Match.ts'
import { mulberry32 } from '../src/sim/Noise.ts'
import { RIVALS, target, throwAt } from '../src/sim/Rival.ts'
import { FEEL, land } from '../src/sim/Throw.ts'

/** Somebody with a phone: aims at the 20, and their flick is about a fifth off each time. */
const bell = r => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(r() * 6.283)
export const casual = { aims: 'number', hand: (at, r) => land({ x: at.x + bell(r) * 0.03, y: at.y + bell(r) * 0.03 }, { speed: FEEL.usual * Math.exp(bell(r) * 0.22), angle: bell(r) * 0.075 }, FEEL.usual, r) }
const PLAYERS = { ...RIVALS, casual }
export function match(board, rules, a, b, seed) {
  const random = mulberry32(seed), m = new Match(board, rules, 2, seed % 2), sides = [PLAYERS[a], PLAYERS[b]]; let wall = 0, darts = 0
  while (!m.over && darts < 3000) { const p = sides[m.who], at = target(board, m, p).at, to = p.hand ? p.hand(at, random) : throwAt(at, p, random), part = hit(board, to); darts++; if (Math.hypot(to.x, to.y) > 1) wall++; if (m.dart(part).next) m.clear() }
  return { winner: m.winner, turns: Math.max(...m.darts) / 3, wall: wall / darts, over: m.over }
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const n = Number(process.argv[2] ?? 200)
  for (const board of BOARDS) for (const rules of [{ kind: 'down', double: false }, { kind: 'down', double: true }, { kind: 'high', double: false }]) {
    if (rules.double && !board.slices.length) continue
    console.log(`${board.name.padEnd(10)}${(rules.kind + (rules.double ? ' double' : '')).padEnd(12)}` + [['casual', 'easy'], ['casual', 'medium'], ['casual', 'hard'], ['medium', 'easy'], ['hard', 'medium']].map(([a, b]) => { const l = Array.from({ length: n }, (_, i) => match(board, rules, a, b, i + 1)), mean = f => l.reduce((s, x) => s + f(x), 0) / n; return `${a[0]}-${b[0]} ${String(Math.round(mean(x => x.winner === 0) * 100)).padStart(3)}% ${mean(x => x.turns).toFixed(0).padStart(2)}t max ${Math.max(...l.map(x => x.turns)).toFixed(0).padStart(3)} wall ${mean(x => x.wall).toFixed(2)}` }).join(' | '))
  }
}
