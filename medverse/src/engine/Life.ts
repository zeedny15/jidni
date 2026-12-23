import * as THREE from 'three'
import { Avatar, damp, type Gesture, type Look, type NpcKind } from './avatar'
import type { Engine, Updatable } from './Engine'
import type { Doors } from './world/Dynamic'
import { ROAD } from './world/Campus'
import { mat, imat, NIGHT, getIndoorEnv } from './world/mats'
import type { Box } from './world/kit'
import * as P from './world/props'

export interface Role {
  id: string; kind: NpcKind; look?: Look; name?: string; title?: string
  pos: [number, number, number]; yaw: number; sit?: boolean; lie?: boolean; blanket?: string
  gestures?: Gesture[]; path?: [number, number][]; speed?: number; mood?: number; pair?: string
  /** Hours (game clock) during which this person is around. */
  hours?: [number, number]
  /** Conversation opened with the interact key; people without one still answer with a line. */
  talk?: string; pri?: number; hidden?: () => boolean
}
export class Npc {
  idx = (Math.random() * 60) | 0; av: Avatar | null = null; pos: THREE.Vector3; yaw: number; speed = 0; private wp = 0; private acc = 0; private gT = 0; active = false; loading = false; inside = false; blocks = false; talkTo = false; talking = false; blanket: THREE.Mesh | null = null; d = 1e9; private wait = 0; pause = 0; col: Box; lod = -1; react: Gesture | null = null; mood: number | null = null; private head = new THREE.Vector3()
  constructor(public r: Role, private e: Engine) { this.pos = new THREE.Vector3(...r.pos); this.yaw = r.yaw; this.col = { x0: 0, x1: 0, z0: 0, z1: 0, y0: 0, y1: 0, cam: false, on: () => this.active && !!this.av } }
  async load() {
    if (this.av || this.loading) return; this.loading = true; const a = await this.e.npc(this.r.kind, this.r.look ?? {}); this.av = a; this.loading = false; a.root.visible = false; this.e.scene.add(a.root)
    if (this.r.sit) { a.sit = 1; for (let i = 0; i < 30; i++) (a as any).sitW = 1 } if (this.r.lie) { a.recline = 0.92; a.root.updateMatrixWorld(); this.blanket = drape(this.r.blanket ?? '#8fb0b4'); a.root.add(this.blanket) } this.light()
  }
  light() { const a = this.av!; if (!this.inside) return; for (const m of Object.values(a.meshes)) m.material = indoor(m.material as THREE.Material) }
  update(dt: number, d: number, E: Engine, step: number) {
    const a = this.av!; this.d = d; this.acc += dt; const r = this.r, pl = E.player.pos
    if (r.path) this.walk(dt, pl)
    if (step > 1 && ((E as any).tick + this.idx) % step) { a.root.position.copy(this.pos); return } const t = Math.min(0.1, this.acc); this.acc = 0
    if (!r.path) { let want = r.yaw; if (this.talkTo && !r.sit && !r.lie) want = Math.atan2(pl.x - this.pos.x, pl.z - this.pos.z); const e = Math.atan2(Math.sin(want - this.yaw), Math.cos(want - this.yaw)); this.yaw += e * (1 - Math.exp(-3.4 * t)) }
    else if (this.talkTo) { const want = Math.atan2(pl.x - this.pos.x, pl.z - this.pos.z), e = Math.atan2(Math.sin(want - this.yaw), Math.cos(want - this.yaw)); this.yaw += e * (1 - Math.exp(-4 * t)) }
    a.root.position.copy(this.pos); a.root.rotation.y = this.yaw
    this.gT -= t; if (this.react) a.gesture = this.react; else if (this.talkTo) a.gesture = this.talking && !r.lie ? 'talk' : 'none'; else if (this.gT < 0) { this.gT = 5 + Math.random() * 8; const G = r.gestures; a.gesture = G ? G[(Math.random() * G.length) | 0] : 'none' }
    if (this.speed > 0.1 && a.gesture !== 'phone') a.gesture = 'none'
    a.talking = this.talkTo ? this.talking : a.gesture === 'talk'; a.mood = this.mood ?? r.mood ?? (this.talkTo ? 0.5 : 0.1)
    if (this.talkTo || (d < 3.6 && !r.sit) || (d < 3 && r.sit)) a.look = E.player.av.headPos(this.head); else if (r.pair) { const o = (E as any).life?.by.get(r.pair) as Npc | undefined; a.look = o?.av && o.active ? o.av.headPos(this.head) : null } else a.look = null
    a.update(t, { speed: this.speed, accel: 0, turn: 0, grounded: true, vy: 0 })
    const l = d < 7 ? 0 : d < 22 ? 1 : 2; if (l !== this.lod) { this.lod = l; a.setLod(l) }
    const w = r.lie ? 0 : r.sit ? 0.24 : 0.2; Object.assign(this.col, { x0: this.pos.x - w, x1: this.pos.x + w, z0: this.pos.z - w, z1: this.pos.z + w, y0: this.pos.y + 0.4, y1: this.pos.y + (w ? 1.6 : 0) })
  }
  private walk(dt: number, pl: THREE.Vector3) {
    const p = this.r.path!, [tx, tz] = p[this.wp]; const dx = tx - this.pos.x, dz = tz - this.pos.z, l = Math.hypot(dx, dz); if (l < 0.6) { this.wp = (this.wp + 1) % p.length; if (Math.random() < 0.14) this.wait = 1.5 + Math.random() * 4; return }
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw), px = pl.x - this.pos.x, pz = pl.z - this.pos.z, pd = Math.hypot(px, pz), ahead = pd < 1.5 && Math.abs(pl.y - this.pos.y) < 1.5 && (px * fx + pz * fz) / Math.max(pd, 0.01) > 0.35
    this.wait -= dt; const go = this.wait <= 0 && !this.talkTo && !ahead && this.pause <= 0; this.speed = damp(this.speed, go ? this.r.speed ?? 1.25 : 0, 4.5, dt); if (this.speed < 0.02) this.speed = 0
    if (!this.talkTo) { const e = Math.atan2(Math.sin(Math.atan2(dx, dz) - this.yaw), Math.cos(Math.atan2(dx, dz) - this.yaw)); this.yaw += e * (1 - Math.exp(-3.2 * dt)) * (this.speed > 0.05 ? 1 : 0.4) } this.pos.x += Math.sin(this.yaw) * this.speed * dt; this.pos.z += Math.cos(this.yaw) * this.speed * dt
    this.pos.y = damp(this.pos.y, this.e.ph.ground(this.pos.x, this.pos.z, this.pos.y), 14, dt)
  }
}
const ind = new Map<THREE.Material, THREE.Material>()
function indoor(m: THREE.Material) { let c = ind.get(m); if (!c) { c = m.clone(); c.onBeforeCompile = m.onBeforeCompile; c.customProgramCacheKey = m.customProgramCacheKey; if ((c as any).isMeshStandardMaterial) { (c as THREE.MeshStandardMaterial).envMap = getIndoorEnv(); (c as THREE.MeshStandardMaterial).envMapIntensity = 0.85 } ind.set(m, c) } return c }
/** Blanket laid over a pair of legs, with folds. */
const drapeG = (() => { let g: THREE.BufferGeometry | null = null; return () => { if (g) return g; g = new THREE.PlaneGeometry(1.0, 1.16, 40, 40); g.rotateX(-Math.PI / 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i) + 0.45, ax = Math.abs(x), leg = 0.155 * Math.exp(-(((ax - 0.10) / 0.12) ** 2)) * (1 - 0.35 * THREE.MathUtils.smoothstep(z, 0.35, 0.75)) + 0.06 * Math.exp(-(((ax - 0.10) / 0.07) ** 2)) * Math.exp(-(((z - 0.80) / 0.08) ** 2)); const edge = THREE.MathUtils.smoothstep(ax, 0.43, 0.5); p.setXYZ(i, x * (1 - edge * 0.03), 0.712 + leg + 0.008 * Math.sin(z * 21 + x * 9) * Math.sin(x * 17 + 1) + 0.006 * Math.sin(x * 34 + z * 6) - edge * 0.17, z) } g.computeVertexNormals(); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(p.count * 3).fill(1), 3)); return g } })()
function drape(c: string) { const m = (imat('cloth2') as THREE.MeshStandardMaterial).clone(); m.color.set(c); m.envMap = getIndoorEnv(); m.onBeforeCompile = imat('cloth2').onBeforeCompile; const o = new THREE.Mesh(drapeG(), m); o.castShadow = o.receiveShadow = true; return o }

/** Keeps the nearest people alive, animates them at a rate that follows distance, streams the rest in lazily. */
export class Life implements Updatable {
  all: Npc[] = []; by = new Map<string, Npc>(); max = 14; private t = 0; private busy = 0; private fr = new THREE.Frustum(); private m = new THREE.Matrix4(); private sp = new THREE.Sphere(new THREE.Vector3(), 1.1); pin: Npc | null = null; private list: Npc[] = []
  constructor(private e: Engine, private doors: Doors) { (e as any).life = this; (e as any).tick = 0 }
  add(r: Role) { const n = new Npc(r, this.e); this.all.push(n); this.by.set(r.id, n); return n }
  near() { return this.list }
  private pick() {
    const E = this.e, p = E.player.pos, tod = E.atm.tod, inP = (E.zone?.indoor ?? 0) > 0.5, c: { n: Npc; k: number }[] = []
    for (const n of this.all) { const r = n.r, dy = Math.abs(n.pos.y - p.y), d = Math.hypot(n.pos.x - p.x, n.pos.z - p.z); if ((r.hours && (tod < r.hours[0] || tod > r.hours[1])) || r.hidden?.()) { this.off(n); continue } let k = d; if (dy > 2.6) k += 60; if (inP && !n.inside) k += 14; if (!inP && n.inside) k += n.pos.y > 2 ? 60 : 26; if (n === this.pin) k = -1; if (k > 70) { this.off(n); continue } c.push({ n, k }) }
    c.sort((a, b) => a.k - b.k); c.forEach(({ n }, i) => { if (i < this.max) { if (n.av) { n.active = true } else if (!n.loading && this.busy < 1) { this.busy++; n.load().finally(() => this.busy--) } } else this.off(n) }); this.list = c.slice(0, this.max).map((x) => x.n).filter((n) => n.active && n.av); this.doors.actors = this.list.filter((n) => n.r.path).map((n) => n.pos); this.e.ph.dyn = [...this.list.map((n) => n.col), ...(this.e as any).cars?.map((q: any) => q.box) ?? []]
  }
  private off(n: Npc) { if (!n.active) return; n.active = false; if (n.av) n.av.root.visible = false }
  /** Load everyone around the player before the curtain goes up. */
  async warm(n = 6) { const p = this.e.player.pos, l = this.all.slice().sort((a, b) => a.pos.distanceTo(p) - b.pos.distanceTo(p)).slice(0, n); for (const x of l) x.inside = this.zoneIn(x); await Promise.all(l.map((x) => x.load())); this.pick() }
  private zoneIn(n: Npc) { return this.e.zones.some((z) => z.indoor > 0.5 && n.pos.x > z.x0 && n.pos.x < z.x1 && n.pos.z > z.z0 && n.pos.z < z.z1 && n.pos.y > z.y0 - 0.5 && n.pos.y < z.y1) }
  /** Someone standing between the camera and the hero is hidden, so the view never fills with the back of a head. */
  private blocked(n: Npc, c: THREE.Vector3, p: THREE.Vector3) {
    if (Math.abs(n.pos.y - p.y) > 1.2) return false; const dx = p.x - c.x, dz = p.z - c.z, l2 = dx * dx + dz * dz; if (l2 < 0.01) return false; const l = Math.sqrt(l2), ax = n.pos.x - c.x, az = n.pos.z - c.z, t = (ax * dx + az * dz) / l, s = Math.abs(ax * dz - az * dx) / l, w = n.blocks ? 0.62 : 0.48
    return (t > -0.35 && t < l - 0.45 && s < w) || ax * ax + az * az < (n.blocks ? 0.8 : 0.6)
  }
  init() { for (const n of this.all) n.inside = this.zoneIn(n) }
  update(dt: number) {
    const E = this.e; (E as any).tick++; if ((this.t -= dt) < 0) { this.t = 0.45; this.pick() } this.fr.setFromProjectionMatrix(this.m.multiplyMatrices(E.cam.projectionMatrix, E.cam.matrixWorldInverse)); const c = E.cam.position
    for (const n of this.list) { if (!n.av || !n.active) continue; const d = n.pos.distanceTo(c); this.sp.center.copy(n.pos).y += 0.9; const vis = d < 2.5 || this.fr.intersectsSphere(this.sp); n.blocks = E.rig.mode === 'play' && E.mode === 'play' && !E.busy && this.blocked(n, c, E.player.pos); n.av.root.visible = vis && !n.blocks; n.update(dt, d, E, vis ? (d < 14 ? 1 : d < 30 ? 2 : 3) : 6) }
  }
}

interface Car { g: THREE.Group; w: THREE.Object3D[]; s: number; v: number; vmax: number; lane: 1 | -1; box: Box; r: number; len: number; hd: number; stop: number }
/** Cars on the ring road: rounded path, keeps its distance, brakes for people. */
export class Traffic implements Updatable {
  cars: Car[] = []; honk: (p: THREE.Vector3) => void = () => {}; private hT = 0; private R = 9; private X = ROAD.x; private Z = ROAD.z - 2
  constructor(private e: Engine, n: number) { (e as any).cars = this.cars; const col = ['#c9ccd0', '#22262c', '#7c1f22', '#28466b', '#e8e4da', '#5b6256', '#a9792f']; for (let i = 0; i < n; i++) this.make(i % 3 === 1 ? 'suv' : 'sedan', col[i % col.length], i / n, i % 2 ? 1 : -1) }
  private make(k: 'sedan' | 'suv', c: string, f: number, lane: 1 | -1) {
    const g = P.car(k, false).build((n) => (n === 'car' ? carPaint(c) : mat(n)), 'car', true), w: THREE.Object3D[] = [], r = k === 'suv' ? 0.36 : 0.325; for (const s of [-1, 1]) for (const z of [-1.38, 1.36]) { const o = P.wheel(r).build(mat, 'wheel', false); o.position.set(s * 0.8, r, z); g.add(o); w.push(o) } this.e.scene.add(g)
    this.cars.push({ g, w, r, s: f * this.len(lane), v: 6, vmax: 6.5 + (f * 7919 % 1) * 2, lane, box: { x0: 0, x1: 0, z0: 0, z1: 0, y0: 0, y1: 1.4, cam: false }, len: 2.3, hd: 0, stop: 0 })
  }
  private dim(l: number) { return { x: this.X - l * 2, z: this.Z - l * 2, r: this.R - l * 2 } }
  private len(l: number) { const d = this.dim(l); return 4 * (d.x + d.z) - 8 * d.r + 2 * Math.PI * d.r }
  /** Point and heading at arc length s, counter-clockwise seen from above for lane 1. */
  private at(s: number, l: 1 | -1, o: THREE.Vector3) {
    const { x: A, z: B, r } = this.dim(l), L = this.len(l); s = ((s % L) + L) % L; if (l < 0) s = L - s; const a = 2 * (A - r), b = 2 * (B - r), q = (Math.PI / 2) * r; let h = 0
    const seg = [a, q, b, q, a, q, b, q]; let i = 0; while (i < 7 && s > seg[i]) s -= seg[i++]
    if (i === 0) { o.set(-A + r + s, 0, B); h = Math.PI / 2 } else if (i === 1) { const t = s / r; o.set(A - r + Math.sin(t) * r, 0, B - r + Math.cos(t) * r); h = Math.PI / 2 + t } else if (i === 2) { o.set(A, 0, B - r - s); h = Math.PI } else if (i === 3) { const t = s / r; o.set(A - r + Math.cos(t) * r, 0, -B + r - Math.sin(t) * r); h = Math.PI + t } else if (i === 4) { o.set(A - r - s, 0, -B); h = -Math.PI / 2 } else if (i === 5) { const t = s / r; o.set(-A + r - Math.sin(t) * r, 0, -B + r - Math.cos(t) * r); h = -Math.PI / 2 + t } else if (i === 6) { o.set(-A, 0, -B + r + s); h = 0 } else { const t = s / r; o.set(-A + r - Math.cos(t) * r, 0, B - r + Math.sin(t) * r); h = t } return l < 0 ? h + Math.PI : h
  }
  update(dt: number) {
    const p = this.e.player.pos; this.hT -= dt
    for (const c of this.cars) {
      const L = this.len(c.lane); let gap = 1e9; for (const o of this.cars) if (o !== c && o.lane === c.lane) { const d = (((o.s - c.s) % L) + L) % L; gap = Math.min(gap, d - 5) }
      const g = c.g, fx = Math.sin(c.hd), fz = Math.cos(c.hd); const test = (q: THREE.Vector3) => { const dx = q.x - g.position.x, dz = q.z - g.position.z, f = dx * fx + dz * fz, sd = Math.abs(dx * fz - dz * fx); if (f > 0.5 && f < 14 && sd < 1.7 && q.y < 2) gap = Math.min(gap, f - 3.6) }; test(p); for (const n of (this.e as any).life?.near() ?? []) test(n.pos)
      const want = gap < 1.2 ? 0 : Math.min(c.vmax, Math.sqrt(2 * 3.2 * Math.max(0, gap - 1))); c.v = damp(c.v, want, want < c.v ? 5 : 1.1, dt); if (c.v < 0.03) c.v = 0; if (c.v === 0 && gap < 3 && g.position.distanceTo(p) < 7) { c.stop += dt; if (c.stop > 3 && this.hT < 0) { this.hT = 7; this.honk(g.position) } } else c.stop = 0
      c.s += c.v * dt; c.hd = this.at(c.s, c.lane, g.position); g.rotation.y = c.hd; for (const w of c.w) w.rotation.x += (c.v * dt) / c.r; const s = Math.abs(Math.sin(c.hd)), k = Math.abs(Math.cos(c.hd)), hx = 0.95 * k + 2.25 * s, hz = 0.95 * s + 2.25 * k; c.box.x0 = g.position.x - hx; c.box.x1 = g.position.x + hx; c.box.z0 = g.position.z - hz; c.box.z1 = g.position.z + hz; g.visible = g.position.distanceTo(this.e.cam.position) < 170
    }
  }
}
const cp = new Map<string, THREE.Material>()
const carPaint = (c: string) => { let m = cp.get(c); if (!m) { const q = (mat('car') as THREE.MeshPhysicalMaterial).clone(); q.color.set(c); q.onBeforeCompile = mat('car').onBeforeCompile; m = q; cp.set(c, m) } return m }

/** A few flocks crossing the sunset, wings animated on the GPU. */
export class Birds implements Updatable {
  m: THREE.InstancedMesh; private u = { t: { value: 0 } }; private f: { a: number; r: number; h: number; s: number; x: number; z: number; o: [number, number, number, number][] }[] = []; private M = new THREE.Matrix4(); private q = new THREE.Quaternion(); private e = new THREE.Euler(); private v = new THREE.Vector3(); private one = new THREE.Vector3(1, 1, 1)
  constructor(private E: Engine, n = 3) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.34, 0.05, 0, 0, 0, 0, -0.36, -0.05, 0, 0, 0.05, 0, 0.12, 0.34, 0, 0.02, 0.05, 0, -0.10, 0.34, 0, 0.02, 0.78, 0, -0.16, 0.30, 0, -0.10, -0.05, 0, 0.12, -0.05, 0, -0.10, -0.34, 0, 0.02, -0.34, 0, 0.02, -0.30, 0, -0.10, -0.78, 0, -0.16], 3)); g.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 7, 8, 9, 6, 5, 9, 10, 11, 12, 13, 14, 15, 11, 14, 12])
    const N = n * 11, ph = new Float32Array(N); for (let i = 0; i < N; i++) ph[i] = Math.random() * 6; g.setAttribute('ph', new THREE.InstancedBufferAttribute(ph, 1))
    const mt = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: this.u, vertexShader: 'attribute float ph; uniform float t; void main(){ vec3 p=position; float w=abs(p.x); float gl=smoothstep(.2,.8,sin(t*.5+ph)); float f=sin(t*9.+ph)*mix(1.,.12,gl); p.y+=f*(w*.55+max(0.,w-.34)*.5); gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(p,1.); }', fragmentShader: 'void main(){ gl_FragColor=vec4(.05,.04,.04,1.); }' })
    this.m = new THREE.InstancedMesh(g, mt, N); this.m.frustumCulled = false; E.scene.add(this.m); for (let i = 0; i < n; i++) this.f.push({ a: Math.random() * 6, r: 55 + i * 30, h: 30 + i * 9, s: (i % 2 ? -1 : 1) * (7.5 / (55 + i * 30)), x: (i - 1) * 25, z: -20, o: Array.from({ length: 11 }, (_, k) => [((k % 2 ? 1 : -1) * Math.ceil(k / 2)) * 1.5, Math.random() * 1.4, -Math.ceil(k / 2) * 1.3 + Math.random(), Math.random() * 6]) })
  }
  update(dt: number) { this.u.t.value += dt; const out = this.E.indoor > 0.6 || NIGHT.value > 0.9; this.m.visible = !out; if (out) return; let i = 0; for (const f of this.f) { f.a += f.s * dt; const h = f.s > 0 ? -f.a : -f.a + Math.PI, c = Math.cos(h), s = Math.sin(h); for (const [x, y, z, p] of f.o) { this.v.set(f.x + Math.cos(f.a) * f.r + x * c + z * s, f.h + y + Math.sin(this.u.t.value * 0.4 + p), f.z + Math.sin(f.a) * f.r - x * s + z * c); this.q.setFromEuler(this.e.set(0, h, 0)); this.m.setMatrixAt(i++, this.M.compose(this.v, this.q, this.one)) } } this.m.instanceMatrix.needsUpdate = true }
}
