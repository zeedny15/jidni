/** Geometri mikroskopis prosedural: medan jarak (SDF) → jaring permukaan (naive surface nets). */
import * as THREE from "three";
import { ConvexHull } from "three/examples/jsm/math/ConvexHull.js";

export type V3 = [number, number, number];
export interface Mesh { pos: Float32Array; nor: Float32Array; idx: Uint32Array; a: Float32Array; b: Float32Array }
export interface FieldResult { mesh: Mesh; paths: Float32Array[]; cells: { p: V3; n: V3; k: "t2" | "t1" | "mac" }[]; tubes: { pts: V3[]; r: number; kind: "a" | "v" }[] }

export function rng(seed: number) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

interface Grid { nx: number; ny: number; nz: number; o: V3; h: number }
const gridOf = (min: V3, max: V3, h: number): Grid => ({ nx: Math.ceil((max[0] - min[0]) / h) + 1, ny: Math.ceil((max[1] - min[1]) / h) + 1, nz: Math.ceil((max[2] - min[2]) / h) + 1, o: min, h });

/** Kunjungi voxel dalam kotak di sekitar sebuah primitif. */
function splat(g: Grid, lo: V3, hi: V3, f: (i: number, x: number, y: number, z: number) => void) {
  const { nx, ny, nz, o, h } = g;
  const x0 = Math.max(0, Math.floor((lo[0] - o[0]) / h)), x1 = Math.min(nx - 1, Math.ceil((hi[0] - o[0]) / h));
  const y0 = Math.max(0, Math.floor((lo[1] - o[1]) / h)), y1 = Math.min(ny - 1, Math.ceil((hi[1] - o[1]) / h));
  const z0 = Math.max(0, Math.floor((lo[2] - o[2]) / h)), z1 = Math.min(nz - 1, Math.ceil((hi[2] - o[2]) / h));
  for (let k = z0; k <= z1; k++) for (let j = y0; j <= y1; j++) { let i = x0 + nx * (j + ny * k); for (let a = x0; a <= x1; a++, i++) f(i, o[0] + a * h, o[1] + j * h, o[2] + k * h); }
}
export function segDist(x: number, y: number, z: number, a: V3, b: V3) {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2];
  const t = Math.min(1, Math.max(0, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz || 1)));
  return Math.hypot(px - t * bx, py - t * by, pz - t * bz);
}

export function surfaceNets(f: Float32Array, g: Grid): Omit<Mesh, "a" | "b"> {
  const { nx, ny, nz, o, h } = g, id = new Int32Array(nx * ny * nz).fill(-1);
  const pos: number[] = [], nor: number[] = [], idx: number[] = [];
  const at = (x: number, y: number, z: number) => x + nx * (y + ny * z);
  const C = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]];
  const E = [[0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [2, 6], [3, 7], [4, 5], [4, 6], [5, 7], [6, 7]];
  const v = new Float32Array(8);
  for (let z = 0; z < nz - 1; z++) for (let y = 0; y < ny - 1; y++) for (let x = 0; x < nx - 1; x++) {
    let m = 0;
    for (let c = 0; c < 8; c++) { v[c] = f[at(x + C[c][0], y + C[c][1], z + C[c][2])]; if (v[c] < 0) m |= 1 << c; }
    if (m === 0 || m === 255) continue;
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (const [a, b] of E) {
      if ((v[a] < 0) === (v[b] < 0)) continue;
      const t = v[a] / (v[a] - v[b]);
      sx += C[a][0] + t * (C[b][0] - C[a][0]); sy += C[a][1] + t * (C[b][1] - C[a][1]); sz += C[a][2] + t * (C[b][2] - C[a][2]); n++;
    }
    id[at(x, y, z)] = pos.length / 3;
    pos.push(o[0] + (x + sx / n) * h, o[1] + (y + sy / n) * h, o[2] + (z + sz / n) * h);
    const gx = v[1] + v[3] + v[5] + v[7] - v[0] - v[2] - v[4] - v[6], gy = v[2] + v[3] + v[6] + v[7] - v[0] - v[1] - v[4] - v[5], gz = v[4] + v[5] + v[6] + v[7] - v[0] - v[1] - v[2] - v[3], L = Math.hypot(gx, gy, gz) || 1;
    nor.push(gx / L, gy / L, gz / L);
  }
  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (flip) idx.push(a, c, b, a, d, c); else idx.push(a, b, c, a, c, d); };
  for (let z = 1; z < nz - 1; z++) for (let y = 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) {
    const s = f[at(x, y, z)] < 0;
    if (s !== f[at(x + 1, y, z)] < 0) quad(id[at(x, y - 1, z - 1)], id[at(x, y, z - 1)], id[at(x, y, z)], id[at(x, y - 1, z)], !s);
    if (s !== f[at(x, y + 1, z)] < 0) quad(id[at(x - 1, y, z - 1)], id[at(x - 1, y, z)], id[at(x, y, z)], id[at(x, y, z - 1)], !s);
    if (s !== f[at(x, y, z + 1)] < 0) quad(id[at(x - 1, y - 1, z)], id[at(x, y - 1, z)], id[at(x, y, z)], id[at(x - 1, y, z)], !s);
  }
  return { pos: new Float32Array(pos), nor: new Float32Array(nor), idx: new Uint32Array(idx) };
}

/** Busa alveolus berdinding: setiap bola adalah satu alveolus, saluran (kapsul) membuka ke semuanya. */
function foam(g: Grid, balls: { c: V3; r: number }[], ducts: { a: V3; b: V3; r: number }[], t: number) {
  const n = g.nx * g.ny * g.nz, d1 = new Float32Array(n).fill(9), d2 = new Float32Array(n).fill(9), dd = new Float32Array(n).fill(9), own = new Int16Array(n).fill(-1);
  balls.forEach(({ c, r }, bi) => {
    const m = r + t * 4 + g.h * 2;
    splat(g, [c[0] - m, c[1] - m, c[2] - m], [c[0] + m, c[1] + m, c[2] + m], (i, x, y, z) => {
      const d = Math.hypot(x - c[0], y - c[1], z - c[2]) - r;
      if (d < d1[i]) { d2[i] = d1[i]; d1[i] = d; own[i] = bi; } else if (d < d2[i]) d2[i] = d;
    });
  });
  for (const { a, b, r } of ducts) {
    const m = r + t * 4 + g.h * 2;
    splat(g, [Math.min(a[0], b[0]) - m, Math.min(a[1], b[1]) - m, Math.min(a[2], b[2]) - m], [Math.max(a[0], b[0]) + m, Math.max(a[1], b[1]) + m, Math.max(a[2], b[2]) + m], (i, x, y, z) => { const d = segDist(x, y, z, a, b) - r; if (d < dd[i]) dd[i] = d; });
  }
  const f = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const air = Math.min(dd[i] + t, Math.max(d1[i] + t, (d1[i] - d2[i]) / 2 + t * 0.55));
    f[i] = Math.max(-air, Math.min(d1[i], dd[i]) - t * 0.9);
  }
  return { f, own };
}
const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const len = (a: V3) => Math.hypot(...a);
const nrm = (a: V3): V3 => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/** Asinus: bronkiolus terminalis → respiratorius → duktus → sakus alveolaris. a = seberapa “bronkiolus”, b = penanda potongan. */
export function buildAcinus(h: number): FieldResult {
  const R = rng(11), ducts: { a: V3; b: V3; r: number }[] = [], balls: { c: V3; r: number }[] = [], tubes: FieldResult["tubes"] = [];
  const tb: V3 = [0, 2.1, 0], n1: V3 = [0.02, 1.15, 0];
  ducts.push({ a: tb, b: n1, r: 0.21 });
  const put = (c: V3, r: number) => { for (const b of balls) if (Math.hypot(b.c[0] - c[0], b.c[1] - c[1], b.c[2] - c[2]) < (b.r + r) * 0.78) return; balls.push({ c, r }); };
  const along = (a: V3, b: V3, rd: number, ra: number, from: number, dens: number) => {
    const ax = nrm(add(b, a, -1)), u = nrm(Math.abs(ax[1]) < 0.9 ? [ax[2], 0, -ax[0]] : [0, ax[2], -ax[1]]), w: V3 = [ax[1] * u[2] - ax[2] * u[1], ax[2] * u[0] - ax[0] * u[2], ax[0] * u[1] - ax[1] * u[0]], L = len(add(b, a, -1)), N = Math.round(L * dens);
    for (let i = 0; i < N; i++) { const s = from + (1 - from) * (i + 0.5) / N, th = i * 2.399 + R() * 0.5, r = ra * (0.86 + R() * 0.3), q = rd + r * 0.72; put(add(add(add(a, ax, s * L), u, Math.cos(th) * q), w, Math.sin(th) * q), r); }
  };
  const arms: { a: V3; b: V3; g: [V3, V3][] }[] = [
    { a: n1, b: [-0.72, 0.42, 0.02], g: [[[-0.72, 0.42, 0.02], [-1.45, 0.02, 0.1]], [[-0.72, 0.42, 0.02], [-0.72, -0.62, -0.04]]] },
    { a: n1, b: [0.74, 0.46, 0], g: [[[0.74, 0.46, 0], [1.5, 0.16, 0.06]], [[0.74, 0.46, 0], [0.62, -0.62, 0.06]]] },
  ];
  for (const { a, b, g } of arms) {
    ducts.push({ a, b, r: 0.17 });
    along(a, b, 0.17, 0.17, 0.3, 10);
    for (const [p, q] of g) {
      const mid = add([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2], [0.05, 0, 0.03]), end = add(q, nrm(add(q, p, -1)), 0.2);
      ducts.push({ a: p, b: mid, r: 0.16 }, { a: mid, b: q, r: 0.17 }, { a: q, b: end, r: 0.19 });
      along(p, q, 0.15, 0.2, 0.05, 22); along(q, end, 0.17, 0.21, 0, 30);
      put(add(end, nrm(add(q, p, -1)), 0.28), 0.21);
      tubes.push({ pts: [add(p, [0.05, 0.1, -0.5]), add(mid, [0, 0, -0.52]), add(q, [0, 0, -0.45])], r: 0.05, kind: "a" });
    }
  }
  tubes.push({ pts: [[-0.36, 2.1, -0.12], [-0.36, 1.3, -0.15], [-0.6, 0.7, -0.4], [-0.7, 0.45, -0.5]], r: 0.085, kind: "a" }, { pts: [[-0.36, 1.3, -0.15], [0.2, 0.9, -0.42], [0.75, 0.52, -0.5]], r: 0.075, kind: "a" });
  tubes.push({ pts: [[2.05, 0.95, -0.2], [1.75, -0.2, -0.35], [1.2, -0.75, -0.35], [0.4, -1.2, -0.25]], r: 0.075, kind: "v" }, { pts: [[2.05, 0.95, -0.2], [1.55, 0.75, -0.3], [1.1, 0.85, -0.3]], r: 0.05, kind: "v" }, { pts: [[0.4, -1.2, -0.25], [-0.4, -1.28, -0.25], [-1.35, -0.62, -0.25]], r: 0.05, kind: "v" });
  const g = gridOf([-2.3, -1.45, -0.95], [2.35, 2.2, 0.75], h), { f } = foam(g, balls, ducts, Math.max(0.034, h * 1.15));
  const cut = 0.16;
  splat(g, [-9, -9, cut - h], [9, 9, 9], (i, x, y, z) => { const c = z - (y > 1 ? 0.02 : cut); if (c > f[i]) f[i] = c; });
  for (let i = 0; i < f.length; i++) { const y = g.o[1] + (Math.floor(i / g.nx) % g.ny) * h; if (y > 2.08) f[i] = Math.max(f[i], y - 2.08); }
  const s = surfaceNets(f, g), nV = s.pos.length / 3, a = new Float32Array(nV), b = new Float32Array(nV);
  for (let i = 0; i < nV; i++) {
    const x = s.pos[i * 3], y = s.pos[i * 3 + 1], z = s.pos[i * 3 + 2];
    let d = segDist(x, y, z, tb, n1) - 0.21; for (const m of arms) d = Math.min(d, segDist(x, y, z, m.a, m.b) - 0.12);
    a[i] = 1 - Math.min(1, Math.max(0, (d - 0.02) / 0.12)); b[i] = s.nor[i * 3 + 2] > 0.93 && z > -0.02 ? 1 : 0;
  }
  return { mesh: { ...s, a, b }, paths: [], cells: [], tubes };
}

/** Jejaring kapiler pada bola: rusuk Voronoi dari titik acak merata. */
function capillaries(N: number, seed: number) {
  const R = rng(seed), pts: THREE.Vector3[] = [];
  for (let i = 0; i < N; i++) { const y = 1 - (2 * (i + 0.5)) / N, r = Math.sqrt(1 - y * y), t = i * 2.39996 + (R() - 0.5) * 0.35; pts.push(new THREE.Vector3(Math.cos(t) * r + (R() - 0.5) * 0.12, y + (R() - 0.5) * 0.12, Math.sin(t) * r + (R() - 0.5) * 0.12).normalize()); }
  const hull = new ConvexHull().setFromPoints(pts), ids = new Map<unknown, number>(), nodes: V3[] = [], adj: number[][] = [];
  hull.faces.forEach((f, i) => { ids.set(f, i); const n = f.normal; nodes.push([n.x, n.y, n.z]); adj.push([]); });
  hull.faces.forEach((f, i) => { let e = f.edge; do { const o = ids.get(e.twin.face); if (o !== undefined && o !== i && !adj[i].includes(o)) adj[i].push(o); e = e.next; } while (e !== f.edge); });
  return { nodes, adj };
}
export const FLOW_AXIS = nrm([0.86, 0.5, 0]);
/** Alveolus terpotong dengan septum tebal nyata, jejaring kapiler menonjol, dan jalur eritrosit. a = kedekatan dengan kapiler, b = oksigenasi (0..1) atau −1 pada bidang potong. */
export function buildAlveolus(h: number): FieldResult {
  const balls: { c: V3; r: number }[] = [{ c: [0, 0, 0], r: 1.02 }], t = 0.07, R = rng(5);
  const ring: V3[] = [[-1.42, 0.95, -0.35], [1.5, 0.82, -0.3], [-1.72, -0.55, -0.1], [1.72, -0.62, -0.15], [0.05, -1.78, -0.1], [-1.3, -1.7, -0.3], [1.35, -1.75, -0.35], [0.1, 0.1, -1.75], [-1.2, 0.3, -1.55], [1.2, 0.2, -1.6], [0.2, -1.2, -1.45], [-0.3, 1.2, -1.5]];
  ring.forEach((c) => balls.push({ c: add(c, [(R() - 0.5) * 0.12, (R() - 0.5) * 0.12, 0]), r: 0.86 + R() * 0.14 }));
  const g = gridOf([-2.55, -2.45, -1.75], [2.55, 2.35, 0.62], h);
  const ducts = [{ a: [0.02, 0.92, 0.12] as V3, b: [0.02, 2.4, 0.2] as V3, r: 0.44 }];
  const { f } = foam(g, balls, ducts, t);
  // Lingkaran luar gumpalan, dengan tepi bergelombang
  const n = f.length;
  for (let i = 0; i < n; i++) {
    const x = g.o[0] + (i % g.nx) * h, y = g.o[1] + (Math.floor(i / g.nx) % g.ny) * h, z = g.o[2] + Math.floor(i / (g.nx * g.ny)) * h;
    const e = Math.hypot(x, y * 1.04, z * 0.9) - 2.5; if (e > f[i]) f[i] = e;
  }
  const { nodes, adj } = capillaries(96, 9), rc = 1.0, rt = 0.062;
  const P = nodes.map((q) => [q[0] * rc, q[1] * rc, q[2] * rc] as V3), ok = P.map((p) => p[2] < 0.42 && !(p[1] > 0.72 && Math.hypot(p[0], p[2] - 0.15) < 0.62));
  const cap = new Float32Array(n).fill(9), segs: [V3, V3, number][] = [];
  adj.forEach((ns, i) => ns.forEach((j) => { if (j < i || !ok[i] || !ok[j]) return; const m = nrm([(P[i][0] + P[j][0]) / 2, (P[i][1] + P[j][1]) / 2, (P[i][2] + P[j][2]) / 2]).map((v) => v * rc) as V3; segs.push([P[i], m, rt], [m, P[j], rt]); }));
  const phi = (p: V3) => p[0] * FLOW_AXIS[0] + p[1] * FLOW_AXIS[1] + p[2] * FLOW_AXIS[2];
  const good = P.map((_, i) => i).filter((i) => ok[i] && adj[i].some((j) => ok[j])), srt = [...good].sort((a, b) => phi(P[a]) - phi(P[b]));
  const src = srt[0], dst = srt.filter((i) => P[i][2] < 0.2).at(-1)!;
  const art: V3[] = [[-2.1, -1.55, 0.05], [-1.62, -1.05, 0.08], add(P[src], nrm(P[src]), 0.1), P[src]], ven: V3[] = [P[dst], add(P[dst], nrm(P[dst]), 0.1), [1.52, 0.98, 0.02], [2.1, 1.2, 0.05]];
  for (let k = 0; k < 3; k++) { segs.push([art[k], art[k + 1], 0.15 - k * 0.03]); segs.push([ven[k], ven[k + 1], 0.09 + k * 0.035]); }
  for (const [a, b, r] of segs) {
    const m = r + 0.2;
    splat(g, [Math.min(a[0], b[0]) - m, Math.min(a[1], b[1]) - m, Math.min(a[2], b[2]) - m], [Math.max(a[0], b[0]) + m, Math.max(a[1], b[1]) + m, Math.max(a[2], b[2]) + m], (i, x, y, z) => { const d = segDist(x, y, z, a, b) - r; if (d < cap[i]) cap[i] = d; });
  }
  const k = 0.05;
  for (let i = 0; i < n; i++) { const a = f[i], b = cap[i]; if (b < 0.3) { const q = Math.max(k - Math.abs(a - b), 0) / k; f[i] = Math.min(a, b) - q * q * k * 0.25; } }
  const cut = 0.3;
  for (let i = 0; i < n; i++) { const z = g.o[2] + Math.floor(i / (g.nx * g.ny)) * h; if (z - cut > f[i]) f[i] = z - cut; }
  const s = surfaceNets(f, g), nV = s.pos.length / 3, a = new Float32Array(nV), b = new Float32Array(nV);
  for (let i = 0; i < nV; i++) {
    const x = s.pos[i * 3], y = s.pos[i * 3 + 1], z = s.pos[i * 3 + 2], ix = Math.round((x - g.o[0]) / h), iy = Math.round((y - g.o[1]) / h), iz = Math.round((z - g.o[2]) / h);
    a[i] = 1 - Math.min(1, Math.max(0, cap[ix + g.nx * (iy + g.ny * iz)] / 0.05));
    b[i] = z > cut - h * 0.7 && s.nor[i * 3 + 2] > 0.9 ? -1 : Math.min(1, Math.max(0, (phi([x, y, z]) + 1) / 2));
  }
  const paths: Float32Array[] = [];
  for (let tries = 0; tries < 60 && paths.length < 18; tries++) {
    const p: V3[] = art.slice(0, 3); let cur = src; const seen = new Set([cur]);
    for (let st = 0; st < 40 && cur !== dst; st++) {
      p.push(P[cur]);
      const opt = adj[cur].filter((j) => ok[j] && !seen.has(j)); if (!opt.length) break;
      const tgt = P[dst]; opt.sort((x, y) => Math.hypot(P[x][0] - tgt[0], P[x][1] - tgt[1], P[x][2] - tgt[2]) - Math.hypot(P[y][0] - tgt[0], P[y][1] - tgt[1], P[y][2] - tgt[2]));
      cur = opt[R() < 0.62 || opt.length < 2 ? 0 : 1]; seen.add(cur);
    }
    if (cur !== dst) continue;
    p.push(...ven);
    const c = new THREE.CatmullRomCurve3(p.map((q, i) => { const l = len(q); return new THREE.Vector3(...(i > 2 && i < p.length - 3 ? (q.map((v) => v / l * rc) as V3) : q)); }), false, "centripetal");
    paths.push(new Float32Array(c.getSpacedPoints(160).flatMap((q) => [q.x, q.y, q.z])));
  }
  const cells: FieldResult["cells"] = [];
  const on = (d: V3, k: "t2" | "t1" | "mac", r = 0.9) => { const u = nrm(d); cells.push({ p: [u[0] * r, u[1] * r, u[2] * r], n: [-u[0], -u[1], -u[2]], k }); };
  on([-0.78, 0.35, -0.42], "t2", 0.88); on([0.62, -0.62, -0.38], "t2", 0.88); on([0.2, -0.28, -0.95], "t1", 0.93); on([-0.55, -0.35, -0.75], "mac", 0.78);
  return { mesh: { ...s, a, b }, paths, cells, tubes: [] };
}
