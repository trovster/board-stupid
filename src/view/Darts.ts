import { BufferAttribute, Color, DynamicDrawUsage, Group, InstancedMesh, LatheGeometry, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, Quaternion, Shape, ShapeGeometry, SphereGeometry, TorusGeometry, Vector2, Vector3 } from 'three'
import type { BufferGeometry } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const m = new Matrix4(), one = new Vector3(1, 1, 1), size = new Vector3(), tint = new Color(), Z = new Vector3(0, 0, 1)
export const COLORS = ['#1f66d6', '#d2232d'] as const
const MOST = 7

const colored = (g: BufferGeometry, color: string) => { const n = g.attributes.position!.count, colors = new Float32Array(n * 3); tint.set(color); for (let i = 0; i < n; i++) tint.toArray(colors, i * 3); g.setAttribute('color', new BufferAttribute(colors, 3)); return g }
const turned = (color: string, ...points: [number, number][]) => colored(new LatheGeometry(points.map(([r, z]) => new Vector2(r, z)), 12).rotateX(Math.PI / 2), color)

/** The darts: the tip is at the origin, and the rest of it goes back along z. */
export class Darts {
  readonly root = new Group()
  private metal: InstancedMesh
  private flights: InstancedMesh
  private count = 0
  private ring: Mesh
  private dot: Mesh

  constructor() {
    const grooves: [number, number][] = [[0.004, 0.1], [0.017, 0.115]]; for (let z = 0.13; z < 0.26; z += 0.022) grooves.push([0.021, z], [0.021, z + 0.012], [0.017, z + 0.014], [0.017, z + 0.02])
    const body = mergeGeometries([turned('#e4e8ee', [0.0005, 0], [0.005, 0.03], [0.005, 0.1]), turned('#aab0bb', ...grooves, [0.01, 0.285]), turned('#26222a', [0.009, 0.28], [0.009, 0.44], [0.0005, 0.445])])
    const wing = new Shape(); wing.moveTo(0, 0); wing.lineTo(0.088, 0.055); wing.lineTo(0.088, 0.15); wing.lineTo(0, 0.128); wing.lineTo(-0.088, 0.15); wing.lineTo(-0.088, 0.055)
    const flat = new ShapeGeometry(wing).rotateX(Math.PI / 2).translate(0, 0, 0.375)
    const make = (g: BufferGeometry, material: MeshStandardMaterial) => { const o = new InstancedMesh(g, material, MOST); o.instanceMatrix.setUsage(DynamicDrawUsage); o.frustumCulled = false; o.castShadow = true; this.root.add(o); return o }
    this.metal = make(body, new MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.3 })); this.flights = make(mergeGeometries([flat, flat.clone().rotateZ(Math.PI / 2)]), new MeshStandardMaterial({ roughness: 0.45, side: 2 }))
    for (let i = 0; i < MOST; i++) this.flights.setColorAt(i, tint.set('#fff'))
    const top = (color: string) => new MeshBasicMaterial({ color, transparent: true, depthTest: false, depthWrite: false, toneMapped: false })
    this.ring = new Mesh(mergeGeometries([colored(new TorusGeometry(1, 0.2, 6, 40), '#17121b').translate(0, 0, -0.1), colored(new TorusGeometry(1, 0.1, 6, 40), '#ffffff').translate(0, 0, 0.1)]), top('#fff')); this.dot = new Mesh(new SphereGeometry(0.012, 10, 8), top('#fff'))
    ;(this.ring.material as MeshBasicMaterial).vertexColors = true; this.ring.renderOrder = this.dot.renderOrder = 5; this.root.add(this.ring, this.dot)
  }

  /** Call it before `add`, every frame. */
  begin() { this.count = 0 }
  add(at: Vector3, turn: Quaternion, color: string, scale = 1) { const i = this.count++; if (i >= MOST) return; m.compose(at, turn, scale === 1 ? one : size.setScalar(scale)); this.metal.setMatrixAt(i, m); this.flights.setMatrixAt(i, m); this.flights.setColorAt(i, tint.set(color)) }
  end() { for (const o of [this.metal, this.flights]) { o.count = Math.min(MOST, this.count); o.instanceMatrix.needsUpdate = true } this.flights.instanceColor!.needsUpdate = true }
  /** Where a perfect throw would land. */
  aim(x: number, y: number, z: number, wide: number, strong: number) { this.ring.visible = this.dot.visible = strong > 0.02; this.ring.position.set(x, y, z); this.ring.scale.set(wide, wide, 0.03); this.dot.position.set(x, y, z); (this.ring.material as MeshBasicMaterial).opacity = (this.dot.material as MeshBasicMaterial).opacity = strong }
}
/** A dart pointing along `way`, with a quarter turn so that the flights make an X. */
export const pointing = (way: Vector3, spin: number, out: Quaternion) => out.setFromUnitVectors(Z, size.copy(way).normalize().negate()).multiply(new Quaternion().setFromAxisAngle(Z, spin))
