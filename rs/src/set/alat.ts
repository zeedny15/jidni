import * as THREE from 'three';
import { SetAdegan, acak, klem, type Kam, type Param, type Waktu } from '../three/inti';
import type { OpsiBahan } from '../three/bahan';
import { Butir, pusing } from '../three/bentuk';

export type V3 = [number, number, number];
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const ss = (a: number, b: number, x: number) => { const t = klem((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** kemajuan butir ke-i saat rombongan bergerak bersama tetapi tidak serempak */
export const giliran = (m: number, i: number, sebar = 0.6, j = 21) => { const x = klem(m * (1 + sebar) - acak(i, j) * sebar); return x * x * (3 - 2 * x); };

/** Dasar set ilustrasi (skala sel dan molekul). */
export abstract class SetIlustrasi extends SetAdegan {
  latar = 'gelap' as const; jenis = 'Ilustrasi, tidak sesuai skala' as const;
  /** buat sekumpulan butir sejenis lalu daftarkan sebagai satu bagian */
  butir(id: string, nama: string, geo: THREE.BufferGeometry, o: OpsiBahan, n: number) { const b = new Butir(geo, this.bahan(o), n), l = this.bagian.find((x) => x.id === id); if (l) { this.akar.add(b); l.objek.push(b); l.bahan.push(b.material as never); } else this.tambah(id, nama, b); return b; }
  jala(id: string, nama: string, geo: THREE.BufferGeometry, o: OpsiBahan, opsi: { luar?: boolean } = {}) { const m = new THREE.Mesh(geo, this.bahan(o)); m.frustumCulled = false; const l = this.bagian.find((x) => x.id === id); if (l) { this.akar.add(m); l.objek.push(m); l.bahan.push(m.material as never); } else this.tambah(id, nama, m, opsi); return m; }
  tanda(id: string, teks: string, di: (o: THREE.Vector3, p: Param, w: Waktu) => void | boolean) { this.jangkar[id] = { teks, di }; }
  titik(id: string, teks: string, x: number, y: number, z: number, syarat?: (p: Param) => boolean) { this.tanda(id, teks, (o, p) => { o.set(x, y, z); return syarat ? syarat(p) : true; }); }
}
const a = V(), b = V(), c = V();
/** Rombongan butir dari asal ke tujuan. m 0..1; setelah tiba, tetap di tujuan. */
/** Penunjuk label yang menempel di salah satu butir: butir terdekat dari titik yang diminta, lalu diikuti sampai butir itu mengecil. */
export function ikutButir(bt: Butir, mau: (o: THREE.Vector3, p: Param) => boolean, jauh = 1.6) {
  const m = new THREE.Matrix4(), t = V(), q = V(); let kini = -1, besar = 0; const ukur = (i: number) => { bt.getMatrixAt(i, m); return m.getMaxScaleOnAxis(); };
  return (o: THREE.Vector3, p: Param) => {
    if (!mau(t, p)) { kini = -1; return false; }
    if (kini >= 0 && ukur(kini) > besar * 0.5 && o.setFromMatrixPosition(m).distanceTo(t) < jauh) return true;
    kini = -1; besar = 0; let dekat = Infinity; for (let i = 0; i < bt.count; i++) besar = Math.max(besar, ukur(i));
    for (let i = 0; i < bt.count; i++) if (ukur(i) > besar * 0.7) { const d = q.setFromMatrixPosition(m).distanceTo(t); if (d < dekat) { dekat = d; kini = i; o.copy(q); } }
    return kini >= 0 && besar > 1e-4;
  };
}
export function kawanan(bt: Butir, m: number, asal: (i: number, o: THREE.Vector3) => void, tujuan: (i: number, o: THREE.Vector3) => void, ukuran: number, t: number, o: { sebar?: number; lengkung?: number; goyang?: number; jumlah?: number; pusing?: number } = {}) {
  const n = Math.min(bt.count, o.jumlah ?? bt.count);
  for (let i = 0; i < bt.count; i++) {
    if (i >= n || m <= 0.002) { bt.mati(i); continue; } const s = giliran(m, i, o.sebar ?? 0.7); asal(i, a); tujuan(i, b); c.copy(a).lerp(b, s); const g = (o.goyang ?? 0.04) * (1 - s * 0.6), l = (o.lengkung ?? 0.25) * Math.sin(s * Math.PI);
    c.x += (acak(i, 31) - 0.5) * l * 2 + Math.sin(t * 1.3 + i * 1.7) * g; c.y += (acak(i, 32) - 0.2) * l * 2 + Math.sin(t * 1.1 + i * 2.3) * g; c.z += (acak(i, 33) - 0.5) * l * 2 + Math.cos(t * 1.2 + i) * g;
    bt.taruh(i, c.x, c.y, c.z, ukuran * klem(m * 8) * (0.85 + acak(i, 34) * 0.3), ...pusing(i, t, (o.pusing ?? 1) * (1 - s * 0.7)));
  } bt.beres();
}
/** Butir hilir mudik acak di dalam kotak (gerak Brown yang halus dan bisa digeser). */
export function melayang(bt: Butir, jumlah: number, pusat: V3, luas: V3, ukuran: number, t: number, laju = 1) {
  for (let i = 0; i < bt.count; i++) { const s = klem(jumlah * bt.count - i); if (s <= 0) { bt.mati(i); continue; } const f = (k: number) => (acak(i, 40 + k) - 0.5) * 2 * 0.8 + 0.2 * Math.sin(t * laju * (0.4 + acak(i, 43 + k)) + i * 2.1 + k); bt.taruh(i, pusat[0] + f(0) * luas[0], pusat[1] + f(1) * luas[1], pusat[2] + f(2) * luas[2], ukuran * s, ...pusing(i, t)); } bt.beres();
}
/** Butir mengalir menyusuri kurva, berputar terus. */
export function mengalir(bt: Butir, kurva: THREE.Curve<THREE.Vector3>, jumlah: number, jarak: number, ukuran: number, r: number, t: number, warnai?: (i: number, s: number, bt: Butir) => void) {
  for (let i = 0; i < bt.count; i++) { if (i >= jumlah * bt.count) { bt.mati(i); continue; } let s = (i / bt.count + jarak) % 1; if (s < 0) s += 1; kurva.getPointAt(s, c); const an = acak(i, 51) * 6.28, rr = r * Math.sqrt(acak(i, 52)); c.y += Math.cos(an) * rr; c.z += Math.sin(an) * rr; const u = ukuran * ss(0, 0.05, s) * ss(1, 0.95, s); bt.taruh(i, c.x, c.y, c.z, u, ...pusing(i, t, 1.6)); warnai?.(i, s, bt); } bt.beres();
}
export const tabung = (t: V3[], r: number, seg = 60, rad = 14) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(t.map((x) => V(...x))), seg, r, rad);
export const kurva = (t: V3[]) => new THREE.CatmullRomCurve3(t.map((x) => V(...x)));
export const KAMERA_DEPAN: Record<string, Kam> = { depan: { p: [0.8, 1.2, 7.2], k: [0, 0, 0], f: 28 } };
export { acak, klem, Butir, pusing };
