import * as THREE from 'three'
import { ATM, Atmosphere, TOD } from './atmosphere'
import { Avatar, damp, loadTex, type NpcKind, type Look } from './avatar'
import { Input } from './Input'
import { CameraRig, Player } from './Player'
import { Post, QUALITY, specOf, type Quality, type QualitySpec } from './Post'
/** auto: measured and adjusted, saver: capped low, uhd: every physical pixel of the screen. */
export type Res = 'auto' | 'saver' | 'uhd'
import { setAniso } from './tex'
import { buildCampus, WATER, type CampusOut } from './world/Campus'
import { DETAIL, Physics } from './world/kit'
import { allMats, buildMaterials, indoorProbe, NIGHT, setIndoorEnv, mat } from './world/mats'
import { Vegetation } from './world/Vegetation'

export interface Interactable { id: string; pos: THREE.Vector3; r: number; label: string | (() => string); run: () => void; on?: () => boolean; pri?: number }
export interface Zone { id: string; name: string; sub: string; x0: number; x1: number; z0: number; z1: number; y0: number; y1: number; indoor: number; accent?: string }
export interface Updatable { update(dt: number, e: Engine): void }
type Ev = { prompt: string | null; zone: Zone | null; tod: number; fps: { fps: number; w: number; h: number }; key: string; lock: boolean; step: { indoor: boolean; run: boolean } }

export class Engine {
  /** Set false while the hero would stand between the camera and its subject. */
  hero = true
  renderer: THREE.WebGLRenderer; scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(50, 1, 0.12, 1600)
  atm!: Atmosphere; post!: Post; input: Input; ph = new Physics(); veg!: Vegetation; campus!: CampusOut; player!: Player; rig!: CameraRig
  quality: Quality = 'high'; spec: QualitySpec = QUALITY.high; dyn = true; fps = 60; res: Res = 'auto'
  /** Picture size in CSS pixels, and the internal pixel ratio it is rendered at. */
  W = 1; H = 1; px = 1; out = [1, 1]; private lim = { lo: 1, hi: 1 }; private ft: number[] = []; private acc = 0; private bad = 0; private good = 0; private hold = 0; private settle = 0; private cap = 0; private trial: { px: number; med: number } | null = null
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
if (/swiftshader|llvmpipe|software|basic render/.test(n)) return 'low'; if (/rtx|radeon rx [67]|rx 9|apple m[1-9].*(pro|max|ultra)|arc/.test(n) && !touch) return 'ultra'
    // Safari hides the chip name, so Apple devices are told apart by screen: these sizes only exist from the A16 on, and tablets report a long edge above 1000.
    if (touch) { const a = Math.min(screen.width, screen.height), b = Math.max(screen.width, screen.height); if (/apple/.test(n)) return b > 1000 || [393, 402, 420, 430, 440].includes(a) ? 'high' : 'medium'; return /adreno \(tm\) (7[4-9]|8)|immortalis|xclipse/.test(n) ? 'high' : /adreno \(tm\) (6[4-9]|7)|mali-g7[1-9]/.test(n) && cores >= 6 ? 'medium' : 'low' }
    if (/gtx|rtx|radeon rx|radeon pro|apple|geforce/.test(n)) return 'high'; return 'medium'
  }
  async load(q: Quality, prog: (f: number, t: string) => void) {
    this.spec = specOf(q, this.input.touch); this.quality = q; setAniso(Math.min(this.spec.aniso, this.renderer.capabilities.getMaxAnisotropy())); const tick = () => new Promise<void>((r) => setTimeout(r, 0))
    prog(0.03, 'Menyalakan matahari sore'); await tick(); this.atm = new Atmosphere(this.renderer, this.scene); this.atm.set(TOD.golden)
    prog(0.08, 'Memuat karakter'); const [veg, grass, av] = await Promise.all([Vegetation.load(), loadTex('tex/grass_c.webp'), Avatar.player()]); this.veg = veg
    prog(0.38, 'Meracik material'); await tick(); buildMaterials({ grass, barkC: veg.barkC, barkN: veg.barkN }); this.envIndoor = indoorProbe(this.renderer); setIndoorEnv(this.envIndoor)
    prog(0.55, 'Membangun kampus'); await tick(); const hand = this.input.touch; DETAIL.k = hand ? (q === 'low' ? 0.42 : q === 'medium' ? 0.48 : 0.56) : q === 'low' ? 0.5 : q === 'medium' ? 0.68 : 0.9; this.campus = buildCampus(this.scene, this.ph, veg, q === 'low'); for (const k of this.campus.parked) this.culls.push({ ...k, pad: hand ? 34 : q === 'low' ? 45 : q === 'medium' ? 65 : 90 }); veg.build(); this.scene.add(veg.group)
    this.player = new Player(av, this.ph); this.scene.add(av.root); this.rig = new CameraRig(this.cam, this.ph); this.key = new THREE.PointLight(0xfff1df, 0, 14, 1.6); this.scene.add(this.key)
    av.onStep = () => this.emit('step', { indoor: this.indoor > 0.5, run: this.player.speed > 3 })
  }
  finish(q: Quality) { this.post = new Post(this.renderer, this.scene, this.cam); this.setQuality(q); new ResizeObserver(() => this.resize()).observe(this.canvas); const late = () => { for (const t of [0, 250, 900]) setTimeout(() => this.resize(), t) }; addEventListener('resize', late); addEventListener('orientationchange', late); visualViewport?.addEventListener('resize', late); this.input.onKey = (c) => { if (c === 'KeyE' && this.canAct()) this.act(); this.emit('key', c) } }
  setQuality(q: Quality) {
    this.quality = q; const s = (this.spec = specOf(q, this.input.touch)); this.px = 0; this.atm.setShadow(s.shadow, s.shadowR); this.veg.nearR = s.nearTree; this.veg.farR = s.farTree; this.veg.setGrass(s.grass, this.campus.mask, this.input.touch ? 14 : q === 'ultra' ? 26 : q === 'high' ? 21 : 16); Avatar.thrift = this.input.touch || q === 'low' || q === 'medium'; this.hairQ = -1; this.renderer.shadowMap.autoUpdate = !this.input.touch; this.goal = 0; this.rises = 0; this.player.av.hairQuality(s.hair)
    this.mirror?.rt.dispose(); this.mirror = null; WATER.mirK.value = 0; if (s.mirror) { this.mirror = { rt: new THREE.WebGLRenderTarget(768, 432, { type: THREE.HalfFloatType }), cam: new THREE.PerspectiveCamera() }; WATER.tMir.value = this.mirror.rt.texture; WATER.mirK.value = 1 }
    while (this.lamps.length > s.lamps) this.scene.remove(this.lamps.pop()!); while (this.lamps.length < s.lamps) { const l = new THREE.PointLight(0xffc98c, 0, 22, 1.5); this.lamps.push(l); this.scene.add(l) }
    this.post.build(s, this.input.touch); this.resize(true); this.veg.update(this.player.pos, this.fwd, true)
  }
  private limits() { const d = Math.min(devicePixelRatio || 1, 4), t = this.input.touch; if (this.res === 'uhd') { const u = Math.max(d, Math.min(2, 3840 / this.W)); return { lo: u, hi: u } } if (this.res === 'saver') return { lo: Math.min(d, 1), hi: Math.min(d, 1.5) }; return { lo: Math.min(d, t ? 1.5 : 1), hi: Math.min(d, t ? 2.6 : Math.max(this.spec.px, 1.5)) } }
  /** The canvas always has the screen's own pixels; `px` decides how many of them are really rendered before the final upscale. */
  resize(force = false) {
    const w = this.canvas.clientWidth || innerWidth, h = this.canvas.clientHeight || innerHeight; if (!w || !h) return; this.W = w; this.H = h; const L = (this.lim = this.limits()); this.px = Math.min(L.hi, Math.max(L.lo, this.px || (this.input.touch ? 2 : L.hi)))
    const o = Math.min(devicePixelRatio || 1, 4), iw = Math.max(2, Math.round(w * this.px)), ih = Math.max(2, Math.round(h * this.px)), key = [w, h, o, iw, ih].join(); if (key === this.szKey && !force) return; this.szKey = key; this.out = [iw, ih]
    this.renderer.setPixelRatio(o); this.renderer.setSize(w, h, false); this.cam.aspect = w / h; this.rig.baseFov = w < h ? 66 : 50; this.cam.updateProjectionMatrix(); this.post?.size(iw, ih); this.onSize?.()
  }
  private szKey = ''; onSize: (() => void) | null = null
  /** Time real frames with a forced GPU sync. A display capped at 30 Hz or a hitch while loading can then never be mistaken for a slow GPU. Returns false when even the smallest size is too heavy. */
  async calibrate(): Promise<boolean> {
    this.resize(); const L = this.lim; if (this.res === 'uhd' || L.hi - L.lo < 0.05) return true; const gl = this.renderer.getContext(), b = new Uint8Array(4), sync = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, b)
    const cost = async (px: number, n: number) => { this.px = px; this.resize(); this.draw(1 / 60); sync(); await new Promise((r) => setTimeout(r, 0)); const t = performance.now(); for (let i = 0; i < n; i++) { this.draw(1 / 60); sync() } return (performance.now() - t) / n }
    const lo = L.lo, mid = Math.min(L.hi, lo * 1.5), hand = this.input.touch; this.post.shade(true); if ((await cost(lo, 1)) > 120) { this.px = lo; this.goal = lo; this.resize(); return false }
    // Leave clear headroom below one 60 Hz frame: phones slow down when they get warm, and a hitch is far more visible than a slightly smaller picture.
    const fit = async () => { const a = await cost(lo, 6), c = await cost(mid, 6), k = Math.max(0.05, (c - a) / (mid * mid - lo * lo)), base = Math.max(0, a - k * lo * lo), budget = hand ? 11.5 : 13; return [a, Math.min(L.hi, Math.max(lo, Math.round(Math.sqrt(Math.max(0, (budget - base) / k)) * 20) / 20))] }
    let [a, px] = await fit(); if (hand && px < 2 && this.spec.ao) { this.post.shade(false); [a, px] = await fit() } this.px = this.goal = px; this.rises = 0; this.resize(); this.settle = 3; return a < (hand ? 20 : 30)
  }
  start() { this.last = performance.now(); const f = (t: number) => { this.raf = requestAnimationFrame(f); const dt = Math.min(0.06, (t - this.last) / 1000); const raw = (t - this.raw0) / 1000; this.raw0 = t; this.last = t; if (!document.hidden) this.frame(dt, raw) }; this.raf = requestAnimationFrame(f) }
  private raw0 = 0
  stop() { cancelAnimationFrame(this.raf) }
  canAct() { return this.mode === 'play' && !this.busy && !!this.near }
  act() { this.near?.run() }
  setTod(t: number, now = false) { this.todTarget = t; if (now) { this.atm.set(t); this.applyNight() } }
  private applyNight() { const n = this.atm.night, k = THREE.MathUtils.smoothstep(this.atm.tod, 17.3, 18.5); NIGHT.value = Math.max(n, k * 0.55); for (const m of allMats() as any[]) { if (m.userData.lamp) m.emissiveIntensity = THREE.MathUtils.lerp(m.userData.lamp[0], m.userData.lamp[1], NIGHT.value); if (m.userData.sign) m.emissiveIntensity = m.userData.sign * (1 + NIGHT.value * 1.2) } this.emit('tod', this.atm.tod) }
  frame(dt: number, raw = dt) {
    if (this.paused) return; this.govern(raw); this.step(dt); this.draw(dt)
  }
  step(dt: number) {
    this.time += dt; ATM.uTime.value = this.time; ATM.uWind.value = 0.85 + 0.25 * Math.sin(this.time * 0.11)
    if (this.todAuto) this.todTarget = this.todTarget >= 20.5 ? 15.6 : this.todTarget + dt * 0.012; if (Math.abs(this.atm.tod - this.todTarget) > 0.004) { const d = this.todTarget - this.atm.tod; this.atm.set(Math.abs(d) < 0.02 ? this.todTarget : this.atm.tod + Math.sign(d) * Math.min(Math.abs(d), Math.max(0.0015, Math.abs(d) * dt * 1.6)), false); this.applyNight() }
    const P = this.player; P.frozen = this.mode !== 'play' || this.busy; this.input.enabled = this.mode === 'play' && !this.busy; P.update(dt, this.input, this.rig.yaw); for (const u of this.updaters) u.update(dt, this)
    this.rig.update(dt, this.input, P.av.root.position, P.speed, P.yaw, this.indoor); this.onFrame?.(dt); this.cam.updateMatrixWorld(); this.cam.getWorldDirection(this.fwd); const f2 = _f.set(this.fwd.x, 0, this.fwd.z).normalize()
    this.locate(dt); this.probe(); const c = this.cam.position, fp = this.rig.mode === 'fixed' && this.mode === 'menu' ? c : P.pos; this.atm.follow(fp, f2); this.veg.update(fp, f2)
    // the hero fades out when the camera is pushed against the back of the head
    { const hq = this.cam.position.distanceTo(P.av.root.position) < 2.1 || this.rig.mode !== 'play' ? Math.min(0.9, this.spec.hair * 1.6) : this.spec.hair; if (hq !== this.hairQ) { this.hairQ = hq; P.av.hairQuality(hq) } }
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
  /** Frame governor. It never raises the picture above what calibration measured, and changes size rarely, because every change costs a hitch. A cut that does not make frames faster is undone: then the limit is the display or the CPU. */
  private govern(raw: number) {
    if (raw > 0.4) { this.ft.length = 0; this.acc = 0; this.settle = 2; return } this.ft.push(raw); this.acc += raw; if (this.acc < 1) return
    const f = this.ft.sort((a, b) => a - b), n = f.length, m = f[n >> 1] * 0.5 + f[Math.min(n - 1, Math.floor(n * 0.85))] * 0.5; this.fps = n / this.acc; this.ft = []; this.acc = 0; this.emit('fps', { fps: this.fps, w: this.out[0], h: this.out[1] }); if (!this.dyn || this.lim.hi - this.lim.lo < 0.05) return; if (this.settle > 0) { this.settle--; return }
    const set = (v: number) => { this.px = v; this.settle = 2; this.resize() }, t = this.trial, slow = Math.max(this.input.touch ? 1 / 54 : 1 / 50, this.cap * 1.15); if (this.hold > 0) this.hold--
    if (t) { this.trial = null; if (m > t.med * 0.94) { this.cap = Math.max(this.cap, Math.min(m, 0.036)); this.hold = 45; set(t.px); return } }
    if (m > slow) { this.good = 0; if (this.hold === 0 && ++this.bad >= 2 && this.px > this.lim.lo + 0.01) { this.bad = 0; this.trial = { px: this.px, med: m }; set(Math.max(this.lim.lo, this.px * (m > 0.03 ? 0.74 : 0.86))) } }
    else { this.bad = 0; const top = Math.min(this.lim.hi, this.goal || this.lim.hi); if (++this.good >= 40 && this.rises < 2 && this.px < top - 0.05) { this.good = 0; this.rises++; set(Math.min(top, this.px * 1.12)) } }
  }
  private goal = 0; private rises = 0; private hairQ = -1; private sh = 0
  /** Draw every part of the world once at a tiny size while the loading screen is up, so shaders and textures are ready before the player walks in. */
  async prime(prog: (f: number) => void) {
    const r = this.renderer, gl = r.getContext(), b = new Uint8Array(4), vis: THREE.Object3D[] = [], fc: THREE.Object3D[] = [], keep = this.out; this.post.size(96, 48)
    this.scene.traverse((o) => { if ((o as THREE.Mesh).isMesh && o.frustumCulled) { o.frustumCulled = false; fc.push(o) } })
    const all = this.culls.map((c) => c.g), on = all.map((g) => g.visible); for (const g of all) g.visible = false
    for (let i = 0; i <= all.length; i++) { const g = all[i]; if (g) { g.visible = true; g.traverse((o) => { if (!o.visible && !(o as THREE.Light).isLight) { o.visible = true; vis.push(o) } }) } r.shadowMap.needsUpdate = true; this.post.render(1 / 60); if (g) g.visible = false; if (i % 3 === 2) { gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, b); prog(i / all.length); await new Promise((q) => setTimeout(q, 0)) } }
    all.forEach((g, i) => { g.visible = on[i] }); for (const o of vis) o.visible = false; for (const o of fc) o.frustumCulled = true; this.post.size(keep[0], keep[1])
  }
  draw(dt: number) {
    const r = this.renderer; r.info.reset(); if (!r.shadowMap.autoUpdate) r.shadowMap.needsUpdate = (this.sh++ & 1) === 0; if (this.mirror && this.indoor < 0.3) this.reflect(); const s = this.atm.sunDir; this.post.sun(s, this.atm.sun.color, (1 - this.atm.night) * (1 - this.indoor * 0.8) * 0.55); this.post.render(dt)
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
