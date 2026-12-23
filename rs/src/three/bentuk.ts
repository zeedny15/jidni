import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { acak } from './inti';

const pindah = (g: THREE.BufferGeometry, x: number, y: number, z: number, s = 1, rx = 0, ry = 0, rz = 0) => g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(s, s, s)));
export const gabung = (gs: THREE.BufferGeometry[]) => mergeGeometries(gs.map((g) => { const n = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(n.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'color') n.deleteAttribute(k); return n; }))!;
const bola = (r: number, d = 1) => new THREE.IcosahedronGeometry(r, d + 1);
/** permukaan tak rata dari derau, untuk sel dan jaringan lunak */
export function kerut(g: THREE.BufferGeometry, kuat: number, frek: number, benih = 0) {
  const m = mergeVertices(g.index ? g : (g.deleteAttribute('normal'), g.deleteAttribute('uv'), g)), p = m.getAttribute('position'), v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = v.clone().normalize(), f = Math.sin(v.x * frek + benih) * Math.cos(v.y * frek * 1.1 + benih * 2) + Math.sin(v.z * frek * 0.9 + benih * 3) * 0.7 + Math.sin((v.x + v.y - v.z) * frek * 1.9 + benih) * 0.4; v.addScaledVector(n, f * kuat); p.setXYZ(i, v.x, v.y, v.z); }
  m.computeVertexNormals(); return m;
}
export const Bentuk = {
  /** O₂: dua atom menempel */ o2: () => gabung([pindah(bola(0.62), -0.38, 0, 0), pindah(bola(0.62), 0.38, 0, 0)]),
  /** CO₂: tiga atom sebaris */ co2: () => gabung([pindah(bola(0.5), 0, 0, 0), pindah(bola(0.42), -0.72, 0, 0), pindah(bola(0.42), 0.72, 0, 0)]),
  /** obat: heksagon pipih, bentuk khas supaya beda dari gas */
  obat: () => new THREE.CylinderGeometry(0.8, 0.8, 0.42, 6).toNonIndexed(),
  obatB: () => gabung([new THREE.CylinderGeometry(0.62, 0.62, 0.4, 6), pindah(new THREE.CylinderGeometry(0.62, 0.62, 0.4, 6), 1.02, 0, 0.12)]),
  obatC: () => gabung([new THREE.CylinderGeometry(0.62, 0.62, 0.4, 5), pindah(new THREE.BoxGeometry(0.7, 0.36, 0.7), 0.85, 0, 0)]),
  debu: () => kerut(new THREE.IcosahedronGeometry(0.8, 4), 0.2, 3.1, 4),
  kokus: () => gabung([pindah(bola(0.6), -0.45, 0, 0), pindah(bola(0.6), 0.45, 0, 0)]),
  rantai: () => gabung([-1.35, -0.45, 0.45, 1.35].map((x, i) => pindah(bola(0.5), x, Math.sin(i * 1.7) * 0.16, 0))),
  batang: () => new THREE.CapsuleGeometry(0.42, 1.3, 8, 20).toNonIndexed(),
  /** cakram bikonkaf; `ringan` untuk adegan yang memuat ratusan sel kecil */
  eritrosit: (ringan = false) => { const t = [[0, 0.12], [0.25, 0.13], [0.5, 0.2], [0.72, 0.27], [0.9, 0.24], [1, 0.1], [1, -0.1], [0.9, -0.24], [0.72, -0.27], [0.5, -0.2], [0.25, -0.13], [0, -0.12]].map(([x, y]) => new THREE.Vector2(x, y)); return ringan ? new THREE.LatheGeometry(t, 28) : new THREE.LatheGeometry(new THREE.SplineCurve(t).getPoints(26).map((q) => (q.x < 0.002 ? q.setX(0) : q)), 52); },
  /** leukosit: permukaan berkerut */ leukosit: () => kerut(new THREE.IcosahedronGeometry(1, 11), 0.07, 7.5, 1.3),
  makrofag: () => kerut(new THREE.IcosahedronGeometry(1, 12), 0.17, 3.4, 2.1),
  /** inti berlobus neutrofil */ intiLobus: () => gabung([pindah(bola(0.3, 2), -0.32, 0.12, 0), pindah(bola(0.32, 2), 0.05, -0.18, 0.08), pindah(bola(0.3, 2), 0.36, 0.14, 0)]),
  /** virus berselubung dengan dua jenis tonjolan */
  antibodi: () => gabung([pindah(new THREE.CapsuleGeometry(0.16, 0.8, 4, 8), 0, -0.45, 0), pindah(new THREE.CapsuleGeometry(0.16, 0.75, 4, 8), -0.4, 0.33, 0, 1, 0, 0, 0.75), pindah(new THREE.CapsuleGeometry(0.16, 0.75, 4, 8), 0.4, 0.33, 0, 1, 0, 0, -0.75)]),
  toksin: () => gabung([pindah(bola(0.55, 1), 0, 0, 0), pindah(new THREE.ConeGeometry(0.34, 0.8, 6), 0.72, 0, 0, 1, 0, 0, -Math.PI / 2)]),
  sitokin: () => new THREE.OctahedronGeometry(0.8, 0),
  ion: () => bola(0.6, 1), trombosit: () => kerut(new THREE.IcosahedronGeometry(0.7, 5).scale(1, 0.45, 1), 0.06, 6, 3),
};

/** Bola bertonjolan (virus). Tonjolan dipisah supaya H dan N bisa beda warna dan bentuk. */
export function titikBola(n: number, r = 1) { const o: THREE.Vector3[] = [], g = Math.PI * (3 - Math.sqrt(5)); for (let i = 0; i < n; i++) { const y = 1 - (2 * (i + 0.5)) / n, k = Math.sqrt(1 - y * y); o.push(new THREE.Vector3(Math.cos(i * g) * k * r, y * r, Math.sin(i * g) * k * r)); } return o; }

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), Sk = new THREE.Vector3(), E = new THREE.Euler();
/** Sekumpulan butir sejenis (InstancedMesh) dengan pengatur posisi yang ringkas. */
export class Butir extends THREE.InstancedMesh {
  constructor(geo: THREE.BufferGeometry, bahan: THREE.Material, n: number) { super(geo, bahan, n); this.frustumCulled = false; this.instanceMatrix.setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < n; i++) this.mati(i); }
  taruh(i: number, x: number, y: number, z: number, s: number, rx = 0, ry = 0, rz = 0) { M.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), Sk.set(s, s, s)); this.setMatrixAt(i, M); }
  /** hadap: sumbu y butir searah vektor */
  hadap(i: number, x: number, y: number, z: number, s: number, nx: number, ny: number, nz: number, sy = s) { Q.setFromUnitVectors(P.set(0, 1, 0), Sk.set(nx, ny, nz).normalize()); M.compose(P.set(x, y, z), Q, Sk.set(s, sy, s)); this.setMatrixAt(i, M); }
  mati(i: number) { M.makeScale(0, 0, 0); this.setMatrixAt(i, M); }
  beres() { this.instanceMatrix.needsUpdate = true; if (this.instanceColor) this.instanceColor.needsUpdate = true; }
  warnai(i: number, c: THREE.Color) { this.setColorAt(i, c); }
}
/** pusing acak tetap untuk butir ke-i */
export const pusing = (i: number, t: number, l = 1): [number, number, number] => [acak(i, 1) * 6.3 + t * l * (acak(i, 4) - 0.5), acak(i, 2) * 6.3 + t * l * (acak(i, 5) - 0.5), acak(i, 3) * 6.3];
