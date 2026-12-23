import type { Naskah } from './alat';
import { alfa1, beta2, dinding, enzim, muskarinik, oksigen, steroid } from './obat';

const serangan = { kontraksi: 1, bengkak: 0.75, lendir: 0.7, merah: 0.7, eos: 0.8 };
export default {
  asma: {
    normal: [
      { s: 'dada', dari: { iga: 0, napas: 1, udara: 1, kulit: 0, kepala: 1 }, k: 'depan', l: ['trakea', 'paruKa', 'paruKi', 'diafragma'], t: 'F2.2.2', j: 'Bronkus di dada yang sehat' },
      { s: 'bronkus', k: 'potong', l: ['otot', 'epitel', 'lumen', 'dinding'], t: 'F2.2.2-3', j: 'Bronkus terbuka lebar' },
    ],
    sakit: [
      { s: 'sel', dari: { jenis: 3, il4: 0, antibodi: 0 }, p: { il4: 1, antibodi: 1 }, k: 'depan', l: ['il4', 'selB', 'antibodi', 'inti'], t: 'L1', d: 9 },
      { s: 'sel', dari: { jenis: 0, ige: 0, alergen: 0, lepas: 0, il4: 0, antibodi: 0 }, p: { ige: 1, alergen: 1 }, k: 'depan', l: ['selMast', 'ige', 'alergen', 'granula'], t: 'L2', d: 10, tr: 6 },
      { s: 'sel', p: { lepas: 0.8 }, k: 'depan', l: ['histamin', 'granula', 'selMast'], t: 'L3', d: 7, tr: 4 },
      { s: 'bronkus', dari: { kontraksi: 0, sel: 1 }, p: { kontraksi: 1, bengkak: 0.3 }, k: 'potong', l: ['otot', 'lumen', 'epitel'], t: 'L3', j: 'Otot polos mengerut', d: 8, tr: 5 },
      { s: 'bronkus', p: { ...serangan }, k: 'potong', l: ['eos', 'mukosa', 'lendir', 'otot'], t: 'L4', d: 9, tr: 5 },
      { s: 'bronkus', p: { ...serangan }, k: 'dekat', l: ['otot', 'mukosa', 'lendir', 'lumen'], t: 'P0.0', j: 'Lumen menyempit karena tiga hal' },
      { s: 'bronkiolus', dari: { kontraksi: 0.8, bengkak: 0.6, lendir: 0.6, tali: 1, udara: 1 }, p: { kolapsEksp: 1, jebak: 1 }, k: 'samping', l: ['udaraTerjebak', 'dinding', 'lendir'], t: 'P1.1', j: 'Udara terjebak saat ekspirasi' },
      { s: 'dada', dari: { iga: 0, napas: 0.7, kulit: 0, kepala: 1 }, p: { kembang: 1, napas: 0.45, laju: 1.6, otot: 1, udara: 0 }, k: 'depan', l: ['paruKa', 'paruKi', 'diafragma', 'interkostal'], t: 'P1.2', j: 'Paru mengembang berlebihan', tr: 5 },
      { s: 'bronkus', dari: { kontraksi: 0.55, bengkak: 0.5, lendir: 0.5, eos: 0.6 }, p: { remodel: 1 }, k: 'potong', l: ['basal', 'otot', 'mukosa'], t: 'L5+P2.0', tr: 5 },
    ],
    terapi: [
      { s: 'bronkus', dari: { ...serangan, obat: 0 }, p: { obat: 1, kontraksi: 0.05 }, k: 'potong', l: ['obat', 'otot', 'mukosa', 'lendir'], t: 'O0.1', tr: 5 },
      { s: 'bronkus', p: { obat2: 1, bengkak: 0.08, lendir: 0.15, eos: 0.05, merah: 0.05 }, k: 'potong', l: ['eos', 'mukosa', 'lumen'], t: 'O1.1', tr: 5 },
      { s: 'dada', dari: { kembang: 1, napas: 0.45, laju: 1.6, otot: 1 }, p: { kembang: 0, napas: 1, laju: 1, otot: 0, udara: 1 }, k: 'depan', l: ['paruKa', 'paruKi', 'diafragma'], t: 'K', j: 'Napas kembali lega', tr: 5 },
    ],
    obat: [
      beta2({ kontraksi: 1, bengkak: 0.35, lendir: 0.35 }),
      steroid({ s: 'bronkus', dari: { ...serangan, kontraksi: 0.4 }, p: { obat2: 1, eos: 0.05, bengkak: 0.05, lendir: 0.14, merah: 0.05, kontraksi: 0.15 }, k: 'potong', l: ['eos', 'mukosa', 'lendir'], tr: 5 }, { s: 'bronkus', dari: { ...serangan, kontraksi: 0.4 }, k: 'potong', l: ['eos', 'mukosa', 'lendir'] }),
      [{ s: 'reseptor', dari: { warna: 0, ikat: 0, sinyal: 0 }, p: { ikat: 1, sinyal: 1 }, k: 'depan', l: ['obat', 'beta2', 'sinyal', 'gprotein'], tr: 4 }, { s: 'sel', dari: { jenis: 2, sitokin: 1, steroid: 0 }, p: { steroid: 1 }, k: 'depan', l: ['steroid', 'dna', 'sitokin'], tr: 4.5 }, { s: 'bronkus', dari: { ...serangan }, p: { obat: 1, obat2: 1, kontraksi: 0.03, eos: 0.05, bengkak: 0.05, lendir: 0.14, merah: 0.05 }, k: 'potong', l: ['otot', 'mukosa', 'lumen'], tr: 5 }],
      [{ s: 'bronkus', dari: { ...serangan, sumbat: 0.8 }, k: 'potong', l: ['sumbatan', 'mukosa', 'otot'] }, { s: 'pembuluh', dari: { bocor: 1, bengkak: 0.9, sitokin: 0.8, merah: 0.8, kortison: 0 }, p: { kortison: 1, bocor: 0, bengkak: 0.1, sitokin: 0.05, merah: 0.1 }, k: 'depan', l: ['obat', 'rapat', 'edema', 'sitokin'], tr: 5 }, { s: 'bronkus', dari: { ...serangan, sumbat: 0.8 }, p: { sumbat: 0, eos: 0.05, bengkak: 0.05, lendir: 0.14, merah: 0.05, kontraksi: 0.1 }, k: 'potong', l: ['mukosa', 'lumen', 'eos'], tr: 5 }],
    ] },
  'status-asmatikus': {
    normal: [{ s: 'bronkus', k: 'potong', l: ['otot', 'lumen', 'epitel'], t: 'F2.2.2-3', j: 'Bronkus terbuka' }, { s: 'dada', dari: { iga: 0, napas: 1, udara: 1, kepala: 1 }, k: 'depan', l: ['paruKa', 'paruKi', 'diafragma'], t: 'F4.2.0-1', j: 'Ekspirasi tenang bersifat pasif' }],
    sakit: [
      { s: 'bronkus', dari: { kontraksi: 0.3 }, p: { kontraksi: 1, bengkak: 0.9, lendir: 0.9, sumbat: 0.85, merah: 0.8 }, k: 'potong', l: ['otot', 'mukosa', 'sumbatan', 'lumen'], t: 'L1', d: 9, tr: 5 },
      { s: 'bronkiolus', dari: { kontraksi: 0.8, bengkak: 0.7, lendir: 0.7, udara: 1, laju: 1.6 }, p: { kolapsEksp: 1, jebak: 1 }, k: 'samping', l: ['udaraTerjebak', 'dinding', 'lendir'], t: 'L2', d: 9 },
      { s: 'dada', dari: { iga: 0, napas: 0.7, kepala: 1 }, p: { kembang: 1, napas: 0.35, laju: 2, otot: 1, udara: 0 }, k: 'depan', l: ['paruKa', 'paruKi', 'diafragma', 'interkostal'], t: 'L3', d: 8, tr: 5 },
      { s: 'alveolus', dari: { sumbat: 1, udara: 0.35, kembang: 0.6, laju: 2 }, k: 'gugus', l: ['sumbat', 'darahMiskin', 'darahTetap', 'alveolusSehat'], t: 'L4', d: 9 },
      { s: 'membran', dari: { co2: 1.6, o2: 0.5 }, p: { co2: 0.35 }, k: 'depan', l: ['co2', 'o2', 'udara', 'kapiler'], t: 'P0.1', j: 'Napas cepat: PaCO₂ turun dulu', tr: 5 },
      { s: 'dada', dari: { iga: 0, kembang: 1, napas: 0.35, laju: 2, otot: 1, kepala: 1 }, p: { otot: 0.45, napas: 0.2, laju: 1 }, k: 'serong', l: ['diafragma', 'interkostal', 'paruKa'], t: 'P0.2', j: 'Otot lelah: PaCO₂ tampak “normal”', tr: 6 },
      { s: 'membran', dari: { co2: 0.9, o2: 0.3 }, p: { co2: 2, asam: 0, o2: 0.15 }, k: 'depan', l: ['co2', 'kapiler', 'o2'], t: 'L5+P0.3', tr: 6 },
      { s: 'dada', dari: { iga: 0, kembang: 1, napas: 0.2, jantung: 1, paru: 0.35, detak: 1.7 }, k: 'jantung', l: ['jantung', 'kava', 'paruKi'], t: 'P1.0-1', j: 'Hiperinflasi menekan jantung' },
    ],
    terapi: [
      { s: 'reseptor', dari: { warna: 0, ikat: 0, sinyal: 0 }, p: { ikat: 1, sinyal: 1 }, k: 'depan', l: ['obat', 'beta2', 'sinyal'], t: 'O1.0', tr: 4 },
      { s: 'bronkus', dari: { kontraksi: 1, bengkak: 0.9, lendir: 0.9, sumbat: 0.85, saraf: 1, merah: 0.8 }, p: { obat: 1, kontraksi: 0.3, saraf: 0.1, lendir: 0.6, sumbat: 0.4 }, k: 'potong', l: ['otot', 'saraf', 'lendir'], t: 'O2', tr: 5 },
      { s: 'bronkus', p: { obat2: 1, bengkak: 0.1, lendir: 0.2, sumbat: 0, merah: 0.1, kontraksi: 0.05 }, k: 'potong', l: ['mukosa', 'otot', 'lumen'], t: 'O3', tr: 5 },
      { s: 'dada', dari: { kembang: 1, napas: 0.2, laju: 1.6, otot: 1, iga: 0 }, p: { kembang: 0, napas: 1, laju: 1, otot: 0, udara: 1 }, k: 'depan', l: ['paruKa', 'paruKi', 'diafragma'], t: 'K', j: 'Udara keluar lagi', tr: 5 },
    ],
    obat: [
      oksigen({ sumbat: 1, udara: 0.4, kembang: 0.4 }),
      beta2({ kontraksi: 1, bengkak: 0.8, lendir: 0.8, sumbat: 0.7, merah: 0.6 }, { obat: 1, kontraksi: 0.15, sumbat: 0.4 }),
      muskarinik({ kontraksi: 0.9, bengkak: 0.7, lendir: 0.9, saraf: 1, sumbat: 0.5 }, { kontraksi: 0.12, lendir: 0.35, sumbat: 0.1, obat: 1, saraf: 0.1 }),
      [...steroid({ s: 'reseptor', dari: { warna: 0, ikat: 1, sinyal: 0.2, steroid: 0 }, p: { steroid: 1, sinyal: 1 }, k: 'depan', l: ['steroid', 'beta2', 'sinyal'], tr: 4 }), { s: 'bronkus', dari: { kontraksi: 0.8, bengkak: 0.9, lendir: 0.9, merah: 0.8, eos: 0.7 }, p: { obat2: 1, bengkak: 0.08, lendir: 0.15, merah: 0.05, eos: 0.05, kontraksi: 0.1 }, k: 'potong', l: ['mukosa', 'lendir', 'lumen'], tr: 5 }],
      [{ s: 'kanal', dari: { jenis: 0, ion: 1, blok: 0 }, k: 'depan', l: ['kalsium', 'kanalCa', 'luar', 'dalam'] }, { s: 'kanal', p: { blok: 1, ion: 0.1 }, k: 'depan', l: ['obat', 'kalsium', 'kanalCa'], tr: 4 }, { s: 'bronkus', dari: { kontraksi: 1, bengkak: 0.6, lendir: 0.6 }, p: { kontraksi: 0.05, obat: 1 }, k: 'potong', l: ['otot', 'lumen'], tr: 5 }],
    ] },
  ppok: {
    normal: [{ s: 'alveolus', k: 'gugus', l: ['alveolus', 'bronkiolus', 'kapiler'], t: 'F3.1.1-2', j: 'Alveolus rapat dan luas' }, { s: 'bronkiolus', dari: { tali: 1, udara: 1 }, k: 'samping', l: ['tali', 'dinding', 'lumen'], t: 'P0.0', j: 'Dinding alveolus menahan bronkiolus' }],
    sakit: [
      { s: 'alveolus', dari: { neutro: 0, makro: 0, merah: 0 }, p: { neutro: 0.8, makro: 0.8, merah: 0.6 }, k: 'dekat', l: ['neutrofil', 'makrofag', 'alveolus'], t: 'L1' },
      { s: 'alveolus', p: { emfisema: 1, merah: 0.2, neutro: 0.3 }, k: 'gugus', l: ['septum', 'alveolus', 'kapiler'], t: 'L2', d: 9, tr: 6 },
      { s: 'epitel', dari: { silia: 1, lendir: 0.4, goblet: 0.2 }, p: { silia: 0.15, lendir: 1, goblet: 1, kental: 0.6, radang: 0.5 }, k: 'blok', l: ['goblet', 'lendir', 'siliaMati'], t: 'L3', d: 9, tr: 5 },
      { s: 'bronkiolus', dari: { tali: 1, taliPutus: 0, udara: 1, lendir: 0.4 }, p: { taliPutus: 1, kolapsEksp: 1, jebak: 1 }, k: 'samping', l: ['tali', 'udaraTerjebak', 'dinding'], t: 'P0.1', j: 'Bronkiolus kolaps saat ekspirasi', tr: 5 },
      { s: 'bronkiolus', p: { bengkak: 0.8, lendir: 0.9, kontraksi: 0.7, merah: 0.8, kuman: 0.7 }, k: 'potong', l: ['kuman', 'mukosa', 'lendir', 'otot'], t: 'L4', tr: 5 },
      { s: 'dada', dari: { iga: 0, kembang: 0.6, napas: 0.5, kepala: 1 }, p: { kembang: 1, napas: 0.3, laju: 1.9, otot: 1 }, k: 'depan', l: ['paruKa', 'diafragma', 'interkostal'], t: 'P1.0-1', j: 'Napas cepat dan dangkal' },
      { s: 'membran', dari: { co2: 1, o2: 0.5 }, p: { co2: 2.2, o2: 0.25 }, k: 'depan', l: ['co2', 'o2', 'kapiler'], t: 'L5', d: 8, tr: 5 },
    ],
    terapi: [
      { s: 'bronkiolus', dari: { tali: 1, taliPutus: 1, kontraksi: 0.8, bengkak: 0.7, lendir: 0.8, kolapsEksp: 1, jebak: 1, udara: 1, saraf: 1 }, p: { obat: 1, kontraksi: 0.05, jebak: 0.3, kolapsEksp: 0.45, lendir: 0.4 }, k: 'samping', l: ['obat', 'udaraTerjebak', 'dinding'], t: 'O0', tr: 5 },
      { s: 'bronkiolus', p: { obat2: 1, bengkak: 0.1, merah: 0.1, lendir: 0.2 }, k: 'potong', l: ['mukosa', 'lumen', 'otot'], t: 'O2', tr: 5 },
      { s: 'dada', dari: { iga: 0, kembang: 1, napas: 0.3, laju: 1.9, otot: 1, kepala: 1 }, p: { napas: 0.9, laju: 1, otot: 0.1, kembang: 0.55, udara: 1, co2: 1 }, k: 'depan', l: ['paruKa', 'diafragma', 'interkostal'], t: 'O4', tr: 5 },
      { s: 'membran', dari: { co2: 2.2, o2: 0.25 }, p: { co2: 1, o2: 0.7 }, k: 'depan', l: ['o2', 'co2', 'kapiler'], t: 'K', j: 'Oksigen secukupnya', tr: 5 },
    ],
    obat: [
      beta2({ tali: 1, taliPutus: 1, kontraksi: 0.9, bengkak: 0.4, lendir: 0.5, jebak: 1, udara: 1, kolapsEksp: 0.8 }, { obat: 1, kontraksi: 0.05, jebak: 0.1, kolapsEksp: 0.3 }, 'bronkiolus'),
      muskarinik(),
      steroid({ s: 'bronkus', dari: { bengkak: 0.8, lendir: 0.7, merah: 0.8, sel: 1, kontraksi: 0.3 }, p: { obat2: 1, bengkak: 0.08, lendir: 0.2, merah: 0.05, sel: 0.05, kontraksi: 0.1 }, k: 'potong', l: ['radangSel', 'mukosa', 'lumen'], tr: 5 }),
      [{ s: 'bronkus', dari: { kuman: 1, lendir: 0.9, bengkak: 0.6, merah: 0.6 }, k: 'potong', l: ['kuman', 'lendir', 'mukosa'] }, { s: 'bakteri', dari: { obat: 0, sasaran: 0, mikolat: 0, arabino: 0 }, p: { obat: 1, dinding: 0.55, air: 1, bengkak: 1, pecah: 0.6 }, k: 'depan', l: ['obat', 'air', 'pecah'], tr: 5 }, { s: 'enzim', dari: { jenis: 1, kerja: 1, hambat: 0 }, p: { hambat: 1 }, k: 'depan', l: ['enzim1', 'klavulanat', 'utuh'], tr: 4 }],
      [{ s: 'dada', dari: { iga: 0, kembang: 0.8, napas: 0.25, laju: 1.9, otot: 1, kepala: 1 }, p: { napas: 1, laju: 1, otot: 0.1, udara: 1 }, k: 'depan', l: ['paruKa', 'diafragma', 'interkostal'], tr: 5 }, { s: 'membran', dari: { co2: 2.2, o2: 0.3, tekanUdara: 0 }, p: { co2: 0.9, o2: 0.8, tekanUdara: 1 }, k: 'depan', l: ['tekananUdara', 'co2', 'udara'], tr: 5 }],
    ] },
  'aspirasi-benda-asing': {
    normal: [{ s: 'tenggorok', dari: { potong: 1, telan: 0, epiglotis: 0 }, p: { telan: 1, epiglotis: 1 }, k: 'sagital', l: ['epiTutup', 'makanan', 'esofagus', 'trakea'], t: 'F2.0.1', j: 'Saat menelan, laring tertutup', d: 9, tr: 6 }, { s: 'dada', dari: { iga: 0, paru: 0.25, udara: 1, kepala: 1 }, k: 'karina', l: ['trakea', 'karina', 'bronkusKa', 'bronkusKi'], t: 'F2.2.1', j: 'Bronkus kanan lebih tegak' }],
    sakit: [
      { s: 'tenggorok', dari: { potong: 1, telan: 0, epiglotis: 0, salah: 1 }, p: { telan: 1 }, k: 'sagitalDekat', l: ['epiglotis', 'makanan', 'glotis', 'trakea'], t: 'L1', d: 9, tr: 6 },
      { s: 'dada', dari: { iga: 0, saluran: 0.45, rawan: 0.3, pembuluh: 0.1, jantung: 0.12, paru: 0.25, benda: 0, napas: 0.7, kepala: 1 }, p: { benda: 1 }, k: 'karina', l: ['benda', 'trakea', 'bronkusKa', 'bronkusKi'], t: 'L2', d: 9, tr: 6 },
      { s: 'bronkus', dari: { benda: 1, udara: 1, jebak: 0, lendir: 0.2 }, p: { jebak: 1, kolapsEksp: 0.7 }, k: 'samping', l: ['benda', 'udaraTerjebak', 'dinding'], t: 'P0.0-2', j: 'Katup satu arah' },
      { s: 'dada', dari: { iga: 0, saluran: 0.45, rawan: 0.3, pembuluh: 0.1, jantung: 0.12, benda: 1, paru: 1, kepala: 1 }, p: { cacatNapasKa: 1, geser: 0.6, napas: 0.8 }, k: 'depan', l: ['paruKa', 'mediastinum', 'paruKi'], t: 'L3', d: 9, tr: 5 },
      { s: 'dada', p: { cacatNapasKa: 0, kolapsKa: 0.75, geser: -0.7 }, k: 'depan', l: ['paruKa', 'mediastinum', 'paruKi'], t: 'L4+P1.1', tr: 6 },
      { s: 'bronkus', dari: { benda: 1, lendir: 0.4, udara: 0 }, p: { lendir: 1, kuman: 1, bengkak: 0.8, merah: 0.9 }, k: 'ujung', l: ['benda', 'kuman', 'lendir', 'mukosa'], t: 'L5', d: 8, tr: 5 },
    ],
    terapi: [
      { s: 'dada', dari: { iga: 0, saluran: 0.45, rawan: 0.3, pembuluh: 0.1, jantung: 0.12, benda: 0.45, paru: 0.3, napas: 0.2, kolapsKa: 0, geser: 0, cacatNapasKa: 0, kepala: 1 }, p: { hentak: 1 }, k: 'depan', l: ['diafragma', 'benda', 'trakea'], t: 'O0', tr: 4 },
      { s: 'dada', p: { benda: -1, hentak: 0, napas: 1, udara: 1, paru: 1, pembuluh: 1, jantung: 1, saluran: 1, rawan: 1 }, k: 'depan', l: ['trakea', 'paruKa', 'paruKi', 'diafragma'], t: 'K.1', j: 'Udara lewat lagi', tr: 5 },
    ],
    obat: [
      [{ s: 'dada', dari: { iga: 0, saluran: 0.45, rawan: 0.3, pembuluh: 0.1, jantung: 0.12, benda: 0.3, paru: 0.3, napas: 0.1, kepala: 1 }, p: { hentak: 1 }, k: 'depan', l: ['diafragma', 'benda', 'trakea'], tr: 3 }, { s: 'dada', p: { benda: -1, hentak: 0.2, udara: 1, napas: 0.8 }, k: 'penuh', l: ['trakea', 'laring', 'diafragma'], tr: 4 }],
      oksigen({ sumbat: 0.8, udara: 0.35 }),
      alfa1({ s: 'tenggorok', dari: { potong: 1, subglotis: 0.8, radang: 0.8, pita: 0.8, udara: 0.4 }, p: { subglotis: 0.15, radang: 0.2, pita: 0.15, udara: 1, obat: 1 }, k: 'laring', l: ['pita', 'udara', 'trakea'], tr: 5 }),
      beta2({ benda: 1, kontraksi: 1, bengkak: 0.3, lendir: 0.3 }, { obat: 1, kontraksi: 0.1 }),
      [{ s: 'bronkus', dari: { benda: 1, lendir: 1, kuman: 1, bengkak: 0.8, merah: 0.8, udara: 0 }, k: 'ujung', l: ['benda', 'kuman', 'lendir'] }, ...dinding(), { s: 'bronkus', dari: { benda: 1, lendir: 1, kuman: 1, bengkak: 0.8, merah: 0.8, udara: 0 }, p: { kuman: 0, obat: 1, merah: 0.2, bengkak: 0.3, lendir: 0.5 }, k: 'ujung', l: ['benda', 'mukosa'], tr: 5 }],
    ] },
  'pneumonia-aspirasi': {
    normal: [{ s: 'tenggorok', dari: { potong: 1, telan: 0, epiglotis: 0 }, p: { telan: 1, epiglotis: 1 }, k: 'sagital', l: ['epiTutup', 'makanan', 'esofagus', 'trakea'], t: 'F2.0.1', j: 'Laring terlindung saat menelan', d: 9, tr: 6 }, { s: 'alveolus', k: 'gugus', l: ['alveolus', 'bronkiolus', 'darahKaya'], t: 'F3.K.0', j: 'Alveolus bersih' }],
    sakit: [
      { s: 'tenggorok', dari: { potong: 1, telan: 0, epiglotis: 0, salah: 1, asam: 0 }, p: { telan: 1, asam: 1 }, k: 'sagitalDekat', l: ['epiglotis', 'asam', 'trakea', 'glotis'], t: 'L1', d: 9, tr: 6 },
      { s: 'dada', dari: { iga: 0, paru: 0.3, isiMulut: 0, rebah: 0, kepala: 1 }, p: { isiMulut: 1 }, k: 'depan', l: ['trakea', 'lobusBawahKa', 'bronkusKa'], t: 'L2', j: 'Isi masuk: saat duduk', d: 9, tr: 6 },
      { s: 'dada', dari: { iga: 0, paru: 0.3, isiMulut: 0, rebah: 1, kepala: 1 }, p: { isiMulut: 1 }, k: 'rebah', l: ['trakea', 'posterior', 'lobusBawahKa'], t: 'L2', j: 'Isi masuk: saat berbaring', d: 9, tr: 6 },
      { s: 'membran', dari: { asam: 0, surfaktan: 1 }, p: { asam: 1, surfaktan: 0.1, bocor: 0.8, tipe2: 0.4, merah: 0.8, cairan: 0.4 }, k: 'depan', l: ['asam', 'tipe1', 'surfaktan', 'bocor'], t: 'L3+P0.1', tr: 6 },
      { s: 'alveolus', dari: { isi: 0, kuman: 0.1, neutro: 0, jenisCair: 0 }, p: { isi: 0.8, kuman: 1, neutro: 0.9, merah: 0.7 }, k: 'gugus', l: ['kuman', 'neutrofil', 'isi', 'darahTetap'], t: 'L4+P1.1', tr: 6 },
      { s: 'granuloma', dari: { makro: 0.6, limfo: 1, kaseosa: 0.6, basil: 0, abses: 1, cair: 0 }, p: { kaseosa: 1, cair: 1, pecah: 0.4 }, k: 'depan', l: ['abses', 'dindingAbses', 'bronkus', 'alveolus'], t: 'L5', d: 9, tr: 6 },
    ],
    terapi: [
      { s: 'bakteri', dari: { obat: 0, sasaran: 0, mikolat: 0, arabino: 0 }, p: { obat: 1, dinding: 0.55, air: 1, bengkak: 1, pecah: 0.6 }, k: 'depan', l: ['obat', 'air', 'pecah'], t: 'O0', tr: 5 },
      { s: 'alveolus', dari: { isi: 0.8, kuman: 1, neutro: 0.9, merah: 0.7, sumbat: 0.6 }, p: { isi: 0.06, kuman: 0, neutro: 0.1, merah: 0.05, makro: 0.6, sumbat: 0, o2lebih: 0.6, obat: 0.6 }, k: 'gugus', l: ['alveolus', 'makrofag', 'darahKaya'], t: 'O3', tr: 6 },
    ],
    obat: [
      [...dinding(), ...enzim(1, [], ['sulbaktam', 'utuh']).slice(1).map((n) => ({ ...n, dari: { jenis: 1, kerja: 1, hambat: 0 } }))],
      dinding(),
      [{ s: 'granuloma', dari: { makro: 0.6, limfo: 1, kaseosa: 0.9, basil: 0, abses: 1, cair: 0.8 }, k: 'depan', l: ['abses', 'dindingAbses', 'bronkus'] }, { s: 'bakteri', dari: { obat: 0, sasaran: 1, mikolat: 0, arabino: 0, dna: 0 }, p: { obat: 1, dna: 1 }, k: 'depan', l: ['obat', 'dna', 'dnaPutus'], tr: 5 }],
      [{ s: 'bronkus', dari: { lendir: 1, sumbat: 0.9, udara: 0.1 }, p: { lendir: 0.12, sumbat: 0, udara: 1 }, k: 'potong', l: ['lendir', 'lumen'], tr: 5 }, { s: 'alveolus', dari: { isi: 0.8, luas: 0.4, udara: 0.4 }, p: { o2lebih: 1, udara: 1 }, k: 'gugus', l: ['alveolusSehat', 'isi', 'darahKaya'], tr: 4 }],
      [{ s: 'membran', dari: { asam: 1, bocor: 0.7, merah: 0.8, surfaktan: 0.2, kuman: 0 }, k: 'depan', l: ['asam', 'tipe1', 'bocor'] }, { s: 'membran', p: { asam: 0, bocor: 0.05, merah: 0.1, surfaktan: 0.9 }, k: 'depan', l: ['tipe1', 'surfaktan', 'tipe2'], tr: 6 }],
    ] } } satisfies Record<string, Naskah>;
