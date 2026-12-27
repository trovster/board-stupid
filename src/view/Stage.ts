import { BackSide, BoxGeometry, Color, HemisphereLight, Mesh, MeshBasicMaterial, NeutralToneMapping, PCFShadowMap, PMREMGenerator, PerspectiveCamera, PointLight, Scene, SpotLight, Vector3, WebGLRenderer } from 'three'
import type { Point } from '../sim/Boards.ts'

/** Half of the lens, up and down. */
const LENS = Math.tan(15.5 * Math.PI / 180)
/** How much of the wall you can see, from top to bottom, and where on the screen the board is. */
export interface View { tall: number; across: number; down: number }

/** The renderer, the lamp over the board, and a camera that looks straight at the wall. Everything is measured in boards. */
export class Stage {
  readonly renderer: WebGLRenderer
  readonly scene = new Scene()
  readonly camera = new PerspectiveCamera(31, 1, 0.1, 60)
  readonly lamp = new SpotLight('#ffe6bd', 135, 0, 0.72, 0.9, 1.7)
  /** Whatever light there is on the dart in your hand. */
  readonly glint = new PointLight('#ffe9cc', 2.6, 2.2, 1.2)
  width = 1
  height = 1
  private ratio = Math.min(devicePixelRatio, 2)
  private slow = { time: 0, frames: 0 }

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
    const r = this.renderer, { lamp, scene } = this
    r.toneMapping = NeutralToneMapping; r.toneMappingExposure = 1
    r.shadowMap.enabled = true; r.shadowMap.type = PCFShadowMap
    lamp.position.set(-1.7, 4.3, 5.2); lamp.target.position.set(0, -0.1, 0)
    lamp.castShadow = true; lamp.shadow.mapSize.set(2048, 2048); lamp.shadow.radius = 3; lamp.shadow.bias = -0.0005; lamp.shadow.normalBias = 0.008
    lamp.shadow.camera.near = 2; lamp.shadow.camera.far = 12
    scene.background = new Color('#1f1822')
    scene.add(this.glint, lamp, lamp.target, new HemisphereLight('#fff0e0', '#6a4a5a', 1.15))
    const room = new Scene(), box = (w: number, h: number, d: number, x: number, y: number, z: number, light: number) => { const m = new Mesh(new BoxGeometry(w, h, d), new MeshBasicMaterial()); (m.material as MeshBasicMaterial).color.set('#ffeccf').multiplyScalar(light); m.position.set(x, y, z); room.add(m) }
    room.add(new Mesh(new BoxGeometry(40, 40, 40), new MeshBasicMaterial({ color: '#3f3036', side: BackSide })))
    box(9, 0.5, 4, -5, 15, 8, 7); box(0.5, 9, 4, -17, 5, 8, 3); box(6, 3, 0.5, 6, 9, 18, 4)
    const generator = new PMREMGenerator(r)
    scene.environment = generator.fromScene(room, 0.02).texture; scene.environmentIntensity = 0.4
    generator.dispose()
  }

  size() {
    const { clientWidth: w, clientHeight: h } = this.renderer.domElement
    if (!w || !h) return false
    if (w !== this.width || h !== this.height) { this.width = w; this.height = h; this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); this.renderer.setPixelRatio(this.ratio); this.renderer.setSize(w, h, false) }
    return true
  }
  get wide() { return this.width > this.height }
  /** `lean`: from 0 to 1, how close it goes to `to`. */
  frame({ tall, across, down }: View, to: Point, lean: number, shake: Point) {
    const { camera, width: w, height: h } = this, x = -(across - 0.5) * tall * w / h, y = (down - 0.5) * tall
    camera.position.set(x + (to.x - x) * lean + shake.x, y + (to.y - y) * lean + shake.y, tall * (1 - lean * 0.75) / (2 * LENS))
    camera.rotation.set(0, 0, 0); camera.updateMatrixWorld()
  }
  /** Where a pixel is, on the wall. */
  wall(px: number, py: number): Point { const { camera, width: w, height: h } = this, k = 2 * LENS * camera.position.z; return { x: camera.position.x + (px / w - 0.5) * k * w / h, y: camera.position.y - (py / h - 0.5) * k } }
  /** Pixels in a board, on the wall. */
  get scale() { return this.height / (2 * LENS * this.camera.position.z) }
  /** Somewhere in front of the camera: `u` and `v` are parts of the screen, and `near` is how far from it to the wall. */
  before(u: number, v: number, near: number, out: Vector3) { const { camera: { position: at }, width: w, height: h } = this, d = at.z * near, k = 2 * LENS * d; return out.set(at.x + (u - 0.5) * k * w / h, at.y - (v - 0.5) * k, at.z - d) }

  render() { this.renderer.render(this.scene, this.camera) }
  /** Draws fewer pixels if this device can't keep up. */
  pace(ms: number) {
    if (ms > 200) return
    this.slow.time += ms; this.slow.frames++
    if (this.slow.time < 2500) return
    const average = this.slow.time / this.slow.frames, { lamp } = this
    this.slow = { time: 0, frames: 0 }
    if (average > 21 && this.ratio > 1) { this.ratio = Math.max(1, this.ratio - 0.35); this.renderer.setPixelRatio(this.ratio); this.renderer.setSize(this.width, this.height, false) }
    else if (average > 26 && lamp.shadow.mapSize.x > 1024) { lamp.shadow.mapSize.set(1024, 1024); lamp.shadow.map?.dispose(); lamp.shadow.map = null }
  }
  dispose() { this.renderer.dispose() }
}
