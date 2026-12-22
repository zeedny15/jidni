import { muatAwal } from '../set/daftar';
import { fisiologi, type HalFisiologi } from '../lib/isi';
import { susunGaris, type Garis, type Param } from '../three/inti';
import { keLangkah, teks, type N } from './alat';

/** Penggeser bebas: nilai 0..1 diterjemahkan ke parameter set. */
export interface Geser { id: string; nama: string; kiri: string; kanan: string; awal: number; ke: (v: number) => Param }
export interface Tempat { nama: string; n: N; p?: Param }
export type JenisGrafik = 'cabang' | 'tekanan' | 'pleura' | 'spirogram' | 'gas' | 'hb' | 'co2' | 'kendali';
export interface AdeganFis { no: number; nama: string; langkah: N[]; grafik?: JenisGrafik; coba: { ajakan: string; tempat: Tempat[]; geser?: Geser[]; bantu?: string } }

const TERANG: Param = { iga: 0, kepala: 1, udara: 1 };
const DADA: Param = { iga: 0.95, otot: 0.9, udara: 1 };
export const ADEGAN: AdeganFis[] = [
  { no: 1, nama: 'Jalan napas', langkah: [
    { s: 'dada', dari: { ...TERANG, paru: 0.35, pembuluh: 0.15, jantung: 0.3, saluran: 0.8 }, k: 'penuh', l: ['hidung', 'faring', 'laring', 'trakea'], t: 'F2.0.0', j: 'Udara luar masuk lewat hidung' },
    { s: 'tenggorok', dari: { potong: 1, udara: 1 }, k: 'sagital', l: ['hidung', 'nasofaring', 'orofaring', 'laringofaring', 'trakea'], t: 'F2.0.1', j: 'Disaring, dihangatkan, dilembapkan' },
    { s: 'dada', dari: { ...TERANG, paru: 0.2, pembuluh: 0.1, jantung: 0.12 }, k: 'karina', l: ['trakea', 'karina', 'bronkus'], t: 'F2.1.0', j: 'Cincin tulang rawan menjaga trakea terbuka' },
    { s: 'epitel', dari: { debu: 0, lendir: 0.4 }, p: { debu: 0.8 }, k: 'blok', l: ['goblet', 'silia', 'lendir', 'debu'], t: 'F2.1.1', j: 'Lendir dan silia', tr: 4 },
    { s: 'epitel', p: { debu: 1, alir: 1.7 }, k: 'dekat', l: ['debu', 'lendir', 'silia'], t: 'F2.1.2', j: 'Debu tersapu ke arah faring', tr: 3 },
    { s: 'dada', dari: { ...TERANG, paru: 0.2, pembuluh: 0.1, jantung: 0.12 }, k: 'karina', l: ['karina', 'bronkusKa', 'bronkusKi'], t: 'F2.2.0-1', j: 'Trakea bercabang dua' },
    { s: 'bronkiolus', dari: { udara: 1, kontraksi: 0, tali: 1 }, p: { kontraksi: 0.8 }, k: 'potong', l: ['otot', 'epitel', 'lumen'], t: 'F2.2.2-3', j: 'Makin ke ujung, tinggal otot polos', tr: 6 },
    { s: 'dada', dari: { ...TERANG, paru: 0.3, pembuluh: 0.12, jantung: 0.2 }, k: 'depan', l: ['trakea', 'bronkus', 'bronkiolus'], t: 'F2.K', j: 'Zona konduksi' }],
  coba: { ajakan: 'Hentikan silia dan lihat apa yang terjadi pada lendir serta debu.', tempat: [{ nama: 'Dinding trakea', n: { s: 'epitel', dari: { debu: 1, alir: 1.4, lendir: 0.4 }, k: 'blok', l: ['silia', 'lendir', 'debu'], t: 'F2.1.1-2' } }], geser: [{ id: 'silia', nama: 'Gerak silia', kiri: 'Berhenti', kanan: 'Menyapu', awal: 1, ke: (v) => ({ silia: v, lendir: 0.4 + (1 - v) * 0.55, goblet: (1 - v) * 0.5 }) }] } },

  { no: 2, nama: 'Alveolus', grafik: 'cabang', langkah: [
    { s: 'dada', dari: { ...TERANG, paru: 0.14, pembuluh: 0.06, jantung: 0.08, diafragma: 0.35 }, k: 'depan', l: ['trakea', 'bronkus', 'bronkiolus'], t: 'F3.0.0-1', j: 'Bercabang sekitar 23 kali', d: 10 },
    { s: 'alveolus', dari: { otot: 1 }, k: 'atas', l: ['bronkiolus', 'alveolus'], t: 'F3.0.2-3', j: 'Zona respirasi dimulai' },
    { s: 'alveolus', k: 'gugus', l: ['alveolus', 'kapiler', 'bronkiolus'], t: 'F3.1.0-2', j: 'Permukaan yang sangat luas' },
    { s: 'alveolus', k: 'dekatKanan', l: ['kapiler', 'darahKaya', 'alveolus'], t: 'F3.1.3', j: 'Udara dan darah bertemu', d: 8 },
    { s: 'membran', k: 'depan', l: ['tipe1', 'kapiler', 'membran'], t: 'F3.2.0-1', j: 'Dinding yang sangat tipis' },
    { s: 'membran', dari: { makro: 1, debu: 0.6 }, k: 'tipe2', l: ['tipe2', 'surfaktan', 'makrofag', 'debu'], t: 'F3.2.2', j: 'Penghuni di sela-selanya' },
    { s: 'alveolus', k: 'gugus', l: ['alveolus', 'kapiler'], t: 'F3.K', j: 'Luas, tipis, kaya kapiler' }],
  coba: { ajakan: 'Turun dari cabang besar sampai ke membran respirasi.', tempat: [
    { nama: 'Zona konduksi', n: { s: 'dada', dari: { ...TERANG, paru: 0.14, pembuluh: 0.06, jantung: 0.08, diafragma: 0.35 }, k: 'depan', l: ['trakea', 'bronkus', 'bronkiolus'], t: 'F3.0.1' } },
    { nama: 'Zona respirasi', n: { s: 'alveolus', k: 'gugus', l: ['bronkiolus', 'alveolus', 'kapiler'], t: 'F3.0.2-3' } },
    { nama: 'Membran respirasi', n: { s: 'membran', k: 'depan', l: ['tipe1', 'tipe2', 'kapiler'], t: 'F3.2.1' } }] } },

  { no: 3, nama: 'Tarik dan hembus', grafik: 'tekanan', langkah: [
    { s: 'dada', dari: DADA, k: 'depan', l: ['interkostal', 'diafragma', 'iga'], t: 'F4.0.0', j: 'Yang bekerja adalah otot di sekitar paru' },
    { s: 'dada', k: 'bawahDiafragma', l: ['diafragma', 'interkostal'], t: 'F4.0.1-2', j: 'Diafragma turun, iga terangkat' },
    { s: 'dada', p: { iga: 0.3, otot: 0.25 }, k: 'depan', l: ['paruKa', 'paruKi', 'diafragma'], t: 'F4.1.0-1', j: 'Volume naik, tekanan turun' },
    { s: 'dada', p: { iga: 0, otot: 0, paru: 0.45 }, k: 'depan', l: ['trakea', 'bronkus', 'o2'], t: 'F4.1.2-3', j: 'Udara masuk' },
    { s: 'dada', p: { iga: 0.5, otot: 0.4, paru: 1 }, k: 'serong', l: ['diafragma', 'paruKi'], t: 'F4.2.0-1', j: 'Paru mengecil sendiri, udara keluar' },
    { s: 'dada', p: { iga: 0.95, otot: 0.9 }, k: 'samping', l: ['interkostal', 'diafragma'], t: 'F4.2.2-3', j: 'Ekspirasi tenang itu pasif' },
    { s: 'dada', k: 'depan', l: ['diafragma', 'interkostal', 'trakea'], t: 'F4.K', j: 'Dada membesar dulu, baru udara masuk' }],
  coba: { ajakan: 'Geser satu napas pelan-pelan. Perhatikan urutannya: dada, tekanan, lalu udara.', tempat: [{ nama: 'Satu napas', n: { s: 'dada', dari: { ...DADA, iga: 0.35, otot: 0.3 }, k: 'depan', l: ['diafragma', 'paruKa', 'trakea'], t: 'F4.1.2-3' } }], geser: [{ id: 'fase', nama: 'Satu napas', kiri: 'Akhir hembusan', kanan: 'Akhir hembusan', awal: 0, ke: (v) => ({ fase: v }) }] } },

  { no: 4, nama: 'Pleura dan surfaktan', grafik: 'pleura', langkah: [
    { s: 'dada', dari: { iga: 0.6, kepala: 0.6 }, k: 'basal', l: ['pleura', 'paruKi', 'iga'], t: 'F5.0.0-1', j: 'Dua tarikan yang berlawanan' },
    { s: 'dada', p: { iga: 0.3 }, k: 'kiri', l: ['pleura', 'paruKi', 'diafragma'], t: 'F5.0.2', j: 'Tekanan pleura negatif' },
    { s: 'dada', k: 'depan', l: ['paruKa', 'paruKi', 'diafragma'], t: 'F5.1.0', j: 'Paru mengikuti gerakan dada' },
    { s: 'dada', dari: { iga: 0.35, kepala: 0.6, bocor: 0 }, p: { kolapsKi: 0.92, bocor: 1 }, k: 'depan', l: ['paruKi', 'paruKa', 'pleura'], t: 'F5.1.1-2', j: 'Pleura bocor: isapan hilang', tr: 6 },
    { s: 'alveolus', dari: { surfaktan: 1 }, p: { surfaktan: 0, kolaps: 0.9, luas: 0.75 }, k: 'gugus', l: ['alveolus', 'kolaps'], t: 'F5.2.0-2', j: 'Tegangan permukaan menarik alveolus menutup', tr: 8 },
    { s: 'membran', dari: { surfaktan: 0.1 }, p: { surfaktan: 1 }, k: 'tipe2', l: ['tipe2', 'surfaktan'], t: 'F5.2.3', j: 'Surfaktan menurunkan tegangan', tr: 5 },
    { s: 'alveolus', dari: { surfaktan: 0, kolaps: 0.95, luas: 1 }, k: 'gugus', l: ['kolaps', 'darahTetap'], t: 'F5.2.4', j: 'Bayi prematur kekurangan surfaktan' },
    { s: 'alveolus', dari: { surfaktan: 0, kolaps: 0.9, luas: 0.75 }, p: { surfaktan: 1, kolaps: 0 }, k: 'gugus', l: ['surfaktan', 'alveolus', 'darahKaya'], t: 'F5.K', j: 'Ditahan dari luar dan dari dalam', tr: 6 }],
  coba: { ajakan: 'Bocorkan pleura, atau hilangkan surfaktannya.', tempat: [
    { nama: 'Pleura utuh', n: { s: 'dada', dari: { iga: 0.35, kepala: 0.6, kolapsKi: 0.92, bocor: 1 }, p: { kolapsKi: 0, bocor: 0 }, k: 'depan', l: ['paruKi', 'pleura', 'diafragma'], t: 'F5.1.0', tr: 3 } },
    { nama: 'Pleura bocor', n: { s: 'dada', dari: { iga: 0.35, kepala: 0.6, bocor: 0 }, p: { kolapsKi: 0.92, bocor: 1 }, k: 'depan', l: ['paruKi', 'pleura', 'diafragma'], t: 'F5.1.1-2', tr: 5 } },
    { nama: 'Dengan surfaktan', n: { s: 'alveolus', dari: { surfaktan: 0, kolaps: 0.9, luas: 0.75 }, p: { surfaktan: 1, kolaps: 0 }, k: 'gugus', l: ['surfaktan', 'alveolus'], t: 'F5.2.3', tr: 4 } },
    { nama: 'Tanpa surfaktan', n: { s: 'alveolus', dari: { surfaktan: 1, kolaps: 0, luas: 0.75 }, p: { surfaktan: 0, kolaps: 0.9 }, k: 'gugus', l: ['kolaps', 'alveolus'], t: 'F5.2.1-2', tr: 5 } }] } },

  { no: 5, nama: 'Volume paru', grafik: 'spirogram', langkah: [
    { s: 'dada', dari: { iga: 0.25, kepala: 0.6, udara: 1, napas: 0.8 }, k: 'depan', l: ['paruKa', 'paruKi', 'diafragma'], t: 'F6.0.0-1', j: 'Volume tidal', d: 10 },
    { s: 'dada', p: { kembang: 1.1, napas: 0.12 }, k: 'depan', l: ['paruKa', 'paruKi', 'diafragma'], t: 'F6.0.2', j: 'Cadangan inspirasi dan ekspirasi', d: 8, tr: 4 },
    { s: 'dada', p: { kembang: -0.45, napas: 0.12 }, k: 'depan', l: ['paruKa', 'paruKi', 'diafragma'], t: 'F6.0.3', j: 'Volume residu selalu tertinggal', tr: 4 },
    { s: 'dada', p: { kembang: 0, napas: 0.8, paru: 0.25, pembuluh: 0.1, jantung: 0.15, iga: 0 }, k: 'depan', l: ['trakea', 'bronkus', 'bronkiolus'], t: 'F6.1.0-1', j: 'Ruang rugi anatomis' },
    { s: 'alveolus', k: 'gugus', l: ['alveolus', 'bronkiolus', 'kapiler'], t: 'F6.1.2-3', j: 'Yang sampai ke alveolus' },
    { s: 'dada', dari: { iga: 0.25, kepala: 0.6, udara: 1, napas: 0.8 }, p: { napas: 0.4, laju: 2 }, k: 'depan', l: ['trakea', 'paruKa', 'paruKi'], t: 'F6.2', j: 'Napas cepat dan dangkal itu boros', tr: 3 },
    { s: 'dada', p: { napas: 0.8, laju: 1 }, k: 'depan', l: ['paruKa', 'paruKi', 'diafragma'], t: 'F6.K', j: 'Dalam dan pelan lebih efisien' }],
  coba: { ajakan: 'Atur kedalaman dan frekuensi napas. Udara yang masuk per menit bisa sama, tetapi yang sampai ke alveolus berbeda.', tempat: [{ nama: 'Atur napas', n: { s: 'dada', dari: { iga: 0.25, kepala: 0.6, udara: 1, napas: 0.8 }, k: 'depan', l: ['paruKa', 'paruKi', 'diafragma'], t: 'F6.1.2-3' } }] } },

  { no: 6, nama: 'Difusi dan V/Q', grafik: 'gas', langkah: [
    { s: 'membran', k: 'depan', l: ['o2', 'co2', 'kapiler', 'membran'], t: 'F7.0.0', j: 'Dari tekanan tinggi ke rendah' },
    { s: 'membran', dari: { co2: 0.15 }, p: { o2: 1 }, k: 'dekat', l: ['o2', 'eritrosit', 'udara'], t: 'F7.0.1-2', j: 'O₂ masuk ke darah' },
    { s: 'membran', dari: { o2: 0.2, co2: 0.3 }, p: { co2: 1 }, k: 'dekat', l: ['co2', 'eritrosit', 'udara'], t: 'F7.0.3', j: 'CO₂ keluar ke alveolus' },
    { s: 'membran', dari: { tebal: 0 }, p: { tebal: 1, cairan: 0.35 }, k: 'depan', l: ['interBengkak', 'o2', 'co2'], t: 'F7.1', j: 'Membran menebal: O₂ terganggu lebih dulu', tr: 6 },
    { s: 'alveolus', k: 'gugus', l: ['alveolus', 'darahMiskin', 'darahKaya'], t: 'F7.2.0-1', j: 'Udara dan darah harus bertemu' },
    { s: 'alveolus', dari: { isi: 0, embol: 0, luas: 0.75 }, p: { isi: 1 }, k: 'gugus', l: ['isi', 'darahTetap', 'darahMiskin'], t: 'F7.2.2', j: 'Shunt: darah tanpa udara', tr: 4 },
    { s: 'alveolus', dari: { isi: 0, embol: 0 }, p: { embol: 1 }, k: 'gugus', l: ['embol', 'ruangrugi', 'alveolus'], t: 'F7.2.2', j: 'Ruang rugi: udara tanpa darah', tr: 4 },
    { s: 'alveolus', dari: { isi: 0.9, luas: 0.4 }, k: 'gugus', l: ['isi', 'alveolusSehat', 'darahKaya'], t: 'F7.2.3+F7.K', j: 'Darah dipindah ke area yang lebih baik' }],
  coba: { ajakan: 'Bandingkan keadaan normal, shunt, dan ruang rugi.', tempat: [
    { nama: 'Normal', n: { s: 'alveolus', k: 'gugus', l: ['alveolus', 'darahMiskin', 'darahKaya'], t: 'F7.2.0-1' } },
    { nama: 'Shunt', n: { s: 'alveolus', dari: { isi: 0, luas: 0.75 }, p: { isi: 1 }, k: 'gugus', l: ['isi', 'darahTetap', 'darahMiskin'], t: 'F7.2.2', tr: 3 } },
    { nama: 'Ruang rugi', n: { s: 'alveolus', dari: { embol: 0 }, p: { embol: 1 }, k: 'gugus', l: ['embol', 'ruangrugi', 'alveolus'], t: 'F7.2.2', tr: 3 } },
    { nama: 'Membran menebal', n: { s: 'membran', dari: { tebal: 0 }, p: { tebal: 1, cairan: 0.35 }, k: 'depan', l: ['interBengkak', 'o2', 'co2'], t: 'F7.1.1', tr: 4 } }] } },

  { no: 7, nama: 'Hemoglobin', grafik: 'hb', langkah: [
    { s: 'hb', dari: { ikat: 0, o2: 0.7 }, k: 'depan', l: ['hb', 'heme'], t: 'F8.0.0-1', j: 'O₂ perlu pengangkut' },
    { s: 'hb', p: { ikat: 0.3 }, k: 'dekat', l: ['o2', 'heme', 'hb'], t: 'F8.0.2-3', j: 'O₂ pertama mengubah bentuk Hb', tr: 5 },
    { s: 'hb', p: { ikat: 1 }, k: 'depan', l: ['empat', 'o2', 'hb'], t: 'F8.0.4', j: 'Kerja sama: kurva huruf S', d: 9, tr: 6 },
    { s: 'hb', k: 'depan', l: ['hb', 'o2'], t: 'F8.1.0-2', j: 'Bagian atas datar: cadangan aman' },
    { s: 'hb', dari: { ikat: 1, lepas: 0, o2: 0.15 }, p: { lepas: 0.34 }, k: 'depan', l: ['hb', 'heme', 'o2'], t: 'F8.1.3-4', j: 'Di jaringan, O₂ dilepas', tr: 6 },
    { s: 'hb', dari: { ikat: 1, lepas: 0.3, o2: 0.15 }, p: { lepas: 0.75, asam: 1, co2: 1, panas: 1, bpg: 1 }, k: 'depan', l: ['asam', 'co2', 'bpg', 'hb'], t: 'F8.2', j: 'CO₂, asam, panas, 2,3-BPG: kurva ke kanan', tr: 7 },
    { s: 'hb', p: { lepas: 0.9 }, k: 'depan', l: ['hb', 'co2'], t: 'F8.K', j: 'Yang paling sibuk mendapat paling banyak' }],
  coba: { ajakan: 'Naikkan satu per satu. Kurva bergeser ke kanan, artinya Hb lebih gampang melepas O₂.', bantu: 'Arah geserannya dari PDF. Besar geserannya ilustrasi, bukan ukuran sebenarnya.', tempat: [{ nama: 'Hemoglobin', n: { s: 'hb', dari: { ikat: 1, lepas: 0.3, o2: 0.2 }, k: 'depan', l: ['hb', 'heme', 'asam', 'co2', 'bpg'], t: 'F8.2' } }],
    geser: [{ id: 'panas', nama: 'Suhu', kiri: 'Turun', kanan: 'Naik', awal: 0.5, ke: (v) => ({ panas: v }) }, { id: 'asam', nama: 'H⁺ (asam)', kiri: 'Turun (pH naik)', kanan: 'Naik (pH turun)', awal: 0.5, ke: (v) => ({ asam: Math.max(0, v * 2 - 1) }) }, { id: 'co2', nama: 'CO₂', kiri: 'Turun', kanan: 'Naik', awal: 0.5, ke: (v) => ({ co2: Math.max(0, v * 2 - 1) }) }, { id: 'bpg', nama: '2,3-BPG', kiri: 'Turun', kanan: 'Naik', awal: 0.5, ke: (v) => ({ bpg: Math.max(0, v * 2 - 1) }) }] } },

  { no: 8, nama: 'Pengangkutan CO₂', grafik: 'co2', langkah: [
    { s: 'eritrosit', dari: { co2: 0 }, p: { co2: 1 }, k: 'depan', l: ['co2', 'eritrosit', 'plasma'], t: 'F9.0.0', j: 'CO₂ masuk ke eritrosit', d: 7 },
    { s: 'eritrosit', p: { enzim: 1 }, k: 'dekat', l: ['enzim', 'asam', 'co2'], t: 'F9.0.1', j: 'Karbonat anhidrase', tr: 4 },
    { s: 'eritrosit', p: { bikarb: 0.5 }, k: 'depan', l: ['bikarb', 'enzim', 'plasma'], t: 'F9.0.2', j: 'Bikarbonat mudah larut', tr: 4 },
    { s: 'eritrosit', p: { bikarb: 1, klorida: 1 }, k: 'depan', l: ['bikarb', 'klorida', 'eritrosit'], t: 'F9.1.0-2', j: 'Pergeseran klorida', tr: 4 },
    { s: 'eritrosit', p: { hb: 1 }, k: 'dekat', l: ['hb', 'asam', 'enzim'], t: 'F9.1.3', j: 'Hb menahan H⁺', tr: 4 },
    { s: 'eritrosit', dari: { co2: 1, enzim: 1, bikarb: 1, klorida: 1, hb: 1, paru: 0, o2: 0 }, p: { paru: 1, o2: 1 }, k: 'depan', l: ['hbO2', 'o2', 'eritrosit'], t: 'F9.2.0', j: 'Sampai di paru: efek Haldane', tr: 3 },
    { s: 'eritrosit', k: 'depan', l: ['co2Paru', 'enzim', 'bikarb'], t: 'F9.2.1', j: 'Reaksi berbalik, CO₂ dihembuskan' },
    { s: 'membran', dari: { o2: 0.3, co2: 1 }, k: 'depan', l: ['co2', 'udara', 'kapiler'], t: 'F9.K', j: 'Napas juga mengatur pH' }],
  coba: { ajakan: 'Pindahkan eritrosit dari jaringan ke paru. Arah reaksinya ikut berbalik.', tempat: [
    { nama: 'Di jaringan', n: { s: 'eritrosit', dari: { co2: 1, enzim: 1, bikarb: 1, klorida: 1, hb: 1, paru: 0 }, k: 'depan', l: ['co2', 'enzim', 'bikarb', 'klorida', 'hb'], t: 'F9.1.0-1' } },
    { nama: 'Di paru', n: { s: 'eritrosit', dari: { co2: 1, enzim: 1, bikarb: 1, klorida: 1, hb: 1, paru: 1, o2: 1 }, k: 'depan', l: ['co2Paru', 'enzim', 'hbO2', 'o2'], t: 'F9.2' } }] } },

  { no: 9, nama: 'Kendali napas', grafik: 'kendali', langkah: [
    { s: 'otak', dari: { pusat: 1, sinyal: 0.4 }, k: 'depan', l: ['medula', 'pusatNapas', 'pons', 'motor'], t: 'F10.0.0', j: 'Medula membuat ritme' },
    { s: 'otak', p: { sinyal: 0.8, balas: 0.6 }, k: 'samping', l: ['pons', 'medula', 'sarafMasuk', 'motor'], t: 'F10.0.1-2', j: 'DRG menerima, VRG menggerakkan, pons menghaluskan', tr: 4 },
    { s: 'otak', p: { co2: 1 }, k: 'dekat', l: ['co2', 'medula'], t: 'F10.1.0', j: 'Pemicu utamanya CO₂', tr: 4 },
    { s: 'otak', p: { asam: 1, balas: 1, napasCepat: 1 }, k: 'dekat', l: ['asam', 'kemo', 'co2'], t: 'F10.1.1', j: 'CO₂ menjadi H⁺, kemoreseptor terangsang', tr: 4 },
    { s: 'dada', dari: { iga: 0.35, otot: 0.5, kepala: 0.8, udara: 1, co2: 1, napas: 0.7 }, p: { napas: 1.35, laju: 2.1 }, k: 'depan', l: ['diafragma', 'paruKa', 'trakea'], t: 'F10.1.2', j: 'Napas lebih cepat dan dalam', tr: 3 },
    { s: 'dada', p: { napas: 0.8, laju: 1, co2: 0.3 }, k: 'depan', l: ['diafragma', 'paruKa', 'trakea'], t: 'F10.1.3', j: 'pH normal, rangsang berhenti', tr: 4 },
    { s: 'dada', dari: { iga: 0, kepala: 1, paru: 0.3, pembuluh: 1, jantung: 1, saluran: 0.5 }, k: 'jantung', l: ['jantung', 'trakea', 'paruKi'], t: 'F10.2', j: 'Kemoreseptor perifer menjaga O₂' },
    { s: 'dada', dari: { ...TERANG, iga: 0.3, otot: 0.3, co2: 1 }, k: 'depan', l: ['trakea', 'diafragma', 'paruKa', 'paruKi'], t: 'F10.K', j: 'Satu napas utuh' }],
  coba: { ajakan: 'Naikkan CO₂ dan ikuti putaran umpan baliknya.', tempat: [
    { nama: 'Napas', n: { s: 'dada', dari: { iga: 0.35, otot: 0.5, kepala: 0.8, udara: 1, co2: 0.6, napas: 0.8 }, k: 'depan', l: ['diafragma', 'paruKa', 'trakea'], t: 'F10.1.2' } },
    { nama: 'Batang otak', n: { s: 'otak', dari: { pusat: 1, sinyal: 0.6, balas: 0.6 }, k: 'dekat', l: ['co2', 'asam', 'kemo', 'medula'], t: 'F10.1.1' } }],
    geser: [{ id: 'co2', nama: 'CO₂ darah', kiri: 'Normal', kanan: 'Naik', awal: 0, ke: (v) => ({ napas: 0.75 + v * 0.7, laju: 1 + v * 1.3, co2: v, asam: v, balas: 0.4 + v * 0.6, napasCepat: 0.4 + v * 0.6 }) }] } },
];

export interface CeritaFis { adegan: AdeganFis; hal: HalFisiologi; utama: Garis; coba: Garis[] }
const simpan = new Map<number, Promise<CeritaFis>>();
/** Kalimat penutup halaman sebelumnya menjadi jembatan ke adegan ini. */
export function ceritaFis(no: number): Promise<CeritaFis> {
  let c = simpan.get(no); if (c) return c;
  c = (async () => {
    const f = await fisiologi(), a = ADEGAN[no - 1], hal = f.halaman.find((h) => h.no === no + 1)!; if (!a || !hal) throw new Error('Adegan fisiologi tidak ada');
    const awal = await muatAwal([...a.langkah, ...a.coba.tempat.map((t) => t.n)].map((n) => n.s)), kerja = (n: N, atas: string) => { const t = teks(n.t!, null, f.halaman); return keLangkah(n, { ...t, atas }, 0); };
    return { adegan: a, hal, utama: susunGaris(a.langkah.map((n) => kerja(n, `${a.no}. ${a.nama}`)), awal), coba: a.coba.tempat.map((t) => susunGaris([{ ...kerja({ ...n0(t.n), j: t.nama }, 'Coba sendiri'), dur: 900 }], awal)) };
  })(); simpan.set(no, c); c.catch(() => simpan.delete(no)); return c;
}
const n0 = (n: N) => n;
