import { fisiologi, indeks, penyakit, polos } from './isi';
interface Butir { rute: string; bagian: string; teks: string; cari: string }
export interface Hasil { nama: string; rute: string; cocok: { rute: string; bagian: string; teks: string }[]; skor: number }
const rata = (s: string) => s.toLowerCase().replace(/[₀-₉]/g, (c) => String(c.charCodeAt(0) - 0x2080)).normalize('NFD').replace(/[\u0300-\u036f]/g, '');
interface Dok { nama: string; rute: string; cariNama: string; isi: Butir[] }
let siap: Promise<Dok[]> | null = null;
/** Muat semua materi sekali, saat pencarian pertama kali dipakai. */
function muat() {
  siap ??= (async () => {
    const semua = await Promise.all(indeks.penyakit.map((p) => penyakit(p.id))), f = await fisiologi();
    const dok = semua.map((d): Dok => {
      const isi: Butir[] = [], tambah = (tab: string, bagian: string, ...t: (string | undefined)[]) => { const teks = polos(t.filter(Boolean).join(': ')).trim(); if (teks) isi.push({ rute: `penyakit/${d.id}/${tab}`, bagian, teks, cari: rata(teks) }); }, T = d.tab;
      T.definisi.paragraf.forEach((x) => tambah('definisi', 'Definisi', x.teks)); tambah('definisi', 'Definisi', T.definisi.kotak?.teks);
      T.curiga.paragraf?.forEach((x) => tambah('curiga', 'Kapan curiga', x.teks)); T.curiga.bagian.forEach((b) => b.isi.forEach((x) => tambah('curiga', b.judul, x.teks))); tambah('curiga', 'Kapan curiga', T.curiga.kotak?.teks);
      T.patofisiologi.langkah.forEach((l) => tambah('patofisiologi', 'Patofisiologi', l.judul, l.teks)); T.patofisiologi.paragraf.forEach((x) => tambah('patofisiologi', 'Patofisiologi', x.teks)); tambah('patofisiologi', 'Patofisiologi', T.patofisiologi.kotak?.teks);
      T.obat.baris.forEach((b, i) => tambah(`obat/${i}`, 'Fungsi obat', b.obat, b.alasan)); tambah('obat', 'Fungsi obat', T.obat.kotak?.teks);
      T.dosis.baris.forEach((b) => tambah('dosis', 'Dosis', b.sel[0], b.sel.slice(1).filter(Boolean).join('. '))); tambah('dosis', 'Dosis', T.dosis.kotak?.teks);
      T.penanganan.urutan.forEach((x) => tambah('penanganan', 'Penanganan', x.teks)); T.penanganan.rujuk?.isi.forEach((x) => tambah('penanganan', T.penanganan.rujuk!.judul, x.teks)); T.penanganan.komplikasi?.forEach((x) => tambah('penanganan', 'Komplikasi', x.nama, x.alasan)); tambah('penanganan', 'Penanganan', T.penanganan.kotak?.teks);
      return { nama: d.nama, rute: `penyakit/${d.id}`, cariNama: rata(d.nama), isi };
    });
    f.halaman.forEach((h) => dok.push({ nama: `Fisiologi ${h.no}: ${h.judul}`, rute: `fisiologi/${h.no}`, cariNama: rata(h.judul), isi: [...h.paragraf, ...(h.kotak ? [h.kotak] : [])].map((x) => ({ rute: `fisiologi/${h.no}`, bagian: 'Fisiologi', teks: polos(x.teks), cari: rata(x.teks) })) }));
    return dok;
  })(); siap.catch(() => { siap = null; }); return siap;
}
export const kataCari = (q: string) => rata(q).split(/\s+/).filter((x) => x.length > 1);
/** 3 = kata utuh, 2 = kata berimbuhan -nya, 1 = awal atau tengah kata lain ("mengi" di "mengikat"). */
function nilai(teks: string, k: string[]) { let o = 3; for (const x of k) { let n = 0; for (let i = teks.indexOf(x); i >= 0 && n < 3; i = teks.indexOf(x, i + 1)) { const awal = i === 0 || !/[a-z0-9]/.test(teks[i - 1]), s = teks.slice(i + x.length); n = Math.max(n, !awal ? 1 : !/^[a-z0-9]/.test(s) ? 3 : /^nya(?![a-z])/.test(s) ? 2 : 1); } o = Math.min(o, n); } return o; }
export async function cari(q: string): Promise<Hasil[]> {
  const k = kataCari(q); if (!k.length) return []; const o: Hasil[] = [];
  for (const d of await muat()) {
    const nama = nilai(d.cariNama, k), cocok = d.isi.map((b) => ({ b, n: k.some((x) => b.cari.includes(x)) ? nilai(`${b.cari} ${d.cariNama}`, k) : 0 })).filter((x) => x.n > 0).sort((x, y) => y.n - x.n);
    if (nama || cocok.length) o.push({ nama: d.nama, rute: d.rute, cocok: cocok.map((x) => x.b), skor: [0, 40, 60, 1000][nama] + cocok.reduce((s, x) => s + [0, 0.1, 5, 6][x.n], 0) });
  } return o.sort((a, b) => b.skor - a.skor);
}
/** Potong teks menjadi bagian biasa dan bagian yang cocok, tanpa mengubah isinya. */
export function tandai(teks: string, q: string): [string, boolean][] {
  const k = kataCari(q), r = [...teks].map((c) => rata(c) || ' '), s = r.map((c) => c[0]).join(''), kena = new Uint8Array(s.length); for (const x of k) for (let i = s.indexOf(x); i >= 0; i = s.indexOf(x, i + x.length)) kena.fill(1, i, i + x.length);
  const o: [string, boolean][] = []; [...teks].forEach((c, i) => { const y = !!kena[i], l = o[o.length - 1]; if (l && l[1] === y) l[0] += c; else o.push([c, y]); }); return o;
}
