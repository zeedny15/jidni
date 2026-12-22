import * as THREE from 'three';
import { buatUniform, jaringan, type Bahan, type OpsiBahan } from './bahan';
import type { Tingkat } from './kualitas';

export type Param = Record<string, number>;
export interface Kam { p: [number, number, number]; k: [number, number, number]; f?: number }
export interface Bagian { id: string; nama: string; objek: THREE.Object3D[]; bahan: Bahan[]; /** ikut memudar saat "tembus pandang" */ luar?: boolean; opas: number }
export interface Waktu { t: number; dt: number; tl: number; /** siklus napas kumulatif */ fase: number; /** jarak aliran kumulatif (parameter `alir`) */ alir: number }
export type JenisModel = 'Model anatomi' | 'Ilustrasi, tidak sesuai skala' | 'Model anatomi + ilustrasi';

/** Satu panggung 3D yang bisa dipakai ulang banyak naskah. Semua gerak dihitung dari parameter dan waktu. */
export abstract class SetAdegan {
  akar = new THREE.Group(); u = buatUniform(); bagian: Bagian[] = [];
  abstract latar: 'terang' | 'gelap'; abstract jenis: JenisModel; abstract awal: Param; abstract kamera: Record<string, Kam>;
  /** teks label dan titik yang ditunjuk (koordinat dunia). Kembalikan false bila sedang tidak terlihat. */
  jangkar: Record<string, { teks: string; di: (v: THREE.Vector3, p: Param, w: Waktu) => void | boolean }> = {};
  /** rentang geser bidang potong tiap sumbu, dan potongan bawaan set */
  batasPotong: [number, number][] = [[-1.4, 1.5], [-2, 2], [-1.2, 1.2]]; potongBawaan = new THREE.Vector4(0, 0, 1, 1e4);
  tingkat: Tingkat = 1; protected lepas: (() => void)[] = [];
  abstract muat(tingkat: Tingkat): Promise<void>;
  abstract perbarui(p: Param, w: Waktu): void;

  bahan(o: OpsiBahan) { return jaringan(this.u, o); }
  tambah(id: string, nama: string, objek: THREE.Object3D | THREE.Object3D[], opsi: { luar?: boolean; opas?: number; induk?: THREE.Object3D } = {}) {
    const ob = Array.isArray(objek) ? objek : [objek], bh = new Set<Bahan>();
    for (const x of ob) { (opsi.induk ?? this.akar).add(x); x.traverse((n) => { const m = (n as THREE.Mesh).material as Bahan | undefined; if (m && 'atur' in m) bh.add(m); }); }
    const b: Bagian = { id, nama, objek: ob, bahan: [...bh], luar: opsi.luar, opas: opsi.opas ?? 1 }; this.bagian.push(b); return b;
  }
  opas(id: string, o: number) { const b = this.bagian.find((x) => x.id === id); if (b) b.opas = o; }
  /** Terapkan isolasi dan tembus pandang dari kontrol pengguna. */
  tampilkan(tembus: boolean, sembunyi: ReadonlySet<string>) {
    for (const b of this.bagian) {
      const o = b.opas * (tembus && b.luar ? 0.16 : 1), ada = o > 0.012 && !sembunyi.has(b.id);
      for (const x of b.objek) x.visible = ada; if (ada) for (const m of b.bahan) m.atur(o * m.opasDasar);
    }
  }
  buang() {
    this.lepas.forEach((f) => f()); this.lepas = [];
    this.akar.traverse((n) => { const m = n as THREE.Mesh; if (m.geometry && !m.geometry.userData.pinjam) m.geometry.dispose(); const b = m.material; if (b) (Array.isArray(b) ? b : [b]).forEach((x) => x.dispose()); if ((n as THREE.InstancedMesh).isInstancedMesh) (n as THREE.InstancedMesh).dispose(); });
    this.akar.clear();
  }
}

// ---------- naskah dan garis waktu ----------
export type Fase = 0 | 1 | 2;
export const NAMA_FASE = ['Normal', 'Sakit', 'Setelah terapi'] as const;
export interface Sumber { pdf: string; hal: number }
export interface Teks { judul: string; teks: string; src?: Sumber; /** kalimat penyambung di atas judul */ atas?: string }
export interface Langkah { set: string; p: Param; /** keadaan awal bila tidak menyambung */ dari?: Param; kam: string | Kam; label: string[]; fase: Fase; dur: number; trans: number; teks: Teks }
export interface Ruas extends Langkah { i: number; t0: number; t1: number; pA: Param; pB: Param; fase0: number; alir0: number; sambung: boolean }
export interface Garis { ruas: Ruas[]; total: number; batas: [number, number][] }

export const halus = (x: number) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
export const klem = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const campur = (a: number, b: number, t: number) => a + (b - a) * t;
export const LAJU = 0.24; // napas per detik di layar (diperlambat supaya mudah diikuti)

/** luas kurva halus 0..x, untuk menjumlahkan siklus napas tanpa lompatan saat laju berubah */
const luasHalus = (x: number) => { x = klem(x); return x * x * x - (x * x * x * x) / 2; };
const jumlahDi = (r: Ruas, k: string, tl: number) => { const a = r.pA[k] ?? 1, b = r.pB[k] ?? 1, T = r.trans, x = klem(tl / T); return a * tl + (b - a) * (T * luasHalus(x) + Math.max(0, tl - T)); };
const faseDi = (r: Ruas, tl: number) => r.fase0 + LAJU * jumlahDi(r, 'laju', tl), alirDi = (r: Ruas, tl: number) => r.alir0 + jumlahDi(r, 'alir', tl);

export function susunGaris(langkah: Langkah[], awal: (set: string) => Param): Garis {
  const ruas: Ruas[] = [], akhir: Record<string, Param> = {}; let t = 0, fase = 0, alir = 0;
  langkah.forEach((l, i) => {
    const lalu = akhir[l.set] ?? awal(l.set), bawaan = awal(l.set), dasar = l.dari ? { ...bawaan, ...Object.fromEntries(['iga', 'kulit', 'kepala', 'tulang'].filter((k) => k in lalu).map((k) => [k, lalu[k]])) } : lalu, sambung = i > 0 && langkah[i - 1].set === l.set && !l.dari;
    const pA = { ...dasar, ...l.dari }, pB = { ...dasar, ...l.dari, ...l.p }; akhir[l.set] = pB;
    const r: Ruas = { ...l, i, t0: t, t1: t + l.dur, pA, pB, fase0: fase, alir0: alir, sambung }; fase = faseDi(r, l.dur); alir = alirDi(r, l.dur); t += l.dur; ruas.push(r);
  });
  const batas = ([0, 1, 2] as Fase[]).map((f) => { const r = ruas.filter((x) => x.fase === f); return r.length ? [r[0].t0, r[r.length - 1].t1] : [t, t]; }) as [number, number][];
  return { ruas, total: t, batas };
}
export const ruasDi = (g: Garis, t: number) => { for (let i = g.ruas.length - 1; i >= 0; i--) if (t >= g.ruas[i].t0 - 1e-6) return g.ruas[i]; return g.ruas[0]; };
const wadah: Param = {};
export function keadaan(r: Ruas, t: number, dt: number): { p: Param; w: Waktu; e: number } {
  const tl = t - r.t0, e = halus(tl / r.trans); for (const k in wadah) delete wadah[k];
  for (const k in r.pB) wadah[k] = campur(r.pA[k] ?? r.pB[k], r.pB[k], e);
  return { p: wadah, w: { t, dt, tl, fase: faseDi(r, tl), alir: alirDi(r, tl) }, e };
}
/** Bentuk satu napas: 0 akhir ekspirasi, 1 puncak inspirasi. Ekspirasi sedikit lebih lama. */
export const gelombangNapas = (fase: number, tarik = 0.42) => { const x = ((fase % 1) + 1) % 1; return x < tarik ? halus(x / tarik) : 1 - halus((x - tarik) / (1 - tarik)); };
/** acak tetap: hasil sama untuk benih sama, supaya animasi bisa digeser maju mundur */
export const acak = (i: number, j = 0) => { const s = Math.sin(i * 127.1 + j * 311.7 + 74.7) * 43758.5453; return s - Math.floor(s); };
