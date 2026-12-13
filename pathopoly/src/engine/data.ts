/**
 * DATA PERMAINAN PATHOPOLY
 * Seluruh isi diambil verbatim dari Proposal PKM-K PATHOPOLY, subbab 2.2:
 *  - Tabel 2.1 Daftar 22 Penyakit (nama, sistem organ, harga, ringkasan patofisiologi)
 *  - Tabel 2.2 Isi 22 Kartu Kasus Klinis (kasus & pertanyaan, kunci jawaban)
 *  - Tabel 2.3 Isi 10 Kartu Kesempatan
 *  - Tabel 2.4 Harga, Sewa, Modul, dan Sertifikat per Kelompok Sistem Organ
 *  - Mekanisme cara bermain (laboratorium, fasilitas, biaya, isolasi, gadai)
 * Jangan mengubah teks di file ini tanpa merujuk proposal.
 * Pengecualian: variasi soal 2–5 kartu kasus klinis (caseVariants.ts) adalah tambahan atas
 * permintaan tim, bukan dari proposal; variasi 1 tetap teks Tabel 2.2.
 */
import { EXTRA_CASES, type CaseText } from './caseVariants';

export type GroupId = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

export interface OrganGroup {
  id: GroupId;
  name: string;
  short: string;
  /** Biaya satu Modul Pemahaman (Tabel 2.4) */
  moduleCost: number;
  color: string;
  icon: OrganIcon;
}

export type OrganIcon = 'heart' | 'lungs' | 'gland' | 'liver' | 'kidney' | 'brain' | 'blood' | 'bone';

export const GROUPS: Record<GroupId, OrganGroup> = {
  1: { id: 1, name: 'Kardiovaskular', short: 'Kardio', moduleCost: 50, color: '#e5484d', icon: 'heart' },
  2: { id: 2, name: 'Respirasi', short: 'Respirasi', moduleCost: 50, color: '#3e8eed', icon: 'lungs' },
  3: { id: 3, name: 'Endokrin dan Metabolik', short: 'Endokrin', moduleCost: 100, color: '#f5a524', icon: 'gland' },
  4: { id: 4, name: 'Gastrointestinal dan Hati', short: 'GI & Hati', moduleCost: 100, color: '#a1662f', icon: 'liver' },
  5: { id: 5, name: 'Ginjal', short: 'Ginjal', moduleCost: 150, color: '#e86a2c', icon: 'kidney' },
  6: { id: 6, name: 'Saraf', short: 'Saraf', moduleCost: 150, color: '#8e4ec6', icon: 'brain' },
  7: { id: 7, name: 'Hematologi dan Infeksi', short: 'Hemato', moduleCost: 200, color: '#d6409f', icon: 'blood' },
  8: { id: 8, name: 'Muskuloskeletal', short: 'Muskulo', moduleCost: 200, color: '#12a594', icon: 'bone' },
};

export interface Disease {
  /** Nomor 1–22 sesuai Tabel 2.1 */
  no: number;
  id: string;
  name: string;
  /** Nama singkat untuk petak kecil */
  short: string;
  group: GroupId;
  price: number;
  /** Ringkasan Mekanisme Patofisiologi (Tabel 2.1) */
  summary: string;
}

export const DISEASES: Disease[] = [
  { no: 1, id: 'ima', name: 'Infark Miokard Akut', short: 'Infark Miokard', group: 1, price: 60,
    summary: 'Ruptur plak aterosklerotik memicu trombus yang menyumbat arteri koroner sehingga otot jantung mengalami nekrosis iskemik.' },
  { no: 2, id: 'gagal-jantung', name: 'Gagal Jantung', short: 'Gagal Jantung', group: 1, price: 60,
    summary: 'Curah jantung tidak memenuhi kebutuhan jaringan, lalu sistem renin-angiotensin-aldosteron meretensi natrium dan air sehingga terjadi kongesti.' },
  { no: 3, id: 'asma', name: 'Asma', short: 'Asma', group: 2, price: 100,
    summary: 'Inflamasi saluran napas kronis dengan hiperresponsivitas menyebabkan bronkokonstriksi, edema mukosa, dan sekresi mukus yang reversibel.' },
  { no: 4, id: 'ppok', name: 'Penyakit Paru Obstruktif Kronik (PPOK)', short: 'PPOK', group: 2, price: 100,
    summary: 'Paparan rokok memicu bronkitis kronis dan emfisema sehingga hambatan aliran udara bersifat menetap.' },
  { no: 5, id: 'pneumonia', name: 'Pneumonia', short: 'Pneumonia', group: 2, price: 120,
    summary: 'Infeksi parenkim paru mengisi alveoli dengan eksudat sehingga pertukaran gas terganggu.' },
  { no: 6, id: 'dm2', name: 'Diabetes Melitus Tipe 2', short: 'DM Tipe 2', group: 3, price: 140,
    summary: 'Resistensi insulin disertai penurunan sekresi insulin sel beta pankreas menyebabkan hiperglikemia.' },
  { no: 7, id: 'graves', name: 'Hipertiroidisme Graves', short: 'Graves', group: 3, price: 140,
    summary: 'Autoantibodi merangsang reseptor TSH sehingga hormon tiroid diproduksi berlebihan.' },
  { no: 8, id: 'cushing', name: 'Sindrom Cushing', short: 'Cushing', group: 3, price: 160,
    summary: 'Kelebihan glukokortikoid kronis meningkatkan glukoneogenesis dan katabolisme protein serta memindahkan lemak ke tubuh bagian tengah.' },
  { no: 9, id: 'hepatitis-b', name: 'Hepatitis B', short: 'Hepatitis B', group: 4, price: 180,
    summary: 'Sel T sitotoksik merusak hepatosit yang terinfeksi virus hepatitis B sehingga terjadi peradangan dan nekrosis hati.' },
  { no: 10, id: 'sirosis', name: 'Sirosis Hati', short: 'Sirosis Hati', group: 4, price: 180,
    summary: 'Fibrosis difus dan nodul regeneratif mengganggu aliran darah hati sehingga terjadi hipertensi portal.' },
  { no: 11, id: 'ulkus', name: 'Ulkus Peptikum', short: 'Ulkus Peptikum', group: 4, price: 200,
    summary: 'Ketidakseimbangan antara faktor perusak (asam, Helicobacter pylori, OAINS) dan faktor pelindung mukosa melukai dinding lambung atau duodenum.' },
  { no: 12, id: 'pgk', name: 'Penyakit Ginjal Kronis', short: 'Ginjal Kronis', group: 5, price: 220,
    summary: 'Jumlah nefron berkurang secara progresif sehingga laju filtrasi glomerulus menurun.' },
  { no: 13, id: 'nefrotik', name: 'Sindrom Nefrotik', short: 'Sdr. Nefrotik', group: 5, price: 220,
    summary: 'Kerusakan sawar filtrasi glomerulus menyebabkan proteinuria masif, hipoalbuminemia, dan edema.' },
  { no: 14, id: 'bsk', name: 'Batu Saluran Kemih', short: 'Batu Sal. Kemih', group: 5, price: 240,
    summary: 'Urine yang jenuh zat terlarut membentuk kristal yang tumbuh menjadi batu dan menyumbat aliran urine.' },
  { no: 15, id: 'stroke', name: 'Stroke Iskemik', short: 'Stroke Iskemik', group: 6, price: 260,
    summary: 'Sumbatan pembuluh darah otak menurunkan aliran darah sehingga jaringan otak mengalami infark.' },
  { no: 16, id: 'epilepsi', name: 'Epilepsi', short: 'Epilepsi', group: 6, price: 260,
    summary: 'Ketidakseimbangan eksitasi dan inhibisi neuron memicu letupan listrik berlebihan yang sinkron.' },
  { no: 17, id: 'meningitis', name: 'Meningitis Bakterial', short: 'Meningitis', group: 6, price: 280,
    summary: 'Infeksi selaput otak memicu inflamasi, edema serebral, dan peningkatan tekanan intrakranial.' },
  { no: 18, id: 'adb', name: 'Anemia Defisiensi Besi', short: 'Anemia Def. Besi', group: 7, price: 300,
    summary: 'Kekurangan besi menurunkan sintesis hemoglobin sehingga eritrosit menjadi mikrositik dan hipokrom.' },
  { no: 19, id: 'tb', name: 'Tuberkulosis Paru', short: 'TB Paru', group: 7, price: 300,
    summary: 'Mycobacterium tuberculosis memicu respons imun selular yang membentuk granuloma dengan nekrosis kaseosa.' },
  { no: 20, id: 'dbd', name: 'Demam Berdarah Dengue', short: 'DBD', group: 7, price: 320,
    summary: 'Infeksi virus dengue meningkatkan permeabilitas kapiler sehingga plasma bocor, disertai penurunan trombosit.' },
  { no: 21, id: 'ar', name: 'Artritis Reumatoid', short: 'Artritis Reum.', group: 8, price: 350,
    summary: 'Autoimun pada sinovium sendi membentuk pannus yang merusak tulang rawan dan tulang.' },
  { no: 22, id: 'osteoporosis', name: 'Osteoporosis', short: 'Osteoporosis', group: 8, price: 400,
    summary: 'Resorpsi tulang oleh osteoklas melebihi pembentukan oleh osteoblas sehingga massa tulang menurun.' },
];

export interface ClinicalCase {
  /** Nomor kartu 1–22 sesuai Tabel 2.2 (sama dengan nomor penyakit) */
  no: number;
  diseaseId: string;
  diseaseName: string;
  /** Vignette kasus (Tabel 2.2, kolom "Kasus dan Pertanyaan", bagian kasus) */
  vignette: string;
  /** Pertanyaan patofisiologi (Tabel 2.2, kalimat tanya terakhir) */
  question: string;
  /** Kunci jawaban (Tabel 2.2) */
  answer: string;
}

export const CLINICAL_CASES: ClinicalCase[] = [
  { no: 1, diseaseId: 'ima', diseaseName: 'Infark Miokard Akut',
    vignette: 'Pria 58 tahun datang dengan nyeri dada seperti tertindih lebih dari 30 menit, keringat dingin, dan EKG menunjukkan elevasi segmen ST.',
    question: 'Apa mekanisme dasarnya?',
    answer: 'Ruptur plak aterosklerotik memicu trombus yang menyumbat arteri koroner sehingga terjadi nekrosis miokard.' },
  { no: 2, diseaseId: 'gagal-jantung', diseaseName: 'Gagal Jantung',
    vignette: 'Pasien sesak saat berbaring, kedua tungkai bengkak, dan tekanan vena jugularis meningkat.',
    question: 'Mengapa terjadi retensi cairan?',
    answer: 'Curah jantung turun sehingga sistem renin-angiotensin-aldosteron aktif dan natrium serta air tertahan.' },
  { no: 3, diseaseId: 'asma', diseaseName: 'Asma',
    vignette: 'Anak batuk dan mengi pada malam hari setelah terpapar debu, membaik dengan salbutamol.',
    question: 'Mengapa saluran napas menyempit?',
    answer: 'Alergen memicu inflamasi, kontraksi otot polos bronkus, edema mukosa, dan sekresi mukus yang reversibel.' },
  { no: 4, diseaseId: 'ppok', diseaseName: 'PPOK',
    vignette: 'Perokok 55 tahun batuk berdahak kronis dan sesak, rasio VEP1/KVP kurang dari 0,7 setelah bronkodilator.',
    question: 'Apa sifat obstruksinya?',
    answer: 'Menetap atau tidak sepenuhnya reversibel akibat bronkitis kronis dan emfisema.' },
  { no: 5, diseaseId: 'pneumonia', diseaseName: 'Pneumonia',
    vignette: 'Pasien demam, batuk berdahak, ronki, dan foto toraks menunjukkan infiltrat.',
    question: 'Mengapa terjadi hipoksemia?',
    answer: 'Alveoli terisi eksudat sehingga difusi gas terganggu dan terjadi ketidaksesuaian ventilasi-perfusi.' },
  { no: 6, diseaseId: 'dm2', diseaseName: 'Diabetes Melitus Tipe 2',
    vignette: 'Wanita obesitas mengeluh sering haus dan sering buang air kecil, glukosa darah puasa 180 mg/dL.',
    question: 'Apa defek utamanya?',
    answer: 'Resistensi insulin dan sekresi insulin sel beta yang tidak memadai. Poliuria terjadi akibat diuresis osmotik.' },
  { no: 7, diseaseId: 'graves', diseaseName: 'Hipertiroidisme Graves',
    vignette: 'Wanita 30 tahun berat badan turun, berdebar, tremor, dan mata menonjol; TSH rendah.',
    question: 'Apa penyebabnya?',
    answer: 'Autoantibodi mengikat reseptor TSH sehingga hormon tiroid berlebih, dan TSH turun akibat umpan balik negatif.' },
  { no: 8, diseaseId: 'cushing', diseaseName: 'Sindrom Cushing',
    vignette: 'Pasien berwajah bulat dengan striae ungu, hipertensi, dan hiperglikemia setelah lama memakai prednisolon.',
    question: 'Apa penyebabnya?',
    answer: 'Kelebihan glukokortikoid (paling sering akibat obat) yang meningkatkan glukoneogenesis dan katabolisme protein.' },
  { no: 9, diseaseId: 'hepatitis-b', diseaseName: 'Hepatitis B',
    vignette: 'Pasien ikterik dengan ALT meningkat dan HBsAg positif.',
    question: 'Apa penyebab utama kerusakan hepatosit?',
    answer: 'Respons imun sel T sitotoksik terhadap hepatosit yang terinfeksi, bukan efek sitopatik virus semata.' },
  { no: 10, diseaseId: 'sirosis', diseaseName: 'Sirosis Hati',
    vignette: 'Peminum alkohol kronis mengalami perut membesar berisi cairan dan varises esofagus.',
    question: 'Mengapa timbul asites?',
    answer: 'Hipertensi portal, penurunan albumin yang menurunkan tekanan onkotik, dan retensi natrium oleh aktivasi renin-angiotensin-aldosteron.' },
  { no: 11, diseaseId: 'ulkus', diseaseName: 'Ulkus Peptikum',
    vignette: 'Pasien nyeri ulu hati dan tinja hitam setelah lama memakai obat antiinflamasi nonsteroid.',
    question: 'Bagaimana mukosa lambung rusak?',
    answer: 'Penghambatan COX-1 menurunkan prostaglandin sehingga mukus dan bikarbonat berkurang dan mukosa rentan terhadap asam.' },
  { no: 12, diseaseId: 'pgk', diseaseName: 'Penyakit Ginjal Kronis',
    vignette: 'Penderita hipertensi lama dengan kreatinin tinggi dan Hb rendah.',
    question: 'Mengapa timbul anemia?',
    answer: 'Ginjal yang rusak memproduksi lebih sedikit eritropoietin.' },
  { no: 13, diseaseId: 'nefrotik', diseaseName: 'Sindrom Nefrotik',
    vignette: 'Anak bengkak di sekitar mata, urine berbusa, protein urine masif, albumin rendah.',
    question: 'Bagaimana edema terjadi?',
    answer: 'Hilangnya albumin menurunkan tekanan onkotik sehingga cairan keluar ke interstisial, disertai retensi natrium.' },
  { no: 14, diseaseId: 'bsk', diseaseName: 'Batu Saluran Kemih',
    vignette: 'Pasien nyeri kolik pinggang menjalar ke selangkangan dan buang air kecil berdarah.',
    question: 'Bagaimana batu terbentuk?',
    answer: 'Urine jenuh kalsium oksalat dengan volume sedikit sehingga kristal mengendap dan tumbuh; sumbatan menimbulkan kolik.' },
  { no: 15, diseaseId: 'stroke', diseaseName: 'Stroke Iskemik',
    vignette: 'Pasien mendadak lemah separuh tubuh dan bicara pelo; CT scan tanpa perdarahan.',
    question: 'Apa mekanismenya?',
    answer: 'Trombus atau emboli menyumbat arteri otak sehingga terjadi infark; daerah penumbra masih dapat diselamatkan.' },
  { no: 16, diseaseId: 'epilepsi', diseaseName: 'Epilepsi',
    vignette: 'Pasien mengalami kejang tonik-klonik berulang tanpa demam.',
    question: 'Apa dasar kejang?',
    answer: 'Ketidakseimbangan eksitasi (glutamat) dan inhibisi (GABA) yang memicu letupan sinkron neuron.' },
  { no: 17, diseaseId: 'meningitis', diseaseName: 'Meningitis Bakterial',
    vignette: 'Pasien demam, sakit kepala, kaku kuduk, dan kesadaran menurun.',
    question: 'Mengapa tekanan intrakranial naik?',
    answer: 'Inflamasi selaput otak dan edema serebral serta gangguan aliran dan penyerapan cairan serebrospinal.' },
  { no: 18, diseaseId: 'adb', diseaseName: 'Anemia Defisiensi Besi',
    vignette: 'Remaja putri tampak pucat dan lemas, Hb 8 g/dL, MCV rendah.',
    question: 'Apa mekanismenya?',
    answer: 'Kekurangan besi menurunkan sintesis heme dan hemoglobin sehingga eritrosit mikrositik hipokrom.' },
  { no: 19, diseaseId: 'tb', diseaseName: 'Tuberkulosis Paru',
    vignette: 'Pasien batuk lebih dari 2 minggu, keringat malam, berat badan turun, BTA positif.',
    question: 'Bagaimana lesi terbentuk?',
    answer: 'Imunitas selular membentuk granuloma dengan nekrosis kaseosa untuk mengurung kuman yang bertahan di makrofag.' },
  { no: 20, diseaseId: 'dbd', diseaseName: 'Demam Berdarah Dengue',
    vignette: 'Pasien demam hari ke-4 dengan hematokrit naik dan trombosit 60.000/µL.',
    question: 'Mengapa terjadi syok?',
    answer: 'Peningkatan permeabilitas kapiler menyebabkan kebocoran plasma, hemokonsentrasi, dan hipovolemia.' },
  { no: 21, diseaseId: 'ar', diseaseName: 'Artritis Reumatoid',
    vignette: 'Wanita 45 tahun dengan kaku dan nyeri sendi jari simetris lebih dari 1 jam pada pagi hari; anti-CCP positif.',
    question: 'Apa mekanismenya?',
    answer: 'Autoimun menyebabkan sinovitis dan pannus; sitokin TNF-α, IL-1, dan IL-6 merusak tulang rawan dan tulang.' },
  { no: 22, diseaseId: 'osteoporosis', diseaseName: 'Osteoporosis',
    vignette: 'Wanita 65 tahun pascamenopause mengalami patah tulang belakang akibat jatuh ringan.',
    question: 'Apa penyebabnya?',
    answer: 'Defisiensi estrogen meningkatkan aktivitas osteoklas sehingga resorpsi tulang melebihi pembentukan.' },
];

/** Jumlah variasi soal per kartu kasus klinis (variasi 1 = Tabel 2.2 proposal) */
export const CASE_VARIANTS = 5;

/**
 * Teks soal kartu `cardNo` pada variasi `variant` (0 = Tabel 2.2 proposal, 1–4 = tambahan).
 * Nilai di luar jangkauan jatuh ke variasi proposal.
 */
export function caseText(cardNo: number, variant = 0): CaseText & { variant: number } {
  const c = CLINICAL_CASES.find((x) => x.no === cardNo)!;
  const extra = variant > 0 ? EXTRA_CASES[c.diseaseId]?.[variant - 1] : undefined;
  if (!extra) return { vignette: c.vignette, question: c.question, answer: c.answer, variant: 0 };
  return { ...extra, variant };
}

/** Seluruh variasi soal satu kartu, berurutan */
export function caseVariants(cardNo: number) {
  return Array.from({ length: CASE_VARIANTS }, (_, i) => caseText(cardNo, i));
}

export type ChanceEffect =
  | { kind: 'collect'; amount: number }
  | { kind: 'skipTurn' }
  | { kind: 'advanceToStart'; amount: number }
  | { kind: 'nearestLab' }
  | { kind: 'back'; steps: number }
  | { kind: 'pay'; amount: number }
  | { kind: 'collectFromEach'; amount: number }
  | { kind: 'freeIsolation' }
  | { kind: 'goToIsolation' };

export interface ChanceCard {
  no: number;
  /** Isi Kartu (Tabel 2.3) */
  text: string;
  /** Aksi (Tabel 2.3) */
  action: string;
  effect: ChanceEffect;
}

export const CHANCE_CARDS: ChanceCard[] = [
  { no: 1, text: 'Kamu menjadi asisten praktikum.', action: 'Terima 100 koin dari bank.', effect: { kind: 'collect', amount: 100 } },
  { no: 2, text: 'Kamu mendapat beasiswa prestasi.', action: 'Terima 150 koin dari bank.', effect: { kind: 'collect', amount: 150 } },
  { no: 3, text: 'Jaga malam membuatmu kelelahan.', action: 'Lewati satu giliran.', effect: { kind: 'skipTurn' } },
  { no: 4, text: 'Kamu tepat waktu mengikuti kuliah pagi.', action: 'Maju ke petak Mulai dan terima 200 koin.', effect: { kind: 'advanceToStart', amount: 200 } },
  { no: 5, text: 'Praktikum pindah ke laboratorium terdekat.', action: 'Maju ke petak laboratorium terdekat; bayar sewa jika dimiliki pemain lain.', effect: { kind: 'nearestLab' } },
  { no: 6, text: 'Kamu salah masuk ruang kuliah.', action: 'Mundur 3 petak.', effect: { kind: 'back', steps: 3 } },
  { no: 7, text: 'Kamu membeli buku ajar baru.', action: 'Bayar 50 koin ke bank.', effect: { kind: 'pay', amount: 50 } },
  { no: 8, text: 'Teman sekelompok merayakan ulang tahun.', action: 'Terima 20 koin dari setiap pemain lain.', effect: { kind: 'collectFromEach', amount: 20 } },
  { no: 9, text: 'Kamu melewati masa isolasi dengan sehat.', action: 'Simpan kartu ini; gunakan sebagai Bebas Isolasi.', effect: { kind: 'freeIsolation' } },
  { no: 10, text: 'Kamu terpapar pasien menular tanpa alat pelindung.', action: 'Langsung masuk Ruang Isolasi tanpa melewati petak Mulai.', effect: { kind: 'goToIsolation' } },
];

/** Konstanta ekonomi dari bagian "Mekanisme Cara Bermain" proposal */
export const RULES = {
  startingCoins: 1500,
  passStartBonus: 200,
  labPrice: 200,
  labRent: [0, 25, 50, 100, 200] as const,
  facilityPrice: 150,
  facilityMultiplier: [0, 4, 10] as const,
  clinicalCorrectBonus: 50,
  clinicalWrongPenalty: 25,
  feePraktikum: 200,
  feeUjian: 100,
  isolationFee: 50,
  isolationMaxTurns: 3,
  baseRentPct: 0.1,
  setRentPct: 0.2,
  perModulePct: 0.2,
  certificateRentPct: 1.5,
  mortgagePct: 0.5,
  redeemInterest: 0.1,
  /** Komponen fisik: 32 token Modul Pemahaman, 12 token Sertifikat Kompetensi */
  moduleTokens: 32,
  certificateTokens: 12,
  minPlayers: 2,
  maxPlayers: 6,
  /** Mode singkat: sekitar 45 menit */
  shortGameMinutes: 45,
} as const;

export const LABS = ['Lab Hematologi', 'Lab Kimia Klinik', 'Lab Mikrobiologi', 'Lab Patologi Anatomi'] as const;
export const FACILITIES = ['Ruang Radiologi', 'Apotek'] as const;
