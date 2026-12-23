import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

const col = new THREE.Color(), m4 = new THREE.Matrix4(), v = new THREE.Vector3(), n3 = new THREE.Matrix3(), q = new THREE.Quaternion(), E = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1)
interface Buf { p: number[]; n: number[]; u: number[]; c: number[]; i: number[] }
export type Tint = THREE.ColorRepresentation | undefined
const cache = new Map<string, THREE.BufferGeometry>()
const G = (k: string, f: () => THREE.BufferGeometry) => { let g = cache.get(k); if (!g) cache.set(k, (g = f())); return g }

/** Geometry accumulator: everything sharing a material in one region becomes a single draw call. */
/** Curve resolution, set once from the quality tier before the world is built. */
export const DETAIL = { k: 1 }
const sg = (n: number, min: number) => (n <= min ? n : Math.max(min, Math.round(n * DETAIL.k)))
export class Geo {
  b = new Map<string, Buf>()
  private get(m: string) { let x = this.b.get(m); if (!x) this.b.set(m, (x = { p: [], n: [], u: [], c: [], i: [] })); return x }
  geom(mat: string, g: THREE.BufferGeometry, mx: THREE.Matrix4, tint?: Tint, uvS = 1) {
    const b = this.get(mat), o = b.p.length / 3, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, C = g.attributes.color; n3.getNormalMatrix(mx); col.set(tint ?? 0xffffff)
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(mx); b.p.push(v.x, v.y, v.z); v.fromBufferAttribute(N, i).applyMatrix3(n3).normalize(); b.n.push(v.x, v.y, v.z); U ? b.u.push(U.getX(i) * uvS, U.getY(i) * uvS) : b.u.push(0, 0); if (C) b.c.push(C.getX(i), C.getY(i), C.getZ(i)); else b.c.push(col.r, col.g, col.b) }
    if (g.index) for (let i = 0; i < g.index.count; i++) b.i.push(g.index.getX(i) + o); else for (let i = 0; i < P.count; i++) b.i.push(i + o); return this
  }
  private at(x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) { return m4.compose(v.set(x, y, z), q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), one) }
  /** Axis box, centre x/z and bottom y; UVs in metres so textures keep their real scale. */
  box(mat: string, x: number, y: number, z: number, w: number, h: number, d: number, t?: Tint, ry = 0, skip = '') {
    const b = this.get(mat), X = w / 2, Z = d / 2; col.set(t ?? 0xffffff); const c = Math.cos(ry), s = Math.sin(ry)
    const face = (nx: number, ny: number, nz: number, P: number[][], uv: number[][]) => { const o = b.p.length / 3; for (let k = 0; k < 4; k++) { const [a, e, f] = P[k]; b.p.push(x + a * c + f * s, y + e, z - a * s + f * c); b.n.push(nx * c + nz * s, ny, -nx * s + nz * c); b.u.push(uv[k][0], uv[k][1]); b.c.push(col.r, col.g, col.b) } b.i.push(o, o + 1, o + 2, o, o + 2, o + 3) }
    const ox = ry ? 0 : x, oz = ry ? 0 : z
    if (!skip.includes('f')) face(0, 0, 1, [[-X, 0, Z], [X, 0, Z], [X, h, Z], [-X, h, Z]], [[ox - X, y], [ox + X, y], [ox + X, y + h], [ox - X, y + h]])
    if (!skip.includes('b')) face(0, 0, -1, [[X, 0, -Z], [-X, 0, -Z], [-X, h, -Z], [X, h, -Z]], [[-ox - X, y], [-ox + X, y], [-ox + X, y + h], [-ox - X, y + h]])
    if (!skip.includes('r')) face(1, 0, 0, [[X, 0, Z], [X, 0, -Z], [X, h, -Z], [X, h, Z]], [[-oz - Z, y], [-oz + Z, y], [-oz + Z, y + h], [-oz - Z, y + h]])
    if (!skip.includes('l')) face(-1, 0, 0, [[-X, 0, -Z], [-X, 0, Z], [-X, h, Z], [-X, h, -Z]], [[oz - Z, y], [oz + Z, y], [oz + Z, y + h], [oz - Z, y + h]])
    if (!skip.includes('t')) face(0, 1, 0, [[-X, h, Z], [X, h, Z], [X, h, -Z], [-X, h, -Z]], [[ox - X, -oz - Z], [ox + X, -oz - Z], [ox + X, -oz + Z], [ox - X, -oz + Z]])
    if (!skip.includes('d')) face(0, -1, 0, [[-X, 0, -Z], [X, 0, -Z], [X, 0, Z], [-X, 0, Z]], [[ox - X, oz - Z], [ox + X, oz - Z], [ox + X, oz + Z], [ox - X, oz + Z]])
    return this
  }
  rbox(mat: string, x: number, y: number, z: number, w: number, h: number, d: number, r = 0.02, t?: Tint, ry = 0, rx = 0, rz = 0) { r = Math.min(r, w / 2.02, h / 2.02, d / 2.02); return this.geom(mat, G(`r${w},${h},${d},${r}`, () => new RoundedBoxGeometry(w, h, d, r < 0.013 || DETAIL.k < 0.7 ? 1 : 2, r)), this.at(x, y + h / 2, z, rx, ry, rz), t) }
  cyl(mat: string, x: number, y: number, z: number, r1: number, r2: number, h: number, t?: Tint, seg = 20, rx = 0, rz = 0, ry = 0) { seg = sg(seg, 5); const g = G(`c${r1},${r2},${h},${seg}`, () => new THREE.CylinderGeometry(r2, r1, h, seg)); return this.geom(mat, g, rx || rz || ry ? this.at(x, y, z, rx, ry, rz) : this.at(x, y + h / 2, z), t) }
  sph(mat: string, x: number, y: number, z: number, r: number, t?: Tint, sy = 1, seg = 20, th = Math.PI) { seg = sg(seg, 8); const g = G(`s${r},${seg},${th}`, () => new THREE.SphereGeometry(r, seg, Math.max(8, seg * 0.7 | 0), 0, Math.PI * 2, 0, th)); return this.geom(mat, g, m4.compose(v.set(x, y, z), q.identity(), new THREE.Vector3(1, sy, 1)), t) }
  tor(mat: string, x: number, y: number, z: number, R: number, r: number, t?: Tint, rx = 0, ry = 0, arc = Math.PI * 2, seg = 32) { seg = sg(seg, 12); const rs = r < 0.025 ? 5 : r < 0.05 ? 7 : 10; return this.geom(mat, G(`t${R},${r},${arc},${seg}`, () => new THREE.TorusGeometry(R, r, rs, seg, arc)), this.at(x, y, z, rx, ry), t) }
  lathe(mat: string, x: number, y: number, z: number, pts: [number, number][], t?: Tint, seg = 28) { return this.geom(mat, G('l' + pts.join('|') + seg, () => new THREE.LatheGeometry(pts.map((a) => new THREE.Vector2(...a)), seg)), this.at(x, y, z), t) }
  tube(mat: string, pts: [number, number, number][], r: number, t?: Tint, seg = 0, rs = 8) { const cv = new THREE.CatmullRomCurve3(pts.map((a) => new THREE.Vector3(...a)), false, 'catmullrom', 0.35); return this.geom(mat, new THREE.TubeGeometry(cv, seg || pts.length * 5, r, rs), m4.identity(), t) }
  bar(mat: string, a: [number, number, number], b: [number, number, number], r: number, t?: Tint, seg = 8) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), L = d.length(); return this.geom(mat, new THREE.CylinderGeometry(r, r, L, seg), new THREE.Matrix4().compose(A.add(B).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), one), t) }
  /** Single quad facing +z before rotation, UV 0..1 */
  quad(mat: string, x: number, y: number, z: number, w: number, h: number, ry = 0, rx = 0, t?: Tint) { return this.geom(mat, G(`q${w},${h}`, () => new THREE.PlaneGeometry(w, h)), this.at(x, y, z, rx, ry), t) }
  stamp(o: Geo, x: number, y: number, z: number, ry = 0, s = 1) {
    const c = Math.cos(ry) , k = Math.sin(ry)
    for (const [m, a] of o.b) { const b = this.get(m), n = b.p.length / 3; for (let i = 0; i < a.p.length; i += 3) { const X = a.p[i] * s, Y = a.p[i + 1] * s, Z = a.p[i + 2] * s; b.p.push(x + X * c + Z * k, y + Y, z - X * k + Z * c); const p = a.n[i], r = a.n[i + 2]; b.n.push(p * c + r * k, a.n[i + 1], -p * k + r * c) } for (const u of a.u) b.u.push(u); for (const u of a.c) b.c.push(u); for (const i of a.i) b.i.push(i + n) }
    return this
  }
  build(mats: (n: string) => THREE.Material, name = '', shadow = true) {
    const g = new THREE.Group(); g.name = name
    for (const [k, a] of this.b) { const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(a.p, 3)); const N = new Int8Array(a.n.length); for (let i = 0; i < N.length; i++) N[i] = Math.round(a.n[i] * 127); bg.setAttribute('normal', new THREE.BufferAttribute(N, 3, true)); bg.setAttribute('uv', new THREE.Float32BufferAttribute(a.u, 2)); const C = new Uint8Array(a.c.length); for (let i = 0; i < C.length; i++) C[i] = Math.min(255, Math.round(a.c[i] * 255)); bg.setAttribute('color', new THREE.BufferAttribute(C, 3, true)); bg.setIndex(a.p.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(a.i, 1) : new THREE.Uint16BufferAttribute(a.i, 1)); bg.computeBoundingSphere()
      const mt = mats(k), me = new THREE.Mesh(bg, mt); me.name = k; me.castShadow = shadow && !mt.userData.noShadow; me.receiveShadow = !mt.userData.noReceive; me.matrixAutoUpdate = false; g.add(me) }
    this.b.clear(); return g
  }
}

export interface Box { x0: number; x1: number; y0: number; y1: number; z0: number; z1: number; cam?: boolean; on?: () => boolean }
/** Static AABB world in a hashed grid; capsule push-out, ground probe and camera sweep. */
export class Physics {
  private cell = 4; private grid = new Map<number, Box[]>(); boxes: Box[] = []
  /** Colliders that move every frame (vehicles, people). */
  dyn: Box[] = []
  private key(i: number, j: number) { return (i + 2048) * 4096 + (j + 2048) }
  add(b: Box) { this.boxes.push(b); const c = this.cell; for (let i = Math.floor(b.x0 / c); i <= Math.floor(b.x1 / c); i++) for (let j = Math.floor(b.z0 / c); j <= Math.floor(b.z1 / c); j++) { const k = this.key(i, j); let l = this.grid.get(k); if (!l) this.grid.set(k, (l = [])); l.push(b) } return b }
  box(x: number, y: number, z: number, w: number, h: number, d: number, ry = 0, cam = true) { if (ry) { const c = Math.abs(Math.cos(ry)), s = Math.abs(Math.sin(ry)), W = w * c + d * s, D = w * s + d * c; w = W; d = D } return this.add({ x0: x - w / 2, x1: x + w / 2, y0: y, y1: y + h, z0: z - d / 2, z1: z + d / 2, cam }) }
  near(x: number, z: number) { return this.grid.get(this.key(Math.floor(x / this.cell), Math.floor(z / this.cell))) }
  ground(x: number, z: number, y: number, r = 0.06, step = 0.42) { let g = 0; const l = this.near(x, z); if (l) for (const b of l) if (x > b.x0 - r && x < b.x1 + r && z > b.z0 - r && z < b.z1 + r && b.y1 <= y + step && b.y1 > g && (!b.on || b.on())) g = b.y1; return g }
  /** Push a vertical capsule out of the walls. Returns true if anything was touched. */
  resolve(p: THREE.Vector3, r: number, h: number, step = 0.36) {
    let hit = false
    for (let it = 0; it < 3; it++) { let any = false; const c = this.cell, i0 = Math.floor((p.x - r) / c), i1 = Math.floor((p.x + r) / c), j0 = Math.floor((p.z - r) / c), j1 = Math.floor((p.z + r) / c)
      for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const l = this.grid.get(this.key(i, j)); if (!l) continue
        for (const b of l) { if (b.y1 <= p.y + step || b.y0 >= p.y + h) continue; if (b.on && !b.on()) continue; const cx = Math.max(b.x0, Math.min(p.x, b.x1)), cz = Math.max(b.z0, Math.min(p.z, b.z1)); let dx = p.x - cx, dz = p.z - cz, d2 = dx * dx + dz * dz; if (d2 >= r * r) continue
          if (d2 > 1e-9) { const d = Math.sqrt(d2), k = (r - d) / d; p.x += dx * k; p.z += dz * k } else { const a = p.x - b.x0, e = b.x1 - p.x, f = p.z - b.z0, g = b.z1 - p.z, m = Math.min(a, e, f, g); if (m === a) p.x = b.x0 - r; else if (m === e) p.x = b.x1 + r; else if (m === f) p.z = b.z0 - r; else p.z = b.z1 + r } any = hit = true } }
      for (const b of this.dyn) { if (b.y1 <= p.y + step || b.y0 >= p.y + h || (b.on && !b.on())) continue; const cx = Math.max(b.x0, Math.min(p.x, b.x1)), cz = Math.max(b.z0, Math.min(p.z, b.z1)), dx = p.x - cx, dz = p.z - cz, d2 = dx * dx + dz * dz; if (d2 >= r * r) continue; if (d2 > 1e-9) { const d = Math.sqrt(d2), k = (r - d) / d; p.x += dx * k; p.z += dz * k } else { const a = p.x - b.x0, e = b.x1 - p.x, f = p.z - b.z0, g = b.z1 - p.z, m = Math.min(a, e, f, g); if (m === a) p.x = b.x0 - r; else if (m === e) p.x = b.x1 + r; else if (m === f) p.z = b.z0 - r; else p.z = b.z1 + r } any = hit = true }
      if (!any) break }
    return hit
  }
  /** Distance along a segment until something blocks the camera. */
  sweep(a: THREE.Vector3, d: THREE.Vector3, len: number, pad = 0.18) {
    let best = len; const seen = new Set<Box>(), n = Math.ceil(len / 1.5)
    for (let s = 0; s <= n; s++) { const l = this.near(a.x + (d.x * len * s) / n, a.z + (d.z * len * s) / n); if (!l) continue
      for (const b of l) { if (b.cam === false || seen.has(b)) continue; seen.add(b); if (b.on && !b.on()) continue; let t0 = 0, t1 = best; const ax = [a.x, a.y, a.z], dx = [d.x, d.y, d.z], lo = [b.x0 - pad, b.y0 - pad, b.z0 - pad], hi = [b.x1 + pad, b.y1 + pad, b.z1 + pad]; let ok = true
        for (let k = 0; k < 3; k++) { if (Math.abs(dx[k]) < 1e-6) { if (ax[k] < lo[k] || ax[k] > hi[k]) { ok = false; break } } else { let u = (lo[k] - ax[k]) / dx[k], w = (hi[k] - ax[k]) / dx[k]; if (u > w) [u, w] = [w, u]; t0 = Math.max(t0, u); t1 = Math.min(t1, w); if (t0 > t1) { ok = false; break } } }
        if (ok && t0 < best && t0 > 0) best = t0 } }
    return best
  }
}
