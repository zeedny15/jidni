import { fisiologi, kalimat, penyakit, polos, type HalFisiologi, type Penyakit } from '../lib/isi';
import { susunGaris, type Fase, type Garis, type Kam, type Langkah, type Param, type Sumber, type Teks } from '../three/inti';
import { muatAwal } from '../set/daftar';

/** Satu bidikan. `t` menunjuk ke teks PDF: L1 langkah patofisiologi 1, P0.2 paragraf 0 kalimat 2, K kotak, D0 definisi, O3 alasan obat 3, G1.0 butir 0 di bagian 1 tab kapan curiga, U2 urutan penanganan, F3.0.1 fisiologi hal. 3 paragraf 0 kalimat 1. */
export interface N { s: string; p?: Param; dari?: Param; k: string | Kam; l?: string[]; t?: string; j?: string; d?: number; tr?: number }
export interface Naskah { normal: N[]; sakit: N[]; terapi: N[]; /** satu klip per baris tabel fungsi obat */ obat: N[][] }

const src0 = (a: Sumber | undefined): Sumber | undefined => a;
function ambil(kode: string, isi: Penyakit | null, fis: HalFisiologi[]): Teks {
  const m = /^([LPKDOFCGU])(\d*)(?:\.(\d+|K))?(?:\.(\d+)(?:-(\d+))?)?(?:-(\d+))?$/.exec(kode); if (!m) throw new Error('Penunjuk teks salah: ' + kode); const [, jenis, a, b, c, d, e] = m;
  const pilih = (t: string, i?: string, j?: string) => { if (i === undefined) return t; const k = kalimat(t), x = +i, y = j === undefined ? x : +j; if (!k[y]) throw new Error(`Kalimat ${kode} tidak ada`); return k.slice(x, y + 1).join(' '); };
  if (jenis === 'F') { const h = fis.find((x) => x.no === +a)!; if (b === 'K') return { judul: h.judul, teks: pilih(h.kotak!.teks, c, d), src: h.kotak!.src ?? h.src }; const q = h.paragraf[+b]; return { judul: h.judul, teks: pilih(q.teks, c, d), src: q.src ?? h.src }; }
  const T = isi!.tab, P = T.patofisiologi;
  if (jenis === 'L') { const l = P.langkah[+a - 1]; return { judul: l.judul, teks: l.teks, src: l.src }; }
  if (jenis === 'P') { const q = P.paragraf[+a]; return { judul: P.judul, teks: pilih(q.teks, b, e), src: src0(q.src ?? P.src) }; }
  if (jenis === 'K') return { judul: P.kotak?.label ?? 'Intinya', teks: pilih(P.kotak!.teks, b, e), src: P.kotak!.src ?? P.src };
  if (jenis === 'D') { const q = T.definisi.paragraf[+a]; return { judul: T.definisi.judul, teks: pilih(q.teks, b, e), src: q.src ?? T.definisi.src }; }
  if (jenis === 'C') { const q = T.definisi.kotak!; return { judul: q.label ?? T.definisi.judul, teks: pilih(q.teks, b, e), src: q.src ?? T.definisi.src }; }
  if (jenis === 'G') { const q = T.curiga.bagian[+a]; return { judul: q.judul, teks: q.isi[+b].teks, src: q.isi[+b].src ?? T.curiga.src }; }
  if (jenis === 'U') { const q = T.penanganan.urutan[+a]; return { judul: T.penanganan.judul, teks: q.teks, src: q.src ?? T.penanganan.src }; }
  const o = T.obat.baris[+a]; return { judul: polos(o.obat), teks: pilih(o.alasan, b, e), src: o.src, atas: `Masalahnya: ${polos(o.masalah)}` };
}
export function teks(kode: string, isi: Penyakit | null, fis: HalFisiologi[]): Teks { const q = kode.split('+').map((k) => ambil(k, isi, fis)); return { ...q[0], teks: q.map((x) => x.teks).join(' ') }; }

const SAMBUNG = /, (?=(?:\*\*)?(?:sehingga|maka|jadi|lalu|supaya|sambil|karena|tetapi|sedangkan|dan|termasuk|walau|bukan|tidak|bahan|padahal)\b)/;
const genap = (t: string[]) => { let buka = false; return t.map((x) => { const n = (x.match(/\*\*/g) ?? []).length; let s = buka ? '**' + x : x; if ((n + (buka ? 1 : 0)) % 2) { s += '**'; buka = true; } else buka = false; return s; }); };
/** Bagi satu alasan menjadi m bagian tanpa mengubah kata. */
export function bagi(t: string, m: number): string[] {
  let u = kalimat(t); while (u.length < m) { const i = u.map((x, j) => [x.length, j] as const).filter(([, j]) => SAMBUNG.test(u[j])).sort((a, b) => b[0] - a[0])[0]?.[1]; if (i === undefined) break; const p = u[i].search(SAMBUNG); u = [...u.slice(0, i), ...genap([u[i].slice(0, p + 1), u[i].slice(p + 2)]), ...u.slice(i + 1)]; }
  if (u.length <= m) return Array.from({ length: m }, (_, i) => u[Math.min(i, u.length - 1)]);
  const o: string[][] = Array.from({ length: m }, () => []); u.forEach((x, i) => o[Math.min(m - 1, Math.floor((i * m) / u.length))].push(x)); return o.map((x) => x.join(' '));
}
const durasi = (t: string) => Math.min(17, Math.max(6.2, polos(t).split(/\s+/).length / 2.7 + 2));
const kecil = (s: string) => { const w = s.split(' ')[0]; return /[A-Z0-9₂/].*[A-Z0-9₂/]|^[A-Z]{2}/.test(w) ? s : s[0].toLowerCase() + s.slice(1); };
export const keLangkah = (n: N, t: Teks, fase: Fase): Langkah => ({ set: n.s, p: n.p ?? {}, dari: n.dari, kam: n.k, label: n.l ?? [], fase, dur: n.d ?? durasi(t.teks), trans: n.tr ?? 3, teks: { ...t, judul: n.j ?? t.judul } });

export function langkahUtama(q: Naskah, isi: Penyakit, fis: HalFisiologi[]): Langkah[] {
  const o: Langkah[] = []; q.normal.forEach((n) => { const t = teks(n.t!, isi, fis); o.push(keLangkah(n, { ...t, atas: 'Saat sehat' }, 0)); });
  q.sakit.forEach((n, i) => { const t = teks(n.t!, isi, fis), l = keLangkah(n, t, 1), s = i ? o[o.length - 1].teks.judul : ''; l.teks.atas = s && s !== l.teks.judul ? `Karena ${kecil(s)}, maka` : i ? 'Akibatnya' : 'Awal mulanya'; o.push(l); });
  q.terapi.forEach((n) => o.push(keLangkah(n, teks(n.t!, isi, fis), 2))); return o;
}
const LANGKAH_OBAT = ['Masalahnya', 'Obat bekerja', 'Hasilnya'];
export function langkahObat(q: N[], i: number, isi: Penyakit, fis: HalFisiologi[]): Langkah[] {
  const b = isi.tab.obat.baris[i], bg = bagi(b.alasan, q.length); return q.map((n, k) => { const fase = (k === 0 && q.length > 1 ? 0 : k === q.length - 1 ? 2 : 1) as Fase; const t: Teks = n.t ? teks(n.t, isi, fis) : { judul: '', teks: bg[k], src: b.src }; return keLangkah(n, { ...t, judul: n.j ?? LANGKAH_OBAT[fase], atas: polos(b.obat) }, fase); });
}

const berkas = import.meta.glob<{ default: Record<string, Naskah> }>('./modul*.ts');
export const naskah = async (isi: { modul: number; id: string }) => { const f = berkas[`./modul${isi.modul}.ts`]; const q = f ? (await f()).default[isi.id] : undefined; if (!q) throw new Error('Adegan belum ada: ' + isi.id); return q; };
export interface Cerita { isi: Penyakit; utama: Garis; klip: Garis[]; naskah: Naskah }
const simpan = new Map<string, Promise<Cerita>>();
export function cerita(id: string): Promise<Cerita> {
  let c = simpan.get(id); if (c) return c;
  c = (async () => { const [isi, f] = await Promise.all([penyakit(id), fisiologi()]); const q = await naskah(isi), semua = [...q.normal, ...q.sakit, ...q.terapi, ...q.obat.flat()]; const awal = await muatAwal(semua.map((n) => n.s)); return { isi, naskah: q, utama: susunGaris(langkahUtama(q, isi, f.halaman), awal), klip: q.obat.map((o, i) => susunGaris(langkahObat(o, i, isi, f.halaman), awal)) }; })();
  simpan.set(id, c); c.catch(() => simpan.delete(id)); return c;
}
