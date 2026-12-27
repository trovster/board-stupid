import { parts, route } from './Boards.ts'
import type { Board, Part, Point } from './Boards.ts'
import type { Match } from './Match.ts'
import { onWall } from './Throw.ts'

export const LEVELS = ['easy', 'medium', 'hard'] as const
export type Level = (typeof LEVELS)[number]
export interface Player { name: string; line: string; /** How far from its mark it usually lands, in boards. */ miss: number; aims: 'middle' | 'number' | 'best' }
export const RIVALS: Record<Level, Player> = {
  easy: { name: 'Easy', line: 'Holds it like a pen.', miss: 0.56, aims: 'middle' },
  medium: { name: 'Medium', line: 'Has their own flights.', miss: 0.15, aims: 'number' },
  hard: { name: 'Hard', line: 'Has a nickname, and a shirt.', miss: 0.095, aims: 'best' },
}
/** The widest of the best: outer rings come last. */
const most = (list: readonly Part[]) => list.reduce<Part | undefined>((a, b) => (!a || b.points >= a.points ? b : a), undefined)
/** What somebody sensible would aim at. */
export function target(board: Board, match: Match, { aims }: Player): Part {
  const all = parts(board), { left, remaining, rules } = match, singles = all.filter(p => p.ring.times === 1 && p.ring.outer - p.ring.inner > 0.2 || !board.slices.length), middle = all[0]!
  if (rules.kind === 'down') {
    const way = route(board, left, remaining, rules.double); if (way) return way[0]!
    // Nearly there: leave something behind that can be finished.
    const room = left - (rules.double ? 2 : 0); if (left <= 60) return most(singles.filter(p => p.points <= room)) ?? middle
  }
  return aims === 'middle' ? middle : aims === 'number' ? most(singles)! : most(all)!
}
/** Usually near it. */
export function throwAt(at: Point, { miss }: Player, random: () => number): Point { const a = random() * Math.PI * 2, r = miss * Math.sqrt(-2 * Math.log(1 - random() * 0.985)) * 0.7; return onWall({ x: at.x + Math.cos(a) * r, y: at.y + Math.sin(a) * r }) }
