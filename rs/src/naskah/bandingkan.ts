import { fisiologi, penyakit, type HalFisiologi, type Penyakit } from '../lib/isi';
import { muatAwal } from '../set/daftar';
import { susunGaris, type Garis, type Langkah, type Param, type Teks } from '../three/inti';
import { teks } from './alat';

/** Satu sisi: keadaan normal, sakit, setelah terapi pada set yang sama. `t` penunjuk teks PDF, boleh diawali "penyakit:". */
interface Sisi { s: string; n: Param; a: Param; z: Param; l: [string[], string[], string[]]; t: [string, string, string]; j: [string, string, string] }
interface Tampilan { nama: string; k: string; kiri: Sisi; kanan: Sisi }
export interface Pasangan { id: string; kiri: { id: string; nama: string }; kanan: { id: string; nama: string }; tanya: string; tampilan: Tampilan[]; /** [hal yang dibandingkan, penunjuk kiri, penunjuk kanan] */ baris: [string, string, string][] }

const ards = { isi: 0.6, luas: 0.75, hialin: 1, kolaps: 0.9, merah: 0.7, neutro: 0.5, udara: 0.35 }, banjir = { isi: 0.8, luas: 0.85, jenisCair: 1, busa: 1, merah: 0.4, erit: 0.4, udara: 0.35 };
export const PASANGAN: Pasangan[] = [
  { id: 'asma-bronkiolitis', kiri: { id: 'asma', nama: 'Asma' }, kanan: { id: 'bronkiolitis', nama: 'Bronkiolitis' }, tanya: 'Sama-sama mengi. Kenapa salbutamol hanya menolong yang satu?',
    tampilan: [
      { nama: 'Potongan saluran napas', k: 'potong',
        kiri: { s: 'bronkus', n: {}, a: { kontraksi: 1, bengkak: 0.75, lendir: 0.7, merah: 0.7, eos: 0.8 }, z: { obat: 1, obat2: 1, kontraksi: 0.05, bengkak: 0.08, lendir: 0.15, merah: 0.05, eos: 0.05 }, l: [['otot', 'lumen'], ['otot', 'mukosa', 'lendir'], ['otot', 'lumen']], t: ['F2.2.2-3', 'P0.0', 'O0.1'], j: ['Bronkus terbuka', 'Otot mengerut, dinding bengkak, lendir menyumbat', 'Otot kendur lagi'] },
        kanan: { s: 'bronkiolus', n: { tali: 1, udara: 1 }, a: { tali: 1, bengkak: 0.85, lendir: 0.9, sumbat: 0.6, sel: 1, merah: 0.7 }, z: { bengkak: 0.05, lendir: 0.12, sumbat: 0, sel: 0.05, merah: 0.05 }, l: [['otot', 'lumen'], ['selMati', 'mukosa', 'lendir'], ['epitel', 'lumen']], t: ['F2.2.2-3', 'L3+P0.0', 'K'], j: ['Bronkiolus terbuka', 'Lendir dan sel mati menyumbat', 'Pulih saat epitel tumbuh lagi'] } },
      { nama: 'Saat membuang napas', k: 'samping',
        kiri: { s: 'bronkiolus', n: { tali: 1, udara: 1 }, a: { kontraksi: 0.8, bengkak: 0.6, lendir: 0.6, kolapsEksp: 1, jebak: 1 }, z: { kontraksi: 0.05, bengkak: 0.08, lendir: 0.15, kolapsEksp: 0, jebak: 0, obat: 1 }, l: [['dinding'], ['udaraTerjebak', 'dinding'], ['dinding']], t: ['F2.2.2-3', 'P1.1', 'O1.1'], j: ['Udara keluar masuk', 'Udara terjebak', 'Udara keluar lagi'] },
        kanan: { s: 'bronkiolus', n: { tali: 1, udara: 1 }, a: { bengkak: 0.85, lendir: 0.9, sumbat: 0.6, sel: 1, merah: 0.7, kolapsEksp: 1, jebak: 1 }, z: { bengkak: 0.05, lendir: 0.12, sumbat: 0, sel: 0.05, merah: 0.05, kolapsEksp: 0, jebak: 0 }, l: [['dinding'], ['udaraTerjebak', 'lendir'], ['dinding']], t: ['F2.2.2-3', 'P1.0-1', 'K'], j: ['Udara keluar masuk', 'Udara terjebak', 'Udara keluar lagi'] } },
    ],
    baris: [['Yang menyempitkan', 'P0.0', 'P0.0'], ['Siapa yang terkena', 'D2.0-1', 'D0.1'], ['Perjalanannya', 'D1.0-1', 'G0.0'], ['Yang terdengar', 'G1.0', 'G1.1'], ['Salbutamol', 'O0', 'O4'], ['Intinya', 'K', 'K']] },
  { id: 'ards-edema-paru', kiri: { id: 'ards', nama: 'ARDS' }, kanan: { id: 'edema-paru', nama: 'Edema paru kardiogenik' }, tanya: 'Sama-sama paru basah. Dindingnya bocor, atau tekanannya terlalu tinggi?',
    tampilan: [
      { nama: 'Dinding alveolus', k: 'depan',
        kiri: { s: 'membran', n: {}, a: { sitokin: 0.8, neutro: 1, bocor: 1, protein: 1, cairan: 0.7, tebal: 0.6, hialin: 1, tipe2: 0.1, surfaktan: 0, merah: 0.6 }, z: { sitokin: 0.05, neutro: 0.1, bocor: 0, protein: 0.1, cairan: 0.05, tebal: 0.1, hialin: 0.05, tipe2: 1, surfaktan: 1, merah: 0.1 }, l: [['tipe1', 'kapiler'], ['bocor', 'hialin', 'neutrofil'], ['tipe2', 'surfaktan']], t: ['F3.2.0-1', 'L3', 'P0.2'], j: ['Dinding tipis dan kering', 'Dinding bocor walau tekanannya normal', 'Sel tipe II tumbuh lagi'] },
        kanan: { s: 'membran', n: { jenisCair: 1 }, a: { tekan: 1, tebal: 1, cairan: 0.9, protein: 0.1, pecah: 0.6 }, z: { tekan: 0, tebal: 0.05, cairan: 0, protein: 0, pecah: 0 }, l: [['tipe1', 'kapiler'], ['tekanan', 'interBengkak', 'cairan'], ['kapiler', 'tipe1']], t: ['F3.2.0-1', 'L3+P0.0', 'K'], j: ['Dinding tipis dan kering', 'Tekanan mendorong cairan keluar', 'Tekanan kapiler turun lagi'] } },
      { nama: 'Gugus alveolus', k: 'gugus',
        kiri: { s: 'alveolus', n: {}, a: ards, z: { peep: 1, isi: 0.3, kolaps: 0.05, hialin: 0.5, udara: 1, merah: 0.3 }, l: [['alveolus', 'darahKaya'], ['kolaps', 'hialin'], ['peep', 'darahKaya']], t: ['F3.1.1-2', 'P1.0-1', 'O0'], j: ['Alveolus terbuka', 'Alveolus kolaps dan dilapisi membran hialin', 'PEEP menahan alveolus tetap terbuka'] },
        kanan: { s: 'alveolus', n: {}, a: banjir, z: { isi: 0.04, busa: 0, merah: 0, erit: 0, udara: 1 }, l: [['alveolus', 'darahKaya'], ['busa', 'cairan'], ['alveolus', 'darahKaya']], t: ['F3.1.1-2', 'P0.2-3', 'O2'], j: ['Alveolus terbuka', 'Busa merah muda', 'Cairan terserap kembali'] } },
    ],
    baris: [['Kenapa cairan masuk', 'D0', 'D1.0-1'], ['Isi alveolus', 'P0.1', 'P0.2-3'], ['Tanda dari jantung', 'G1.1', 'G1.1'], ['Tekanan positif', 'O0', 'O0'], ['Obat yang menyasar sebabnya', 'O2', 'O1'], ['Kuncinya', 'C', 'C']] },
  { id: 'efusi-kolaps', kiri: { id: 'efusi-pleura', nama: 'Efusi pleura' }, kanan: { id: 'aspirasi-benda-asing', nama: 'Kolaps paru' }, tanya: 'Suara napas di satu sisi sama-sama menurun. Ke mana mediastinum bergeser?',
    tampilan: [
      { nama: 'Dada dari depan', k: 'depan',
        kiri: { s: 'dada', n: { iga: 0, kepala: 1, udara: 1 }, a: { cairKi: 1, kolapsKi: 0.8, geser: -0.9, napas: 0.6, udara: 0 }, z: { cairKi: 0.12, kolapsKi: 0.08, geser: 0, napas: 1, udara: 1 }, l: [['trakea', 'paruKi'], ['cairan', 'trakea', 'paruKi'], ['paruKi', 'trakea']], t: ['F5.1.0', 'L5+D0.2', 'O0'], j: ['Paru mengikuti gerakan dada', 'Cairan mendorong ke sisi sehat', 'Cairan keluar, paru mengembang'] },
        kanan: { s: 'dada', n: { iga: 0, kepala: 1, udara: 1 }, a: { kolapsKi: 0.75, geser: 0.7, napas: 0.6, udara: 0 }, z: { kolapsKi: 0, geser: 0, napas: 1, udara: 1 }, l: [['trakea', 'paruKi'], ['paruKi', 'trakea'], ['paruKi', 'trakea']], t: ['F5.1.0', 'L4+P1', 'G2.1'], j: ['Paru mengikuti gerakan dada', 'Paru mengempis, mediastinum tertarik ke sisi sakit', 'Sumbatan diambil, paru mengembang'] } },
    ],
    baris: [['Yang terjadi', 'D0.0', 'P1.0'], ['Mediastinum', 'D0.2', 'P1.1'], ['Pemeriksaan fisik', 'G1', 'G1.1'], ['Sebabnya', 'D1', 'L4'], ['Yang harus dikeluarkan', 'O0', 'U5']] },
  { id: 'pneumonia-bronkitis', kiri: { id: 'pneumonia', nama: 'Pneumonia' }, kanan: { id: 'bronkitis', nama: 'Bronkitis akut' }, tanya: 'Sama-sama batuk dan demam. Sampai di mana radangnya?',
    tampilan: [
      { nama: 'Gugus alveolus', k: 'gugus',
        kiri: { s: 'alveolus', n: {}, a: { isi: 1, luas: 0.75, neutro: 0.8, kuman: 0.6, merah: 0.7, udara: 0.4 }, z: { isi: 0.03, neutro: 0.05, kuman: 0, merah: 0.05, udara: 1 }, l: [['alveolus', 'darahKaya'], ['isi', 'neutrofil', 'darahTetap'], ['alveolus', 'darahKaya']], t: ['F3.1.1-2', 'L4', 'O0'], j: ['Alveolus terbuka', 'Alveolus terisi eksudat', 'Alveolus bersih lagi'] },
        kanan: { s: 'alveolus', n: {}, a: {}, z: {}, l: [['alveolus', 'darahKaya'], ['alveolus', 'darahKaya'], ['alveolus', 'darahKaya']], t: ['F3.1.1-2', 'C', 'K'], j: ['Alveolus terbuka', 'Alveolus tetap bersih', 'Bronkus yang perlu waktu untuk pulih'] } },
      { nama: 'Paru kanan', k: 'lateralKa',
        kiri: { s: 'dada', n: { iga: 0, kepala: 1, jenisLesi: 0 }, a: { lesi: 1, napas: 0.7 }, z: { lesi: 0, napas: 1 }, l: [['paruKa'], ['lobusBawahKa', 'paruKa'], ['paruKa']], t: ['F2.2.2-3', 'D1.0', 'O0'], j: ['Paru berisi udara', 'Satu lobus menjadi padat', 'Lobus terisi udara lagi'] },
        kanan: { s: 'dada', n: { iga: 0, kepala: 1, paru: 0.28 }, a: {}, z: {}, l: [['trakea', 'bronkusKa'], ['trakea', 'bronkusKa'], ['trakea', 'bronkusKa']], t: ['F2.1.0', 'D0.1', 'U3'], j: ['Trakea dan bronkus', 'Radang berhenti di saluran besar', 'Batuknya reda perlahan'] } },
    ],
    baris: [['Letak radangnya', 'D0.0', 'D0'], ['Isi alveolus', 'L3', 'C.0'], ['Keadaan umum', 'G1.0', 'G1.0'], ['Yang terdengar', 'G1.1', 'G1.1'], ['Rontgen', 'G2.0', 'U1'], ['Antibiotik', 'O0', 'O4']] },
];

export interface Banding { p: Pasangan; tampilan: { nama: string; kiri: Garis; kanan: Garis }[]; baris: { hal: string; kiri: Teks; kanan: Teks }[] }
const simpan = new Map<string, Promise<Banding>>();
function baca(kode: string, isi: Penyakit, fis: HalFisiologi[]): Teks { const m = /^G(\d)$/.exec(kode); if (m) { const b = isi.tab.curiga.bagian[+m[1]]; return { judul: b.judul, teks: b.isi.map((x) => x.teks).join('. '), src: b.isi[0].src ?? isi.tab.curiga.src }; } return teks(kode, isi, fis); }
export function banding(id: string): Promise<Banding> {
  let b = simpan.get(id); if (b) return b; const p = PASANGAN.find((x) => x.id === id); if (!p) return Promise.reject(new Error('Pasangan tidak ada'));
  b = (async () => {
    const [ki, ka, f] = await Promise.all([penyakit(p.kiri.id), penyakit(p.kanan.id), fisiologi()]), awal = await muatAwal(p.tampilan.flatMap((t) => [t.kiri.s, t.kanan.s]));
    const garis = (q: Sisi, k: string, isi: Penyakit) => susunGaris([q.n, q.a, q.z].map((x, i): Langkah => ({ set: q.s, p: x, dari: i === 0 ? q.n : undefined, kam: k, label: q.l[i], fase: i as 0 | 1 | 2, dur: [6, 12, 12][i], trans: i ? 6 : 0.5, teks: { ...baca(q.t[i], isi, f.halaman), judul: q.j[i] } })), awal);
    return { p, tampilan: p.tampilan.map((t) => ({ nama: t.nama, kiri: garis(t.kiri, t.k, ki), kanan: garis(t.kanan, t.k, ka) })), baris: p.baris.map(([hal, x, y]) => ({ hal, kiri: baca(x, ki, f.halaman), kanan: baca(y, ka, f.halaman) })) };
  })(); simpan.set(id, b); b.catch(() => simpan.delete(id)); return b;
}
