import { BOARDS } from './Boards.ts'
import type { Point } from './Boards.ts'
import { onWall } from './Throw.ts'

/** Two people on two devices. Whoever throws says where it landed, and both work out the same score from that. */
export interface Start { round: number; first: 0 | 1; board: string; kind: 'down' | 'high'; double: boolean }
export interface Dart extends Point { /** It hit a wire, and fell out. */ out: boolean }
export type Message = Partial<{ start: Start; dart: Dart; pause: boolean; again: true }>

/** What the other device said, if it makes sense. */
export function understand(m: Message): Message {
  const { start, dart } = m, known: Message = {}
  if (typeof m.pause === 'boolean') known.pause = m.pause
  if (m.again) known.again = true
  if (start && Number.isFinite(start.round) && BOARDS.some(b => b.id === start.board)) known.start = { round: start.round, first: start.first ? 1 : 0, board: start.board, kind: start.kind === 'high' ? 'high' : 'down', double: !!start.double }
  if (dart && Number.isFinite(dart.x) && Number.isFinite(dart.y)) known.dart = { ...onWall(dart), out: !!dart.out }
  return known
}
