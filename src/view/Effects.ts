import { BoxGeometry, Color, DynamicDrawUsage, Group, InstancedMesh, Matrix4, MeshStandardMaterial, Quaternion, SphereGeometry, Vector3 } from 'three'
import type { BufferGeometry, Material } from 'three'

const m = new Matrix4(), q = new Quaternion(), p = new Vector3(), s = new Vector3(), axis = new Vector3(), tint = new Color()
interface Bit { x: number; y: number; z: number; vx: number; vy: number; vz: number; turn: number; spin: number; life: number; age: number; size: number; grow: number; fall: number; ax: number }

/** A pool of small things that fly about and shrink away. */
class Bits {
  readonly mesh: InstancedMesh
  private bits: (Bit | undefined)[]
  private next = 0
  constructor(shape: BufferGeometry, material: Material, count: number) {
    this.mesh = new InstancedMesh(shape, material, count)
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage)
    this.mesh.frustumCulled = false; this.mesh.visible = false
    this.bits = Array.from({ length: count })
    m.makeScale(0, 0, 0)
    for (let i = 0; i < count; i++) { this.mesh.setMatrixAt(i, m); this.mesh.setColorAt(i, tint.set('#fff')) }
  }
  add(color: string, bit: Partial<Bit>) {
    const i = this.next; this.next = (this.next + 1) % this.bits.length
    this.bits[i] = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, turn: Math.random() * 6, spin: (Math.random() - 0.5) * 18, life: 0.4, age: 0, size: 1, grow: 0, fall: 0, ax: Math.random() * 6, ...bit }
    this.mesh.setColorAt(i, tint.set(color)); this.mesh.instanceColor!.needsUpdate = true
  }
  update(dt: number) {
    this.mesh.visible = this.bits.some(Boolean)
    if (this.mesh.visible) this.bits.forEach((b, i) => {
      if (!b) return
      b.age += dt
      const drag = Math.exp(-dt * 2.4)
      b.vx *= drag; b.vz *= drag; b.vy -= b.fall * dt
      b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.turn += b.spin * dt
      const t = b.age / b.life, k = t >= 1 ? 0 : b.size * (1 + b.grow * t) * Math.min(1, (1 - t) * 2)
      this.mesh.setMatrixAt(i, m.compose(p.set(b.x, b.y, b.z), q.setFromAxisAngle(axis.set(Math.sin(b.ax), Math.cos(b.ax), 0.6).normalize(), b.turn), s.setScalar(k)))
      if (t >= 1) this.bits[i] = undefined
    })
    this.mesh.instanceMatrix.needsUpdate = true
  }
  clear() { m.makeScale(0, 0, 0); this.bits.fill(undefined); for (let i = 0; i < this.bits.length; i++) this.mesh.setMatrixAt(i, m); this.mesh.instanceMatrix.needsUpdate = true }
}

const any = <T>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)]!
const PARTY = ['#f2b53a', '#d9302a', '#2f7de0', '#fff3dc', '#35a88f']

/** What flies off when something is hit. */
export class Effects {
  readonly root = new Group()
  private chips = new Bits(new BoxGeometry(0.03, 0.022, 0.01), new MeshStandardMaterial({ roughness: 1 }), 80)
  private paper = new Bits(new BoxGeometry(0.075, 0.05, 0.003), new MeshStandardMaterial({ roughness: 0.8 }), 90)
  private dust = new Bits(new SphereGeometry(0.075, 10, 8), new MeshStandardMaterial({ roughness: 1, transparent: true, opacity: 0.5, depthWrite: false }), 14)

  constructor() { this.root.add(this.chips.mesh, this.paper.mesh, this.dust.mesh) }
  clear() { for (const b of [this.chips, this.paper, this.dust]) b.clear() }
  update(dt: number) { for (const b of [this.chips, this.paper, this.dust]) b.update(dt) }
  /** A puff of plaster, and some of the wall. */
  plaster(x: number, y: number) {
    for (let i = 0; i < 6; i++) this.dust.add(any(['#e6dccf', '#cfc3b6', '#f4ede2']), { x: x + (Math.random() - 0.5) * 0.08, y, z: 0.08, vx: (Math.random() - 0.5) * 0.5, vy: 0.1 + Math.random() * 0.3, vz: 0.3, life: 0.7 + Math.random() * 0.4, size: 0.4 + Math.random() * 0.5, grow: 1.5, spin: 0 })
    for (let i = 0; i < 9; i++) this.chips.add(any(['#efe6d8', '#d8ccbc', '#c2b4a4']), { x, y, z: 0.04, vx: (Math.random() - 0.5) * 1.1, vy: 0.3 + Math.random() * 0.9, vz: 0.4 + Math.random() * 0.7, fall: 7, life: 0.7 + Math.random() * 0.4, size: 0.4 + Math.random() * 0.8 })
  }
  /** Light off a wire. */
  spark(x: number, y: number, z: number) { for (let i = 0; i < 7; i++) { const a = Math.random() * 6.3, v = 0.8 + Math.random(); this.chips.add(any(['#fff4c4', '#ffd25a']), { x, y, z, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: 0.5, fall: 3, life: 0.3, size: 0.4 }) } }
  party(x: number, y: number, z: number) { for (let i = 0; i < 70; i++) { const a = Math.random() * 6.3, v = 0.5 + Math.random() * 2.6; this.paper.add(any(PARTY), { x, y, z: z + 0.2, vx: Math.cos(a) * v, vy: 1 + Math.sin(a) * v, vz: 0.4 + Math.random(), fall: 3, life: 1.4 + Math.random(), size: 0.7 + Math.random() * 0.8 }) } }
}
