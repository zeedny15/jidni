import type { Param } from '../three/inti';
import type { N } from './alat';
/** Bidikan mekanisme obat. Tiap klip: masalah, obat menempel di sasaran, lalu perubahan organ. */
const E = (jenis: number, masalah: string[] = [], kerja: string[] = []): N[] => [
  { s: 'enzim', dari: { jenis, kerja: 1, hambat: 0 }, k: 'depan', l: [`enzim${jenis}`, `bahan${jenis}`, `hasil${jenis}`, ...masalah] },
  { s: 'enzim', p: { hambat: 1 }, k: 'dekat', l: [`enzim${jenis}`, ...(kerja.length ? kerja : [`obat${jenis}`])] },
];
export const demamTurun = (): N => ({ s: 'otak', dari: { demam: 1 }, p: { demam: 0 }, k: 'samping', l: ['medula', 'pons'] });
/** Parasetamol: enzim pembuat prostaglandin dihambat, lalu demam turun. */
export const parasetamol = (akhir: N = demamTurun()): N[] => [{ s: 'enzim', dari: { jenis: 0, kerja: 1, hambat: 0 }, p: { hambat: 1 }, k: 'depan', l: ['enzim0', 'hasil0', 'parasetamol'] }, akhir];
export const enzim = E;
export const nanahReda = (p: Param = {}): N => ({ s: 'kripta', dari: { kuman: 1, detritus: 0.8, leuko: 0.6, folikel: 0.8, merah: 0.8 }, p: { obat: 1, pecah: 1, detritus: 0.15, leuko: 0.1, folikel: 0.2, merah: 0.1, ...p }, k: 'depan', l: ['kripta', 'kuman', 'obat'] });
/** Beta-laktam: dinding sel tidak bisa dibangun, air masuk, kuman pecah. */
export const dinding = (akhir?: N, tengah: Param = {}): N[] => [
  { s: 'bakteri', dari: { obat: 0, sasaran: 0, mikolat: 0, arabino: 0, ...tengah }, p: { obat: 1, dinding: 0.35 }, k: 'dekat', l: ['dinding', 'obat', 'dindingRusak', 'membran'], tr: 4 },
  { s: 'bakteri', p: { dinding: 0.55, air: 1, bengkak: 1, pecah: 0.6 }, k: 'depan', l: ['air', 'pecah', 'dna'], tr: 4.5 }, ...(akhir ? [akhir] : []),
];
export const ribosom50 = (akhir?: N): N[] => [{ s: 'ribosom', dari: { blok50: 0, blok30: 0 }, k: 'depan', l: ['50s', '30s', 'mrna', 'protein'] }, { s: 'ribosom', p: { blok50: 1 }, k: 'dekat', l: ['obat50', 'berhenti', '50s'] }, ...(akhir ? [akhir] : [])];
export const ribosom30 = (akhir?: N): N[] => [{ s: 'ribosom', dari: { blok50: 0, blok30: 0 }, p: { blok30: 1 }, k: 'dekat', l: ['obat30', '30s', 'berhenti'] }, ...(akhir ? [akhir] : [])];
export const alveolusBersih = (p: Param = {}): N => ({ s: 'alveolus', dari: { isi: 0.9, kuman: 0.9, neutro: 0.9, merah: 0.7, darah: 1, jenisCair: 0, ...p }, p: { isi: 0.06, kuman: 0, neutro: 0.1, merah: 0.1, makro: 0.6, obat: 1 }, k: 'gugus', l: ['alveolus', 'kuman', 'darahKaya', 'makrofag'], tr: 5 });
/** Bronkodilator beta-2: reseptor, sinyal, otot kendur. */
export const beta2 = (awal: Param = { kontraksi: 1, bengkak: 0.5, lendir: 0.45 }, akhir: Param = { kontraksi: 0.05, obat: 1 }, set = 'bronkus'): N[] => [
  { s: set, dari: awal, k: 'potong', l: ['otot', 'lendir', 'lumen'] },
  { s: 'reseptor', dari: { warna: 0, ikat: 0, sinyal: 0 }, p: { ikat: 1, sinyal: 1 }, k: 'depan', l: ['obat', 'beta2', 'gprotein', 'sinyal', 'dalam'], tr: 4 },
  { s: set, dari: awal, p: akhir, k: 'potong', l: ['otot', 'obat', 'lumen'], tr: 5 },
];
export const muskarinik = (awal: Param = { kontraksi: 0.8, bengkak: 0.4, lendir: 0.6, saraf: 1 }, akhir: Param = { kontraksi: 0.08, lendir: 0.25, obat: 1, saraf: 0.2 }): N[] => [
  { s: 'bronkus', dari: awal, k: 'potong', l: ['saraf', 'otot', 'lendir'] },
  { s: 'reseptor', dari: { warna: 1, asetil: 1, blok: 0, sinyal: 1 }, p: { blok: 1, sinyal: 0 }, k: 'depan', l: ['asetil', 'muskarinik', 'obat', 'sinyal'], tr: 4 },
  { s: 'bronkus', dari: awal, p: akhir, k: 'potong', l: ['otot', 'lumen', 'lendir'], tr: 5 },
];
/** Steroid masuk ke inti sel radang dan mematikan gen sitokin. */
export const steroid = (akhir: N, awal?: N): N[] => [...(awal ? [awal] : []), { s: 'sel', dari: { jenis: 2, sitokin: 1, steroid: 0 }, p: { steroid: 1 }, k: 'depan', l: ['steroid', 'dna', 'sitokin', 'selRadang'], tr: 4.5 }, akhir];
export const oksigen = (dari: Param, l = ['alveolusSehat', 'darahKaya', 'bronkiolus'], akhir: Param = { o2lebih: 1, udara: 1 }): N[] => [{ s: 'alveolus', dari, k: 'gugus', l: ['darahMiskin', 'isi', 'sumbat', 'darahTetap', 'kolaps'] }, { s: 'alveolus', p: akhir, k: 'gugus', l, tr: 4 }];
/** Epinefrin/norepinefrin di alfa-1: pembuluh menyempit. */
export const alfa1 = (akhir?: N, awal: Param = { radius: 1.15, bocor: 0.6, bengkak: 0.9, merah: 0.6 }): N[] => [
  { s: 'reseptor', dari: { warna: 2, ikat: 0, sinyal: 0 }, p: { ikat: 1, sinyal: 1 }, k: 'depan', l: ['obat', 'alfa1', 'sinyal', 'gprotein'], tr: 4 },
  { s: 'pembuluh', dari: awal, p: { radius: 0.62, bocor: 0, bengkak: 0.15, adrenalin: 1, merah: 0.1 }, k: 'depan', l: ['sempit', 'obat', 'otot', 'darah'], tr: 5 }, ...(akhir ? [akhir] : []),
];
export const furosemid = (akhir: N): N[] => [{ s: 'ginjal', dari: { obat: 0, urin: 0.3 }, p: { obat: 1, urin: 0.7 }, k: 'depan', l: ['ginjal', 'piramid', 'obat', 'urin'] }, { s: 'henle', dari: { obat: 0, serap: 1, air: 0.3 }, p: { obat: 1, air: 1 }, k: 'depan', l: ['henle', 'pompa', 'obat', 'air'], tr: 4 }, akhir];
export const oseltamivir = (akhir?: N): N[] => [{ s: 'virus', dari: { virus: 1, jenis: 0, reseptor: 0, tempel: 1, masuk: 1, salin: 1, tunas: 1, lepas: 0.6 }, k: 'lepas', l: ['baru', 'neura', 'sialat'] }, { s: 'virus', p: { osel: 1, lepas: 0 }, k: 'enzim', l: ['oselta', 'baru', 'membran'], tr: 4 }, ...(akhir ? [akhir] : [])];
