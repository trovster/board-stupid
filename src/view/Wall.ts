import { BoxGeometry, BufferAttribute, CanvasTexture, CircleGeometry, Color, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, PlaneGeometry, Quaternion, RepeatWrapping, SRGBColorSpace, Vector3 } from 'three'
import type { Texture } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Point } from '../sim/Boards.ts'
import { WALL } from '../sim/Throw.ts'
import { bumps, fabric } from './Fabric.ts'

/** Once there are this many holes, the oldest are papered over. */
export const HOLES = 300
export const PAPERS = ['burgundy', 'floral', 'ducks'] as const
type Pen = CanvasRenderingContext2D

const TILE = 1.15
const paint = (w: number, h: number, draw: (g: Pen) => void) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!); const map = new CanvasTexture(c); map.colorSpace = SRGBColorSpace; map.anisotropy = 4; return map }
const oval = (g: Pen, x: number, y: number, rx: number, ry: number, color: string, turn = 0) => { g.fillStyle = color; g.beginPath(); g.ellipse(x, y, rx, ry, turn, 0, 7); g.fill() }

const DRAW: Record<(typeof PAPERS)[number], (g: Pen) => void> = {
  // The pub's own.
  burgundy(g) {
    g.fillStyle = '#5c2030'; g.fillRect(0, 0, 512, 512); g.strokeStyle = '#8c5038'; g.lineWidth = 7; g.lineCap = 'round'
    for (const [x, y] of [[128, 64], [384, 64], [0, 192], [256, 192], [512, 192], [128, 320], [384, 320], [0, 448], [256, 448], [512, 448]] as const) { g.save(); g.translate(x, y); g.stroke(new Path2D('M0-54C32-28 32 28 0 54-32 28-32-28 0-54ZM0-20v40M-50 0h12M38 0h12')); g.restore() }
  },
  // Somebody's nan chose it.
  floral(g) {
    g.fillStyle = '#e9d9b6'; g.fillRect(0, 0, 512, 512); g.fillStyle = '#e0cda4'; for (let x = 0; x < 512; x += 64) g.fillRect(x, 0, 32, 512)
    const rose = (x: number, y: number, s: number, a: string, b: string, c: string) => {
      for (const t of [0.4, 2.5, 4.6]) oval(g, x + Math.cos(t) * s * 1.25, y + Math.sin(t) * s * 1.25, s * 0.62, s * 0.27, '#5d8058', t)
      for (let i = 0; i < 5; i++) oval(g, x + Math.cos(i * 1.257) * s * 0.55, y + Math.sin(i * 1.257) * s * 0.55, s * 0.55, s * 0.5, a)
      oval(g, x, y, s * 0.62, s * 0.62, b); g.strokeStyle = c; g.lineWidth = s * 0.1; g.beginPath(); for (let i = 0; i < 26; i++) g.lineTo(x + Math.cos(i * 0.5) * i * s * 0.02, y + Math.sin(i * 0.5) * i * s * 0.02); g.stroke()
    }
    for (const [x, y] of [[128, 128], [384, 384]] as const) rose(x, y, 62, '#d98a92', '#c4616f', '#8f3547')
    for (const [x, y] of [[384, 118], [128, 374]] as const) rose(x, y, 38, '#9db4d0', '#7391b8', '#48658f')
  },
  // Three on every wall, once. Now look.
  ducks(g) {
    g.fillStyle = '#7fa9ad'; g.fillRect(0, 0, 512, 512); g.fillStyle = '#93b9bb'; for (const [x, y] of [[60, 60], [250, 250], [440, 80], [90, 440], [330, 470]] as const) { oval(g, x, y, 34, 11, '#93b9bb'); oval(g, x + 18, y - 9, 18, 11, '#93b9bb') }
    for (const [x, y, s] of [[150, 160, 1], [390, 340, 1.05], [120, 345, 0.72], [385, 130, 0.72]] as const) {
      g.save(); g.translate(x, y); g.scale(s, s); g.rotate(-0.22)
      oval(g, 0, 0, 58, 27, '#8a5a34'); g.fillStyle = '#8a5a34'; g.beginPath(); g.moveTo(-48, -10); g.lineTo(-88, -18); g.lineTo(-46, 16); g.fill(); g.strokeStyle = '#1f6b4a'; g.lineWidth = 19; g.lineCap = 'round'; g.beginPath(); g.moveTo(46, -10); g.quadraticCurveTo(66, -16, 76, -28); g.stroke()
      oval(g, 80, -32, 20, 17, '#1f6b4a'); oval(g, 58, -14, 4, 11, '#f5efe0', 0.6); g.fillStyle = '#eda32c'; g.beginPath(); g.moveTo(95, -38); g.lineTo(123, -29); g.lineTo(95, -23); g.fill(); oval(g, 85, -37, 4.5, 4.5, '#fff'); oval(g, 86, -37, 2.4, 2.4, '#111')
      g.fillStyle = '#6b4224'; g.beginPath(); g.moveTo(24, -8); g.quadraticCurveTo(-8, -84, -56, -86); g.quadraticCurveTo(-50, -34, -26, -4); g.fill(); g.strokeStyle = '#f5efe0'; g.lineWidth = 5; g.beginPath(); g.moveTo(-40, -58); g.lineTo(-24, -20); g.stroke(); g.restore()
    }
  },
}

/** The dog, in oils. */
function dog(g: Pen, cross: boolean) {
  const sky = g.createRadialGradient(200, 130, 20, 200, 150, 260); sky.addColorStop(0, '#8c9a6a'); sky.addColorStop(1, '#2c3a2a'); g.fillStyle = sky; g.fillRect(0, 0, 400, 320)
  oval(g, 200, 330, 120, 92, '#d9b98a'); g.fillStyle = '#b3202c'; g.fillRect(118, 243, 164, 22); oval(g, 200, 268, 13, 13, '#f2c14e')
  for (const s of [-1, 1]) oval(g, 200 + s * 88, 138, 30, 62, '#7a4a28', s * -0.35)
  oval(g, 200, 150, 88, 92, '#e6c99b'); oval(g, 238, 118, 40, 46, '#7a4a28'); oval(g, 200, 196, 56, 42, '#f7ead0'); oval(g, 200, 170, 22, 15, '#1c1416'); oval(g, 194, 165, 6, 4, '#fff')
  g.strokeStyle = '#1c1416'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(200, 184); g.lineTo(200, 200); if (cross) { g.moveTo(170, 216); g.quadraticCurveTo(200, 194, 230, 216) } else { g.moveTo(166, 200); g.quadraticCurveTo(183, 220, 200, 200); g.quadraticCurveTo(217, 220, 234, 200) } g.stroke()
  if (!cross) oval(g, 200, 222, 13, 16, '#e0707a')
  for (const s of [-1, 1]) { oval(g, 200 + s * 34, 126, 20, 22, '#fff'); oval(g, 200 + s * 32, cross ? 132 : 128, 10, 11, '#17110f'); if (cross) { g.lineWidth = 9; g.beginPath(); g.moveTo(200 + s * 12, 114); g.lineTo(200 + s * 56, 98); g.stroke() } }
  // A flat cap, for going out.
  g.fillStyle = '#4b5b52'; g.beginPath(); g.moveTo(112, 88); g.quadraticCurveTo(130, 26, 210, 30); g.quadraticCurveTo(286, 34, 292, 88); g.quadraticCurveTo(200, 62, 112, 88); g.fill(); oval(g, 190, 88, 94, 15, '#36443c', -0.03)
}

const m = new Matrix4(), q = new Quaternion(), p = new Vector3(), s = new Vector3(), Z = new Vector3(0, 0, 1)

/** The wallpaper, with every hole that anybody has ever made in it. */
export class Wall {
  readonly root = new Group()
  private paper = new Mesh(new PlaneGeometry(22, 14), new MeshStandardMaterial({ roughness: 0.9, envMapIntensity: 0.4 }))
  private tears: InstancedMesh
  private maps = new Map<string, Texture>()
  private picture = new Group()
  private portrait: MeshStandardMaterial
  private faces = [false, true].map(cross => paint(400, 320, g => dog(g, cross)))
  private knocked = 0
  private sour = 0

  constructor() {
    this.paper.receiveShadow = true; this.paper.material.normalMap = bumps('felt', 14, 9); this.paper.material.normalScale.setScalar(0.22)
    this.paper.position.y = WALL.panel + 7 // it stops at the panelling, which has gaps
    // Green panelling, with a rail along the top of it.
    const planks = mergeGeometries(Array.from({ length: 44 }, (_, i) => { const g = new BoxGeometry(0.485, 4, 0.06).translate((i - 21.5) * 0.5, WALL.panel - 2.05, 0.02), uv = g.attributes.uv!; for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getY(k) * 2.2, uv.getX(k) * 0.28 + i * 0.37); return g }))
    const panel = new Mesh(planks, fabric('wood', '#1d5c45', { roughness: 0.5 })), rails = new Mesh(mergeGeometries([new BoxGeometry(22, 0.13, 0.13).translate(0, WALL.panel - 0.04, 0.06), new BoxGeometry(22, 0.035, 0.18).translate(0, WALL.panel + 0.04, 0.08)]), new MeshStandardMaterial({ color: '#164a37', roughness: 0.4 }))
    for (const o of [panel, rails]) { o.receiveShadow = true; this.root.add(o) }
    // A hole has a dark middle, and a ragged edge of torn paper.
    const hole = new CircleGeometry(0.03, 11), at = hole.attributes.position!, edge = new Float32Array(at.count * 3), rim = new Color('#e8d8c0'), dark = new Color('#1c0a0c')
    for (let i = 0; i < at.count; i++) { if (i) { const k = 0.75 + (i * 37 % 11) / 18; at.setXY(i, at.getX(i) * k, at.getY(i) * k) } (i ? rim : dark).toArray(edge, i * 3) }
    const middle = new CircleGeometry(0.0145, 9).translate(0, 0, 0.001), black = new Float32Array(middle.attributes.position!.count * 3); for (let i = 0; i < black.length; i += 3) dark.toArray(black, i)
    hole.setAttribute('color', new BufferAttribute(edge, 3)); middle.setAttribute('color', new BufferAttribute(black, 3))
    this.tears = new InstancedMesh(mergeGeometries([hole, middle]), new MeshStandardMaterial({ vertexColors: true, roughness: 1 }), HOLES); this.tears.frustumCulled = false; this.tears.count = 0; this.tears.receiveShadow = true
    // The dog.
    this.portrait = new MeshStandardMaterial({ map: this.faces[0]!, roughness: 0.55 })
    const canvas = new Mesh(new PlaneGeometry(0.62, 0.5), this.portrait), bar = (w: number, h: number, x: number, y: number) => new BoxGeometry(w, h, 0.09).translate(x, y, 0.045)
    const frame = new Mesh(mergeGeometries([bar(0.76, 0.075, 0, 0.28), bar(0.76, 0.075, 0, -0.28), bar(0.075, 0.5, 0.345, 0), bar(0.075, 0.5, -0.345, 0)]), new MeshStandardMaterial({ color: '#b98a35', roughness: 0.3, metalness: 0.55 }))
    canvas.position.z = 0.03; frame.castShadow = frame.receiveShadow = canvas.receiveShadow = true; this.picture.add(canvas, frame)
    this.root.add(this.paper, this.tears, this.picture)
  }

  hang(name: string) {
    let map = this.maps.get(name); if (!map) { map = paint(512, 512, DRAW[PAPERS.find(n => n === name) ?? 'burgundy']); map.wrapS = map.wrapT = RepeatWrapping; map.repeat.set(22 / TILE, 14 / TILE); this.maps.set(name, map) }
    this.paper.material.map = map; this.paper.material.needsUpdate = true
  }
  /** All of them, oldest first. */
  holes(list: readonly Point[]) { list.slice(-HOLES).forEach((h, i) => { const k = 0.8 + (i * 7 % 5) / 8; this.tears.setMatrixAt(i, m.compose(p.set(h.x, h.y, 0.004 + (i % 5) * 0.0005), q.setFromAxisAngle(Z, i * 2.4), s.set(k, k, 1))) }); this.tears.count = Math.min(HOLES, list.length); this.tears.instanceMatrix.needsUpdate = true }

  /** It hangs wherever there's room for it. */
  place(x: number, y: number) { this.picture.position.set(x, y, 0) }
  over({ x, y }: Point) { const at = this.picture.position; return Math.abs(x - at.x) < 0.38 && Math.abs(y - at.y) < 0.32 }
  knock() { this.knocked = 1; this.sour = 4; this.portrait.map = this.faces[1]! }
  update(dt: number, time: number) {
    this.knocked *= Math.exp(-dt * 1.6); this.picture.rotation.z = -0.025 + Math.sin(time * 9) * 0.16 * this.knocked
    if (this.sour > 0 && (this.sour -= dt) <= 0) this.portrait.map = this.faces[0]!
  }
}
