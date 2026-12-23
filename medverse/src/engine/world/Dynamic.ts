import * as THREE from 'three'
import type { Engine, Updatable } from '../Engine'
import { damp } from '../avatar'
import { Geo, type Box } from './kit'
import { imat } from './mats'

interface Door { a: THREE.Object3D; b: THREE.Object3D | null; x: number; y: number; z: number; ax: 'x' | 'z'; w: number; o: number; box: Box; was: boolean; lock?: () => boolean }
const leafG = new Map<string, THREE.Group>()
function leaf(kind: string, w: number, h: number) {
  const k = kind + w + h; let g = leafG.get(k); if (!g) { const q = new Geo(); if (kind === 'glass') { q.box('glass', 0, 0.06, 0, w - 0.06, h - 0.1, 0.03); q.box('dark', 0, 0, 0, w, 0.09, 0.05); q.box('dark', 0, h - 0.06, 0, w, 0.06, 0.05); for (const s of [-1, 1]) q.box('dark', s * (w / 2 - 0.02), 0, 0, 0.04, h, 0.05); q.box('frost', 0, 1.0, 0, w - 0.1, 0.12, 0.034) } else if (kind === 'steel') { q.box('metal', 0, 0, 0, w - 0.01, h, 0.05); q.box('dark', w / 2 - 0.005, 0, 0, 0.01, h, 0.055) } else { q.box('oak', 0, 0.01, 0, w, h - 0.02, 0.05); q.box('metal', 0, 0.02, 0, w - 0.06, 0.24, 0.056); q.box('frost', w * 0.18, 1.15, 0, 0.18, 0.75, 0.056); q.rbox('metal', -w * 0.34, 0.95, 0, 0.03, 0.34, 0.11, 0.012) } g = q.build(imat, 'leaf', kind !== 'glass'); leafG.set(k, g) }
  const r = new THREE.Group(); for (const m of g.children as THREE.Mesh[]) { const c = new THREE.Mesh(m.geometry, m.material); c.castShadow = m.castShadow; c.receiveShadow = m.receiveShadow; r.add(c) } return r
}
/** Automatic sliding doors: open for anybody who walks up, collide only while shut. */
export class Doors implements Updatable {
  list: Door[] = []; actors: THREE.Vector3[] = []; onMove: (p: THREE.Vector3, open: boolean) => void = () => {}
  constructor(private e: Engine) {}
  add(parent: THREE.Object3D, x: number, y: number, z: number, ax: 'x' | 'z', w: number, h = 2.3, kind: 'glass' | 'wood' | 'steel' = 'glass', two = w > 1.5, lock?: () => boolean) {
    const lw = two ? w / 2 : w, a = leaf(kind, lw, h), b = two ? leaf(kind, lw, h) : null, ry = ax === 'x' ? 0 : Math.PI / 2; for (const m of [a, b]) if (m) { m.rotation.y = ry; parent.add(m) } if (b) b.rotation.y += Math.PI
    const d: Door = { a, b, x, y, z, ax, w, o: 0, was: false, lock, box: null as any }; d.box = this.e.ph.add({ x0: x - (ax === 'x' ? w / 2 : 0.05), x1: x + (ax === 'x' ? w / 2 : 0.05), y0: y, y1: y + h, z0: z - (ax === 'z' ? w / 2 : 0.05), z1: z + (ax === 'z' ? w / 2 : 0.05), cam: false, on: () => d.o < 0.45 }); this.list.push(d); this.place(d); return d
  }
  private place(d: Door) { const k = d.b ? d.w / 4 + d.o * (d.w / 2 - 0.06) : d.o * (d.w - 0.05); for (const [m, s] of [[d.a, -1], [d.b, 1]] as const) if (m) { const t = d.b ? s * k : k; m.position.set(d.x + (d.ax === 'x' ? t : 0), d.y, d.z + (d.ax === 'z' ? t : 0)) } }
  update(dt: number) { const p = this.e.player.pos; for (const d of this.list) { const dp = Math.hypot(d.x - p.x, d.z - p.z), far = dp > 48 || Math.abs(p.y - d.y) > 6; if (d.a.visible === far) { d.a.visible = !far; if (d.b) d.b.visible = !far } if (dp > 45 && d.o < 0.01) continue; let near = dp < 2.1 + d.w * 0.25 && Math.abs(p.y - d.y) < 1.5; if (!near && dp < 45) for (const q of this.actors) if (Math.abs(q.x - d.x) < 1.7 && Math.abs(q.z - d.z) < 1.7 && Math.abs(q.y - d.y) < 1.5) { near = true; break } if (d.lock) near = d.lock(); if (near !== d.was) { d.was = near; if (dp < 18 && Math.abs(p.y - d.y) < 3) this.onMove(d.a.position, near) } const o = d.o; d.o = damp(d.o, near ? 1 : 0, near ? 6.5 : 4, dt); if (Math.abs(d.o - o) > 1e-4) this.place(d) } }
}
/** A cab that really travels: its floor is a moving collider the player rides on. */
export class Lift implements Updatable {
  y: number; floor = 0; private to = 0; state: 'idle' | 'close' | 'move' | 'open' = 'idle'; private t = 0; cab = new THREE.Group(); private slab: Box; doors: Door[] = []; private v = 0; onChime: (k: 'ding' | 'move') => void = () => {}; private cabDoor!: Door
  constructor(private e: Engine, d: Doors, parent: THREE.Object3D, public x: number, public z: number, private floors: number[]) {
    this.y = floors[0]; const g = new Geo(), W = 2.1, D = 2.3; g.box('terrazzo', 0, -0.1, 0, W, 0.1, D); g.box('metal', W / 2, 0, 0, 0.04, 2.5, D); for (const s of [-1, 1]) { g.box('metal', 0, 0, (s * D) / 2, W, 2.5, 0.04); g.box('oak', 0, 0.9, s * (D / 2 - 0.035), W - 0.1, 0.05, 0.05); g.box('metal', -W / 2, 0, s * (D / 2 - 0.27), 0.05, 2.5, 0.54) } g.box('metal', -W / 2, 2.3, 0, 0.05, 0.2, D); g.box('ceil', 0, 2.5, 0, W, 0.05, D); g.box('panel', 0, 2.488, 0, 1.2, 0.012, 1.3); g.rbox('dark', -W / 2 + 0.05, 1.0, 0.86, 0.02, 0.5, 0.22, 0.008); for (let i = 0; i < 3; i++) g.cyl('neon', -W / 2 + 0.065, 1.12 + i * 0.12, 0.86, 0.028, 0.028, 0.01, '#ffb65c', 16, 0, Math.PI / 2)
    this.cab.add(g.build(imat, 'cab', false)); this.cab.position.set(x, this.y, z); parent.add(this.cab); this.slab = e.ph.add({ x0: x - W / 2 - 0.25, x1: x + W / 2, z0: z - D / 2, z1: z + D / 2, y0: this.y - 0.1, y1: this.y, cam: false })
    floors.forEach((y, i) => this.doors.push(d.add(parent, x - W / 2 - 0.2, y, z, 'z', 1.24, 2.3, 'steel', true, () => this.floor === i && (this.state === 'idle' || this.state === 'open'))))
  }
  get inside() { const p = this.e.player.pos; return Math.abs(p.x - this.x) < 1.05 && Math.abs(p.z - this.z) < 1.15 && Math.abs(p.y - this.y) < 1 }
  call(f: number) { if (this.state !== 'idle') return false; if (f === this.floor) return true; this.to = f; this.state = 'close'; this.t = 0; return true }
  get busy() { return this.state !== 'idle' }
  update(dt: number) {
    if (this.state === 'close') { this.t += dt; if (this.t > 1.1) { this.state = 'move'; this.floor = -1; this.onChime('move') } } else if (this.state === 'move') { const T = this.floors[this.to], d = T - this.y, vm = Math.min(1.9, Math.sqrt(2 * 0.9 * Math.abs(d)) + 0.05); this.v = damp(this.v, Math.sign(d) * vm, 3.2, dt); const st = this.v * dt; if (Math.abs(d) < 0.012 || Math.abs(st) >= Math.abs(d)) { this.y = T; this.v = 0; this.floor = this.to; this.state = 'open'; this.t = 0; this.onChime('ding') } else this.y += st; const in0 = this.inside; this.slab.y0 = this.y - 0.1; this.slab.y1 = this.y; if (in0) this.e.player.ride(this.y); this.cab.position.y = this.y } else if (this.state === 'open') { this.t += dt; if (this.t > 0.9) this.state = 'idle' }
  }
}
