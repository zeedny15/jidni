import { DISEASES, GROUPS, LABS, FACILITIES, RULES, type GroupId } from './data';

/**
 * TATA LETAK 40 PETAK PATHOPOLY
 * Proposal menetapkan komposisi petak (22 penyakit, 4 laboratorium, 2 fasilitas,
 * 3 kasus klinis, 3 kesempatan, 2 biaya, 4 sudut) dan urutan harga per kelompok,
 * tetapi tidak menetapkan urutan petak satu per satu. Urutan di bawah mengikuti
 * pola papan Monopoli klasik: harga naik searah jarum jam, sudut di indeks
 * 0/10/20/30, laboratorium di tengah tiap sisi, dan kelompok sistem organ
 * berurutan 1 → 8 sesuai Tabel 2.1.
 */

export type SquareType = 'start' | 'isolation' | 'rest' | 'goToIsolation' | 'disease' | 'lab' | 'facility' | 'clinical' | 'chance' | 'fee';

export interface Square {
  index: number;
  type: SquareType;
  name: string;
  short: string;
  /** Untuk petak penyakit */
  diseaseId?: string;
  group?: GroupId;
  /** Harga beli (penyakit, lab, fasilitas) */
  price?: number;
  /** Untuk petak biaya */
  fee?: number;
}

const d = (id: string) => {
  const x = DISEASES.find((q) => q.id === id);
  if (!x) throw new Error('Unknown disease ' + id);
  return x;
};

type Spec =
  | ['start' | 'isolation' | 'rest' | 'goToIsolation' | 'clinical' | 'chance']
  | ['disease', string]
  | ['lab', number]
  | ['facility', number]
  | ['fee', 'praktikum' | 'ujian'];

const LAYOUT: Spec[] = [
  ['start'], //            0  Mulai
  ['disease', 'ima'], //   1
  ['clinical'], //         2
  ['disease', 'gagal-jantung'], // 3
  ['fee', 'ujian'], //     4  Biaya Ujian 100
  ['lab', 0], //           5  Lab Hematologi
  ['disease', 'asma'], //  6
  ['chance'], //           7
  ['disease', 'ppok'], //  8
  ['disease', 'pneumonia'], // 9
  ['isolation'], //        10 Ruang Isolasi
  ['disease', 'dm2'], //   11
  ['facility', 0], //      12 Ruang Radiologi
  ['disease', 'graves'], // 13
  ['disease', 'cushing'], // 14
  ['lab', 1], //           15 Lab Kimia Klinik
  ['disease', 'hepatitis-b'], // 16
  ['clinical'], //         17
  ['disease', 'sirosis'], // 18
  ['disease', 'ulkus'], // 19
  ['rest'], //             20 Ruang Istirahat Jaga
  ['disease', 'pgk'], //   21
  ['chance'], //           22
  ['disease', 'nefrotik'], // 23
  ['disease', 'bsk'], //   24
  ['lab', 2], //           25 Lab Mikrobiologi
  ['disease', 'stroke'], // 26
  ['disease', 'epilepsi'], // 27
  ['facility', 1], //      28 Apotek
  ['disease', 'meningitis'], // 29
  ['goToIsolation'], //    30 Masuk Isolasi
  ['disease', 'adb'], //   31
  ['disease', 'tb'], //    32
  ['clinical'], //         33
  ['disease', 'dbd'], //   34
  ['lab', 3], //           35 Lab Patologi Anatomi
  ['chance'], //           36
  ['disease', 'ar'], //    37
  ['fee', 'praktikum'], // 38 Biaya Praktikum 200
  ['disease', 'osteoporosis'], // 39
];

export const BOARD: Square[] = LAYOUT.map((spec, index): Square => {
  switch (spec[0]) {
    case 'start':
      return { index, type: 'start', name: 'Mulai', short: 'Mulai' };
    case 'isolation':
      return { index, type: 'isolation', name: 'Ruang Isolasi', short: 'Isolasi' };
    case 'rest':
      return { index, type: 'rest', name: 'Ruang Istirahat Jaga', short: 'Istirahat Jaga' };
    case 'goToIsolation':
      return { index, type: 'goToIsolation', name: 'Masuk Isolasi', short: 'Masuk Isolasi' };
    case 'clinical':
      return { index, type: 'clinical', name: 'Kasus Klinis', short: 'Kasus Klinis' };
    case 'chance':
      return { index, type: 'chance', name: 'Kesempatan', short: 'Kesempatan' };
    case 'disease': {
      const x = d(spec[1]);
      return { index, type: 'disease', name: x.name, short: x.short, diseaseId: x.id, group: x.group, price: x.price };
    }
    case 'lab':
      return { index, type: 'lab', name: LABS[spec[1]], short: LABS[spec[1]].replace('Lab ', 'Lab '), price: RULES.labPrice };
    case 'facility':
      return { index, type: 'facility', name: FACILITIES[spec[1]], short: FACILITIES[spec[1]], price: RULES.facilityPrice };
    case 'fee':
      return spec[1] === 'praktikum'
        ? { index, type: 'fee', name: 'Biaya Praktikum', short: 'Biaya Praktikum', fee: RULES.feePraktikum }
        : { index, type: 'fee', name: 'Biaya Ujian', short: 'Biaya Ujian', fee: RULES.feeUjian };
  }
});

export const BOARD_SIZE = 40;
export const ISOLATION_INDEX = 10;
export const START_INDEX = 0;

export const isOwnable = (sq: Square) => sq.type === 'disease' || sq.type === 'lab' || sq.type === 'facility';

export const OWNABLE_INDICES = BOARD.filter(isOwnable).map((s) => s.index);
export const LAB_INDICES = BOARD.filter((s) => s.type === 'lab').map((s) => s.index);
export const FACILITY_INDICES = BOARD.filter((s) => s.type === 'facility').map((s) => s.index);

export const groupSquares = (g: GroupId) => BOARD.filter((s) => s.type === 'disease' && s.group === g).map((s) => s.index);

export const squareOfDisease = (diseaseId: string) => {
  const s = BOARD.find((q) => q.diseaseId === diseaseId);
  if (!s) throw new Error('No square for ' + diseaseId);
  return s.index;
};

export const groupOf = (index: number) => {
  const g = BOARD[index].group;
  return g ? GROUPS[g] : undefined;
};
