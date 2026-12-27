import { BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, CircleGeometry, CylinderGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, SRGBColorSpace, SphereGeometry, TorusGeometry } from 'three'
import type { Texture } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Board, Part, Point } from '../sim/Boards.ts'
import { clamp } from '../sim/Noise.ts'
import { bumps } from './Fabric.ts'

const RED = '#c9232d', GREEN = '#1c7a4c', BLACK = '#1d1a1e', CREAM = '#f0dcb0', FACE = 0.1, SIZE = 1024
/** How far the front of the board is from the wall. */
export const THICK = FACE

function draw(board: Board): Texture {
  const c = document.createElement('canvas'), g = c.getContext('2d')!, k = SIZE / 2, n = board.slices.length; c.width = c.height = SIZE
  g.fillStyle = '#131015'; g.fillRect(0, 0, SIZE, SIZE); g.translate(k, k); g.textAlign = 'center'; g.textBaseline = 'middle'
  const write = (text: string, r: number, a: number, size: number, color: string) => { g.font = `800 ${size}px "Fraunces Variable", serif`; g.fillStyle = color; g.fillText(text, Math.sin(a) * r * k, -Math.cos(a) * r * k + size * 0.06) }
  for (const [i, ring] of [...board.rings.entries()].reverse()) {
    if (ring.times) for (let j = 0; j < n; j++) { const from = ((j - 0.5) / n * 2 - 0.5) * Math.PI, to = ((j + 0.5) / n * 2 - 0.5) * Math.PI; g.fillStyle = ring.times === 1 ? j % 2 ? CREAM : BLACK : j % 2 ? GREEN : RED; g.beginPath(); g.arc(0, 0, ring.outer * k, from, to); g.arc(0, 0, ring.inner * k, to, from, true); g.fill() }
    else { g.fillStyle = n ? i ? GREEN : RED : [RED, CREAM, GREEN, CREAM, BLACK][i]!; g.beginPath(); g.arc(0, 0, ring.outer * k, 0, 7); g.fill() }
  }
  board.slices.forEach((number, i) => write(String(number), 0.9, i / n * Math.PI * 2, 66, '#f7f2e8'))
  if (!n) board.rings.forEach((ring, i) => { if (i) for (let j = 0; j < 4; j++) write(ring.name, (ring.inner + ring.outer) / 2, (j + (i % 2) / 2) * Math.PI / 2, 58, i % 2 ? '#2a1712' : '#f7f2e8') })
  const map = new CanvasTexture(c); map.colorSpace = SRGBColorSpace; map.anisotropy = 4; return map
}
/** A flat piece of a ring. Angles are clockwise from the top. */
function sector(inner: number, outer: number, from: number, to: number) {
  const steps = Math.max(2, Math.ceil((to - from) * 14)), at: number[] = [], index: number[] = []
  for (let i = 0; i <= steps; i++) { const a = from + (to - from) * i / steps; at.push(Math.sin(a) * inner, Math.cos(a) * inner, 0, Math.sin(a) * outer, Math.cos(a) * outer, 0); if (i < steps) { const j = i * 2; index.push(j, j + 2, j + 1, j + 1, j + 2, j + 3) } }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(at), 3)); g.setIndex(index); return g
}
/** The wires, which catch the light. */
function wires(board: Board) {
  const n = board.slices.length, thin = 0.0042, first = n ? board.rings[1]!.outer : 0
  return mergeGeometries([...board.rings.map(r => new TorusGeometry(r.outer, thin, 5, 64).toNonIndexed()), ...Array.from({ length: n }, (_, i) => new BoxGeometry(thin * 1.8, 0.83 - first, thin * 2).translate(0, (0.83 + first) / 2, 0).rotateZ(-(i + 0.5) / n * Math.PI * 2).toNonIndexed())])
}

export type Mood = 'calm' | 'cross' | 'shut' | 'wide'
/** A dartboard with googly eyes, whose nose is the bull. */
export class BoardView {
  readonly root = new Group()
  private map = new Map<string, { map: Texture; wires: BufferGeometry }>()
  private front = new Mesh(new CircleGeometry(1, 72), new MeshStandardMaterial({ roughness: 0.92, envMapIntensity: 0.35 }))
  private wire = new Mesh(new BufferGeometry(), new MeshStandardMaterial({ color: '#dfe3ea', roughness: 0.25, metalness: 0.85 }))
  private glow = new Mesh(new BufferGeometry(), new MeshBasicMaterial({ color: '#ffd23a', side: 2, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }))
  private face = new Group()
  private eyes: { pupil: Mesh; lid: Mesh }[] = []
  private skins: MeshStandardMaterial[] = []
  private seen = 1
  private shut = 0
  private look = { x: 0, y: 0 }
  private lit = ''

  constructor() {
    const rim = new Mesh(new CylinderGeometry(1.0, 1.02, FACE, 72, 1, true).rotateX(Math.PI / 2).translate(0, 0, FACE / 2), new MeshStandardMaterial({ color: '#221d26', roughness: 0.55 })), band = new Mesh(new TorusGeometry(1.0, 0.014, 8, 72).translate(0, 0, FACE), new MeshStandardMaterial({ color: '#6a6572', roughness: 0.35, metalness: 0.6 }))
    this.front.material.normalMap = bumps('felt', 5); this.front.material.normalScale.setScalar(0.4)
    this.front.position.z = FACE; this.wire.position.z = FACE + 0.003; this.glow.position.z = FACE + 0.002
    rim.castShadow = true; this.front.receiveShadow = true
    const skin = (color: string) => { const m = new MeshStandardMaterial({ color, roughness: 0.2, transparent: true }); this.skins.push(m); return m }, white = skin('#ffffff'), black = skin('#101218'), lids = skin('#c69a63'), R = 0.225
    for (const side of [-1, 1]) {
      const eye = new Group(); eye.position.set(side * R * 0.99, 0.2, FACE)
      const ball = new Mesh(new SphereGeometry(R, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, 0.42), white), pupil = new Mesh(new SphereGeometry(R * 0.46, 18, 10).scale(1, 1, 0.3), black), lid = new Mesh(new SphereGeometry(R * 1.05, 28, 14, 0, Math.PI, 0, Math.PI), lids), flat = new Group()
      ball.castShadow = true; flat.scale.z = 0.47; flat.add(lid); eye.add(ball, pupil, flat); this.face.add(eye); this.eyes.push({ pupil, lid })
    }
    const nose = new Mesh(new SphereGeometry(0.085, 20, 12).scale(1, 1, 0.6), skin(RED)); nose.position.z = FACE; nose.castShadow = true; this.face.add(nose)
    this.root.add(rim, band, this.front, this.wire, this.glow, this.face)
  }

  show(board: Board) { let it = this.map.get(board.id); if (!it) { it = { map: draw(board), wires: wires(board) }; this.map.set(board.id, it) } this.front.material.map = it.map; this.front.material.needsUpdate = true; this.wire.geometry = it.wires }
  /** Lights up the parts to aim for. The first is the one to hit next. */
  light(parts: readonly Part[], slices: number) {
    const key = parts.map(p => p.short).join(); if (key === this.lit) return
    this.lit = key; if (!parts.length) return
    const wide = Math.PI / Math.max(1, slices), g = mergeGeometries(parts.slice(0, 1).flatMap(p => { const a = p.slice * wide * 2; return p.slice < 0 ? [sector(p.ring.inner, p.ring.outer, 0, Math.PI * 2)] : [sector(p.ring.inner, p.ring.outer, a - wide, a + wide)] })); this.glow.geometry.dispose(); this.glow.geometry = g
  }
  /** `shown`: whether the face is out. While somebody is throwing it's gone completely, so that it never hides a number. */
  update(dt: number, time: number, to: Point, shown: boolean, mood: Mood) {
    const k = 1 - Math.exp(-dt * 12); this.seen += ((shown ? 1 : 0) - this.seen) * k
    for (const s of this.skins) s.opacity = this.seen
    this.face.visible = this.seen > 0.02
    const blink = time % 4.3 < 0.13 ? 1 : 0; this.shut += ((mood === 'shut' ? 1 : mood === 'wide' ? 0 : Math.max(blink, 0.22)) - this.shut) * (1 - Math.exp(-dt * 22))
    this.look.x += (clamp(to.x, -1.4, 1.4) / 1.4 - this.look.x) * k; this.look.y += (clamp((to.y - 0.2) / 1.2, -1, 1) - this.look.y) * k
    this.eyes.forEach(({ pupil, lid }, i) => {
      const side = i ? 1 : -1, x = mood === 'cross' ? -side * 0.1 : this.look.x * 0.115, y = mood === 'cross' ? -0.07 : this.look.y * 0.115, d = Math.hypot(x, y)
      pupil.position.set(x, y, Math.sqrt(Math.max(0, 0.225 ** 2 - d * d)) * 0.42 + 0.004); lid.rotation.x = (this.shut * 165 - 170) * Math.PI / 180; lid.visible = this.seen > 0.5
    })
    this.glow.material.opacity = this.lit ? 0.72 + Math.sin(time * 5) * 0.26 : 0
  }
}
