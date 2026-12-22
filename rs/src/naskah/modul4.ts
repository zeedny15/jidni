import type { N, Naskah } from './alat';
import { alfa1, furosemid, oseltamivir, oksigen, parasetamol, ribosom50, steroid } from './obat';

const alveolusSehat: N = { s: 'alveolus', k: 'gugus', l: ['alveolus', 'bronkiolus', 'kapiler'], t: 'F3.1.1-2', j: 'Alveolus terbuka dan diselimuti kapiler' };
const membranSehat: N = { s: 'membran', k: 'depan', l: ['tipe1', 'tipe2', 'surfaktan', 'kapiler'], t: 'F3.2.0-1', j: 'Membran respirasi yang tipis' };
const ards = { isi: 0.6, luas: 0.75, hialin: 1, kolaps: 0.7, merah: 0.7, neutro: 0.5 };
const banjir = { isi: 0.8, luas: 0.85, jenisCair: 1, busa: 1, merah: 0.4 };
const lemah = { lemah: 0.9, bendung: 1, pompa: 0.35 };
const efusi = { iga: 0, kepala: 1, cairKi: 1, kolapsKi: 0.8, geser: -0.9, napas: 0.6 };
const bakteriPecah = (l = ['obat', 'air', 'pecah']): N => ({ s: 'bakteri', dari: { obat: 0, sasaran: 0, mikolat: 0, arabino: 0 }, p: { obat: 1, dinding: 0.55, air: 1, bengkak: 1, pecah: 0.6 }, k: 'depan', l, tr: 6 });
export default {
  ards: {
    normal: [alveolusSehat, membranSehat],
    sakit: [
      { s: 'membran', dari: { makro: 1, kuman: 0.7, sitokin: 0 }, p: { sitokin: 0.6 }, k: 'depan', l: ['makrofag', 'kuman', 'sitokin'], t: 'L1', d: 8, tr: 5 },
      { s: 'membran', p: { sitokin: 1, neutro: 1, merah: 0.6 }, k: 'depan', l: ['neutrofil', 'sitokin', 'kapiler'], t: 'L2', d: 8, tr: 5 },
      { s: 'membran', p: { bocor: 1, protein: 1, cairan: 0.7, tebal: 0.6 }, k: 'serong', l: ['bocor', 'protein', 'cairan', 'tipe1'], t: 'L3', d: 9, tr: 5 },
      { s: 'membran', p: { hialin: 1 }, k: 'depan', l: ['hialin', 'tipe1', 'cairan'], t: 'P0.1', j: 'Membran hialin melapisi alveolus', tr: 5 },
      { s: 'membran', p: { tipe2: 0, surfaktan: 0 }, k: 'tipe2', l: ['tipe2Mati', 'hialin'], t: 'L4', d: 8, tr: 5 },
      { s: 'alveolus', dari: { isi: 0.2, luas: 0.75, hialin: 0.4, kolaps: 0, merah: 0.5 }, p: { ...ards, kolaps: 0.9 }, k: 'gugus', l: ['kolaps', 'hialin', 'cairan', 'alveolusSehat'], t: 'P1.0-1', j: 'Alveolus kolaps, udara tidak sampai', tr: 6 },
      { s: 'alveolus', p: { udara: 0.35 }, k: 'gugus', l: ['darahMiskin', 'darahTetap', 'kolaps'], t: 'L5', d: 8 },
      { s: 'dada', dari: { iga: 0, kepala: 1, lesi: 0, jenisLesi: 1, napas: 0.8 }, p: { lesi: 1, napas: 0.35, laju: 2 }, k: 'depan', l: ['paruKa', 'paruKi', 'jantung'], t: 'C', j: 'Kedua paru terkena, jantungnya tidak', tr: 5 },
    ],
    terapi: [
      { s: 'alveolus', dari: { ...ards, kolaps: 0.95, peep: 0 }, p: { peep: 1, isi: 0.35 }, k: 'gugus', l: ['peep', 'alveolus', 'darahKaya'], t: 'O0', tr: 5 },
      { s: 'dada', dari: { iga: 0, kepala: 1, lesi: 0.8, jenisLesi: 1, rebah: 1, napas: 0.5, diafragma: 0 }, p: { rebah: -1, lesi: 0.4 }, k: 'rebah', l: ['posterior', 'jantung', 'trakea'], t: 'O1', tr: 6 },
      { s: 'alveolus', dari: { ...ards, peep: 0.4, tegang: 1.4, laju: 1 }, p: { tegang: 0.1, napas: 0.45 }, k: 'gugus', l: ['teregang', 'sehat', 'kolaps'], t: 'P2', j: 'Volume kecil melindungi baby lung', tr: 6 },
      { s: 'membran', dari: { sitokin: 1, neutro: 0.8, bocor: 1, protein: 0.8, cairan: 0.6, hialin: 0.6, tipe2: 0.2, surfaktan: 0.1 }, p: { sitokin: 0.05, neutro: 0.1, bocor: 0, protein: 0.1, cairan: 0.05, hialin: 0.05, tipe2: 1, surfaktan: 1 }, k: 'depan', l: ['tipe2', 'surfaktan', 'kapiler'], t: 'P0.2', j: 'Sel tipe II tumbuh lagi', tr: 7 },
    ],
    obat: [
      [{ s: 'alveolus', dari: { ...ards, kolaps: 0.95 }, k: 'gugus', l: ['kolaps', 'darahTetap'] }, { s: 'alveolus', p: { peep: 1, isi: 0.35 }, k: 'gugus', l: ['peep', 'alveolus', 'darahKaya'], tr: 5 }],
      [{ s: 'dada', dari: { iga: 0, kepala: 1, lesi: 0.9, jenisLesi: 1, rebah: 1, napas: 0.5, diafragma: 0 }, k: 'rebah', l: ['posterior', 'jantung'] }, { s: 'dada', p: { rebah: -1, lesi: 0.35 }, k: 'rebah', l: ['posterior', 'jantung', 'trakea'], tr: 6 }],
      steroid({ s: 'membran', dari: { sitokin: 1, neutro: 0.8, bocor: 1, protein: 0.8, cairan: 0.6 }, p: { sitokin: 0.05, neutro: 0.15, bocor: 0, protein: 0.1, cairan: 0.15 }, k: 'depan', l: ['kapiler', 'endotel', 'sitokin'], tr: 5 }),
      [{ s: 'membran', dari: { kuman: 1, makro: 1, sitokin: 0.9, neutro: 0.8 }, k: 'depan', l: ['kuman', 'sitokin', 'makrofag'] }, bakteriPecah(), { s: 'membran', dari: { kuman: 1, makro: 1, sitokin: 0.9, neutro: 0.8 }, p: { kuman: 0, sitokin: 0.05, neutro: 0.1 }, k: 'depan', l: ['makrofag', 'kapiler'], tr: 5 }],
      alfa1({ s: 'jantung', dari: { darah: 0.6, pompa: 0.8 }, p: { darah: 1, pompa: 1 }, k: 'kiri', l: ['aorta', 'ventrikelKiri'], j: 'Aliran ke organ kembali', tr: 4 }, { radius: 1.25, bocor: 0.7, bengkak: 0.6, merah: 0.6, darah: 0.5 }),
    ] },
  'edema-paru': {
    normal: [{ s: 'jantung', dari: { pompa: 1 }, k: 'kiri', l: ['atriumKiri', 'ventrikelKiri', 'vena', 'aorta'], t: 'F1.0.2', j: 'Jantung kiri mengalirkan darah dari paru' }, membranSehat],
    sakit: [
      { s: 'jantung', dari: { pompa: 1, lemah: 0 }, p: { lemah: 0.9, pompa: 0.35 }, k: 'kiri', l: ['pompaLemah', 'atriumKiri', 'aorta'], t: 'L1', d: 8, tr: 5 },
      { s: 'jantung', p: { bendung: 1 }, k: 'kiri', l: ['bendung', 'atriumKiri', 'vena'], t: 'L2+D1.0-1', tr: 5 },
      { s: 'dada', dari: { iga: 0, kepala: 1, paru: 0.3, bendung: 0, pompa: 0.4 }, p: { bendung: 1 }, k: 'jantung', l: ['venaPulmonalis', 'atriumKiri', 'paruKi'], t: 'P2.1', j: 'Bendungan mundur ke pembuluh paru', tr: 5 },
      { s: 'membran', dari: { tekan: 0, cairan: 0, tebal: 0 }, p: { tekan: 1, tebal: 1 }, k: 'depan', l: ['tekanan', 'interBengkak', 'kapiler'], t: 'L3+P0.0', tr: 6 },
      { s: 'membran', p: { cairan: 0.9, protein: 0.1, pecah: 0.6 }, k: 'depan', l: ['cairan', 'tekanan', 'kapiler'], t: 'L4', d: 8, tr: 6 },
      { s: 'alveolus', dari: { ...banjir, isi: 0.15, busa: 0 }, p: { ...banjir, erit: 0.4 }, k: 'dekatKanan', l: ['busa', 'cairan', 'kapiler'], t: 'P0.2-3', j: 'Cairan bercampur udara menjadi busa', tr: 6 },
      { s: 'alveolus', p: { udara: 0.3 }, k: 'gugus', l: ['darahMiskin', 'darahTetap', 'cairan'], t: 'L5', d: 8 },
      { s: 'dada', dari: { iga: 0, kepala: 1, bendung: 0.4, rebah: 0, lesi: 0.3, jenisLesi: 2, pompa: 0.5, diafragma: 0 }, p: { rebah: 1, bendung: 1, lesi: 1 }, k: 'rebah', l: ['paruKi', 'jantung', 'trakea'], t: 'P1.0', j: 'Berbaring membuat paru makin penuh', tr: 6 },
    ],
    terapi: [
      { s: 'dada', dari: { iga: 0, kepala: 1, bendung: 1, rebah: 1, lesi: 1, jenisLesi: 2, pompa: 0.5 }, p: { rebah: 0, bendung: 0.6, lesi: 0.8 }, k: 'depan', l: ['paruKa', 'jantung', 'paruKi'], t: 'P1.1', j: 'Duduk dulu', tr: 5 },
      { s: 'alveolus', dari: { ...banjir, peep: 0 }, p: { peep: 1, isi: 0.3, busa: 0.2 }, k: 'gugus', l: ['peep', 'cairan', 'darahKaya'], t: 'O0', tr: 5 },
      { s: 'pembuluh', dari: { vena: 1, radius: 0.75, obat: 0, darah: 0.7 }, p: { radius: 1.35, obat: 1, darah: 1 }, k: 'depan', l: ['lebar', 'obat', 'darah'], t: 'O1.0', tr: 5 },
      { s: 'henle', dari: { obat: 0, serap: 1, air: 0.3 }, p: { obat: 1, air: 1 }, k: 'depan', l: ['henle', 'pompa', 'obat', 'air'], t: 'O2', tr: 4 },
      { s: 'jantung', dari: lemah, p: { lemah: 0.25, bendung: 0.08, pompa: 0.85 }, k: 'kiri', l: ['atriumKiri', 'ventrikelKiri', 'aorta'], t: 'K', j: 'Bendungan terurai', tr: 6 },
      { s: 'alveolus', dari: { ...banjir, udara: 0.4 }, p: { isi: 0.04, busa: 0, merah: 0, udara: 1 }, k: 'gugus', l: ['alveolus', 'darahKaya', 'kapiler'], t: 'O2.1', j: 'Cairan paru terserap kembali', tr: 6 },
    ],
    obat: [
      [{ s: 'alveolus', dari: { ...banjir, udara: 0.35 }, k: 'gugus', l: ['cairan', 'busa', 'darahTetap'] }, { s: 'alveolus', p: { peep: 1, isi: 0.15, busa: 0.05, udara: 0.9 }, k: 'gugus', l: ['peep', 'alveolus', 'darahKaya'], tr: 5 }],
      [{ s: 'jantung', dari: lemah, k: 'kiri', l: ['bendung', 'atriumKiri', 'pompaLemah'] }, { s: 'pembuluh', dari: { vena: 1, radius: 0.75, obat: 0, darah: 0.7 }, p: { radius: 1.35, obat: 1, darah: 1 }, k: 'depan', l: ['lebar', 'obat', 'darah'], tr: 5 }, { s: 'jantung', dari: lemah, p: { bendung: 0.2, balik: 0.4, pompa: 0.7, lemah: 0.5 }, k: 'kiri', l: ['atriumKiri', 'kava', 'aorta'], tr: 5 }],
      furosemid({ s: 'membran', dari: { cairan: 0.8, tekan: 0.9, tebal: 0.9 }, p: { cairan: 0.03, tekan: 0.05, tebal: 0.05 }, k: 'depan', l: ['cairan', 'kapiler', 'tipe1'], tr: 5 }),
      alfa1(undefined, { radius: 1.3, darah: 0.45, bengkak: 0.1, merah: 0.1 }),
      [{ s: 'jantung', dari: lemah, k: 'kiri', l: ['pompaLemah', 'bendung'] }, { s: 'reseptor', dari: { warna: 3, ikat: 0, sinyal: 0 }, p: { ikat: 1, sinyal: 1 }, k: 'depan', l: ['obat', 'beta1', 'sinyal'], tr: 4 }, { s: 'jantung', dari: lemah, p: { lemah: 0.2, bendung: 0.15, pompa: 1.1, detak: 1.4, obat: 1 }, k: 'kiri', l: ['ventrikelKiri', 'aorta', 'atriumKiri'], tr: 5 }],
    ] },
  'efusi-pleura': {
    normal: [{ s: 'dada', dari: { iga: 0, kepala: 1, napas: 1, udara: 1 }, k: 'depan', l: ['paruKa', 'paruKi', 'mediastinum', 'trakea'], t: 'F5.0', j: 'Rongga pleura yang normal' }],
    sakit: [
      { s: 'dada', dari: { iga: 0.5, kepala: 1, paru: 0.8 }, k: 'basal', l: ['pleura', 'diafragma', 'iga'], t: 'L1', d: 8 },
      { s: 'pembuluh', dari: { bocor: 0, bengkak: 0.1 }, p: { bocor: 1, bengkak: 0.8, merah: 0.6 }, k: 'depan', l: ['bocor', 'edema', 'darah'], t: 'L2', d: 8, tr: 5 },
      { s: 'pembuluh', p: { limfo: 0.4, sitokin: 0.5 }, k: 'depan', l: ['bocor', 'sitokin', 'endotel'], t: 'P1.0-1', j: 'Eksudat: protein dan sel ikut keluar', tr: 4 },
      { s: 'dada', dari: { iga: 0, kepala: 1, cairKi: 0 }, p: { cairKi: 0.35, kolapsKi: 0.15 }, k: 'depan', l: ['cairan', 'paruKi', 'diafragma'], t: 'L3', d: 9, tr: 6 },
      { s: 'dada', p: { cairKi: 0.7, kolapsKi: 0.55, napas: 0.75 }, k: 'depan', l: ['cairan', 'paruKi', 'paruKa'], t: 'L4', d: 8, tr: 5 },
      { s: 'dada', p: { ...efusi }, k: 'depan', l: ['cairan', 'trakea', 'mediastinum', 'paruKa'], t: 'L5', d: 9, tr: 5 },
      { s: 'alveolus', dari: { kolaps: 0.2, luas: 1 }, p: { kolaps: 0.95, udara: 0.25 }, k: 'gugus', l: ['kolaps', 'darahTetap', 'darahMiskin'], t: 'K.0', j: 'Paru yang tertekan tidak menukar gas', tr: 5 },
    ],
    terapi: [
      { s: 'kanal', dari: { jenis: 1, ion: 1, blok: 0 }, p: { blok: 1, ion: 0.1 }, k: 'depan', l: ['kanalNa', 'natrium', 'obat'], t: 'O1', tr: 4 },
      { s: 'dada', dari: { ...efusi, iga: 1, jarum: 0 }, p: { jarum: 1 }, k: 'tusuk', l: ['jarum', 'iga'], t: 'O0.0', j: 'Torakosentesis di tepi atas iga', tr: 5 },
      { s: 'dada', dari: { ...efusi, iga: 0, jarum: 1 }, p: { cairKi: 0.12, kolapsKi: 0.08, geser: 0, napas: 1, udara: 1 }, k: 'depan', l: ['cairan', 'paruKi', 'trakea', 'mediastinum'], t: 'K', j: 'Cairan keluar, paru mengembang', tr: 8, d: 12 },
    ],
    obat: [
      [{ s: 'dada', dari: { ...efusi, iga: 0, jarum: 0 }, p: { jarum: 1 }, k: 'depan', l: ['cairan', 'paruKi', 'trakea'], tr: 3 }, { s: 'dada', p: { cairKi: 0.12, kolapsKi: 0.08, geser: 0, napas: 1, udara: 1 }, k: 'depan', l: ['paruKi', 'trakea', 'cairan'], tr: 7, d: 10 }],
      [{ s: 'kanal', dari: { jenis: 1, ion: 1, blok: 0 }, p: { blok: 1, ion: 0.1 }, k: 'depan', l: ['kanalNa', 'natrium', 'obat'], tr: 5 }, { s: 'dada', dari: { ...efusi, iga: 1, jarum: 0 }, p: { jarum: 1 }, k: 'tusuk', l: ['jarum', 'iga'], tr: 4 }],
      [{ s: 'dada', dari: { ...efusi, iga: 0 }, k: 'depan', l: ['cairan', 'paruKi'] }, { s: 'bakteri', dari: { lilin: 1, mikolat: 1, arabino: 1, obat: 0, sasaran: 0 }, p: { obat: 1, mikolat: 0, arabino: 0.15, dinding: 0.6 }, k: 'dekat', l: ['mikolat', 'arabino', 'obat'], tr: 6 }, { s: 'dada', dari: { ...efusi, iga: 0 }, p: { cairKi: 0.1, kolapsKi: 0.05, geser: 0, napas: 1 }, k: 'depan', l: ['paruKi', 'cairan', 'trakea'], tr: 7 }],
      [{ s: 'granuloma', dari: { abses: 1, basil: 0, kaseosa: 0, limfo: 0.3 }, k: 'depan', l: ['abses', 'kapsul'] }, { s: 'dada', dari: { ...efusi, iga: 0.6, jarum: 0 }, p: { jarum: 1, cairKi: 0.3, kolapsKi: 0.3, geser: -0.2 }, k: 'depan', l: ['cairan', 'paruKi'], tr: 6 }, bakteriPecah(['obat', 'air', 'pecah'])],
      furosemid({ s: 'dada', dari: { iga: 0, kepala: 1, cairKi: 0.5, kolapsKi: 0.35 }, p: { cairKi: 0.05, kolapsKi: 0 }, k: 'depan', l: ['cairan', 'paruKi'], tr: 6 }),
    ] },
  sars: {
    normal: [membranSehat, alveolusSehat],
    sakit: [
      { s: 'virus', dari: { jenis: 1, reseptor: 2, tempel: 0 }, p: { tempel: 1 }, k: 'tempel', l: ['spike', 'ace2', 'membran'], t: 'L1', d: 8, tr: 5 },
      { s: 'dada', dari: { iga: 0, kepala: 1, paru: 0.3, udara: 1, saluran: 0.8, pembuluh: 0.15, jantung: 0.3 }, k: 'penuh', l: ['hidung', 'alveolus', 'trakea'], t: 'P0.0-1', j: 'Reseptornya ada di paru bagian dalam' },
      { s: 'membran', dari: { virus: 0, ace: 1 }, p: { virus: 1 }, k: 'tipe2', l: ['virus', 'tipe2', 'surfaktan'], t: 'L2', d: 8, tr: 5 },
      { s: 'membran', p: { makro: 1, sitokin: 1, neutro: 0.8, virus: 0.35, merah: 0.6 }, k: 'depan', l: ['makrofag', 'sitokin', 'neutrofil', 'virus'], t: 'L3+P1.2', tr: 6 },
      { s: 'membran', p: { hialin: 1, tebal: 0.8, cairan: 0.6, bocor: 1, protein: 0.8, tipe2: 0.05, surfaktan: 0.1 }, k: 'serong', l: ['hialin', 'cairan', 'tipe2Mati'], t: 'L4', d: 9, tr: 6 },
      { s: 'alveolus', dari: { ...ards, kolaps: 0.3, udara: 0.6 }, p: { kolaps: 0.9, udara: 0.3 }, k: 'gugus', l: ['kolaps', 'hialin', 'darahTetap'], t: 'L5+P2', tr: 6 },
    ],
    terapi: [
      { s: 'alveolus', dari: { ...ards, udara: 0.35, o2lebih: 0 }, p: { o2lebih: 1, udara: 1, kolaps: 0.5 }, k: 'gugus', l: ['alveolusSehat', 'darahKaya', 'kolaps'], t: 'O0', tr: 5 },
      { s: 'membran', dari: { virus: 0.6, makro: 1, sitokin: 0.8, neutro: 0.6, hialin: 0.6, cairan: 0.5, tipe2: 0.2, surfaktan: 0.2 }, p: { virus: 0, sitokin: 0.05, neutro: 0.05, hialin: 0.05, cairan: 0.03, tipe2: 1, surfaktan: 1 }, k: 'depan', l: ['tipe2', 'surfaktan', 'kapiler'], t: 'K', j: 'Pantau sampai lewat minggu ke-2', tr: 7 },
    ],
    obat: [
      oksigen({ ...ards, udara: 0.4 }),
      parasetamol(),
      [bakteriPecah(['dinding', 'obat', 'pecah']), { s: 'ribosom', dari: { blok50: 0 }, p: { blok50: 1 }, k: 'dekat', l: ['obat50', 'berhenti', '50s'], tr: 4 }],
      [{ s: 'virus', dari: { virus: 1, jenis: 0, reseptor: 0, tempel: 1, masuk: 1, salin: 1, tunas: 1, lepas: 0.3 }, p: { osel: 1, lepas: 0 }, k: 'enzim', l: ['oselta', 'baru'], j: 'Pada influenza: neuraminidase terkunci', tr: 5 }, { s: 'virus', dari: { virus: 1, jenis: 1, reseptor: 2, tempel: 1 }, k: 'tempel', l: ['spike', 'ace2'], j: 'Virus SARS tidak punya enzim ini' }],
      [{ s: 'pembuluh', dari: { beku: 0, merah: 0.6, sitokin: 0.6 }, p: { beku: 1 }, k: 'depan', l: ['bekuan', 'darah', 'sitokin'], tr: 5 }, { s: 'enzim', dari: { jenis: 4, kerja: 1, hambat: 0 }, p: { hambat: 1 }, k: 'depan', l: ['enzim4', 'obat4', 'hasil4'], tr: 4 }, { s: 'pembuluh', dari: { beku: 0.35, merah: 0.4 }, p: { beku: 0, obat: 1 }, k: 'depan', l: ['darah', 'endotel', 'obat'], tr: 5 }],
    ] },
  'flu-burung': {
    normal: [{ s: 'dada', dari: { iga: 0, kepala: 1, paru: 0.3, udara: 1, saluran: 0.8, pembuluh: 0.15, jantung: 0.3 }, k: 'penuh', l: ['hidung', 'trakea', 'alveolus'], t: 'F2.0.1', j: 'Dari hidung sampai alveolus' }, alveolusSehat],
    sakit: [
      { s: 'dada', dari: { iga: 0, kepala: 1, paru: 0.3, udara: 1, saluran: 0.8, pembuluh: 0.15, jantung: 0.3 }, k: 'penuh', l: ['hidung', 'trakea', 'alveolus'], t: 'L1', d: 8 },
      { s: 'virus', dari: { jenis: 0, reseptor: 0, tempel: 0, gagal: 0 }, p: { gagal: 1 }, k: 'tempel', l: ['sialat26', 'hema', 'membran'], t: 'P0.0-1', j: 'Di hidung: reseptor alfa-2,6 tidak cocok', tr: 6 },
      { s: 'virus', dari: { jenis: 0, reseptor: 1, tempel: 0, gagal: 0 }, p: { tempel: 1 }, k: 'tempel', l: ['sialat23', 'hema', 'membran'], t: 'L2+P0.2', tr: 5 },
      { s: 'membran', dari: { virus: 0 }, p: { virus: 1 }, k: 'tipe2', l: ['virus', 'tipe2', 'surfaktan'], t: 'L3', d: 8, tr: 5 },
      { s: 'membran', p: { sitokin: 1, makro: 1, neutro: 0.9, merah: 0.7 }, k: 'depan', l: ['sitokin', 'makrofag', 'neutrofil'], t: 'L4', d: 8, tr: 5 },
      { s: 'membran', p: { bocor: 1, protein: 0.8, cairan: 0.7, hialin: 1, tipe2: 0.05, surfaktan: 0.1 }, k: 'serong', l: ['hialin', 'bocor', 'cairan'], t: 'P2.0', j: 'Sitokin berlebihan merusak alveolus', tr: 6 },
      { s: 'alveolus', dari: { ...ards, kolaps: 0.4, udara: 0.6 }, p: { kolaps: 0.9, udara: 0.3 }, k: 'gugus', l: ['kolaps', 'hialin', 'darahTetap'], t: 'L5+K', tr: 5 },
    ],
    terapi: [
      { s: 'virus', dari: { jenis: 0, reseptor: 1, tempel: 1, masuk: 1, salin: 1, tunas: 1, lepas: 0.5 }, p: { osel: 1, lepas: 0 }, k: 'enzim', l: ['oselta', 'baru', 'membran'], t: 'O0', tr: 5 },
      { s: 'virus', dari: { jenis: 0, reseptor: 1, tempel: 1, masuk: 1, salin: 1, balok: 0 }, p: { balok: 1, salin: 0.1 }, k: 'inti', l: ['balok', 'polimerase', 'rna'], t: 'O1', tr: 5 },
      { s: 'membran', dari: { virus: 1, sitokin: 0.9, neutro: 0.7, cairan: 0.6, hialin: 0.7, tipe2: 0.2, surfaktan: 0.2 }, p: { virus: 0.03, sitokin: 0.05, neutro: 0.1, cairan: 0.04, hialin: 0.05, tipe2: 1, surfaktan: 1 }, k: 'depan', l: ['tipe2', 'surfaktan', 'kapiler'], t: 'P2.1', j: 'Antivirus tetap berguna', tr: 7 },
    ],
    obat: [
      oseltamivir({ s: 'membran', dari: { virus: 1, sitokin: 0.6 }, p: { virus: 0.12, sitokin: 0.15 }, k: 'depan', l: ['virus', 'tipe2', 'kapiler'], tr: 5 }),
      [{ s: 'virus', dari: { jenis: 0, reseptor: 1, tempel: 1, masuk: 1, salin: 1, balok: 0 }, p: { balok: 1, salin: 0.1 }, k: 'inti', l: ['balok', 'polimerase', 'rna'], j: 'Penyalin gen virus terblokir', tr: 5 }, { s: 'virus', dari: { jenis: 0, reseptor: 1, tempel: 1, masuk: 1, tunas: 1, lepas: 0.4, balok: 1 }, p: { osel: 1, lepas: 0 }, k: 'enzim', l: ['oselta', 'baru'], j: 'Dua sasaran yang berbeda', tr: 5 }],
      [{ s: 'virus', dari: { jenis: 0, reseptor: 1, tempel: 0, osel: 1 }, p: { tempel: 1 }, k: 'tempel', l: ['hema', 'sialat23', 'membran'], j: 'Obat sudah ada lebih dulu', tr: 4 }, { s: 'virus', dari: { jenis: 0, reseptor: 1, tempel: 1, masuk: 1, tunas: 0.5, lepas: 0, osel: 1 }, k: 'enzim', l: ['oselta', 'baru'], j: 'Virus baru tertahan' }],
      [{ s: 'epitel', dari: { rusak: 0.8, silia: 0.15, kuman: 0, jenisKuman: 1, lendir: 0.7 }, p: { kuman: 1 }, k: 'blok', l: ['kuman', 'siliaMati', 'lendir'], tr: 5 }, bakteriPecah(), ribosom50()[1]],
      [{ s: 'alveolus', dari: { ...ards, udara: 0.35, o2lebih: 0 }, p: { o2lebih: 1, udara: 1 }, k: 'gugus', l: ['alveolusSehat', 'darahKaya', 'kolaps'], tr: 5 }, { s: 'alveolus', dari: { ...ards, peep: 0.4, tegang: 1.4 }, p: { tegang: 0.1, napas: 0.45 }, k: 'gugus', l: ['teregang', 'sehat', 'kolaps'], tr: 6 }],
    ] },
} satisfies Record<string, Naskah>;
