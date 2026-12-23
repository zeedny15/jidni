import * as THREE from 'three'
import { ATM, Atmosphere, TOD } from './atmosphere'
import { Avatar, damp, loadTex, type NpcKind, type Look } from './avatar'
import { Input } from './Input'
import { CameraRig, Player } from './Player'
import { Post, QUALITY, type Quality, type QualitySpec } from './Post'
import { setAniso } from './tex'
import { buildCampus, WATER, type CampusOut } from './world/Campus'
import { DETAIL, Physics } from './world/kit'
import { allMats, buildMaterials, indoorProbe, NIGHT, setIndoorEnv, mat } from './world/mats'
import { Vegetation } from './world/Vegetation'

export interface Interactable { id: string; pos: THREE.Vector3; r: number; label: string | (() => string); run: () => void; on?: () => boolean; pri?: number }
export interface Zone { id: string; name: string; sub: string; x0: number; x1: number; z0: number; z1: number; y0: number; y1: number; indoor: number; accent?: string }
export interface Updatable { update(dt: number, e: Engine): void }
type Ev = { prompt: string | null; zone: Zone | null; tod: number; fps: { fps: number; scale: number }; key: string; lock: boolean; step: { indoor: boolean; run: boolean } }

export class Engine {
  /** Set false while the hero would stand between the camera and its subject. */
  hero = true
  renderer: THREE.WebGLRenderer; scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(50, 1, 0.12, 1600)
  atm!: Atmosphere; post!: Post; input: Input; ph = new Physics(); veg!: Vegetation; campus!: CampusOut; player!: Player; rig!: CameraRig
  quality: Quality = 'high'; spec: QualitySpec = QUALITY.high; dyn = true; private scale = 1; private acc = 0; private frames = 0; private slow = 0; fps = 60
  interact: Interactable[] = []; zones: Zone[] = []; updaters: Updatable[] = []; zone: Zone | null = null; near: Interactable | null = null
  /** Groups that only exist for the renderer while the player is close to them. */
  culls: { g: THREE.Object3D; box: THREE.Box3; pad: number; not?: boolean }[] = []
  indoor = 0; time = 0; paused = false; todTarget: number = TOD.golden; todAuto = false; mode: 'menu' | 'play' = 'menu'; busy = false
  key!: THREE.PointLight; private L: { [K in keyof Ev]?: ((v: Ev[K]) => void)[] } = {}; private raf = 0; private last = 0; private mirror: { rt: THREE.WebGLRenderTarget; cam: THREE.PerspectiveCamera } | null = null; private mirT = 0; private fwd = new THREE.Vector3(0, 0, -1); private camU = 0; envIndoor!: THREE.Texture
  private lamps: THREE.PointLight[] = []
  onFrame: ((dt: number) => void) | null = null
  constructor(public canvas: HTMLCanvasElement) {
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false })); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.info.autoReset = false; r.toneMapping = THREE.NoToneMapping; this.input = new Input(canvas); this.input.onLock = (l) => this.emit('lock', l)
  }
  on<K extends keyof Ev>(k: K, f: (v: Ev[K]) => void) { (this.L[k] ??= [] as any).push(f as any); return () => { this.L[k] = (this.L[k] as any).filter((x: any) => x !== f) } }
  emit<K extends keyof Ev>(k: K, v: Ev[K]) { this.L[k]?.forEach((f) => (f as any)(v)) }
  /** Pick a preset from what the GPU reports; the frame governor corrects it afterwards. */
  static recommend(): Quality {
    const c = document.createElement('canvas'), g = c.getContext('webgl2'); if (!g) return 'low'; const e = g.getExtension('WEBGL_debug_renderer_info'), n = String(e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : g.getParameter(g.RENDERER)).toLowerCase(), touch = matchMedia('(pointer: coarse)').matches, cores = navigator.hardwareConcurrency || 4; g.getExtension('WEBGL_lose_context')?.loseContext()
    if (/swiftshader|llvmpipe|software|basic render/.test(n)) return 'low'; if (/rtx|radeon rx [67]|rx 9|apple m[1-9].*(pro|max|ultra)|arc/.test(n) && !touch) return 'ultra'; if (touch) return /apple gpu|adreno \(tm\) (7[3-9]|8)|immortalis|xclipse/.test(n) && cores >= 6 ? 'medium' : 'low'
    if (/gtx|rtx|radeon rx|radeon pro|apple|geforce/.test(n)) return 'high'; return /intel|uhd|iris|vega|mali|adreno/.test(n) ? 'medium' : 'medium'
  }
  async load(q: Quality, prog: (f: number, t: string) => void) {
    this.spec = QUALITY[q]; this.quality = q; setAniso(Math.min(this.spec.aniso, this.renderer.capabilities.getMaxAnisotropy())); const tick = () => new Promise<void>((r) => setTimeout(r, 0))
    prog(0.03, 'Menyalakan matahari sore'); await tick(); this.atm = new Atmosphere(this.renderer, this.scene); this.atm.set(TOD.golden)
    prog(0.08, 'Memuat karakter'); const [veg, grass, av] = await Promise.all([Vegetation.load(), loadTex('tex/grass_c.webp'), Avatar.player()]); this.veg = veg
    prog(0.38, 'Meracik material'); await tick(); buildMaterials({ grass, barkC: veg.barkC, barkN: veg.barkN }); this.envIndoor = indoorProbe(this.renderer); setIndoorEnv(this.envIndoor)
    prog(0.55, 'Membangun kampus'); await tick(); DETAIL.k = q === 'low' ? 0.5 : q === 'medium' ? 0.68 : 0.9; this.campus = buildCampus(this.scene, this.ph, veg, q === 'low'); for (const k of this.campus.parked) this.culls.push({ ...k, pad: q === 'low' ? 45 : q === 'medium' ? 65 : 90 }); veg.build(); this.scene.add(veg.group)
    this.player = new Player(av, this.ph); this.scene.add(av.root); this.rig = new CameraRig(this.cam, this.ph); this.key = new THREE.PointLight(0xfff1df, 0, 14, 1.6); this.scene.add(this.key)
    av.onStep = () => this.emit('step', { indoor: this.indoor > 0.5, run: this.player.speed > 3 })
  }
  finish(q: Quality) { this.post = new Post(this.renderer, this.scene, this.cam); this.setQuality(q); this.resize(); addEventListener('resize', () => this.resize()); this.input.onKey = (c) => { if (c === 'KeyE' && this.canAct()) this.act(); this.emit('key', c) } }
  setQuality(q: Quality) {
    this.quality = q; const s = (this.spec = QUALITY[q]); this.scale = 1; this.atm.setShadow(s.shadow, s.shadowR); this.veg.nearR = s.nearTree; this.veg.farR = s.farTree; this.veg.setGrass(s.grass, this.campus.mask, q === 'ultra' ? 26 : q === 'high' ? 21 : 16); Avatar.thrift = q === 'low' || q === 'medium'; this.player.av.hairQuality(s.hair)
    this.mirror?.rt.dispose(); this.mirror = null; WATER.mirK.value = 0; if (s.mirror) { this.mirror = { rt: new THREE.WebGLRenderTarget(768, 432, { type: THREE.HalfFloatType }), cam: new THREE.PerspectiveCamera() }; WATER.tMir.value = this.mirror.rt.texture; WATER.mirK.value = 1 }
    while (this.lamps.length > s.lamps) this.scene.remove(this.lamps.pop()!); while (this.lamps.length < s.lamps) { const l = new THREE.PointLight(0xffc98c, 0, 22, 1.5); this.lamps.push(l); this.scene.add(l) }
    this.post.build(s); this.resize(); this.veg.update(this.player.pos, this.fwd, true)
  }
  resize() { const w = innerWidth, h = innerHeight; this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, this.spec.px) * this.scale); this.renderer.setSize(w, h, false); this.cam.aspect = w / h; this.rig.baseFov = w < h ? 66 : 50; this.cam.updateProjectionMatrix(); this.post?.size(w, h) }
  start() { this.last = performance.now(); const f = (t: number) => { this.raf = requestAnimationFrame(f); const dt = Math.min(0.06, (t - this.last) / 1000); this.last = t; if (!document.hidden) this.frame(dt) }; this.raf = requestAnimationFrame(f) }
  stop() { cancelAnimationFrame(this.raf) }
  canAct() { return this.mode === 'play' && !this.busy && !!this.near }
  act() { this.near?.run() }
  setTod(t: number, now = false) { this.todTarget = t; if (now) { this.atm.set(t); this.applyNight() } }
  private applyNight() { const n = this.atm.night, k = THREE.MathUtils.smoothstep(this.atm.tod, 17.3, 18.5); NIGHT.value = Math.max(n, k * 0.55); for (const m of allMats() as any[]) { if (m.userData.lamp) m.emissiveIntensity = THREE.MathUtils.lerp(m.userData.lamp[0], m.userData.lamp[1], NIGHT.value); if (m.userData.sign) m.emissiveIntensity = m.userData.sign * (1 + NIGHT.value * 1.2) } this.emit('tod', this.atm.tod) }
  frame(dt: number) {
    if (this.paused) return; this.govern(dt); this.step(dt); this.draw(dt)
  }
  step(dt: number) {
    this.time += dt; ATM.uTime.value = this.time; ATM.uWind.value = 0.85 + 0.25 * Math.sin(this.time * 0.11)
    if (this.todAuto) this.todTarget = this.todTarget >= 20.5 ? 15.6 : this.todTarget + dt * 0.012; if (Math.abs(this.atm.tod - this.todTarget) > 0.004) { const d = this.todTarget - this.atm.tod; this.atm.set(Math.abs(d) < 0.02 ? this.todTarget : this.atm.tod + Math.sign(d) * Math.min(Math.abs(d), Math.max(0.0015, Math.abs(d) * dt * 1.6)), false); this.applyNight() }
    const P = this.player; P.frozen = this.mode !== 'play' || this.busy; this.input.enabled = this.mode === 'play' && !this.busy; P.update(dt, this.input, this.rig.yaw); for (const u of this.updaters) u.update(dt, this)
    this.rig.update(dt, this.input, P.av.root.position, P.speed, P.yaw, this.indoor); this.onFrame?.(dt); this.cam.updateMatrixWorld(); this.cam.getWorldDirection(this.fwd); const f2 = _f.set(this.fwd.x, 0, this.fwd.z).normalize()
    this.locate(dt); this.probe(); const c = this.cam.position, fp = this.rig.mode === 'fixed' && this.mode === 'menu' ? c : P.pos; this.atm.follow(fp, f2); this.veg.update(fp, f2)
    // the hero fades out when the camera is pushed against the back of the head
    P.av.root.visible = this.hero && !(this.rig.mode === 'play' && this.rig.near() < 0.62)
  }
  private locate(dt: number) {
    const p = this.player.pos; let z: Zone | null = null, A = 1e12; for (const q of this.zones) if (p.x > q.x0 && p.x < q.x1 && p.z > q.z0 && p.z < q.z1 && p.y > q.y0 - 0.5 && p.y < q.y1) { const a = (q.x1 - q.x0) * (q.z1 - q.z0); if (a < A) { A = a; z = q } } if (z !== this.zone) { this.zone = z; this.emit('zone', z) }
    this.indoor = damp(this.indoor, z?.indoor ?? 0, 2.6, dt); ATM.uIndoor.value = this.indoor; const cam = this.cam.position; for (const c of this.culls) c.g.visible = (c.box.distanceToPoint(cam) < c.pad) !== !!c.not
    this.key.position.set(p.x + 0.8, p.y + 3.0, p.z + 0.6); this.key.intensity = this.indoor * 3.2; const env = (z?.indoor ?? 0) > 0.6 ? 1 : 0; if (env !== this.camU) { this.camU = env; this.envFor(this.player.av, !!env) }
    { const I = NIGHT.value * (1 - this.indoor * 0.7) * 34; if (I > 0.5 && this.lampT-- < 0) { this.lampT = 20; const f = this.fwd, L = this.campus.lampPos.map((q) => ({ q, d: Math.hypot(q.x - p.x - f.x * 7, q.z - p.z - f.z * 7) })).sort((a, b) => a.d - b.d); this.lamps.forEach((l, i) => { if (L[i]) l.position.copy(L[i].q).y -= 0.25 }) } for (const l of this.lamps) l.intensity = damp(l.intensity, I, 3, dt) }
    const ex = THREE.MathUtils.lerp(this.atm.exposure * 1.55, 1.12, this.indoor); this.post.set('exposureK', ex); this.atm.hemi.intensity = this.atm.hemi.userData.i0 ?? this.atm.hemi.intensity
  }
  /** Characters standing indoors take their ambient light from the interior probe. */
  envFor(a: Avatar, inside: boolean) { for (const m of Object.values(a.meshes)) { const s = m.material as THREE.MeshStandardMaterial; if (s.isMeshStandardMaterial) { s.envMap = inside ? this.envIndoor : null; s.envMapIntensity = inside ? 0.85 : s.envMapIntensity } } }
  private probe() {
    let b: Interactable | null = null, bd = 1e9; if (this.mode === 'play' && !this.busy) { const p = this.player.pos, y = this.player.yaw, sx = Math.sin(y), sz = Math.cos(y); for (const i of this.interact) { if (Math.abs(i.pos.y - p.y) > 2.4) continue; const dx = i.pos.x - p.x, dz = i.pos.z - p.z, d = Math.hypot(dx, dz); if (d > i.r || (i.on && !i.on())) continue; const f = d < 0.5 ? 1 : (dx * sx + dz * sz) / d, sc = d * (1.55 - f * 0.55) - (i.pri ?? 0); if (sc < bd) { bd = sc; b = i } } }
    if (b !== this.near || b) { const l = b ? (typeof b.label === 'string' ? b.label : b.label()) : null; if (b !== this.near || l !== this.lab) { this.near = b; this.lab = l; this.emit('prompt', l) } }
  }
  private lab: string | null = null; private lampT = 0
  /** Frame governor: trades resolution for stable pacing, then restores it when there is headroom. */
  private govern(dt: number) { this.acc += dt; this.frames++; if (this.acc < 0.75) return; const fps = this.frames / this.acc; this.fps = fps; this.acc = 0; this.frames = 0; this.emit('fps', { fps, scale: this.scale }); if (!this.dyn) return; const tgt = this.input.touch ? 40 : 56; if (fps < tgt - 8) this.slow++; else if (fps > tgt + 2) this.slow--; else this.slow = 0; if (this.slow >= 2 && this.scale > 0.55) { this.scale = Math.max(0.55, this.scale - (fps < 30 ? 0.15 : 0.08)); this.slow = 0; this.resize() } else if (this.slow <= -8 && this.scale < 1) { this.scale = Math.min(1, this.scale + 0.06); this.slow = 0; this.resize() } }
  draw(dt: number) {
    const r = this.renderer; r.info.reset(); if (this.mirror && this.indoor < 0.3) this.reflect(); const s = this.atm.sunDir; this.post.sun(s, this.atm.sun.color, (1 - this.atm.night) * (1 - this.indoor * 0.8) * 0.55); this.post.render(dt)
  }
  private reflect() {
    const M = this.mirror!, W = this.campus.water, c = this.cam.position, d = Math.hypot(c.x - W.position.x, c.z - W.position.z); if (d > 62) { return } if (this.mirT++ % 2) return
    const h = W.position.y, m = M.cam; m.fov = this.cam.fov; m.aspect = this.cam.aspect; m.near = 0.3; m.far = 900; m.updateProjectionMatrix(); this.cam.getWorldDirection(_a); m.position.set(c.x, 2 * h - c.y, c.z); m.up.set(0, 1, 0); m.lookAt(c.x + _a.x, 2 * h - c.y - _a.y, c.z + _a.z); m.updateMatrixWorld(); WATER.mirM.value.multiplyMatrices(m.projectionMatrix, m.matrixWorldInverse)
    const r = this.renderer, g = this.veg.grass, sh = r.shadowMap.autoUpdate, cp = _pl.set(_up, -h); W.visible = false; if (g) g.visible = false; r.shadowMap.autoUpdate = false; r.clippingPlanes = [cp]; r.setRenderTarget(M.rt); r.clear(); r.render(this.scene, m); r.setRenderTarget(null); r.clippingPlanes = []; r.shadowMap.autoUpdate = sh; W.visible = true; if (g) g.visible = true
  }
  async npc(k: NpcKind, l: Look) { const a = await Avatar.npc(k, l); a.setGround((x, z, y) => this.ph.ground(x, z, y)); return a }
  mat = mat
}
const _f = new THREE.Vector3(), _a = new THREE.Vector3(), _pl = new THREE.Plane(), _up = new THREE.Vector3(0, 1, 0)
