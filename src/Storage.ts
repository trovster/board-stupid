import { BOARDS } from './sim/Boards.ts'
import type { Board, Point } from './sim/Boards.ts'
import type { Kind, Rules } from './sim/Match.ts'
import { LEVELS } from './sim/Rival.ts'
import type { Level } from './sim/Rival.ts'
import { FEEL, onWall } from './sim/Throw.ts'

const NS = 'board-stupid:'
const read = (key: string) => { try { return localStorage.getItem(NS + key) } catch { return null } }
const write = (key: string, value: string) => { try { localStorage.setItem(NS + key, value) } catch { /* Storage may be full or switched off. */ } }

/** Who's playing: the computer, a friend taking turns on this device, or just you. */
export type Who = Level | 'friend' | 'alone'
export const PLAYERS: readonly Who[] = [...LEVELS, 'friend', 'alone']
export const readWho = (): Who => PLAYERS.find(l => l === read('who')) ?? 'easy'
export const saveWho = (who: Who) => write('who', who)
export const readBoard = (): Board => BOARDS.find(b => b.id === read('board')) ?? BOARDS[0]
export const saveBoard = (board: Board) => write('board', board.id)
export const readRules = (): Rules => ({ kind: read('game') === 'high' ? 'high' : 'down', double: read('double') === '1' })
export const saveRules = ({ kind, double }: Rules) => { write('game', kind); write('double', double ? '1' : '0') }
/** By yourself: the most points, or the fewest darts. Nothing yet is 0. */
const best = (board: Board, kind: Kind, double: boolean) => `best-${board.id}-${kind}${double ? '-double' : ''}`
export const readBest = (board: Board, { kind, double }: Rules) => Math.max(0, Math.min(9999, Math.floor(Number(read(best(board, kind, double)))) || 0))
export const saveBest = (board: Board, { kind, double }: Rules, n: number) => write(best(board, kind, double), String(n))
/** How hard whoever has this device usually throws, once they've thrown one. */
export const readUsual = (): number | undefined => { const n = Number(read('usual')); return n >= FEEL.slowest && n <= FEEL.quickest ? n : undefined }
export const saveUsual = (n: number) => write('usual', n.toFixed(3))
/** Which wallpaper is up, and every hole in it. */
export const readPaper = () => read('paper') ?? 'burgundy'
export const savePaper = (name: string) => write('paper', name)
export function readHoles(most: number): Point[] {
  try { const list: unknown = JSON.parse(read('holes') ?? '[]'); return Array.isArray(list) ? list.filter(h => Array.isArray(h) && h.length === 2 && h.every(Number.isFinite)).slice(-most).map(([x, y]) => onWall({ x, y })) : [] } catch { return [] }
}
export const saveHoles = (holes: readonly Point[]) => write('holes', JSON.stringify(holes.map(({ x, y }) => [+x.toFixed(3), +y.toFixed(3)])))
export const readMuted = () => read('muted') === '1'
export const saveMuted = (muted: boolean) => write('muted', muted ? '1' : '0')
