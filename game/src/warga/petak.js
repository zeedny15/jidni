// Peta langkah: petak 1,5 m yang tahu mana lantai kosong, jalan, rumput, dan rintangan, plus medan arah ke tempat-tempat ramai.
const { min, max, hypot, floor, ceil, abs } = Math;
export const didalam = (t, x, y) => { let q = false; for (let i = 0, j = t.length - 1; i < t.length; j = i++) if (t[i][1] > y !== t[j][1] > y && x < (t[j][0] - t[i][0]) * (y - t[i][1]) / (t[j][1] - t[i][1]) + t[i][0]) q = !q; return q; };
export const jarakGaris = (x, y, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = max(0, min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1))); return hypot(x - a[0] - dx * t, y - a[1] - dy * t); };
export const acak = (s) => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const AR = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];

export class Petak {
  /** Sumbu memakai kerangka dunia: x timur, z selatan. */
  constructor(F, K, badan) {
    this.F = F; const s = this.s = 1.5, X = this.x0 = -292, Z = this.z0 = -196, nx = this.nx = ceil(660 / s), nz = this.nz = ceil(380 / s), n = nx * nz, B = this.biaya = new Uint8Array(n), H = this.h = new Float32Array(n), J = this.jenis = new Uint8Array(n);
    const poli = (P, f) => { const xs = P.map((q) => q[0]), zs = P.map((q) => -q[1]); this.kisi(min(...xs), max(...xs), min(...zs), max(...zs), (i, x, z) => { if (didalam(P, x, -z)) f(i); }); }, garis = (T, r, f) => { for (let k = 1; k < T.length; k++) { const a = T[k - 1], b = T[k]; this.kisi(min(a[0], b[0]) - r, max(a[0], b[0]) + r, min(-a[1], -b[1]) - r, max(-a[1], -b[1]) + r, (i, x, z) => { const d = jarakGaris(x, -z, a, b); if (d < r) f(i, d); }); } };
    poli(K.batas, (i) => { B[i] = 2; J[i] = 1; }); for (const h of K.hijau) poli(h.luar, (i) => { if (B[i]) { B[i] = 4; J[i] = 2; } }); poli(K.plaza, (i) => { if (B[i]) { B[i] = 1; J[i] = 3; } }); for (const p of K.parkir) poli(p, (i) => { if (B[i]) { B[i] = 3; J[i] = 4; } });
    for (const j of K.jalan) { if (j.kelas === 'path') continue; garis(j.titik, j.lebar / 2 + 1.3, (i, d) => { const tengah = d < j.lebar / 2 - .7; if (tengah) { B[i] = 6; J[i] = 5; } else if (J[i] !== 5) { B[i] = B[i] === 0 ? 0 : 1; if (J[i] !== 4) J[i] = 6; } }); }
    for (const q of K.sungai) garis(q.titik, q.kelas === 'river' ? 6.2 : 2.4, (i) => { if (J[i] !== 5 && J[i] !== 6) B[i] = 0; }); for (const q of [...K.kolam, ...K.renang]) poli(q, (i) => { B[i] = 0; }); for (const q of K.lapangan) poli(q, (i) => { B[i] = 0; });
    const R = F.RAPIER, r = new R.Ray({ x: 0, y: 1.9, z: 0 }, { x: 0, y: -1, z: 0 }), w = F.dunia; for (let k = 0, i = 0; k < nz; k++) for (let j = 0; j < nx; j++, i++) { if (!B[i]) continue; r.origin.x = X + (j + .5) * s; r.origin.z = Z + (k + .5) * s; const h = w.castRay(r, 2, true, undefined, undefined, undefined, badan), t = h ? 1.9 - h.timeOfImpact : 0; if (t > .5) B[i] = 0; else H[i] = max(0, t); }
    // jauhi dinding: petak yang menempel rintangan lebih mahal
    const t = B.slice(); for (let i = nx + 1; i < n - nx - 1; i++) if (t[i] && (!t[i - 1] || !t[i + 1] || !t[i - nx] || !t[i + nx])) B[i] = min(9, B[i] + 2); this.medan = new Map();
  }
  kisi(x1, x2, z1, z2, f) { const s = this.s, a = max(0, floor((x1 - this.x0) / s)), b = min(this.nx - 1, floor((x2 - this.x0) / s)), c = max(0, floor((z1 - this.z0) / s)), d = min(this.nz - 1, floor((z2 - this.z0) / s)); for (let k = c; k <= d; k++) for (let j = a; j <= b; j++) f(k * this.nx + j, this.x0 + (j + .5) * s, this.z0 + (k + .5) * s); }
  indeks(x, z) { const j = floor((x - this.x0) / this.s), k = floor((z - this.z0) / this.s); return j < 0 || k < 0 || j >= this.nx || k >= this.nz ? -1 : k * this.nx + j; }
  titik(i) { return [this.x0 + (i % this.nx + .5) * this.s, this.z0 + (floor(i / this.nx) + .5) * this.s]; }
  bebas(x, z) { const i = this.indeks(x, z); return i >= 0 && this.biaya[i] > 0; }
  nilai(x, z) { const i = this.indeks(x, z); return i < 0 ? 0 : this.biaya[i]; }
  tinggi(x, z) { const i = this.indeks(x, z), h = i < 0 ? 0 : this.h[i], t = this.F.kawah.length ? this.F.tinggiTanah(x, z) : 0; return t < -.02 ? t : max(h, t); }
  /** Berapa meter lurus ke arah (dx,dz) yang bisa dilangkahi, paling jauh l. */
  lapang(x, z, dx, dz, l) { for (let t = this.s; t <= l; t += this.s) if (!this.bebas(x + dx * t, z + dz * t)) return t - this.s; return l; }
  dekat(x, z, r = 30) { if (this.bebas(x, z)) return this.indeks(x, z); for (let q = 1.5; q < r; q += 1.5) for (let a = 0; a < 16; a++) { const i = this.indeks(x + Math.cos(a / 8 * Math.PI) * q, z + Math.sin(a / 8 * Math.PI) * q); if (i >= 0 && this.biaya[i]) return i; } return -1; }
  /** Medan arah menuju satu titik (Dijkstra dengan ember), dihitung sekali per tujuan. */
  medanKe(nama, x, z) {
    let m = this.medan.get(nama); if (m) return m; const i0 = this.dekat(x, z), nx = this.nx, n = this.biaya.length, B = this.biaya, arah = new Int8Array(n).fill(-1); if (i0 < 0) return null; const jr = new Uint16Array(n).fill(65535), em = Array.from({ length: 32 }, () => []); jr[i0] = 0; em[0].push(i0); arah[i0] = 8; const off = AR.map(([a, b]) => b * nx + a);
    for (let c = 0, sisa = 1; sisa > 0; c++) { const e = em[c & 31]; while (e.length) { const i = e.pop(); sisa--; if (jr[i] !== c) continue; for (let k = 0; k < 8; k++) { const j = i + off[k]; if (j < 0 || j >= n || !B[j]) continue; if (k & 1 && (!B[i + off[k - 1]] || !B[i + off[k + 1 & 7]])) continue; const q = c + (k & 1 ? B[j] * 3 : B[j] * 2); if (q < jr[j]) { jr[j] = q; arah[j] = k + 4 & 7; em[q & 31].push(j); sisa++; } } } if (c > 60000) break; }
    m = { nama, arah, jauh: jr, x: this.titik(i0)[0], z: this.titik(i0)[1] }; this.medan.set(nama, m); return m;
  }
  /** Arah jalan dari (x,z) menurut medan m, diratakan dari beberapa petak ke depan. */
  ikut(m, x, z, n = 4) { let i = this.indeks(x, z); if (i < 0 || m.arah[i] < 0) return null; for (let k = 0; k < n; k++) { const a = m.arah[i]; if (a < 0 || a > 7) break; i += AR[a][1] * this.nx + AR[a][0]; } const [a, b] = this.titik(i), l = hypot(a - x, b - z); return l < .1 ? [0, 0, 0] : [(a - x) / l, (b - z) / l, l]; }
}
void abs;
