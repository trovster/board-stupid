import type { Board, Part } from './Boards.ts'

export type Kind = 'down' | 'high'
export const KINDS: readonly { id: Kind; name: string }[] = [{ id: 'down', name: 'Countdown' }, { id: 'high', name: 'High score' }]
export const DARTS = 3, TURNS = 5
export interface Rules { kind: Kind; /** The last dart has to be a double. */ double: boolean }
export interface Verdict { points: number; bust: boolean; /** The turn is over, and this is what it was worth. */ next: boolean; turn: number; won: boolean }

export class Match {
  readonly board: Board
  readonly rules: Rules
  /** What everybody has left, or what they've got. */
  readonly scores: number[]
  readonly darts: number[]
  who: number
  /** This turn's darts, in order. Nothing means it missed. */
  thrown: (Part | undefined)[] = []
  over = false
  private turns = 0
  private before: number

  constructor(board: Board, rules: Rules, players: number, first = 0) { this.board = board; this.rules = { ...rules, double: rules.double && board.slices.length > 0 && rules.kind === 'down' }; this.before = this.start; this.scores = Array.from({ length: players }, () => this.start); this.darts = Array.from({ length: players }, () => 0); this.who = first }
  get start() { return this.rules.kind === 'down' ? this.board.from : 0 }
  get left() { return this.scores[this.who]! }
  /** Darts still to come in this turn. */
  get remaining() { return DARTS - this.thrown.length }
  /** Which turn it is, for High score. */
  get round() { return Math.min(TURNS, Math.floor(this.turns / this.scores.length) + 1) }
  get winner(): number | undefined {
    if (!this.over) return
    if (this.rules.kind === 'down') return this.scores.indexOf(0)
    const most = Math.max(...this.scores); return this.scores.filter(s => s === most).length > 1 ? undefined : this.scores.indexOf(most)
  }

  dart(part?: Part): Verdict {
    const { who, scores, rules } = this, points = part?.points ?? 0, down = rules.kind === 'down'
    this.thrown.push(part); this.darts[who]!++
    scores[who]! += down ? -points : points
    const left = scores[who]!, won = down && left === 0 && (!rules.double || !!part?.double), bust = down && !won && (left <= 0 || rules.double && left < 2 * Math.min(...this.board.slices)), next = won || bust || this.thrown.length === DARTS
    if (bust) scores[who] = this.before
    const turn = Math.abs(scores[who]! - this.before)
    if (won) this.over = true
    else if (next) { this.turns++; if (!down && this.turns >= TURNS * scores.length) this.over = true; else { this.who = (who + 1) % scores.length; this.before = scores[this.who]! } }
    return { points, bust, next, turn, won }
  }
  /** Call it after `next`, when the darts have been pulled out. */
  clear() { this.thrown = [] }
}
