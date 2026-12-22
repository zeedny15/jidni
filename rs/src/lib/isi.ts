import indeksMentah from '../content/indeks.json';
import type { Sumber } from '../three/inti';

export interface Butir { teks: string; src?: Sumber }
export interface Kotak extends Butir { label?: string }
export interface Tabel { kepala: string[]; baris: { sel: string[]; src?: Sumber }[] }
export interface Penyakit {
  id: string; nama: string; skdi: string; modul: number; urut: number; pdf: string; hal: [number, number];
  tab: {
    definisi: { judul: string; src: Sumber; paragraf: Butir[]; kotak?: Kotak; keterangan?: Butir[] };
    curiga: { judul: string; src: Sumber; paragraf?: Butir[]; bagian: { judul: string; isi: Butir[] }[]; kotak?: Kotak };
    patofisiologi: { judul: string; src: Sumber; langkah: { no: number; judul: string; teks: string; src: Sumber }[]; paragraf: Butir[]; kotak?: Kotak };
    obat: { judul: string; src: Sumber; pengantar?: Butir[]; kepala: string[]; baris: { masalah: string; obat: string; alasan: string; src: Sumber }[]; kotak?: Kotak };
    dosis: { judul: string; src: Sumber; pengantar?: Butir[]; kepala: string[]; baris: { sel: string[]; src: Sumber }[]; kotak?: Kotak; acuan?: string };
    penanganan: { judul: string; src: Sumber; urutan: Butir[]; rujuk?: { judul: string; isi: Butir[] }; komplikasi?: { nama: string; alasan: string; src: Sumber }[]; kotak?: Kotak };
  };
}
export interface Ringkas { id: string; nama: string; skdi: string; modul: number; urut: number; pdf: string; hal: [number, number] }
export interface HalFisiologi { no: number; judul: string; src: Sumber; paragraf: Butir[]; tabel?: Tabel[]; kotak?: Kotak; keterangan?: Butir[]; label?: string[] }
export const indeks = indeksMentah as unknown as { modul: { no: number; pdf: string; judul: string; pengantar: Butir; peringatan: Butir }[]; penyakit: Ringkas[] };
const berkas = import.meta.glob<{ default: Penyakit }>('../content/penyakit/*.json');
const simpan = new Map<string, Promise<Penyakit>>();
export function penyakit(id: string) { let p = simpan.get(id); if (!p) { const f = berkas[`../content/penyakit/${id}.json`]; p = f ? f().then((m) => m.default) : Promise.reject(new Error('Penyakit tidak ditemukan')); simpan.set(id, p); } return p; }
export const fisiologi = () => import('../content/fisiologi.json').then((m) => m.default as unknown as { pdf: string; halaman: HalFisiologi[] });

/** Pecah paragraf menjadi kalimat tanpa mengubah kata. Tanda tebal yang terpotong ditutup kembali. */
export function kalimat(t: string): string[] {
  const o = t.split(/(?<=[.?!](?:\*\*)?)\s+(?=(?:\*\*)?[A-Z0-9O₂])/); let buka = false;
  return o.map((k) => { const n = (k.match(/\*\*/g) ?? []).length; let s = buka ? '**' + k : k; const akhir = buka ? (n + 1) % 2 : n % 2; if (akhir) s += '**'; buka = !!akhir; return s; });
}
export const polos = (t: string) => t.replace(/\*\*/g, '');
