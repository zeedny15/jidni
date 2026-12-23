import * as THREE from 'three'
import { bindAtm } from '../atmosphere'
import { canvas, rngFrom, tileNoise, normalFrom, toTex } from '../tex'
import { Geo, Physics } from './kit'
import { addMat, mat } from './mats'
import * as P from './props'
import { sign } from './signs'
import type { Vegetation } from './Vegetation'

/** Shared building metrics so interiors line up with their shells. */
export const FAC = { x0: -50, x1: 50, z0: -81, z1: -59, y: 0.45, h: 5.0, top: 18.6, lobby: 12, corr: 4.5 }
export const HOS = { x0: 78, x1: 118, z0: -40, z1: 40, y: 0.15, h: 4.2, floors: 3, cx0: 96, cx1: 100 }
export const LIB = { x0: -108, x1: -78, z0: -18, z1: 18, y: 0.45, h: 7.4 }
export const CAF = { x0: -52, x1: -24, z0: 44, z1: 60, y: 0.15, h: 4.4 }
export const ROAD = { x: 62, z: 98, w: 8 }

export interface CampusOut { parked: { g: THREE.Object3D; box: THREE.Box3 }[]; mask: THREE.Texture; pool: { x: number; z: number; w: number; d: number }; spots: { bench: [number, number, number][]; cafe: [number, number, number][] }; water: THREE.Mesh; map: HTMLCanvasElement; group: THREE.Group; lampPos: THREE.Vector3[]; facGlass: THREE.Group }

export function buildCampus(scene: THREE.Scene, ph: Physics, veg: Vegetation, low: boolean): CampusOut {
  const g = new Geo(), far = new Geo(), r = rngFrom(12), group = new THREE.Group(); group.name = 'campus'
  const [mc, mg] = canvas(1024), k = 1024 / 400, X = (v: number) => (v + 200) * k; mg.fillStyle = '#fff'; mg.fillRect(0, 0, 1024, 1024)
  const [mapC, pg] = canvas(1024); pg.fillStyle = '#4e5a34'; pg.fillRect(0, 0, 1024, 1024)
  const cut = (x0: number, z0: number, x1: number, z1: number, c?: string) => { mg.fillStyle = '#000'; mg.fillRect(X(x0) - 1, X(z0) - 1, (x1 - x0) * k + 2, (z1 - z0) * k + 2); if (c) { pg.fillStyle = c; pg.fillRect(X(x0), X(z0), (x1 - x0) * k, (z1 - z0) * k) } }
  const slab = (m: string, x0: number, z0: number, x1: number, z1: number, y: number, c: string, tint?: string) => { g.box(m, (x0 + x1) / 2, y - 0.3, (z0 + z1) / 2, x1 - x0, 0.3, z1 - z0, tint, 0, 'd'); cut(x0, z0, x1, z1, c) }
  // ---- ground and hardscape. Heights step by centimetres so nothing z-fights at distance.
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(700, 700, 1, 1).rotateX(-Math.PI / 2), mat('grass')); { const n = ground.geometry.attributes.position.count; ground.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3)) } ground.position.y = -0.04; ground.receiveShadow = true; group.add(ground)
  const R = ROAD, hw = R.w / 2; const road = (x0: number, z0: number, x1: number, z1: number) => slab('asphalt', x0, z0, x1, z1, 0.0, '#55524e')
  road(-R.x - hw, -R.z - hw, R.x + hw, -R.z + hw); road(-R.x - hw, R.z - hw, R.x + hw, R.z + hw); road(-R.x - hw, -R.z + hw, -R.x + hw, R.z - hw); road(R.x - hw, -R.z + hw, R.x + hw, R.z - hw); road(R.x + hw, R.z - hw, 200, R.z + hw); road(-200, R.z - hw, -R.x - hw, R.z + hw)
  for (const s of [-1, 1]) { for (let z = -90; z < 92; z += 6) if (Math.abs(z) > 5) g.box('paint', s * R.x, 0.001, z, 0.14, 0.006, 2.6, '#e6dfd0', 0, 'dfblr'); for (let x = -58; x < 60; x += 6) g.box('paint', x, 0.001, s * R.z, 2.6, 0.006, 0.14, '#e6dfd0', 0, 'dfblr'); for (let i = 0; i < 7; i++) g.box('paint', s * R.x - 3.3 + i * 1.1, 0.001, 0, 0.6, 0.007, 4.2, '#efe9db', 0, 'dfblr') }
  const kerb = (x0: number, z0: number, x1: number, z1: number) => g.box('concrete', (x0 + x1) / 2, -0.1, (z0 + z1) / 2, Math.max(0.2, x1 - x0), 0.22, Math.max(0.2, z1 - z0), '#cfc3b0', 0, 'd')
  for (const s of [-1, 1]) { for (const [a, b] of [[-R.z + hw, -3.2], [3.2, R.z - hw]]) { kerb(s * (R.x - hw) - 0.1, a, s * (R.x - hw) + 0.1, b); kerb(s * (R.x + hw) - 0.1, a, s * (R.x + hw) + 0.1, b) } }
  // sidewalks
  for (const s of [-1, 1]) { slab('path', s * (R.x - hw - 1.4) - 1.3, -R.z + hw, s * (R.x - hw - 1.4) + 1.3, R.z - hw, 0.08, '#b7a78f'); slab('path', s * (R.x + hw + 1.5) - 1.3, -R.z + hw, s * (R.x + hw + 1.5) + 1.3, R.z - hw, 0.08, '#b7a78f') }
  slab('path', -R.x + hw + 0.2, R.z - hw - 3, R.x - hw - 0.2, R.z - hw - 0.2, 0.08, '#b7a78f')
  slab('plaza', -30, -52, 30, 32, 0.06, '#cbb99c'); slab('plaza', -7, 32, 7, 91, 0.06, '#cbb99c'); slab('plaza', -46, -56, 46, -52, 0.06, '#cbb99c'); slab('path', -56.7, -2.4, -30, 2.4, 0.06, '#b7a78f'); slab('path', 30, -2.4, 56.7, 2.4, 0.06, '#b7a78f')
  slab('path', -56.7, -30, -30, -27.6, 0.05, '#b7a78f'); slab('path', 30, -30, 56.7, -27.6, 0.05, '#b7a78f'); slab('path', -24, 52, -7, 55, 0.05, '#b7a78f'); slab('path', 7, 57, 26, 60, 0.05, '#b7a78f')
  // ---- faculty plinth with steps
  const F = FAC; slab('stone', F.x0 - 1, F.z0 - 1, F.x1 + 1, F.z1 + 4.4, F.y, '#d9c8a8'); ph.box(0, 0, (F.z0 + F.z1 + 3.4) / 2, F.x1 - F.x0 + 2, F.y, F.z1 - F.z0 + 5.4, 0, false)
  for (let i = 0; i < 2; i++) { const y = 0.15 * (i + 1), d = 0.42 * (2 - i); g.box('stone', 0, -0.1, F.z1 + 4.4 + d / 2, 70, y + 0.1, d, '#efe4cf', 0, 'd'); ph.box(0, 0, F.z1 + 4.4 + d / 2, 70, y, d, 0, false) }
  cut(-36, F.z1 + 4, 36, F.z1 + 6)
  const G2 = facultyShell(g, ph)
  // ---- reflecting pool
  const pool = { x: 0, z: -14, w: 9, d: 40 }; { const { x, z, w, d } = pool; for (const s of [-1, 1]) { g.rbox('stone', x + s * (w / 2 + 0.3), 0, z, 0.6, 0.42, d + 1.2, 0.03, '#efe4cf'); ph.box(x + s * (w / 2 + 0.3), 0, z, 0.6, 0.42, d + 1.2, 0, false); g.rbox('stone', x, 0, z + s * (d / 2 + 0.3), w, 0.42, 0.6, 0.03, '#efe4cf'); ph.box(x, 0, z + s * (d / 2 + 0.3), w, 0.42, 0.6, 0, false) } g.box('dark', x, 0.05, z, w, 0.03, d, '#23303a', 0, 'dfblr'); ph.box(x, 0, z, w, 1.6, d, 0, false); pg.fillStyle = '#6fa0b4'; pg.fillRect(X(-w / 2), X(z - d / 2), w * k, d * k)
    for (let i = 0; i < 9; i++) for (const s of [-1, 1]) g.cyl('bronze', s * 3.4, 0.05, z - d / 2 + 3 + i * 4.25, 0.05, 0.035, 0.36, '#fff', 10) }
  const water = new THREE.Mesh(new THREE.PlaneGeometry(pool.w, pool.d).rotateX(-Math.PI / 2), waterMat()); water.position.set(pool.x, 0.33, pool.z); water.receiveShadow = true; water.name = 'water'; group.add(water)
  sculpture(g, ph, 0, 17)
  // ---- library, cafeteria and court shells
  libraryShell(g, ph); cut(LIB.x0 - 1, LIB.z0 - 1, LIB.x1 + 6, LIB.z1 + 1, '#c7ae8b'); cafeShell(g, ph); cut(CAF.x0, CAF.z0, CAF.x1 + 10, CAF.z1, '#d0b58c'); court(g, ph, 41, 58); cut(28, 44, 54, 73, '#a8603c')
  // ---- parking
  const park = (x0: number, z0: number, x1: number, z1: number, rows: [number, number][]) => { slab('asphalt', x0, z0, x1, z1, 0.01, '#5d5955'); for (const [z, n] of rows) for (let i = 0; i <= n; i++) g.box('paint', x0 + 3 + i * 2.8, 0.012, z, 0.1, 0.006, 5, '#e6dfd0', 0, 'dfblr') }
  park(-112, 34, -68, 76, [[39, 13], [54, 13], [71, 13]]); park(70, 52, 118, 84, [[57, 15], [78, 15]]); slab('asphalt', -68, 44, -66, 52, 0.0, '#5d5955'); slab('asphalt', 66, 64, 70, 71, 0.0, '#5d5955')
  const cols = ['#d8d4cc', '#1c1e22', '#7a1f1c', '#2a3f57', '#8c8f93', '#3b4a3d', '#b9b3a6', '#23262b']; const cars = [P.car('sedan'), P.car('suv')]
  const lots = [new Geo(), new Geo()], parked: CampusOut['parked'] = []; const lot = (x0: number, z: number, n: number, ry: number) => { for (let i = 0; i < n; i++) if (r() < 0.62) { const x = x0 + 4.4 + i * 2.8, c = cars[r() < 0.5 ? 0 : 1], q = new Geo(); q.stamp(c, 0, 0, 0); tintBody(q, cols[(r() * cols.length) | 0]); lots[x0 < 0 ? 0 : 1].stamp(q, x, 0, z + (r() - 0.5) * 0.3, ry); ph.box(x, 0, z, 1.9, 1.45, 4.5, 0, false) } }
  lot(-112, 39, 13, 0); lot(-112, 54, 13, Math.PI); lot(-112, 71, 13, 0); lot(70, 57, 15, 0); lot(70, 78, 15, Math.PI)
  // ---- hospital forecourt
  const H = HOS; slab('plaza', H.x0 - 10.6, -34, H.x0, 34, 0.09, '#c9b69a'); slab('asphalt', H.x0 - 8.6, -20, H.x0 - 4.2, 34, 0.10, '#5d5955'); slab('asphalt', 66, 26, H.x0 - 4, 33, 0.105, '#5d5955'); slab('stone', H.x0 - 0.4, H.z0 - 0.4, H.x1 + 0.4, H.z1 + 0.4, H.y, '#e0d8ca'); ph.box((H.x0 + H.x1) / 2, 0, 0, H.x1 - H.x0 + 0.8, H.y, H.z1 - H.z0 + 0.8, 0, false); hospitalShell(g, ph)
  // ---- gate on the south street
  gate(g, ph)
  // ---- landscape
  const spots = { bench: [] as [number, number, number][], cafe: [] as [number, number, number][] }, lampPos: THREE.Vector3[] = [], lamp = P.lampPost(), bn = P.bench(), bi = P.bin()
  const addLamp = (x: number, z: number, ry: number) => { P.put(g, ph, lamp, x, 0.06, z, ry, [0.3, 4.6, 0.3]); lampPos.push(new THREE.Vector3(x + Math.sin(ry) * 0.8, 4.6, z + Math.cos(ry) * 0.8)) }
  const addBench = (x: number, z: number, ry: number) => { P.put(g, ph, bn, x, 0.06, z, ry, [1.9, 0.9, 0.55]); spots.bench.push([x, z, ry]) }
  for (let z = 38; z < 90; z += 9) for (const s of [-1, 1]) { veg.add(z % 2 ? 'oak' : 'oakb', s * 9.6, z, 0.92 + r() * 0.2, r() * 6); ph.box(s * 9.6, 0, z, 0.5, 3, 0.5, 0, false); addLamp(s * 6.6, z + 4.5, -s * Math.PI / 2); if (z < 80) addBench(s * 5.9, z, -s * Math.PI / 2) }
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const z = -44 + i * 17; const pl = P.planter(3.4, 3.4, 0.46, 'stone'); P.put(g, ph, pl, s * 15.5, 0.06, z, 0, [3.4, 0.5, 3.4]); veg.add(i % 2 ? 'ash' : 'aspen', s * 15.5, z, 0.62 + r() * 0.1, r() * 6, 0.45); ph.box(s * 15.5, 0, z, 0.35, 3, 0.35, 0, false); for (let q = 0; q < 6; q++) veg.add('bush', s * 15.5 + Math.cos(q * 1.05) * 1.15, z + Math.sin(q * 1.05) * 1.15, 0.42 + r() * 0.15, r() * 6, 0.40); addBench(s * 13.2, z, -s * Math.PI / 2); if (i < 4) addLamp(s * 13.4, z + 8.5, -s * Math.PI / 2); P.put(g, ph, bi, s * 13.2, 0.06, z + 2.2, 0, [0.5, 0.9, 0.5]) }
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) veg.add('bush', s * 28.6, -48 + i * 3.4 + (i > 5 ? 24 : 0), 0.75 + r() * 0.2, r() * 6)
  // gardens: loose groves, kept clear of the paths
  const clear = (x: number, z: number) => { const d = mg.getImageData(X(x) | 0, X(z) | 0, 1, 1).data[0]; return d > 200 }
  const grove = (n: number, x0: number, z0: number, x1: number, z1: number, kinds: any[], gap = 5.5) => { const pts: [number, number][] = []; for (let t = 0; t < n * 14 && pts.length < n; t++) { const x = x0 + r() * (x1 - x0), z = z0 + r() * (z1 - z0); if (![[0, 0], [1.6, 0], [-1.6, 0], [0, 1.6], [0, -1.6]].every(([a, b]) => clear(x + a, z + b)) || pts.some(([a, b]) => Math.hypot(a - x, b - z) < gap)) continue; pts.push([x, z]); const kd = kinds[(r() * kinds.length) | 0]; veg.add(kd, x, z, (kd === 'bush' ? 0.9 : 0.85) + r() * 0.35, r() * 6); if (kd !== 'bush') ph.box(x, 0, z, 0.55, 3, 0.55, 0, false) } }
  grove(8, -55, -50, -31, -31, ['oak', 'ash', 'aspen']); grove(8, 31, -50, 55, -31, ['oakb', 'ash', 'aspen']); grove(9, -55, -26, -31, -4, ['oakb', 'aspen', 'oak']); grove(9, 31, -26, 55, -4, ['oak', 'ash', 'aspen']); grove(9, -55, 4, -31, 40, ['ash', 'oak', 'aspen']); grove(8, 31, 4, 55, 40, ['oakb', 'aspen', 'oak'])
  grove(10, -55, 62, -10, 90, ['oak', 'oakb', 'ash']); grove(6, 10, 74, 55, 90, ['oak', 'aspen']); grove(8, -112, -92, -68, -24, ['oak', 'ash', 'oakb'], 7); grove(8, 68, -92, 120, -46, ['oak', 'ash', 'oakb'], 7); grove(10, -56, -93, 56, -84, ['ash', 'aspen'], 7); grove(16, -190, -100, -114, 90, ['oak', 'oakb', 'ash'], 9); grove(14, 122, -100, 190, 90, ['oak', 'ash', 'oakb'], 9); grove(16, -190, 106, 190, 150, ['oak', 'oakb', 'ash'], 9); grove(16, -190, -160, 190, -108, ['oak', 'ash'], 9)
  grove(22, -55, -50, -31, 40, ['bush'], 2.4); grove(22, 31, -50, 55, 40, ['bush'], 2.4)
  for (const s of [-1, 1]) { addLamp(s * 38, 3.2, Math.PI); addLamp(s * 50, 3.2, Math.PI); addBench(s * 44, -3.4, 0); addBench(s * 36, -3.4, 0); for (let z = -84; z < 92; z += 22) addLamp(s * (R.x - hw - 0.6), z, s * Math.PI / 2) }
  for (let i = 0; i < 6; i++) { P.put(g, ph, P.bike(cols[(i * 3) % 8]), -24 + i * 0.75, 0.06, -50, 0.1, [0.4, 0.9, 1.6]) } for (let i = 0; i < 4; i++) g.tor('metal', -23.6 + i * 1.5, 0.06, -49.4, 0.35, 0.022, '#fff', 0, Math.PI / 2, Math.PI)
  // terrace
  for (let i = 0; i < 6; i++) { const x = -20.6 + (i % 2) * 4.2, z = 45.5 + ((i / 2) | 0) * 4.4; P.put(g, ph, P.cafeTable(i % 2 ? '#c98a4b' : '#e9dfcc'), x, 0.06, z, 0, [0.8, 0.75, 0.8]); for (const a of [0.4, 2.6, 4.5]) { const cx = x + Math.sin(a) * 0.78, cz = z + Math.cos(a) * 0.78; P.put(g, null, P.chair('#6b4a32', 'gloss'), cx, 0.06, cz, a + Math.PI); if (a !== 2.6) spots.cafe.push([cx, cz, a + Math.PI]) } }
  slab('plaza', -23.9, 43, -13.6, 57, 0.055, '#cbb99c')
  // planter strip along the hospital
  for (const z of [-27, -18, 14.5, 23]) { P.put(g, ph, P.planter(1.4, 6, 0.55, 'white'), H.x0 - 2.2, 0.09, z, 0, [1.4, 0.6, 6]); for (let i = 0; i < 5; i++) veg.add('bush', H.x0 - 2.2, z - 2.3 + i * 1.15, 0.5, r() * 6, 0.45) }
  // ---- backdrop
  skyline(far, r); group.add(hills())
  // world limits
  for (const [x, z, w, d] of [[0, -112, 400, 2], [0, 108, 400, 2], [-126, 0, 2, 240], [126, 0, 2, 240]]) ph.box(x, 0, z, w, 30, d, 0, false)
  for (const [x, z, w, d] of [[0, -110, 250, 0.5], [-124.5, -4, 0.5, 212], [124.5, -4, 0.5, 212]]) { g.box('stone', x, 0, z, w, 0.7, d, '#d9ccb4'); g.box('dark', x, 0.7, z, w, 0.06, d * 0.7) ; const n = Math.max(w, d) / 0.35; for (let i = 0; i < n; i++) { const t = -0.5 + (i + 0.5) / n; g.box('dark', x + (w > d ? t * w : 0), 0.76, z + (w > d ? 0 : t * d), 0.03, 1.1, 0.03, undefined, 0, 'td') } g.box('dark', x, 1.8, z, w > d ? w : 0.05, 0.05, w > d ? 0.05 : d) }
  void low
  const main = chunked(g); group.add(main); for (const l of lots) { const pg = l.build(mat, 'parked'); group.add(pg); parked.push({ g: pg, box: new THREE.Box3().setFromObject(pg) }) } const fg = far.build(mat, 'skyline', false); group.add(fg); scene.add(group)
  // painted plan for the map screen
  pg.fillStyle = '#efe2c8'; for (const b of [F, H, LIB, CAF]) pg.fillRect(X(b.x0), X(b.z0), (b.x1 - b.x0) * k, (b.z1 - b.z0) * k)
  const mask = toTex(mc, false); mask.wrapS = mask.wrapT = THREE.ClampToEdgeWrapping; mask.flipY = false; mask.needsUpdate = true
  return { parked, mask, pool, spots, water, map: mapC, group, lampPos, facGlass: G2 }
}
/** Split merged geometry into world tiles so the frustum can reject what is behind the player. */
function chunked(g: Geo) { const out = new THREE.Group(), T = 56, cells = new Map<string, Geo>()
  for (const [m, a] of g.b) { const map = new Map<string, Map<number, number>>(); for (let i = 0; i < a.i.length; i += 3) { const t = [a.i[i], a.i[i + 1], a.i[i + 2]], cx = (a.p[t[0] * 3] + a.p[t[1] * 3] + a.p[t[2] * 3]) / 3, cz = (a.p[t[0] * 3 + 2] + a.p[t[1] * 3 + 2] + a.p[t[2] * 3 + 2]) / 3, key = `${Math.floor(cx / T)},${Math.floor(cz / T)}`; let c = cells.get(key); if (!c) cells.set(key, (c = new Geo())); let b = c.b.get(m); if (!b) c.b.set(m, (b = { p: [], n: [], u: [], c: [], i: [] })); let rm = map.get(key); if (!rm) map.set(key, (rm = new Map())); for (const v of t) { let n = rm.get(v); if (n === undefined) { n = b.p.length / 3; rm.set(v, n); for (let q = 0; q < 3; q++) { b.p.push(a.p[v * 3 + q]); b.n.push(a.n[v * 3 + q]); b.c.push(a.c[v * 3 + q]) } b.u.push(a.u[v * 2], a.u[v * 2 + 1]) } b.i.push(n) } } }
  for (const [k, c] of cells) out.add(c.build(mat, 'tile' + k)); return out }
export function tintBody(g: Geo, c: string) { const b = g.b.get('car')!; const q = new THREE.Color(c); for (let i = 0; i < b.c.length; i += 3) { b.c[i] = q.r; b.c[i + 1] = q.g; b.c[i + 2] = q.b } }

function facultyShell(g: Geo, ph: Physics) {
  const F = FAC, W = F.x1 - F.x0, zc = (F.z0 + F.z1) / 2, D = F.z1 - F.z0, y1 = F.y + F.h, T = F.top
  // upper mass
  g.box('facade', 0, y1 + 0.6, zc + 1.2, W, T - y1 - 0.6, D + 2.4, undefined, 0, 'td')
  const bands = [y1, y1 + 4.4, y1 + 8.8, T]; for (const y of bands) g.box('stone', 0, y, zc + 1.2, W + 0.9, y === T ? 0.9 : 0.6, D + 3.3, '#fff3df')
  g.box('stone', 0, y1 - 0.35, zc + 1.6, W + 0.9, 0.36, D + 4.4, '#efe0c4'); g.box('roof', 0, T + 0.85, zc + 1.2, W - 1, 0.08, D + 1.4)
  for (let x = F.x0 + 0.6; x <= F.x1; x += 1.4) { if (Math.abs(x) < 12.6) continue; g.box('bronze', x, y1 + 0.6, F.z1 + 2.75, 0.07, T - y1 - 0.6, 0.46, undefined, 0, 'td'); g.box('bronze', x, y1 + 0.6, F.z0 - 0.25, 0.07, T - y1 - 0.6, 0.46, undefined, 0, 'td') }
  // colonnade
  for (let x = F.x0 + 2; x <= F.x1; x += 8) { if (Math.abs(x) < 9) continue; g.cyl('stone', x, F.y, F.z1 + 2.9, 0.34, 0.34, F.h - 0.35, '#fff3df', 28); g.cyl('bronze', x, F.y, F.z1 + 2.9, 0.42, 0.40, 0.14, '#fff', 28); ph.box(x, F.y, F.z1 + 2.9, 0.62, F.h, 0.62) }
  // atrium: crystalline entrance volume
  g.box('facade', 0, y1 + 0.2, F.z1 + 2.7, 24.4, T - y1 + 3.0, 4.2, undefined, 0, 'td'); for (const x of [-12.3, 12.3]) g.box('stone', x, F.y, F.z1 + 2.7, 0.7, T + 3.4 - F.y, 4.7, '#fff3df'); g.box('stone', 0, T + 3.2, F.z1 + 2.6, 25.3, 0.7, 5.0, '#fff3df'); for (const x of [-12.3, 12.3]) ph.box(x, F.y, F.z1 + 2.7, 0.7, F.h, 4.7)
  for (let i = -5; i <= 5; i++) g.box('dark', i * 2.0, y1 + 0.2, F.z1 + 4.84, 0.07, T - y1 + 3.0, 0.1); for (let y = y1 + 2.4; y < T + 3; y += 2.2) g.box('dark', 0, y, F.z1 + 4.84, 24, 0.06, 0.1)
  g.box('stone', 0, F.y + 4.0, F.z1 + 6.3, 15, 0.4, 5.2, '#fff3df'); g.box('wood', 0, F.y + 3.985, F.z1 + 6.3, 14.6, 0.02, 4.9); for (const s of [-1, 1]) { g.cyl('bronze', s * 6.6, F.y - 0.4, F.z1 + 8.3, 0.12, 0.12, 4.4); ph.box(s * 6.6, 0, F.z1 + 8.3, 0.3, 4, 0.3) } for (let i = -2; i <= 2; i++) g.box('lamp', i * 2.6, F.y + 3.97, F.z1 + 6.6, 0.16, 0.012, 3.2)
  sign(g, 'FACULTY OF MEDICINE', 0, F.y + 4.2 + 0.62, F.z1 + 8.6, 11, 0.95, 0, { fg: '#ffe9c4', glow: 0.55, size: 150 }); g.box('dark', 0, F.y + 4.42, F.z1 + 8.5, 11.4, 0.06, 0.1); g.box('dark', 0, T + 0.95, F.z1 + 4.82, 10.4, 1.9, 0.12); sign(g, 'MEDVERSE', 0, T + 1.9, F.z1 + 4.93, 9, 1.4, 0, { fg: '#fff1d6', glow: 0.7, size: 320 })
  // shell walls of the ground floor: solid back and sides with window openings, handled as sills and lintels
  const wall = (x: number, z: number, w: number, d: number, y: number, h: number) => { g.box('stone', x, F.y + y, z, w, h, d, '#f4e7cf'); ph.box(x, F.y + y, z, w, h, d) }
  wall(0, F.z0 + 0.15, W, 0.3, 0, 1.0); wall(0, F.z0 + 0.15, W, 0.3, 3.6, 1.4); for (let x = F.x0; x <= F.x1 + 0.1; x += W / 24) wall(x, F.z0 + 0.15, 0.7, 0.3, 1.0, 2.6); g.box('facadeT', 0, F.y + 1.0, F.z0 + 0.10, W, 2.6, 0.06, undefined, 0, 'ftdlr'); ph.box(0, F.y, F.z0 + 0.1, W, F.h, 0.1)
  for (const s of [-1, 1]) { const x = s * (F.x1 - 0.15); wall(x, zc, 0.3, D, 0, 0.9); wall(x, zc, 0.3, D, 3.6, 1.4); for (let z = F.z0; z <= F.z1 + 0.1; z += D / 5) wall(x, z, 0.3, 0.8, 0.9, 2.7); g.box('facadeT', s * (F.x1 - 0.04), F.y + 0.9, zc, 0.06, 2.7, D, undefined, 0, s > 0 ? 'fbtdl' : 'fbtdr'); ph.box(x, F.y, zc, 0.3, F.h, D) }
  // street-side glazing
  const real = new Geo(), fake = new Geo(); for (const s of [-1, 1]) { const x0 = s > 0 ? 12.6 : F.x0, x1 = s > 0 ? F.x1 : -12.6, w = x1 - x0, xc = (x0 + x1) / 2; real.box('glass', xc, F.y + 0.12, F.z1 - 0.1, w, F.h - 0.5, 0.04, undefined, 0, 'td'); fake.box('facadeT', xc, F.y + 0.12, F.z1 - 0.1, w, F.h - 0.5, 0.05, undefined, 0, 'td'); ph.box(xc, F.y, F.z1 - 0.1, w, F.h, 0.12); g.box('dark', xc, F.y, F.z1 - 0.1, w, 0.12, 0.14); for (let x = x0; x <= x1 + 0.01; x += w / 16) g.box('dark', x, F.y, F.z1 - 0.1, 0.06, F.h - 0.36, 0.12); g.box('dark', xc, F.y + 3.0, F.z1 - 0.1, w, 0.06, 0.1) }
  // lobby front with an opening for the sliding doors
  for (const s of [-1, 1]) { real.box('glass', s * 7.1, F.y + 0.05, F.z1 + 0.2, 9.8, F.h - 0.45, 0.04, undefined, 0, 'td'); fake.box('facadeT', s * 7.1, F.y + 0.05, F.z1 + 0.2, 9.8, F.h - 0.45, 0.05, undefined, 0, 'td'); ph.box(s * 7.1, F.y, F.z1 + 0.2, 9.8, F.h, 0.12); for (let i = 0; i <= 5; i++) g.box('dark', s * (2.2 + i * 1.96), F.y, F.z1 + 0.2, 0.07, F.h - 0.36, 0.13); g.box('dark', s * 7.1, F.y, F.z1 + 0.2, 9.8, 0.08, 0.13) }
  real.box('glass', 0, F.y + 2.75, F.z1 + 0.2, 4.4, F.h - 3.15, 0.04, undefined, 0, 'td'); fake.box('facadeT', 0, F.y + 2.75, F.z1 + 0.2, 4.4, F.h - 3.15, 0.05, undefined, 0, 'td'); g.box('dark', 0, F.y + 2.65, F.z1 + 0.2, 4.4, 0.12, 0.16); ph.box(0, F.y + 2.65, F.z1 + 0.2, 4.4, 2, 0.16)
  for (const s of [-1, 1]) { g.box('stone', s * 12.35, F.y, F.z1 + 0.05, 0.6, F.h - 0.35, 0.8, '#f4e7cf'); ph.box(s * 12.35, F.y, F.z1 + 0.05, 0.6, F.h, 0.8) }
  for (const [x, w] of [[-30, 9], [22, 12], [36, 6]]) { g.rbox('metal', x, T + 0.9, zc - 2, w, 2.0, 5, 0.05, '#aab0b4'); for (let i = 0; i < 5; i++) g.box('dark', x, T + 1.2 + i * 0.32, zc + 0.52, w * 0.9, 0.12, 0.03) }
  const grp = new THREE.Group(), a = real.build(mat, 'real'), b = fake.build(mat, 'fake'); grp.add(a, b); return grp
}
function hospitalShell(g: Geo, ph: Physics) {
  const H = HOS, xc = (H.x0 + H.x1) / 2, W = H.x1 - H.x0, D = H.z1 - H.z0, T = H.y + H.h * H.floors
  for (let f = 0; f <= H.floors; f++) { const y = H.y + f * H.h - (f ? 0.25 : 0), h = f === H.floors ? 1.3 : f ? 0.75 : 0.0; if (h) { g.box('white', H.x0 + 0.05, y, 0, 0.35, h, D + 0.6, '#fffaf0', 0, ''); g.box('white', H.x1 - 0.05, y, 0, 0.35, h, D + 0.6, '#fffaf0'); g.box('white', xc, y, H.z0 + 0.05, W + 0.6, h, 0.35, '#fffaf0'); g.box('white', xc, y, H.z1 - 0.05, W + 0.6, h, 0.35, '#fffaf0') } if (f && f < 3) g.box('bronze', H.x0 - 0.45, y + 0.25, 0, 0.7, 0.09, D + 0.4) }
  g.box('roof', xc, T, 0, W, 0.3, D)
  // glazing with mullions; walls block the player, never the sun
  for (let f = 0; f < 3; f++) { const y = H.y + f * H.h + (f ? 0.5 : 0), h = H.h - (f ? 0.75 : 0.25); for (const s of [-1, 1]) { g.box('facadeT', xc, y, s * (H.z1 - 0.1), W, h, 0.06, undefined, 0, s > 0 ? 'btdlr' : 'ftdlr') } g.box('facadeT', H.x1 - 0.1, y, 0, 0.06, h, D, undefined, 0, 'fbtdl')
    if (f) g.box('facadeT', H.x0 + 0.1, y, 0, 0.06, h, D, undefined, 0, 'fbtdr'); else for (const s of [-1, 1]) g.box('facadeT', H.x0 + 0.1, y, s * 26, 0.06, h, 28, undefined, 0, 'fbtdr')
    for (let z = H.z0; z <= H.z1 + 0.1; z += 2.5) { if (f || Math.abs(z) > 11) g.box('white', H.x0 + 0.02, y, z, 0.22, h, z % 10 === 0 ? 0.5 : 0.09, '#fffaf0', 0, 'td'); g.box('white', H.x1 - 0.02, y, z, 0.22, h, z % 10 === 0 ? 0.5 : 0.09, '#fffaf0', 0, 'td') } for (let x = H.x0; x <= H.x1 + 0.1; x += 2.5) for (const s of [-1, 1]) g.box('white', x, y, s * (H.z1 - 0.02), x % 10 === 8 ? 0.5 : 0.09, h, 0.22, '#fffaf0', 0, 'td') }
  for (const s of [-1, 1]) ph.box(xc, H.y, s * (H.z1 - 0.1), W, 13, 0.3); ph.box(H.x1 - 0.1, H.y, 0, 0.3, 13, D); ph.box(H.x0 + 0.1, H.y + H.h, 0, 0.3, 9, D); for (const s of [-1, 1]) ph.box(H.x0 + 0.1, H.y, s * 21.2, 0.3, H.h, 37.6)
  // entrance
  for (const s of [-1, 1]) { g.box('glass', H.x0 + 0.1, H.y + 0.05, s * 7.2, 0.04, H.h - 0.4, 9.6, undefined, 0, 'fbtd'); for (let i = 0; i <= 4; i++) g.box('dark', H.x0 + 0.1, H.y, s * (2.4 + i * 2.4), 0.12, H.h - 0.25, 0.07) } g.box('glass', H.x0 + 0.1, H.y + 2.75, 0, 0.04, H.h - 3.1, 4.8, undefined, 0, 'fbtd'); g.box('dark', H.x0 + 0.1, H.y + 2.65, 0, 0.16, 0.12, 4.8); ph.box(H.x0 + 0.1, H.y + 2.65, 0, 0.2, 2, 4.8)
  // canopy and signage
  g.rbox('white', H.x0 - 5.2, H.y + 3.75, 0, 10.4, 0.42, 26, 0.12, '#fffaf0'); g.box('wood', H.x0 - 5.2, H.y + 3.735, 0, 10, 0.02, 25.4); for (const s of [-1, 1]) for (const x of [-9.6, -2.6]) { g.cyl('white', H.x0 + x, 0.05, s * 10.6, 0.2, 0.2, 3.9, '#fffaf0', 24); ph.box(H.x0 + x, 0, s * 10.6, 0.4, 4, 0.4) } for (let i = -4; i <= 4; i++) g.box('lamp', H.x0 - 5.2, H.y + 3.72, i * 2.8, 5.5, 0.012, 0.14)
  sign(g, 'MEDVERSE TEACHING HOSPITAL', H.x0 - 10.42, H.y + 3.98, 0, 17, 0.62, -Math.PI / 2, { fg: '#1c5b66', size: 100 })
  g.box('neon', H.x0 - 0.35, T - 2.6, -29, 0.12, 2.6, 0.8, '#d2402e'); g.box('neon', H.x0 - 0.35, T - 1.7, -29, 0.12, 0.8, 2.6, '#d2402e'); sign(g, 'EMERGENCY', H.x0 - 0.42, H.y + 3.6, 26, 7, 0.95, -Math.PI / 2, { bg: '#c7301f', fg: '#fff', glow: 0.7, size: 150 })
  P.put(g, ph, P.car('ambulance'), H.x0 - 6.4, 0.10, 24, Math.PI, [2.1, 2.6, 5.6], true)
  for (let i = 0; i < 4; i++) g.rbox('metal', H.x0 + 14 + i * 4.4, T + 0.3, -20 + (i % 2) * 5, 3, 1.6, 3.4, 0.06, '#b4babd'); g.cyl('concrete', H.x1 - 12, T + 0.3, 20, 9, 9, 0.35, '#8f949a', 40); g.tor('neon', H.x1 - 12, T + 0.67, 20, 7, 0.1, '#d9a441', Math.PI / 2, 0, 6.2832, 48); for (const x of [-1.6, 1.6]) g.box('neon', H.x1 - 12 + x, T + 0.66, 20, 0.6, 0.02, 5, '#f2ead8'); g.box('neon', H.x1 - 12, T + 0.66, 20, 2.6, 0.02, 0.6, '#f2ead8')
}
function libraryShell(g: Geo, ph: Physics) {
  const L = LIB, xc = (L.x0 + L.x1) / 2, W = L.x1 - L.x0, D = L.z1 - L.z0; g.box('stone', xc, -0.1, 0, W + 9, L.y + 0.1, D + 2, '#efe4cf', 0, 'd'); ph.box(xc, 0, 0, W + 9, L.y, D + 2, 0, false); for (let i = 0; i < 2; i++) { g.box('stone', L.x1 + 4.5 + 0.2 + (1 - i) * 0.2, -0.1, 0, 0.42 * (2 - i), 0.15 * (i + 1) + 0.1, 16, '#efe4cf', 0, 'd'); ph.box(L.x1 + 4.5 + 0.21 * (2 - i), 0, 0, 0.42 * (2 - i), 0.15 * (i + 1), 16, 0, false) }
  for (const s of [-1, 1]) { g.box('wood', xc, L.y, s * (L.z1 - 0.15), W, 1.0, 0.3); g.box('facadeT', xc, L.y + 1, s * (L.z1 - 0.1), W, L.h - 1, 0.08, undefined, 0, s > 0 ? 'btdlr' : 'ftdlr'); ph.box(xc, L.y, s * (L.z1 - 0.15), W, L.h, 0.3); for (let x = L.x0; x <= L.x1 + 0.1; x += 1.5) g.box('wood', x, L.y + 1, s * (L.z1 - 0.02), 0.12, L.h - 1, 0.5, undefined, 0, 'td') }
  g.box('stone', L.x0 + 0.15, L.y, 0, 0.3, L.h, D, '#f4e7cf'); ph.box(L.x0 + 0.15, L.y, 0, 0.3, L.h, D)
  for (const s of [-1, 1]) { g.box('glass', L.x1 - 0.1, L.y + 0.1, s * 10.2, 0.04, L.h - 0.1, 15.6, undefined, 0, 'fbtd'); ph.box(L.x1 - 0.1, L.y, s * 10.2, 0.15, L.h, 15.6); for (let i = 0; i <= 8; i++) g.box('wood', L.x1 - 0.05, L.y, s * (2.4 + i * 1.95), 0.3, L.h, 0.14, undefined, 0, 'td') } g.box('glass', L.x1 - 0.1, L.y + 2.8, 0, 0.04, L.h - 2.8, 4.8, undefined, 0, 'fbtd'); g.box('dark', L.x1 - 0.1, L.y + 2.68, 0, 0.18, 0.12, 4.8); ph.box(L.x1 - 0.1, L.y + 2.68, 0, 0.2, 5, 4.8)
  g.box('stone', xc + 2.2, L.y + L.h, 0, W + 6.4, 0.55, D + 3, '#fff3df'); g.box('wood', xc + 2.2, L.y + L.h - 0.02, 0, W + 6, 0.02, D + 2.6); for (const z of [-15, -7.5, 7.5, 15]) { g.box('wood', L.x1 + 3.4, L.y, z, 0.32, L.h, 0.32); ph.box(L.x1 + 3.4, L.y, z, 0.32, 5, 0.32) } sign(g, 'PERPUSTAKAAN  ·  MEDICAL LIBRARY', L.x1 + 5.05, L.y + L.h + 0.28, 0, 13, 0.46, Math.PI / 2, { fg: '#6a4322', size: 90 })
}
function cafeShell(g: Geo, ph: Physics) {
  const C = CAF, xc = (C.x0 + C.x1) / 2, zc = (C.z0 + C.z1) / 2, W = C.x1 - C.x0, D = C.z1 - C.z0; g.box('stone', xc, -0.1, zc, W + 1, C.y + 0.1, D + 1, '#efe4cf', 0, 'd'); ph.box(xc, 0, zc, W + 1, C.y, D + 1, 0, false)
  g.box('wood', xc, C.y, C.z1 - 0.15, W, C.h, 0.3); ph.box(xc, C.y, C.z1 - 0.15, W, C.h, 0.3); g.box('wood', C.x0 + 0.15, C.y, zc, 0.3, C.h, D); ph.box(C.x0 + 0.15, C.y, zc, 0.3, C.h, D); g.box('glass', xc, C.y + 0.1, C.z0 + 0.1, W, C.h - 0.1, 0.04, undefined, 0, 'td'); ph.box(xc, C.y, C.z0 + 0.1, W, C.h, 0.15); for (let i = 0; i <= 10; i++) g.box('dark', C.x0 + (i * W) / 10, C.y, C.z0 + 0.1, 0.07, C.h, 0.12)
  for (const s of [-1, 1]) { const z = zc + s * 5, l = D / 2 - 2; g.box('glass', C.x1 - 0.1, C.y + 0.1, z, 0.04, C.h - 0.1, l, undefined, 0, 'fbtd'); ph.box(C.x1 - 0.1, C.y, z, 0.15, C.h, l); for (let i = 0; i <= 3; i++) g.box('dark', C.x1 - 0.1, C.y, z - l / 2 + (i * l) / 3, 0.12, C.h, 0.07) } g.box('glass', C.x1 - 0.1, C.y + 2.8, zc, 0.04, C.h - 2.8, 4, undefined, 0, 'fbtd'); g.box('dark', C.x1 - 0.1, C.y + 2.7, zc, 0.16, 0.1, 4); ph.box(C.x1 - 0.1, C.y + 2.7, zc, 0.2, 2, 4)
  g.box('white', xc + 2, C.y + C.h, zc - 0.5, W + 6, 0.5, D + 3, '#fff6e6'); g.box('wood', xc + 2, C.y + C.h - 0.02, zc - 0.5, W + 5.6, 0.02, D + 2.6); for (const z of [C.z0 - 1, C.z1]) { g.cyl('dark', C.x1 + 4.6, 0, z, 0.08, 0.08, C.h + 0.1); ph.box(C.x1 + 4.6, 0, z, 0.2, 4, 0.2) } sign(g, 'KANTIN SENJA  ·  CAFETERIA', C.x1 + 5.02, C.y + C.h + 0.26, zc - 0.5, 8, 0.42, Math.PI / 2, { fg: '#8a4a1e', size: 90 })
}
function court(g: Geo, ph: Physics, x: number, z: number) {
  g.box('paint', x, -0.2, z, 25, 0.245, 28, '#8a4b30', 0, 'd'); g.box('paint', x, 0.03, z, 15, 0.024, 26, '#b56a3e', 0, 'd'); const ln = (a: number, b: number, w: number, d: number) => g.box('paint', x + a, 0.05, z + b, w, 0.008, d, '#efe8d8', 0, 'd'); ln(-7.5, 0, 0.06, 26); ln(7.5, 0, 0.06, 26); ln(0, 13, 15, 0.06); ln(0, -13, 15, 0.06); ln(0, 0, 15, 0.06); for (const s of [-1, 1]) { ln(-2.4, s * 10.1, 0.06, 5.8); ln(2.4, s * 10.1, 0.06, 5.8); ln(0, s * 7.2, 4.9, 0.06) } g.tor('paint', x, 0.054, z, 1.8, 0.03, '#efe8d8', Math.PI / 2, 0, 6.2832, 40)
  for (const s of [-1, 1]) { const Z = z + s * 13.6; g.cyl('dark', x, 0, Z, 0.11, 0.09, 3.2); g.bar('dark', [x, 3.15, Z], [x, 3.3, Z - s * 1.3], 0.06); g.rbox('glass', x, 2.85, Z - s * 1.35, 1.8, 1.05, 0.03, 0.01); g.rbox('paint', x, 2.83, Z - s * 1.36, 1.84, 0.05, 0.05, 0.01, '#fff'); g.rbox('paint', x, 3.88, Z - s * 1.36, 1.84, 0.05, 0.05, 0.01, '#fff'); for (const q of [-0.9, 0.9]) g.rbox('paint', x + q, 2.85, Z - s * 1.36, 0.05, 1.05, 0.05, 0.01, '#fff'); g.tor('paint', x, 3.05, Z - s * 1.66, 0.23, 0.012, '#e0572a', Math.PI / 2); ph.box(x, 0, Z, 0.3, 3, 0.3) }
  g.sph('rubber', x + 2.2, 0.17, z + 3.1, 0.12, '#ff9a52'); for (const s of [-1, 1]) { P.put(g, ph, P.bench(false), x + s * 10, 0.045, z - 4, Math.PI / 2, [1.9, 0.5, 0.5]); P.put(g, ph, P.bench(false), x + s * 10, 0.045, z + 4, Math.PI / 2, [1.9, 0.5, 0.5]) }
}
function gate(g: Geo, ph: Physics) {
  for (const s of [-1, 1]) { g.box('stone', s * 9, 0, 92.4, 2.2, 5.2, 2.2, '#f4e7cf'); g.box('bronze', s * 9, 5.2, 92.4, 2.5, 0.16, 2.5); ph.box(s * 9, 0, 92.4, 2.2, 6, 2.2); g.box('stone', s * 28, 0, 92.6, 36, 1.0, 0.5, '#e6d8be'); ph.box(s * 28, 0, 92.6, 36, 3, 0.5); g.box('dark', s * 28, 2.1, 92.6, 36, 0.06, 0.06); for (let i = 0; i < 90; i++) g.box('dark', s * (10.2 + i * 0.4), 1.0, 92.6, 0.03, 1.2, 0.03, undefined, 0, 'td'); P.put(g, ph, P.bollard(), s * 3, 0.06, 92.4, 0, [0.2, 0.9, 0.2]); P.put(g, ph, P.bollard(), s * 5.4, 0.06, 92.4, 0, [0.2, 0.9, 0.2]) }
  g.box('stone', 0, 5.4, 92.4, 20.6, 1.5, 1.5, '#f4e7cf'); g.box('bronze', 0, 5.32, 92.4, 20.9, 0.1, 1.7); for (const s of [0, 1]) sign(g, 'MEDVERSE UNIVERSITY', 0, 6.15, 92.4 + (s ? -0.77 : 0.77), 13, 1.0, s ? Math.PI : 0, { fg: '#8a5a2a', glow: 0.12, size: 180 }); P.put(g, ph, P.bollard(), 0, 0.06, 92.4, 0, [0.2, 0.9, 0.2])
}
/** "Lentera Nadi": a bronze double helix that turns into a pulse line. */
function sculpture(g: Geo, ph: Physics, x: number, z: number) {
  g.cyl('stone', x, 0.05, z, 3.2, 3.0, 0.45, '#efe4cf', 48); g.cyl('dark', x, 0.5, z, 1.5, 1.4, 0.3, '#fff', 40); ph.box(x, 0, z, 5.4, 0.5, 5.4, 0, false); ph.box(x, 0, z, 2.6, 6, 2.6, 0, false)
  for (const o of [0, Math.PI]) { const p: [number, number, number][] = []; for (let i = 0; i <= 46; i++) { const t = i / 46, a = t * 9.4 + o, R = 1.0 * Math.sin(t * Math.PI) ** 0.6 + 0.12; p.push([x + Math.cos(a) * R, 0.8 + t * 6.6, z + Math.sin(a) * R]) } g.tube('bronze', p, 0.085, '#fff0d8', 180, 12) } for (let i = 3; i < 44; i += 2) { const t = i / 46, a = t * 9.4, R = 1.0 * Math.sin(t * Math.PI) ** 0.6 + 0.12; g.bar('metal', [x + Math.cos(a) * R, 0.8 + t * 6.6, z + Math.sin(a) * R], [x - Math.cos(a) * R, 0.8 + t * 6.6, z - Math.sin(a) * R], 0.022, '#ffe6c0', 8) } g.sph('lamp', x, 7.55, z, 0.2)
  for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; g.cyl('lamp', x + Math.cos(a) * 2.6, 0.5, z + Math.sin(a) * 2.6, 0.06, 0.06, 0.015, '#fff', 12) }
}
function skyline(g: Geo, r: () => number) {
  for (let i = 0; i < 46; i++) { const a = (i / 46) * 6.283 + r() * 0.1, d = 260 + r() * 130, h = 18 + r() ** 2.4 * 120, w = 14 + r() * 20, x = Math.cos(a) * d, z = Math.sin(a) * d; g.box('facade', x, 0, z, w, h, w * (0.7 + r() * 0.5), undefined, r() * 1.5, 'td'); g.box('concrete', x, h, z, w * 1.02, 1.4, w, '#cfc2b0', 0, 'd'); if (r() < 0.4) g.box('concrete', x, h + 1.4, z, w * 0.45, 5, w * 0.4, '#cfc2b0', 0, 'd') }
}
function hills() {
  const n = 128, N = tileNoise(n, 4, 5, 77), g = new THREE.RingGeometry(330, 1150, 128, 14).rotateX(-Math.PI / 2), p = g.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), d = Math.hypot(x, z), u = ((x / 1300 + 1) * 64) & 127, v = ((z / 1300 + 1) * 64) & 127, h = N[v * n + u], ang = Math.atan2(z, x), west = 0.45 + 0.55 * (0.5 - 0.5 * Math.cos(ang)); p.setY(i, Math.max(0, d - 340) * 0.26 * Math.pow(h, 1.5) * 2.0 * (1.25 - west * 0.55) - 1); c.set([0.17 + h * 0.08, 0.23 + h * 0.05, 0.11], i * 3) } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals(); const F = tileNoise(256, 32, 3, 5), nm = normalFrom(F, 256, 6); nm.repeat.set(22, 22); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, normalMap: nm, normalScale: new THREE.Vector2(0.4, 0.4) })); m.name = 'hills'; return m
}
/** Still water: sky reflection from the environment plus an optional planar reflection texture. */
export const WATER = { tMir: { value: null as THREE.Texture | null }, mirM: { value: new THREE.Matrix4() }, mirK: { value: 0 } }
function waterMat() {
  const n = 256, nm = normalFrom(tileNoise(n, 6, 4, 9), n, 3.0); const m = new THREE.MeshStandardMaterial({ color: 0x0e2027, roughness: 0.05, metalness: 0, normalMap: nm }); m.envMapIntensity = 1.35
  m.onBeforeCompile = (sh) => { bindAtm(sh); Object.assign(sh.uniforms, WATER)
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform mat4 mirM; varying vec4 vMir; varying vec2 vWx;').replace('#include <project_vertex>', '#include <project_vertex>\nvec4 wq = modelMatrix * vec4( transformed, 1.0 ); vMir = mirM * wq; vWx = wq.xz;')
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uTime; uniform sampler2D tMir; uniform float mirK; varying vec4 vMir; varying vec2 vWx;')
      .replace('#include <normal_fragment_maps>', 'vec2 wn = ( texture2D( normalMap, vWx * .22 + uTime * vec2( .012, .017 ) ).xy + texture2D( normalMap, vWx * .47 - uTime * vec2( .019, .011 ) ).xy - 1.0 ) * .10; normal = normalize( ( viewMatrix * vec4( wn.x, 1.0, wn.y, 0. ) ).xyz );')
      .replace('#include <opaque_fragment>', '{ float nv = saturate( dot( normal, geometryViewDir ) ); float fr = .06 + .94 * pow( 1. - nv, 4.0 ); vec2 mu = vMir.xy / vMir.w * .5 + .5 + wn * .55; vec3 mr = texture2D( tMir, mu ).rgb; outgoingLight = mix( outgoingLight, mix( vec3( .012, .03, .034 ), mr, fr ), mirK ); }\n#include <opaque_fragment>') }
  m.customProgramCacheKey = () => 'water'; return m
}
