/** Lokasi anatomi di beranda dan penyakit yang menyerangnya (mengikuti letak yang disebut PDF). */
export const LOKASI = [
  { id: 'faring', nama: 'Faring', ket: 'Tenggorok, tempat udara dan makanan lewat', p: ['influenza', 'faringitis', 'tonsilitis', 'difteri'], kam: { p: [2.6, 2.5, 4.4], k: [0, 2.2, 0.35], f: 30 } },
  { id: 'laring', nama: 'Laring', ket: 'Kotak suara dan bagian jalan napas yang sempit', p: ['laringitis', 'difteri', 'aspirasi-benda-asing'], kam: { p: [1.7, 1.9, 3.4], k: [0, 1.6, 0.4], f: 28 } },
  { id: 'trakea', nama: 'Trakea', ket: 'Pipa bercincin rawan menuju kedua paru', p: ['bronkitis', 'pertusis', 'influenza', 'aspirasi-benda-asing'], kam: { p: [0.8, 1.2, 3.8], k: [0, 0.85, 0.2], f: 30 } },
  { id: 'bronkus', nama: 'Bronkus', ket: 'Cabang besar di dalam paru', p: ['asma', 'status-asmatikus', 'bronkitis', 'pertusis', 'ppok', 'aspirasi-benda-asing'], kam: { p: [-0.4, 0.6, 3.6], k: [-0.1, 0.25, 0], f: 30 } },
  { id: 'bronkiolus', nama: 'Bronkiolus', ket: 'Cabang kecil tanpa tulang rawan', p: ['bronkiolitis', 'ppok', 'asma', 'flu-burung'], kam: { p: [-2.2, 0.1, 3.4], k: [-0.6, -0.1, 0.1], f: 30 } },
  { id: 'alveolus', nama: 'Alveolus', ket: 'Ujung cabang, tempat gas ditukar', p: ['pneumonia', 'tb-paru', 'pneumonia-aspirasi', 'ards', 'edema-paru', 'sars', 'flu-burung'], kam: { p: [2.7, -0.2, 3.6], k: [0.75, -0.3, 0.1], f: 30 } },
  { id: 'pleura', nama: 'Pleura', ket: 'Dua selaput tipis pembungkus paru', p: ['efusi-pleura'], kam: { p: [4.0, 0.3, 4.0], k: [0.8, 0.1, 0.1], f: 30 } },
  { id: 'pembuluh', nama: 'Pembuluh paru', ket: 'Arteri dan vena antara jantung dan paru', p: ['edema-paru', 'ards'], kam: { p: [1.2, 0.5, 3.8], k: [0.15, 0.1, 0.1], f: 30 } },
] as const;
export type IdLokasi = (typeof LOKASI)[number]['id'];
