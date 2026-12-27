import { LoadingManager, Quaternion, Vector3 } from 'three'
import { Haptics } from '../Haptics.ts'
import { Input } from '../Input.ts'
import { Meeting } from '../Meeting.ts'
import { Sound } from '../Sound.ts'
import { PLAYERS, readBest, readBoard, readHoles, readMuted, readPaper, readRules, readUsual, readWho, saveBest, saveBoard, saveHoles, saveMuted, savePaper, saveRules, saveUsual, saveWho } from '../Storage.ts'
import type { Who } from '../Storage.ts'
import { again, call, damage, remark } from '../lines.ts'
import type { When } from '../lines.ts'
import { BOARDS, hit, route, wire } from '../sim/Boards.ts'
import type { Board, Part, Point } from '../sim/Boards.ts'
import { understand } from '../sim/Duel.ts'
import type { Dart, Message, Start } from '../sim/Duel.ts'
import { DARTS, KINDS, Match, TURNS } from '../sim/Match.ts'
import type { Rules, Verdict } from '../sim/Match.ts'
import { clamp, lerp, mulberry32, smooth } from '../sim/Noise.ts'
import { RIVALS, target, throwAt } from '../sim/Rival.ts'
import type { Player } from '../sim/Rival.ts'
import { Arm, FEEL, WALL, bounces, land, learn, onWall, pressed, sway, why } from '../sim/Throw.ts'
import type { Flick } from '../sim/Throw.ts'
import { BoardView, THICK } from './BoardView.ts'
import type { Mood } from './BoardView.ts'
import { COLORS, Darts, pointing } from './Darts.ts'
import { Effects } from './Effects.ts'
import { loadFabrics } from './Fabric.ts'
import { Stage } from './Stage.ts'
import type { View } from './Stage.ts'
import { HOLES, PAPERS, Wall } from './Wall.ts'

type State = 'title' | 'meeting' | 'playing' | 'paused' | 'results'
const IDS = ['board', 'game', 'who', 'line', 'go', 'paper', 'pause', 'rail', 'remark', 'count', 'route', 'meter', 'help', 'status', 'end', 'verdict', 'card', 'again', 'home', 'resume', 'leave', 'mute', 'hud', 'multiplayer', 'meeting-leave'] as const
/** Vibration: milliseconds on, off, on… */
const FEELS = { throw: [16], board: [26], wall: [70, 40, 30], dog: [40, 60, 90], max: [60, 40, 60, 40, 160] }
/** The computer: seconds to find its mark, to hold still, and to pull back. */
const BOT = { find: 0.6, hold: 0.2, pull: 0.34, flick: 0.09 }
/** The keyboard: how fast the ring moves, how fast with Shift, and how long the meter takes to fill. */
const KEYS = { quick: 1.15, slow: 0.22, power: 1.15 }
/** Seconds in the air, stuck there before the next dart, and for the caller. */
const TIMES = { fly: 0.3, slow: 0.95, stuck: 0.42, call: 1.6, over: 2.1 }
const WHY = { hard: 'Too hard', soft: 'Too soft', crooked: 'Crooked' }
const HOME: Point = { x: 0, y: 0 }

interface Stuck { at: Vector3; turn: Quaternion; color: string; age: number; /** On its way to the floor, if it didn't stay in. */ fall?: Vector3 }

export class Game {
  static async create(app: HTMLElement, progress: (part: number) => void, shown: () => void) {
    const manager = new LoadingManager()
    const loaded = new Promise<void>((done, fail) => {
      manager.onProgress = (_, now, all) => progress(now / all * 0.8)
      manager.onLoad = done; manager.onError = url => fail(new Error(`Couldn't load ${url}`))
    })
    loadFabrics(manager)
    await Promise.all([loaded, document.fonts.load('800 66px "Fraunces Variable"', '20'), document.fonts.load('900 36px "Fraunces Variable"')])
    const game = new Game(app)
    await game.stage.renderer.compileAsync(game.stage.scene, game.stage.camera)
    progress(1); game.start(shown)
    return game
  }

  readonly stage: Stage
  readonly input: Input
  match: Match
  private app: HTMLElement
  private wall = new Wall()
  private face = new BoardView()
  private darts = new Darts()
  private effects = new Effects()
  private sound?: Sound
  private haptics: Haptics
  private options = new URLSearchParams(location.search)
  private calm = matchMedia('(prefers-reduced-motion: reduce)')
  private state: State = 'title'
  private who = readWho()
  private board = readBoard()
  private rules = readRules()
  private paper = readPaper()
  private holes = readHoles(HOLES)
  private usual = readUsual()
  private muted = readMuted()
  private games = 0
  /** Who is on the other side of this match, which might be somebody else's device. */
  private foe: Who | 'link' = this.who
  /** Which side you are. Whoever joins somebody else's match is the second. */
  private me: 0 | 1 = 0
  private meeting: Meeting
  private round = 0
  private thrown = 0
  /** What the other device has said, until this one gets to it. */
  private inbox: Message[] = []
  private theirs?: { x: number; y: number; pull: number }

  private phase: 'aim' | 'fly' | 'stuck' | 'call' | 'over' = 'aim'
  private time = 0
  private last = 0
  /** Seconds since this phase started, and since the dart was picked up. */
  private since = 0
  private holding = 0
  private arm = new Arm()
  /** Where the ring is, without the arm's own drift. */
  private aim: Point = { x: 0, y: 0 }
  private ring: Point = { x: 0, y: 0 }
  private power = 0
  private pull = 0
  private plan?: { at: Point; from: Point; dart: Dart }
  private flying?: { dart: Dart; from: Vector3; to: Vector3; turn: Quaternion; end: Quaternion; long: number; big: boolean }
  private stuck: Stuck[] = []
  private verdict?: Verdict
  private mood: Mood = 'calm'
  /** Holes that you've made in this match. */
  private harm = 0
  private jolt = 0
  private lean = 0
  private to: Point = { x: 0, y: 0 }
  private view: View = { tall: 4, across: 0.5, down: 0.5 }
  private saying = 0
  private counting = 0
  private telling = 0
  private helped = false
  private controller = new AbortController()
  private request = 0
  private stats?: HTMLElement
  private pacing = { time: 0, frames: 0 }
  private ui: Record<(typeof IDS)[number], HTMLElement>

  private constructor(app: HTMLElement) {
    this.app = app; this.match = new Match(this.board, this.rules, 2)
    this.ui = Object.fromEntries(IDS.map(id => [id, document.getElementById(id)!])) as typeof this.ui
    const canvas = app.querySelector<HTMLCanvasElement>('#scene')!, { options, ui } = this
    this.stage = new Stage(canvas)
    this.stage.scene.add(this.wall.root, this.face.root, this.darts.root, this.effects.root)
    this.input = new Input(ui.hud, {
      down: (t, x, y, mouse) => {
        if (!this.mine) return
        const { width: w, height: h, wide } = this.stage, box = canvas.getBoundingClientRect()
        if (!mouse && (wide ? x - box.left < w * 0.72 : y - box.top < h * 0.69)) return 'aim'
        this.arm.start(t); this.holding = 0; return 'throw'
      },
      point: (x, y) => { if (this.mine && !this.power) { const box = canvas.getBoundingClientRect(); this.aim = onWall(this.stage.wall(x - box.left, y - box.top)) } },
      aim: (dx, dy) => { if (this.mine) this.aim = onWall({ x: this.aim.x + dx / this.stage.scale, y: this.aim.y + dy / this.stage.scale }) },
      pull: (t, dx, dy) => { if (this.mine) this.throw(this.arm.move(t, dx / FEEL.hand, dy / FEEL.hand)) },
      up: t => { const flick = this.arm.end(t); if (this.mine) this.throw(flick) },
      release: () => { if (this.mine && this.power) { const usual = this.usual ?? FEEL.usual; this.throw(pressed(this.power, usual), usual) } },
      cancel: () => { this.power = 0; this.arm.drop() }, pause: () => (this.state === 'paused' ? this.resume() : this.pause()), mute: () => this.mute(), touched: () => app.classList.add('touch'),
    })
    this.haptics = new Haptics(ui.hud)
    this.meeting = new Meeting({ show: () => this.show('meeting'), open: hosting => { if (hosting) this.host() }, gone: () => this.home(), fast: numbers => this.watch(numbers), sure: m => this.obey(understand(m as Message)) })
    if (matchMedia('(pointer: coarse)').matches || options.has('touch')) app.classList.add('touch')

    // Dev options, for looking at things.
    this.who = PLAYERS.find(l => l === options.get('level')) ?? this.who; this.board = BOARDS.find(b => b.id === options.get('board')) ?? this.board
    const kind = KINDS.find(k => k.id === options.get('game'))?.id; if (kind) this.rules.kind = kind
    if (options.has('double')) this.rules.double = true
    this.paper = options.get('paper') ?? this.paper
    if (options.has('holes')) { const random = mulberry32(3); this.holes = Array.from({ length: Number(options.get('holes')) || 0 }, () => { const a = random() * 6.3, r = 1.06 + random() ** 2 * 1.6; return onWall({ x: Math.cos(a) * r, y: Math.max(WALL.panel + 0.12, Math.sin(a) * r) }) }) }
    if (options.has('stats')) { this.stats = document.createElement('div'); this.stats.className = 'stats'; app.append(this.stats) }

    this.wall.hang(this.paper); this.wall.holes(this.holes); this.choices()
    const { signal } = this.controller, on = (el: HTMLElement, act: () => void) => { el.addEventListener('click', () => { this.wake(); act() }, { signal }); this.haptics.button(el) }
    on(ui.go, () => this.begin()); on(ui.again, () => { if (!this.meeting.busy) this.begin(); else if (this.meeting.hosting) this.host(); else this.meeting.sure({ again: true } satisfies Message) }); on(ui.home, () => this.home()); on(ui.leave, () => this.home()); on(ui.resume, () => this.resume()); on(ui.mute, () => this.mute()); on(ui.pause, () => this.pause())
    on(ui.multiplayer, () => this.meeting.call()); on(ui['meeting-leave'], () => this.home()); on(ui.paper, () => this.redecorate())
    for (const type of ['keydown', 'pointerup', 'click'] as const) addEventListener(type, () => this.wake(), { signal })
    addEventListener('blur', () => { if (this.meeting.busy) this.drop(); else this.pause() }, { signal }) // two windows can't both be in front
    addEventListener('pagehide', () => { if (this.meeting.busy) this.home() }, { signal }); addEventListener('hashchange', () => this.meeting.arrive(), { signal })
    document.addEventListener('visibilitychange', () => { if (document.hidden) { this.pause(); this.sound?.setActive(false) } else this.sound?.setActive(this.state !== 'paused') }, { signal })
    ui.mute.setAttribute('aria-pressed', String(this.muted))

    this.home()
    const score = Number(options.get('score')); if (score) { this.begin(); this.match.scores.fill(score); this.startDart() }
    this.meeting.arrive()
  }

  private start(shown: () => void) {
    this.last = performance.now()
    let first = true
    const loop = (now: number) => {
      this.request = requestAnimationFrame(loop)
      const ms = now - this.last; this.last = now
      this.tick(clamp(ms / 1000, 0, 0.1))
      if (first) { first = false; shown() } else this.stage.pace(ms)
      if (this.stats) this.count(ms)
    }
    this.request = requestAnimationFrame(loop)
  }
  private count(ms: number) {
    const p = this.pacing, { info } = this.stage.renderer
    p.time += ms; p.frames++
    if (p.time > 500) { this.stats!.textContent = `${Math.round(p.frames / p.time * 1000)} fps  ${info.render.calls} calls  ${Math.round(info.render.triangles / 1000)}k triangles`; p.time = p.frames = 0 }
  }

  // The opening screen

  private choices() {
    const { ui, options } = this, choice = (type: string, group: string, value: string, checked: boolean, to: HTMLElement, pick: (input: HTMLInputElement) => void) => {
      const label = document.createElement('label'), input = document.createElement('input')
      input.type = type; input.name = group; input.value = value; input.checked = checked; label.append(input); to.append(label)
      input.addEventListener('change', () => { this.wake(); this.sound?.tap(); pick(input); this.describe() })
      return label
    }
    for (const board of BOARDS) choice('radio', 'board', board.id, board === this.board, ui.board, () => { this.board = board; if (!options.has('board')) saveBoard(board); this.demo() }).append(board.name)
    for (const { id, name } of KINDS) choice('radio', 'game', id, id === this.rules.kind, ui.game, () => { this.rules.kind = id; saveRules(this.rules) }).append(name)
    const double = choice('checkbox', 'double', '1', this.rules.double, ui.game, input => { this.rules.double = input.checked; saveRules(this.rules) }); double.append('Double out'); double.className = 'switch'; double.title = 'The last dart has to be a double, or the 50'
    for (const who of PLAYERS) choice('radio', 'who', who, who === this.who, ui.who, () => { this.who = who; if (!options.has('level')) saveWho(who) }).append(who === 'friend' ? 'Friend' : who === 'alone' ? 'Just me' : RIVALS[who].name)
    this.describe()
  }
  private describe() {
    const { ui, who, board, rules } = this, best = readBest(board, this.played); ui.game.querySelector<HTMLElement>('.switch')!.hidden = rules.kind === 'high' || !board.slices.length
    ui.line.textContent = who === 'alone' && best ? rules.kind === 'high' ? `Your best is ${best}.` : `Your best is ${best} darts.` : board.id === 'classic' ? who === 'friend' ? 'Take turns. Pass it over point down.' : who === 'alone' ? 'You, a board, and no witnesses.' : RIVALS[who].line : board.line
  }
  /** The rules as they'll be on this board. */
  private get played(): Rules { return { ...this.rules, double: this.rules.double && this.rules.kind === 'down' && this.board.slices.length > 0 } }
  private redecorate() { this.paper = PAPERS[(PAPERS.findIndex(n => n === this.paper) + 1) % PAPERS.length]!; savePaper(this.paper); this.holes = []; saveHoles(this.holes); this.wall.hang(this.paper); this.wall.holes(this.holes); this.stuck = this.stuck.filter(d => d.at.z > THICK / 2); this.sound?.tear(); this.ui.line.textContent = remark('paper') }
  private show(state: State) { this.state = state; this.app.dataset.state = state }
  private home() { this.meeting?.close(); this.games = 0; this.describe(); this.show('title'); this.hush(); this.demo(); this.sound?.setActive(true); this.input.clear() }
  /** Two computer players, behind the choices. */
  private demo() { this.foe = 'hard'; this.me = 0; this.fresh(this.board, { kind: 'high', double: false }, 2) }
  private fresh(board: Board, rules: Rules, players: number, first = 0) { this.match = new Match(board, rules, players, first); this.face.show(board); this.inbox = []; this.thrown = this.harm = 0; this.stuck = []; this.flying = undefined; this.effects.clear(); this.aim = { x: 0, y: 0 }; this.startDart() }

  // Playing

  /** Whether it's somebody's turn who is holding this device. */
  private get mine() { return this.state === 'playing' && this.phase === 'aim' && this.here(this.match.who) }
  /** Whether this player is somebody holding this device. */
  private here(who: number) { return !this.player(who) && (this.foe !== 'link' || who === this.me) }
  private player(who: number): Player | undefined { const { foe } = this; return this.state === 'title' ? RIVALS[who ? 'medium' : 'hard'] : who && (foe === 'easy' || foe === 'medium' || foe === 'hard') ? RIVALS[foe] : undefined }
  private name(who: number) { return this.foe === 'friend' ? ['Blue', 'Red'][who]! : who === this.me ? 'You' : 'Them' }

  private begin() { const players = this.who === 'alone' ? 1 : 2; this.foe = this.who; this.me = 0; this.kickOff(this.board, this.played, players, this.games % players) }
  private kickOff(board: Board, rules: Rules, players: number, first: number) { this.games++; this.show('playing'); this.fresh(board, rules, players, first); this.helped = false; this.input.clear(); this.sound?.setActive(true); this.say('first'); (document.activeElement as HTMLElement | null)?.blur() }
  private drop() { this.input.clear(); this.power = 0; this.arm.drop() }
  /** With two devices, whatever one does happens to both, so each tells the other unless that's who said so. */
  private pause(tell = true) { this.drop(); if (this.state !== 'playing' || this.phase === 'over') return; if (tell) this.meeting.sure({ pause: true } satisfies Message); this.haptics.stop(); this.show('paused'); this.sound?.setActive(false); this.ui.resume.focus({ preventScroll: true }) }
  private resume(tell = true) { if (this.state !== 'paused') return; if (tell) this.meeting.sure({ pause: false } satisfies Message); this.show('playing'); this.input.clear(); this.sound?.setActive(true); (document.activeElement as HTMLElement | null)?.blur(); if (this.meeting.busy && document.hidden) this.pause() }

  // Two devices

  /** Whoever showed the code starts every match, on the board that they chose. */
  private host() { const { kind, double } = this.played, start: Start = { round: ++this.round, first: this.games % 2 ? 1 : 0, board: this.board.id, kind, double }; this.meeting.sure({ start } satisfies Message); this.join(start, 0) }
  private join(start: Start, me: 0 | 1) { this.foe = 'link'; this.me = me; this.round = start.round; this.kickOff(BOARDS.find(b => b.id === start.board) ?? this.board, start, 2, start.first) }
  private obey(m: Message) {
    if (m.pause !== undefined) { if (m.pause) this.pause(false); else this.resume(false) }
    if (m.again && this.meeting.hosting && this.match.over) this.host()
    if (m.start && !this.meeting.hosting) this.join(m.start, 1)
    if (m.dart) this.inbox.push(m)
  }
  /** Numbers that might be late or lost: where the other player is aiming. */
  private watch([round, thrown, x, y, pull]: number[]) { if (round === this.round && thrown === this.thrown && [x, y, pull].every(Number.isFinite)) this.theirs = { ...onWall({ x: x!, y: y! }), pull: clamp(pull!, 0, 1) } }

  /** Sound can only start inside a press. */
  private wake() { try { this.sound ??= new Sound(this.muted) } catch { return } if (this.state !== 'paused') this.sound.setActive(true) }
  private mute() { this.muted = !this.muted; saveMuted(this.muted); this.wake(); this.sound?.setMuted(this.muted); this.ui.mute.setAttribute('aria-pressed', String(this.muted)) }

  private startDart() {
    const { match, ui } = this, player = this.player(match.who)
    this.phase = 'aim'; this.since = this.power = this.holding = 0; this.thrown++; this.theirs = undefined; this.arm.drop()
    if (player) { const { at } = target(match.board, match, player), to = throwAt(at, player, Math.random); this.plan = { at, from: { ...this.aim }, dart: { ...to, out: bounces(wire(match.board, to), Math.random) } } } else this.plan = undefined
    const way = this.state === 'playing' && this.here(match.who) && match.rules.kind === 'down' ? route(match.board, match.left, match.remaining, match.rules.double) : undefined
    this.face.light(way ?? [], match.board.slices.length); ui.route.toggleAttribute('data-show', !!way); if (way) ui.route.textContent = `To finish: ${way.map(p => p.name).join(', then ')}`
    this.tell()
  }
  /** Somebody here has thrown. The first dart that anybody ever throws is just right, because nobody knows yet how hard they throw. */
  private throw(flick?: Flick, usual = this.usual ?? clamp(flick?.speed ?? 0, FEEL.slowest, FEEL.quickest)) {
    if (!flick) return
    const at = land(this.ring, flick, usual, Math.random), wrong = why(flick, usual); this.usual = learn(usual, flick.speed); saveUsual(this.usual); this.helped = true
    if (wrong) { this.ui.help.textContent = WHY[wrong]; this.telling = 1.3 }
    this.haptics.play(FEELS.throw)
    const dart: Dart = { ...at, out: bounces(wire(this.match.board, at), Math.random) }
    this.meeting.sure({ dart } satisfies Message); this.fly(dart)
  }
  private fly(dart: Dart) {
    const { match } = this, r = Math.hypot(dart.x, dart.y), part = dart.out ? undefined : hit(match.board, dart), wins = match.rules.kind === 'down' && part?.points === match.left && (!match.rules.double || part.double), spin = mulberry32(this.thrown * 7 + 1)
    const end = pointing(new Vector3(-0.32 + (spin() - 0.5) * 0.3, 0.5 + (spin() - 0.5) * 0.25, -1), Math.PI / 4 + (spin() - 0.5) * 0.5, new Quaternion())
    this.flying = { dart, from: this.hand.clone(), to: new Vector3(dart.x, dart.y, r < 1 ? THICK : dart.y < WALL.panel ? 0.05 : 0), turn: this.turn.clone(), end, long: wins && this.state === 'playing' && !this.calm.matches ? TIMES.slow : TIMES.fly, big: wins }
    this.phase = 'fly'; this.since = this.power = 0; this.arm.drop(); this.to = { x: dart.x, y: dart.y }; this.face.light([], 1); this.hush(true); this.ui.route.removeAttribute('data-show'); if (this.state === 'playing') this.sound?.whoosh()
  }
  private readonly hand = new Vector3()
  private readonly turn = new Quaternion()

  /** It has arrived. */
  private arrive() {
    const { flying, match, wall, effects } = this, { dart, to, end } = flying!, { who } = match, playing = this.state === 'playing', you = playing && this.here(who), sound = playing ? this.sound : undefined, r = Math.hypot(dart.x, dart.y), on = r < 1, panel = !on && dart.y < WALL.panel, framed = !on && wall.over(dart)
    const part = dart.out ? undefined : hit(match.board, dart), falls = dart.out || panel; this.flying = undefined
    this.stuck.push({ at: to, turn: end, color: COLORS[who ? 1 : 0], age: 0, fall: falls ? new Vector3((Math.random() - 0.5) * 0.8, 0.9, 1.5) : undefined })
    if (on) { if (dart.out) { sound?.ping(); effects.spark(dart.x, dart.y, THICK) } else sound?.thud(); if (you) this.haptics.play(FEELS.board) }
    else { sound?.plaster(); if (!panel && !framed) { effects.plaster(dart.x, dart.y); if (playing) { this.holes = [...this.holes, { x: dart.x, y: dart.y }].slice(-HOLES); saveHoles(this.holes); wall.holes(this.holes); if (you) this.harm++ } } if (framed) { wall.knock(); sound?.bark() } if (you) this.haptics.play(framed ? FEELS.dog : FEELS.wall); this.jolt = 0.35 }
    if (falls) sound?.clatter(0.62)
    const v = this.verdict = match.dart(part); this.phase = v.won ? 'over' : 'stuck'; this.since = 0; this.tell()
    if (v.won && playing) { this.jolt = 0.6; if (!this.calm.matches) effects.party(dart.x, dart.y, THICK); sound?.crowd(you ? 'won' : 'pleased') }
    if (!playing) return
    if (you && !v.next) { if (framed) this.say('dog'); else if (panel) this.say('panel'); else if (dart.out) this.say('wire'); else if (!on) this.say(this.paper === 'floral' || this.paper === 'ducks' ? (Math.random() < 0.6 ? this.paper : 'wall') : 'wall'); else if (part?.ring.name === 'Bull') this.say('bull'); else if (part?.ring.times === 3 && Math.random() < 0.6) this.say('treble'); else if (!part && Math.random() < 0.7) this.say('near') }
    this.ui.status.textContent = `${this.name(who)}: ${part ? part.name : 'missed'}.`
    this.heard = { part, framed, wall: !on && !panel }
  }
  private heard: { part?: Part; framed: boolean; wall: boolean } = { framed: false, wall: false }
  /** Three darts, or too many points. The caller says what they came to. */
  private announce(who: number) {
    const v = this.verdict!, { ui, sound, match } = this, you = this.here(who), some = Math.random() < 0.6
    this.phase = match.over ? 'over' : 'call'; this.since = 0; if (this.state !== 'playing') return
    ui.count.textContent = v.bust ? 'Bust!' : String(v.turn); ui.count.toggleAttribute('data-show', true); this.counting = 1.5; sound?.pull()
    ui.status.textContent = `${this.name(who)}: ${v.bust ? 'bust' : v.turn}. ${match.scores[who]} ${match.rules.kind === 'down' ? 'left' : 'altogether'}.`
    this.mood = v.bust || !v.turn ? 'shut' : v.turn >= 60 ? 'wide' : v.turn === 26 ? 'cross' : 'calm'
    const three = !v.bust && !v.turn && !match.thrown.some(Boolean)
    if (v.turn >= 100) { sound?.crowd(v.turn === 180 ? 'won' : 'pleased'); if (v.turn === 180) { this.jolt = 1; if (you) this.haptics.play(FEELS.max); if (!this.calm.matches) this.effects.party(0, 0, THICK) } } else if (v.bust || three) sound?.crowd('sorry')
    if (!you) { if (v.bust) this.say('theirBust'); else if (v.turn >= 60) this.say('theirGood'); else if (v.turn < 12 && some) this.say('theirBad'); else this.say(call(v.turn), true); return }
    if (v.turn === 180) this.say('max'); else if (v.bust) this.say('bust'); else if (three) this.say('duck'); else if (this.heard.framed) this.say('dog'); else if (v.turn >= 100) this.say('ton'); else if (v.turn < 10 && some) this.say('low'); else this.say(call(v.turn), true)
  }

  private say(when: When): void
  private say(words: string, exact: true): void
  private say(what: string, exact?: true) { const { ui } = this; ui.remark.textContent = exact ? what : remark(what as When); ui.remark.toggleAttribute('data-show', true); this.saying = 2 }
  private hush(soon = false) { if (soon && this.saying > 0.25) { this.saying = 0.25; return } this.ui.remark.removeAttribute('data-show'); this.ui.count.removeAttribute('data-show'); this.saying = 0 }

  /** The brass rail: everybody's score, whose turn it is, and what this turn's darts have hit. */
  private tell() {
    const { match, ui, foe, me } = this, order = match.scores.map((_, i) => (foe === 'link' && me ? match.scores.length - 1 - i : i)), middle = document.createElement('p'), now = document.createElement('strong'), high = match.rules.kind === 'high'
    middle.className = 'middle'; now.textContent = high ? `${match.round}/${TURNS}` : match.rules.double ? 'Double' : String(match.start); middle.append(high ? 'Turn' : match.rules.double ? 'Finish' : 'From', now)
    // The turn is still theirs until their darts are out.
    const thrower = this.phase === 'aim' ? match.who : this.thrower
    const sides = order.map(who => {
      const side = document.createElement('p'), name = document.createElement('b'), sum = document.createElement('strong'), turn = who === thrower
      name.textContent = this.name(who); sum.textContent = String(match.scores[who]); side.append(name, sum); side.className = turn ? 'turn' : ''
      const row = document.createElement('span'); if (turn) row.append(...Array.from({ length: DARTS }, (_, i) => { const slot = document.createElement('i'); slot.className = i === match.thrown.length ? 'next' : ''; slot.textContent = i < match.thrown.length ? match.thrown[i]?.short ?? '–' : '\u00a0'; return slot })); side.append(row); return side
    })
    if (this.phase === 'aim') this.thrower = match.who
    ui.rail.replaceChildren(...sides, middle)
  }
  private thrower = 0

  private finish() {
    const { ui, match, foe, me } = this, { winner, scores, darts, rules } = match, high = rules.kind === 'high'
    let good = winner === me
    if (foe === 'alone') {
      const best = readBest(match.board, rules), n = high ? scores[0]! : darts[0]!; good = !best || (high ? n > best : n < best); if (good) saveBest(match.board, rules, n)
      ui.end.textContent = high ? `You got ${n}.` : `${n} darts.`; ui.verdict.textContent = `${good ? '' : `Your best is ${best}. `}${remark(good ? 'best' : 'alone')} ${damage(this.harm)}`
    } else if (winner === undefined) { ui.end.textContent = 'It’s a draw.'; ui.verdict.textContent = remark('draw') }
    else if (foe === 'friend') { good = true; ui.end.textContent = `${this.name(winner)} won.`; ui.verdict.textContent = `${remark('friend')} ${damage(this.harm)}` }
    else { ui.end.textContent = good ? 'You won.' : 'You lost.'; ui.verdict.textContent = `${remark(good ? 'won' : 'lost')} ${damage(this.harm)}` }
    const row = (tag: 'th' | 'td', ...cells: string[]) => { const tr = document.createElement('tr'); tr.append(...cells.map((text, i) => { const cell = document.createElement(i ? tag : 'th'); cell.textContent = text; return cell })); return tr }
    ui.card.replaceChildren(...scores.map((s, who) => { const tr = row('td', this.name(who), high ? `${s} points` : `${s} left`, `${darts[who]} darts`); tr.className = who === winner ? 'best' : ''; return tr })); ui.card.hidden = foe === 'alone'
    ui.again.firstElementChild!.textContent = again(this.games); ui.home.firstElementChild!.textContent = foe === 'link' ? 'Leave' : 'Change things'
    this.hush(); this.show('results'); if (good) { this.sound?.win(); if (!this.calm.matches) this.effects.party(0, 0, THICK) } else this.sound?.lose()
    ui.again.focus({ preventScroll: true })
  }

  // Every frame

  private tick(dt: number) {
    const { stage, state, ui, darts, effects, match, calm, phase, view } = this
    if (!stage.size()) return
    const wide = stage.wide, still = calm.matches
    if (state === 'paused') dt = 0 // still drawn, because the device might be turned
    this.time += dt; this.since += dt
    // The picture: the whole board, with room for the dart, or for the menus.
    const across = stage.width / stage.height, play = Math.max(2.66 / across, 4.5), want: View = state === 'title' ? wide ? { tall: 3.3, across: 0.275, down: 0.37 } : { tall: 7.6, across: 0.5, down: 0.375 } : state === 'results' ? wide ? { tall: 2.9, across: 0.27, down: 0.52 } : { tall: Math.max(2.66 / across, 4.2), across: 0.5, down: 0.29 } : wide ? { tall: 2.8, across: 0.5, down: 0.545 } : { tall: play, across: 0.5, down: 0.405 }
    const ease = this.time < 0.2 || stage.width !== this.wasWide ? 1 : 1 - Math.exp(-dt * 6); this.wasWide = stage.width
    for (const k of ['tall', 'across', 'down'] as const) view[k] += (want[k] - view[k]) * ease
    const top = view.down * view.tall, away = phase === 'fly' || phase === 'stuck' || phase === 'over' && state !== 'results', off = away && (this.to.y > top - 0.1 || this.to.y < top - view.tall + 0.1 || Math.abs(this.to.x) > view.tall * across / 2 - 0.1), goal = away ? off ? 0.85 : still ? 0 : this.flying?.big || phase === 'over' ? 0.55 : 0.13 : 0
    this.lean += (goal - this.lean) * (1 - Math.exp(-dt * (away ? 7 : 11))); if (!away && this.lean < 0.002) this.lean = 0
    this.jolt = Math.max(0, this.jolt - dt * 2.2); const shake = still ? 0 : this.jolt ** 2 * 0.04
    stage.frame(view, this.to, this.lean, { x: Math.sin(this.time * 71) * shake, y: Math.cos(this.time * 83) * shake })
    if (wide) this.wall.place(-1.72, 0.42); else this.wall.place(0.5 - play * across / 2, (0.405 - (stage.width > 700 ? 88 : 66) / stage.height) * play - 0.37)

    if (state !== 'paused') this.advance(dt)
    effects.update(dt); this.wall.update(dt, this.time)

    // The dart in somebody's hand, which goes where their finger does.
    const held = this.phase === 'aim' && state !== 'results', bot = !!this.plan, u = (wide ? state === 'title' ? 0.4 : 0.84 : 0.5) + this.ring.x * 0.03, v = (state === 'title' ? wide ? 0.8 : 0.5 : wide ? 0.68 : 0.755) + this.pull * 0.07, grown = smooth(0, 0.22, this.since), finger = this.arm.held ? this.arm.at : HOME
    stage.before(u + clamp(finger.x, -0.25, 0.25) * FEEL.hand / stage.width * 0.6, v - Math.max(0, finger.y) * FEEL.hand / stage.height * 0.5 + (1 - grown) * 0.25, wide ? 0.62 : 0.42, this.hand)
    pointing(new Vector3((this.ring.x - this.hand.x) * 0.22 - (wide ? 0 : 0.3), 0.95 - this.pull * 0.35, -1), Math.PI / 4, this.turn)
    stage.glint.position.set(this.hand.x - 0.5, this.hand.y + 0.3, this.hand.z + 0.9); stage.glint.intensity = held ? 2.6 : 0
    darts.begin(); if (held && (state !== 'title' || wide)) darts.add(this.hand, this.turn, COLORS[match.who ? 1 : 0])
    const f = this.flying
    if (f) { const t = clamp(this.since / f.long, 0, 1), at = P.lerpVectors(f.from, f.to, t); at.y += Math.sin(t * Math.PI) * 0.22; darts.add(at, Q.slerpQuaternions(f.turn, f.end, smooth(0.1, 0.95, t)), COLORS[this.thrower ? 1 : 0]) }
    for (const d of this.stuck) { d.age += dt; const shiver = d.fall || still ? 0 : Math.sin(d.age * 62) * Math.exp(-d.age * 8) * 0.13; darts.add(d.at, Q.copy(d.turn).multiply(R.setFromAxisAngle(X, shiver + (d.fall ? d.age * 7 : 0))), d.color) }
    darts.end()
    const on = Math.hypot(this.ring.x, this.ring.y) < 1, beat = still ? 0 : Math.sin(this.time * 2.6) * 0.007 + this.holding * 0.002
    darts.aim(this.ring.x, this.ring.y, on ? THICK + 0.01 : 0.02, 0.062 + beat, held && state !== 'title' ? grown * (bot || !this.mine ? 0.55 : 1) : 0)
    // The face comes out when there aren't any darts in it.
    const out = state === 'title' && !this.stuck.length && phase !== 'fly' || state === 'results' || phase === 'call' && this.since > 0.3 && this.since < TIMES.call - 0.2, eye = f ? f.to : this.ring
    this.face.update(dt, this.time, eye, out, state === 'results' ? 'calm' : phase === 'call' ? this.mood : 'calm')

    if (this.saying && (this.saying -= dt) <= 0) this.hush()
    if (this.counting && (this.counting -= dt) <= 0) { this.counting = 0; ui.count.removeAttribute('data-show') }
    if (this.telling) this.telling = Math.max(0, this.telling - dt)
    const touch = this.app.classList.contains('touch'), help = !this.mine || this.helped || this.since < 0.8 && !this.arm.held ? '' : this.arm.held && this.pull > 0.2 ? 'Now flick it up' : touch ? 'Drag to aim. Pull the dart down, then flick' : 'Move to aim. Press, pull down, and flick up. Or hold Space'
    if (help && !this.telling && ui.help.textContent !== help) ui.help.textContent = help
    ui.help.toggleAttribute('data-show', !!this.telling || !!help && !this.saying); ui.meter.toggleAttribute('data-show', this.power > 0 && this.mine); if (this.power) ui.meter.style.setProperty('--power', String(this.power))
    this.sound?.room(state === 'paused' ? 0 : state === 'playing' ? (this.flying?.big ? 0.05 : 0.7) : 0.5)
    stage.render()
  }
  private wasWide = 0

  private advance(dt: number) {
    const { input, aim, match, phase, stuck } = this
    for (const d of stuck) if (d.fall) { d.fall.y -= 14 * dt; d.at.addScaledVector(d.fall, dt) }
    if (phase === 'aim') {
      if (this.plan) this.bot()
      else if (this.foe === 'link' && !this.mine) this.mirror(dt)
      else if (this.mine) {
        const speed = (input.fine ? KEYS.slow : KEYS.quick) * dt; if (input.across || input.rising) this.aim = onWall({ x: aim.x + input.across * speed, y: aim.y + input.rising * speed })
        if (input.power) { const t = this.power + dt / KEYS.power; this.power = t > 1 ? 0.01 : t } else this.power = 0
        this.holding = this.arm.held || this.power ? this.holding + dt : 0
        const drift = this.calm.matches ? HOME : sway(this.time, this.holding); this.ring = { x: this.aim.x + drift.x, y: this.aim.y + drift.y }; this.pull = this.power || this.arm.pull
        if (this.foe === 'link') this.meeting.fast(this.round, this.thrown, this.ring.x, this.ring.y, this.pull)
      }
    } else if (phase === 'fly') { if (this.since >= this.flying!.long) this.arrive() }
    else if (phase === 'stuck') { if (this.since > (this.verdict!.next ? 0.75 : TIMES.stuck)) { if (this.verdict!.next) this.announce(this.thrower); else this.startDart() } }
    else if (phase === 'call') { if (this.since > 0.25 && stuck.length) { this.stuck = []; match.clear() } if (this.since > TIMES.call) { match.clear(); this.stuck = []; this.startDart() } }
    else if (phase === 'over' && this.since > TIMES.over) { if (this.state === 'playing') { this.stuck = []; this.finish() } else if (this.state === 'title') this.demo() }
  }
  /** The computer finds its mark, holds its breath, and throws. */
  private bot() {
    const { at, from, dart } = this.plan!, t = this.since - 0.15, k = smooth(0, BOT.find, t), pull = smooth(BOT.find + BOT.hold, BOT.find + BOT.hold + BOT.pull, t), flick = clamp((t - BOT.find - BOT.hold - BOT.pull - 0.06) / BOT.flick, 0, 1), drift = sway(this.time, 3)
    this.aim = { x: lerp(from.x, at.x, k), y: lerp(from.y, at.y, k) }; this.ring = { x: this.aim.x + drift.x, y: this.aim.y + drift.y }; this.pull = pull * (1 - flick)
    if (flick >= 1) this.fly(dart)
  }
  /** The other player's hand, on this device. */
  private mirror(dt: number) {
    const { theirs, ring } = this, k = 1 - Math.exp(-dt * 18), next = this.inbox[0]?.dart
    if (theirs) { this.ring = { x: ring.x + (theirs.x - ring.x) * k, y: ring.y + (theirs.y - ring.y) * k }; this.aim = this.ring; this.pull += (theirs.pull - this.pull) * k }
    if (next && this.since > 0.1) { this.inbox.shift(); this.fly(next) }
  }

  dispose() { this.meeting.close(); cancelAnimationFrame(this.request); this.controller.abort(); this.input.dispose(); this.stats?.remove(); for (const id of ['board', 'game', 'who'] as const) this.ui[id].querySelectorAll('label').forEach(l => l.remove()); this.stage.dispose(); this.sound?.setActive(false) }
}
const P = new Vector3(), Q = new Quaternion(), R = new Quaternion(), X = new Vector3(1, 0, 0)
