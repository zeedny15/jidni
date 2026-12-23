import type { N, Naskah } from './alat';
import { alveolusBersih, beta2, dinding, enzim, oksigen, parasetamol, ribosom30, ribosom50 } from './obat';

const epitelSehat: N = { s: 'epitel', dari: { debu: 0.6 }, k: 'blok', l: ['silia', 'goblet', 'lendir', 'epitel'], t: 'F2.1.1-2', j: 'Silia menyapu lendir ke atas' };
const alveolusSehat = (t = 'F3.1.1-2', j = 'Alveolus luas dan bersih'): N => ({ s: 'alveolus', k: 'gugus', l: ['alveolus', 'bronkiolus', 'kapiler'], t, j });
const bayi = { tali: 1, bengkak: 0.85, lendir: 0.9, sumbat: 0.6, sel: 1, merah: 0.7 };
const padat = { isi: 1, luas: 0.75, jenisCair: 0, neutro: 0.8, kuman: 0.6, merah: 0.7 };
const TB = { lilin: 1, mikolat: 1, arabino: 1, dinding: 1 };
export default {
  bronkitis: {
    normal: [epitelSehat, { s: 'bronkus', k: 'potong', l: ['epitel', 'rawan', 'otot', 'lumen'], t: 'F2.1.0', j: 'Dinding bronkus yang sehat' }],
    sakit: [
      { s: 'epitel', dari: { virus: 0 }, p: { virus: 1 }, k: 'blok', l: ['virus', 'silia', 'epitel'], t: 'L1', d: 7, tr: 4 },
      { s: 'epitel', p: { rusak: 0.85, silia: 0.15 }, k: 'blok', l: ['selLepas', 'siliaMati', 'basal'], t: 'L2', d: 8, tr: 5 },
      { s: 'bronkus', dari: { sel: 0.4 }, p: { bengkak: 0.75, merah: 0.9, sel: 1 }, k: 'potong', l: ['mukosa', 'radangSel', 'lumen'], t: 'L3', d: 8, tr: 5 },
      { s: 'epitel', dari: { rusak: 0.6, silia: 0.25, lendir: 0.4, goblet: 0.2 }, p: { goblet: 1, lendir: 1 }, k: 'blok', l: ['goblet', 'lendir', 'siliaMati'], t: 'L4+P0.1', tr: 5 },
      { s: 'epitel', p: { saraf: 1, debu: 0.7 }, k: 'dekat', l: ['saraf', 'debu', 'selLepas'], t: 'L5+P1.1-2', j: 'Batuk', tr: 5 },
      { s: 'alveolus', k: 'gugus', l: ['alveolus', 'bronkiolus', 'darahKaya'], t: 'C', j: 'Alveolus tetap bersih' },
    ],
    terapi: [
      { s: 'epitel', dari: { rusak: 0.6, silia: 0.35, lendir: 1, goblet: 1, kental: 1, obat: 0 }, p: { obat: 1, kental: 0.05, lendir: 0.6 }, k: 'blok', l: ['obat', 'lendir', 'silia'], t: 'O1', tr: 5 },
      { s: 'bronkus', dari: { kontraksi: 0.7, bengkak: 0.6, lendir: 0.5, merah: 0.6 }, p: { obat: 1, kontraksi: 0.05, bengkak: 0.25, lendir: 0.2 }, k: 'potong', l: ['otot', 'lumen', 'obat'], t: 'O2.0-1', tr: 5 },
      { s: 'epitel', dari: { rusak: 0.85, silia: 0.15, lendir: 0.8, saraf: 0.8 }, p: { rusak: 0, silia: 1, lendir: 0.38, saraf: 0 }, k: 'blok', l: ['epitel', 'silia', 'lendir'], t: 'K', j: 'Epitel tumbuh lagi', tr: 7 },
    ],
    obat: [
      [{ s: 'epitel', dari: { saraf: 1, rusak: 0.8, silia: 0.2 }, k: 'dekat', l: ['saraf', 'selLepas'] }, { s: 'otak', dari: { sinyal: 1, balas: 1, obat: 0 }, p: { obat: 1, balas: 0.05 }, k: 'dekat', l: ['pusatBatuk', 'obat', 'motor'], tr: 5 }],
      [{ s: 'epitel', dari: { lendir: 1, kental: 1, goblet: 1, silia: 0.6 }, p: { obat: 1, kental: 0.05 }, k: 'dekat', l: ['lendir', 'silia', 'obat'], tr: 5 }, { s: 'bronkus', dari: { lendir: 0.9, dahak: 0 }, p: { dahak: 1, lendir: 0.2 }, k: 'potong', l: ['lendir', 'lumen'], tr: 5 }],
      beta2({ kontraksi: 0.8, bengkak: 0.4, lendir: 0.4, merah: 0.5 }),
      parasetamol(),
      [{ s: 'bakteri', dari: { obat: 0, sasaran: 0, mikolat: 0, arabino: 0 }, p: { obat: 1, dinding: 0.55, air: 1, bengkak: 1, pecah: 0.6 }, k: 'depan', l: ['dinding', 'obat', 'pecah'], j: 'Sasaran ada pada bakteri', tr: 6 }, { s: 'epitel', dari: { virus: 1, obat: 0, rusak: 0.3 }, p: { obat: 1 }, k: 'blok', l: ['virus', 'obat', 'epitel'], j: 'Pada virus tidak ada sasaran', tr: 5 }],
    ] },
  pertusis: {
    normal: [epitelSehat, { s: 'tenggorok', dari: { potong: 1, udara: 1 }, k: 'laring', l: ['glotis', 'pita', 'trakea'], t: 'F2.0.1', j: 'Udara melewati glotis yang terbuka' }],
    sakit: [
      { s: 'epitel', dari: { kuman: 0, jenisKuman: 0 }, p: { kuman: 1 }, k: 'dekat', l: ['kuman', 'silia', 'epitel'], t: 'L1', d: 8, tr: 5 },
      { s: 'epitel', p: { toksin: 0.7, silia: 0.1, rusak: 0.5 }, k: 'blok', l: ['siliaMati', 'toksin', 'selLepas'], t: 'L2', d: 8, tr: 5 },
      { s: 'reseptor', dari: { warna: 1, sinyal: 0.1, toksinGi: 0 }, p: { toksinGi: 1, sinyal: 1 }, k: 'dalam', l: ['toksinGi', 'gi', 'camp', 'dalam'], t: 'L3', d: 9, tr: 5 },
      { s: 'epitel', dari: { kuman: 1, silia: 0.1, rusak: 0.5, lendir: 0.5 }, p: { lendir: 1, kental: 1, goblet: 1, saraf: 0.7 }, k: 'blok', l: ['lendir', 'saraf', 'kuman'], t: 'L4+P0.0', tr: 5 },
      { s: 'dada', dari: { iga: 0, kepala: 1, otot: 0.9, napas: 1, laju: 4, udara: 1, co2: 1 }, p: { hentak: 0.7 }, k: 'depan', l: ['diafragma', 'interkostal', 'trakea'], t: 'P0.1', j: 'Rentetan batuk tanpa jeda', tr: 2 },
      { s: 'tenggorok', dari: { potong: 1, udara: 1, buka: 0.2, lendir: 0.5, putar: 0, radang: 0.4, laju: 1.6 }, p: { putar: 1 }, k: 'laring', l: ['stridorW', 'glotis', 'trakea'], t: 'L5+P0.2', tr: 4 },
      { s: 'pembuluh', dari: { limfo: 0.2, sumbatLimfo: 0 }, p: { sumbatLimfo: 1, limfo: 1 }, k: 'depan', l: ['limfosit', 'darah', 'endotel'], t: 'P1.0-1', j: 'Limfosit menumpuk di darah', tr: 6 },
      { s: 'alveolus', dari: { sumbat: 0, udara: 0.8 }, p: { sumbat: 1, udara: 0.15, kolaps: 0.4 }, k: 'gugus', l: ['sumbat', 'darahMiskin', 'darahTetap'], t: 'P2', j: 'Pada bayi: apnea dan sianosis', tr: 5 },
    ],
    terapi: [
      { s: 'ribosom', dari: { blok50: 0 }, p: { blok50: 1 }, k: 'dekat', l: ['obat50', 'berhenti', '50s'], t: 'O0', tr: 4 },
      { s: 'epitel', dari: { kuman: 1, toksin: 0.8, silia: 0.15, lendir: 1, rusak: 0.5 }, p: { kuman: 0.03, toksin: 0.2 }, k: 'blok', l: ['kuman', 'siliaMati', 'lendir'], t: 'K', j: 'Kuman hilang, silia belum pulih', tr: 5 },
      { s: 'epitel', p: { silia: 1, rusak: 0, lendir: 0.38, toksin: 0, kental: 0 }, k: 'blok', l: ['silia', 'lendir', 'epitel'], t: 'F2.1.1', j: 'Setelah silia tumbuh, lendir tersapu lagi', tr: 6 },
    ],
    obat: [
      ribosom50({ s: 'epitel', dari: { kuman: 1, toksin: 0.8, silia: 0.15, rusak: 0.5 }, p: { kuman: 0.03, toksin: 0 }, k: 'blok', l: ['kuman', 'toksin', 'epitel'], tr: 5 }),
      [...enzim(2, []), { s: 'bakteri', dari: { dna: 0, obat: 0, sasaran: 1, mikolat: 0, arabino: 0 }, p: { dna: 1 }, k: 'depan', l: ['dna', 'dnaPutus', 'dinding'], tr: 5 }],
      [{ s: 'dada', dari: { iga: 0, kepala: 1, napas: 0.3, laju: 3.5, hentak: 0.6, udara: 0 }, k: 'depan', l: ['diafragma', 'trakea'] }, { s: 'alveolus', dari: { udara: 0.3, o2lebih: 0 }, p: { o2lebih: 1, udara: 1 }, k: 'gugus', l: ['alveolusSehat', 'darahKaya', 'bronkiolus'], tr: 5 }],
      [{ s: 'dada', dari: { iga: 0, kepala: 1, napas: 0.8, laju: 3, hentak: 0.6 }, k: 'depan', l: ['diafragma', 'trakea'], j: 'Batuk menekan lambung' }, { s: 'pembuluh', dari: { darah: 0.35, radius: 0.85 }, p: { darah: 1, radius: 1.05 }, k: 'depan', l: ['darah', 'endotel'], j: 'Cairan tetap masuk', tr: 5 }],
    ] },
  bronkiolitis: {
    normal: [{ s: 'bronkiolus', dari: { tali: 1, udara: 1 }, k: 'potong', l: ['epitel', 'otot', 'lumen'], t: 'F2.2.2', j: 'Bronkiolus yang terbuka' }, alveolusSehat()],
    sakit: [
      { s: 'dada', dari: { iga: 0, paru: 0.3, kepala: 1, udara: 1, saluran: 0.7, pembuluh: 0.15, jantung: 0.3 }, k: 'penuh', l: ['hidung', 'trakea', 'bronkiolus'], t: 'L1', d: 8 },
      { s: 'epitel', dari: { virus: 0.8 }, p: { rusak: 0.85, silia: 0.15 }, k: 'blok', l: ['virus', 'selLepas', 'siliaMati'], t: 'L2', d: 8, tr: 5 },
      { s: 'bronkiolus', dari: { tali: 1, udara: 1 }, p: { ...bayi, sumbat: 0.75 }, k: 'potong', l: ['selMati', 'mukosa', 'lendir', 'otot'], t: 'L3', d: 9, tr: 6 },
      { s: 'bronkiolus', dari: { ...bayi, udara: 1, laju: 1.5 }, p: { kolapsEksp: 1, jebak: 1 }, k: 'samping', l: ['udaraTerjebak', 'dinding', 'lendir'], t: 'L4+P1.0-1', tr: 4 },
      { s: 'dada', dari: { iga: 0, kepala: 1, napas: 0.6 }, p: { kembang: 1, napas: 0.35, laju: 2.4, otot: 1 }, k: 'depan', l: ['paruKa', 'paruKi', 'diafragma'], t: 'P2.0-1', j: 'Bayi bernapas lebih cepat, lalu lelah', tr: 5 },
      { s: 'alveolus', dari: { sumbat: 0.6, udara: 0.6 }, p: { sumbat: 1, kolaps: 0.9, udara: 0.4 }, k: 'gugus', l: ['kolaps', 'sumbat', 'darahTetap', 'alveolusSehat'], t: 'L5+P1.2', tr: 5 },
    ],
    terapi: [
      { s: 'alveolus', dari: { sumbat: 0.8, kolaps: 0.6, udara: 0.35, o2lebih: 0 }, p: { o2lebih: 1 }, k: 'gugus', l: ['alveolusSehat', 'darahKaya', 'sumbat'], t: 'O1', tr: 5 },
      { s: 'bronkiolus', dari: { ...bayi, udara: 1, obat: 0 }, p: { obat: 1 }, k: 'potong', l: ['otot', 'mukosa', 'selMati', 'obat'], t: 'O4', j: 'Salbutamol bekerja di otot, sumbatannya bukan otot', tr: 5 },
      { s: 'bronkiolus', dari: { ...bayi, udara: 1 }, p: { bengkak: 0.05, lendir: 0.12, sumbat: 0, sel: 0.05, merah: 0.05 }, k: 'potong', l: ['epitel', 'lumen', 'otot'], t: 'K', j: 'Sumbatan hilang saat epitel pulih', tr: 7 },
    ],
    obat: [
      [{ s: 'tenggorok', dari: { potong: 1, lendir: 1, radang: 0.5, obat: 0, udara: 0.2 }, p: { obat: 1, lendir: 0.4 }, k: 'sagital', l: ['hidung', 'nasofaring', 'obat'], tr: 5 }, { s: 'tenggorok', p: { lendir: 0.05, udara: 1, obat: 0.2 }, k: 'sagital', l: ['hidung', 'udara', 'trakea'], tr: 4 }],
      oksigen({ sumbat: 0.8, kolaps: 0.6, udara: 0.35 }),
      [{ s: 'dada', dari: { iga: 0, kepala: 1, kembang: 0.8, napas: 0.35, laju: 2.6, otot: 1, udara: 1 }, k: 'depan', l: ['trakea', 'diafragma'] }, { s: 'epitel', dari: { lendir: 1, kental: 1, silia: 0.5 }, p: { kental: 0.1, lendir: 0.6 }, k: 'blok', l: ['lendir', 'silia', 'kapiler'], tr: 5 }],
      parasetamol(),
      [{ s: 'bronkiolus', dari: { ...bayi, udara: 1, obat: 0 }, p: { obat: 1 }, k: 'potong', l: ['obat', 'otot'], j: 'Sasaran obat: otot polos', tr: 5 }, { s: 'bronkiolus', k: 'dekat', l: ['lendir', 'mukosa', 'selMati'], j: 'Sumbatannya tetap ada' }],
    ] },
  pneumonia: {
    normal: [alveolusSehat(), { s: 'membran', k: 'depan', l: ['o2', 'co2', 'kapiler', 'makrofag'], t: 'F7.0.1-3', j: 'Oksigen masuk, karbon dioksida keluar' }],
    sakit: [
      { s: 'dada', dari: { iga: 0, paru: 0.3, kepala: 1, isiMulut: 0, pembuluh: 0.15, jantung: 0.3, saluran: 0.7 }, p: { isiMulut: 1 }, k: 'depan', l: ['faring', 'trakea', 'lobusBawahKa'], t: 'L1', d: 8, tr: 6 },
      { s: 'alveolus', dari: { kuman: 0, makro: 0.6 }, p: { kuman: 1, neutro: 0.8, merah: 0.5 }, k: 'dekat', l: ['kuman', 'makrofag', 'neutrofil'], t: 'L2', d: 8, tr: 5 },
      { s: 'membran', dari: { bocor: 0, kuman: 0.6 }, p: { bocor: 1, protein: 1, cairan: 0.7, neutro: 0.7 }, k: 'serong', l: ['bocor', 'protein', 'cairan', 'neutrofil'], t: 'L3', d: 8, tr: 5 },
      { s: 'alveolus', dari: { ...padat, isi: 0.1, luas: 0.4 }, p: { ...padat }, k: 'gugus', l: ['cairan', 'neutrofil', 'alveolus'], t: 'L4', d: 9, tr: 6 },
      { s: 'dada', dari: { iga: 0, kepala: 1, lesi: 0, jenisLesi: 0 }, p: { lesi: 1 }, k: 'lateralKa', l: ['lobusBawahKa', 'paruKa', 'trakea'], t: 'P0.0-3', j: 'Paru yang padat menjelaskan semua temuan', tr: 5 },
      { s: 'alveolus', dari: { ...padat, jenisCair: 3, erit: 1, neutro: 0.2 }, p: { jenisCair: 2, erit: 0, neutro: 1 }, k: 'dekat', l: ['neutrofil', 'isi', 'kuman'], t: 'P1', j: 'Dari merah menjadi kelabu', tr: 8 },
      { s: 'alveolus', dari: { ...padat, udara: 0.4 }, k: 'gugus', l: ['darahMiskin', 'darahTetap', 'isi'], t: 'L5+P2.0', d: 9 },
    ],
    terapi: [
      { s: 'bakteri', dari: { obat: 0, sasaran: 0, mikolat: 0, arabino: 0 }, p: { obat: 1, dinding: 0.55, air: 1, bengkak: 1, pecah: 0.6 }, k: 'depan', l: ['dinding', 'obat', 'pecah'], t: 'O0', tr: 6 },
      { s: 'alveolus', dari: { ...padat, o2lebih: 0, udara: 0.5 }, p: { o2lebih: 1 }, k: 'gugus', l: ['alveolusSehat', 'darahKaya', 'isi'], t: 'O4', tr: 5 },
      { ...alveolusBersih({ luas: 0.75 }), t: 'K', j: 'Alveolus bersih lagi', tr: 6 },
    ],
    obat: [
      dinding(alveolusBersih()),
      [{ s: 'pembuluh', dari: { obat: 0 }, p: { obat: 1 }, k: 'depan', l: ['obat', 'darah', 'endotel'], j: 'Obat masuk lewat vena', tr: 4 }, dinding()[1], alveolusBersih()],
      [{ s: 'bakteri', dari: { tanpaDinding: 1, obat: 0, sasaran: 3, mikolat: 0, arabino: 0 }, p: { obat: 1 }, k: 'depan', l: ['tanpa', 'membran', 'ribosom'], tr: 4 }, { s: 'ribosom', dari: { blok50: 0 }, p: { blok50: 1 }, k: 'dekat', l: ['obat50', 'berhenti', '50s'], tr: 4 }, alveolusBersih()],
      [...ribosom30(), { s: 'bakteri', dari: { obat: 0, sasaran: 0, mikolat: 0, arabino: 0, lapis2: 1 }, p: { obat: 1, dinding: 0.55 }, k: 'dekat', l: ['obat', 'dindingRusak', 'ribosom'], tr: 5 }],
      oksigen({ ...padat, udara: 0.45 }),
    ] },
  'tb-paru': {
    normal: [alveolusSehat('F3.2.1-2', 'Makrofag menjaga alveolus'), { s: 'sel', dari: { jenis: 1, basil: 0.35, menyatu: 0, tumbuh: 0 }, p: { menyatu: 1, basil: 0.05 }, k: 'depan', l: ['makrofag', 'fagosom', 'lisosom'], t: 'F3.2.2', j: 'Kuman biasa dicerna di dalam makrofag', tr: 5 }],
    sakit: [
      { s: 'alveolus', dari: { kuman: 0, makro: 0.6 }, p: { kuman: 0.5, makro: 1 }, k: 'dekat', l: ['kuman', 'makrofag', 'alveolus'], t: 'L1', d: 8, tr: 5 },
      { s: 'sel', dari: { jenis: 1, basil: 0.6, menyatu: 0, tumbuh: 0, lisosom: 1 }, p: { basil: 1, tumbuh: 1 }, k: 'depan', l: ['fagosom', 'basil', 'lisosom', 'gagal'], t: 'L2', d: 9, tr: 5 },
      { s: 'granuloma', dari: { makro: 0.2, limfo: 0, kaseosa: 0, basil: 0.4 }, p: { makro: 1, limfo: 1 }, k: 'depan', l: ['makrofag', 'limfosit', 'basil'], t: 'L3', d: 9, tr: 6 },
      { s: 'granuloma', p: { kaseosa: 1, basil: 0.25 }, k: 'depan', l: ['kaseosa', 'kapsul', 'basil'], t: 'L4', d: 8, tr: 5 },
      { s: 'dada', dari: { iga: 0, paru: 0.4, kepala: 1, tb: 1, pembuluh: 0.2, jantung: 0.4 }, k: 'karina', l: ['lesiTb', 'hilus', 'paruKi'], t: 'P0.0-1', j: 'Kompleks Ghon' },
      { s: 'dada', p: { tb: 3 }, k: 'apeks', l: ['lesiTb', 'apeksKa', 'paruKi'], t: 'P1', j: 'Bangun lagi di apeks paru', tr: 6 },
      { s: 'granuloma', dari: { makro: 1, limfo: 1, kaseosa: 1, basil: 0.3 }, p: { cair: 1, pecah: 1, basil: 1, udara: 1 }, k: 'bronkus', l: ['kavitas', 'keluar', 'bronkus', 'basil'], t: 'L5+P2.0-1', tr: 7 },
      { s: 'granuloma', p: { darah: 1 }, k: 'depan', l: ['darah', 'kavitas', 'bronkus'], t: 'P2.2', j: 'Kavitas mengikis pembuluh', tr: 4 },
    ],
    terapi: [
      { s: 'bakteri', dari: { ...TB, obat: 0, sasaran: 0 }, p: { obat: 1, mikolat: 0, arabino: 0.15, dinding: 0.6 }, k: 'dekat', l: ['mikolat', 'arabino', 'obat'], t: 'O0', tr: 7 },
      { s: 'enzim', dari: { jenis: 3, kerja: 1, hambat: 0 }, p: { hambat: 1 }, k: 'depan', l: ['enzim3', 'obat3', 'hasil3'], t: 'O1', tr: 4 },
      { s: 'sel', dari: { jenis: 1, basil: 1, asam: 1, obat: 0 }, p: { obat: 1, basil: 0.1 }, k: 'depan', l: ['asam', 'basil', 'obat', 'fagosom'], t: 'O2.0', tr: 5 },
      { s: 'granuloma', dari: { makro: 1, limfo: 1, kaseosa: 1, cair: 1, pecah: 1, basil: 1, obat: 0 }, p: { obat: 1, basil: 0, sembuh: 1 }, k: 'depan', l: ['obat', 'kapsul', 'bronkus'], t: 'K', j: 'Beberapa obat, waktu yang cukup', tr: 7 },
    ],
    obat: [
      [{ s: 'bakteri', dari: { ...TB, obat: 0, sasaran: 0 }, p: { obat: 1, mikolat: 0 }, k: 'dekat', l: ['mikolat', 'obat', 'dinding'], tr: 6 }, { s: 'granuloma', dari: { makro: 1, limfo: 1, kaseosa: 1, cair: 1, pecah: 1, basil: 1, udara: 1 }, p: { obat: 1, basil: 0.1 }, k: 'bronkus', l: ['basil', 'keluar', 'bronkus'], tr: 5 }],
      [...enzim(3, []), { s: 'granuloma', dari: { makro: 1, limfo: 1, kaseosa: 1, basil: 0.4 }, p: { obat: 1, basil: 0 }, k: 'depan', l: ['basil', 'kaseosa', 'obat'], tr: 5 }],
      [{ s: 'sel', dari: { jenis: 1, basil: 1, asam: 1, obat: 0 }, k: 'depan', l: ['asam', 'basil', 'fagosom'] }, { s: 'sel', p: { obat: 1, basil: 0.1 }, k: 'dekat', l: ['obat', 'basil', 'fagosom'], tr: 5 }],
      [{ s: 'bakteri', dari: { ...TB, obat: 0, sasaran: 0 }, p: { obat: 1, arabino: 0, mikolat: 0.45 }, k: 'dekat', l: ['arabino', 'obat', 'mikolat'], tr: 6 }, { s: 'bakteri', dari: { ...TB, obat: 1, sasaran: 0, arabino: 0, mikolat: 0.3 }, p: { dinding: 0.55, pecah: 0.6 }, k: 'depan', l: ['pecah', 'dna'], tr: 5 }],
      [{ s: 'enzim', dari: { jenis: 5, kerja: 1, hambat: 0 }, p: { kerja: 0.08 }, k: 'depan', l: ['enzim5', 'bahan5'], j: 'Vitamin B6 habis terpakai', tr: 6 }, { s: 'enzim', p: { kerja: 1 }, k: 'depan', l: ['enzim5', 'bahan5'], j: 'Vitamin B6 diganti', tr: 4 }],
    ] },
} satisfies Record<string, Naskah>;
