import { createStore, type StoreApi } from 'zustand/vanilla';
import { LAJU, keadaan, ruasDi, type Garis, type Param, type Ruas } from './inti';
import { kurangiGerak } from './kualitas';

export interface Adegan {
  garis: Garis; t: number; main: boolean; laju: number; /** berhenti otomatis di detik ini */ henti: number | null; ruas: number; ulang: boolean;
  label: boolean; tembus: boolean; potong: { nyala: boolean; sumbu: 0 | 1 | 2; nilai: number }; sembunyi: ReadonlySet<string>; bebas: boolean; siap: boolean; galat: string | null;
  bagian: { id: string; nama: string }[]; jenis: string; latar: 'terang' | 'gelap'; /** nilai yang bisa diubah pengguna langsung di adegan */ ubah: Record<string, number>; /** angka yang dilaporkan set (grafik, dsb.) */ baca: Record<string, number>;
  /** naik setiap kali kamera diminta kembali */ resetKe: number;
}
/** Nilai yang benar-benar sedang tampil, untuk grafik di luar kanvas. */
export interface Nyata { p: Param; fase: number; t: number; set: string }
export type TokoAdegan = StoreApi<Adegan> & { aksi: ReturnType<typeof buatAksi>; nyata: Nyata; faseU?: number; dengar: Set<() => void>; /** minta panggung menggambar satu bingkai */ segarkan?: () => void };
/** Parameter naskah ditimpa nilai dari penggeser pengguna. */
export function hitung(toko: TokoAdegan, r: Ruas, t: number, d: number) {
  const { p, w } = keadaan(r, t, d), u = toko.getState().ubah; for (const k in u) p[k] = u[k];
  if ('laju' in u) { toko.faseU = (toko.faseU ?? w.fase) + d * LAJU * u.laju; w.fase = toko.faseU; } else toko.faseU = undefined; if ('fase' in u) w.fase = u.fase;
  if (toko.dengar.size) { toko.nyata = { p: { ...p }, fase: w.fase, t, set: r.set }; toko.dengar.forEach((f) => f()); } return { p, w };
}

function buatAksi(s: StoreApi<Adegan>) {
  const g = s.getState, ke = (t: number, sisa: Partial<Adegan> = {}) => { const { garis } = g(), x = Math.min(Math.max(0, t), garis.total); s.setState({ t: x, ruas: ruasDi(garis, Math.min(x, garis.total - 1e-3)).i, ...sisa }); };
  return {
    ke,
    putar: () => { const { t, garis, main } = g(); if (main) s.setState({ main: false }); else ke(t >= garis.total - 0.05 ? 0 : t, { main: true, henti: null }); },
    jeda: () => s.setState({ main: false }),
    ulangi: () => ke(0, { main: true, henti: null }),
    /** Putar satu langkah saja, lalu berhenti di akhirnya. */
    langkah: (i: number) => { const { garis } = g(), r = garis.ruas[Math.min(garis.ruas.length - 1, Math.max(0, i))]; if (kurangiGerak()) { ke(r.t1 - 0.05, { main: false, henti: null }); return; } ke(r.t0 + 0.001, { main: true, henti: r.i === garis.ruas.length - 1 ? null : r.t1 - 0.02 }); },
    geser: (d: number) => { const { garis, ruas } = g(); const i = ruas + d; if (i < 0 || i >= garis.ruas.length) return; const r = garis.ruas[i]; if (kurangiGerak()) { ke(r.t1 - 0.05, { main: false, henti: null }); return; } const lanjut = g().main && g().henti === null; ke(r.t0 + 0.001, { main: true, henti: lanjut || r.i === garis.ruas.length - 1 ? null : r.t1 - 0.02 }); },
    fase: (f: 0 | 1 | 2) => { const b = g().garis.batas[f]; if (kurangiGerak()) { ke(b[1] - 0.05, { main: false, henti: null }); return; } ke(b[0] + 0.001, { main: true, henti: null }); },
    /** Putar satu fase lalu berhenti di akhirnya. */
    satuFase: (f: 0 | 1 | 2) => { const b = g().garis.batas[f]; if (kurangiGerak()) { ke(b[1] - 0.05, { main: false, henti: null }); return; } ke(b[0] + 0.001, { main: true, henti: b[1] - 0.05 }); },
    ganti: (garis: Garis, main = !kurangiGerak()) => s.setState({ garis, t: main ? 0.001 : Math.max(0, garis.total - 0.05), ruas: main ? 0 : garis.ruas.length - 1, main, henti: null, bebas: false, ubah: {} }),
    /** Lompat ke keadaan akhir satu fase tanpa memutar (untuk perbandingan). */
    akhirFase: (f: 0 | 1 | 2) => { const b = g().garis.batas[f]; ke(b[1] - 0.05); },
    klip: (a: number, b: number) => { const { garis } = g(), r0 = garis.ruas[a], r1 = garis.ruas[Math.min(b, garis.ruas.length - 1)]; if (r0 && r1 && kurangiGerak()) ke(r1.t1 - 0.05, { main: false, henti: null }); else if (r0 && r1) ke(r0.t0 + 0.001, { main: true, henti: r1.t1 - 0.02 }); },
    sembunyikan: (id: string) => { const n = new Set(g().sembunyi); if (n.has(id)) n.delete(id); else n.add(id); s.setState({ sembunyi: n }); },
    hanya: (id: string) => { const { sembunyi, bagian } = g(); const lain = bagian.filter((b) => b.id !== id).map((b) => b.id); const sudah = !sembunyi.has(id) && lain.every((x) => sembunyi.has(x)); s.setState({ sembunyi: new Set(sudah ? [] : lain) }); },
    semua: () => s.setState({ sembunyi: new Set() }),
    kamera: () => s.setState({ bebas: false, resetKe: g().resetKe + 1 }),
    ubah: (v: Record<string, number>) => s.setState({ ubah: { ...g().ubah, ...v } }),
  };
}
export function buatAdegan(garis: Garis, awal: Partial<Adegan> = {}): TokoAdegan {
  const s = createStore<Adegan>(() => ({ garis, t: 0, main: false, laju: 1, henti: null, ruas: 0, ulang: false, label: true, tembus: false, potong: { nyala: false, sumbu: 2, nilai: 0.5 }, sembunyi: new Set<string>(), bebas: false, siap: false, galat: null, bagian: [], jenis: '', latar: 'terang', ubah: {}, baca: {}, resetKe: 0, ...awal })) as TokoAdegan; s.nyata = { p: garis.ruas[0].pA, fase: 0, t: 0, set: garis.ruas[0].set }; s.dengar = new Set();
  s.aksi = buatAksi(s); return s;
}
