// Case Library — seluruh dataset SIMULASI diambil dari e-book METLIT JIDNI.
import { Dataset, makeVariable, Variable, Row, uid, Measure } from './types';

interface VarSpec {
  name: string;
  label?: string;
  decimals?: number;
  measure?: Measure;
  values?: [number, string][];
  type?: 'numeric' | 'string';
  width?: number;
}

export interface CaseMeta {
  id: string;
  code: string; // mis. "A"
  title: string;
  chapter: number;
  description: string;
  analyses: string[];
  tutorialIds?: string[];
  note?: string;
  fromPdf: boolean;
}

interface CaseDef extends CaseMeta {
  vars: VarSpec[];
  rows: (number | string | null)[][];
}

const simLabelLazy = (id: string) => simLabel(id);
function build(def: CaseDef): Dataset {
  const variables: Variable[] = def.vars.map((s) =>
    makeVariable(s.name, {
      type: s.type ?? 'numeric',
      label: s.label ?? '',
      decimals: s.type === 'string' ? 0 : s.decimals ?? 0,
      width: s.width ?? (s.type === 'string' ? 24 : 8),
      measure: s.measure ?? (s.values ? 'nominal' : 'scale'),
      values: (s.values ?? []).map(([value, label]) => ({ value, label })),
      align: s.type === 'string' ? 'left' : 'right',
      columns: s.type === 'string' ? Math.min(22, Math.max(14, Math.round((s.width ?? 24) * 0.7))) : Math.max(8, Math.min(14, s.name.length + 2)),
    }),
  );
  const rows: Row[] = def.rows.map((r) => {
    const o: Row = {};
    variables.forEach((v, i) => (o[v.id] = r[i] ?? null));
    return o;
  });
  return {
    id: uid('d'),
    name: `${def.code === '—' ? '' : 'Dataset ' + def.code + ' — '}${def.title}`,
    source: `${simLabelLazy(def.id)} · Bab ${def.chapter} — ${def.title}`,
    simulated: true,
    variables,
    rows,
    weightVar: null,
    filterVar: null,
    splitVars: [],
    splitMode: null,
  };
}

const JK: [number, string][] = [[1, 'Laki-laki'], [2, 'Perempuan']];
const idVar: VarSpec = { name: 'id', label: 'Nomor responden', measure: 'nominal' };
const withId = (rows: (number | string | null)[][]) => rows.map((r, i) => [i + 1, ...r]);

const CASES: CaseDef[] = [
  {
    id: 'A', code: 'A', chapter: 2, fromPdf: true,
    title: 'IMT, tekanan darah sistolik, dan CRP mahasiswa (n = 12)',
    description: '12 mahasiswa: jenis kelamin, usia, IMT, tekanan darah sistolik, dan kadar CRP. Dipakai untuk deskriptif (Bab 3), normalitas (Bab 4), regresi sederhana (Bab 8), dan korelasi Pearson (Bab 12).',
    analyses: ['Frequencies', 'Descriptives', 'Explore / Normalitas', 'Regresi linear sederhana', 'Korelasi Pearson'],
    tutorialIds: ['frequencies', 'normality', 'linreg', 'pearson'],
    vars: [idVar, { name: 'jk', label: 'Jenis kelamin', values: JK }, { name: 'usia', label: 'Usia (tahun)' }, { name: 'imt', label: 'Indeks massa tubuh (kg/m²)', decimals: 1 }, { name: 'sistolik', label: 'Tekanan darah sistolik (mmHg)' }, { name: 'crp', label: 'Kadar CRP (mg/L)', decimals: 1 }],
    rows: withId([[1, 19, 24, 113, 3], [1, 18, 27.3, 129, 14], [2, 21, 26.4, 123, 3.9], [2, 21, 26.3, 135, 1.6], [2, 19, 29.2, 136, 6.4], [2, 20, 20.1, 119, 2.4], [2, 18, 22, 118, 4.6], [2, 21, 19.8, 116, 4.7], [2, 21, 23.7, 124, 1.9], [1, 19, 27.2, 127, 0.5], [1, 21, 23.9, 120, 2], [1, 18, 25.6, 125, 4.5]]),
  },
  {
    id: 'B', code: 'B', chapter: 6, fromPdf: true,
    title: 'Hb mahasiswa laki-laki vs perempuan (n = 20)',
    description: 'Kadar hemoglobin 10 laki-laki dan 10 perempuan. Independent-Samples T Test (Bab 6.3) dan korelasi point-biserial (Bab 12.5).',
    analyses: ['Independent-Samples T Test', 'Levene', 'Point-biserial'],
    tutorialIds: ['ttest-ind'],
    vars: [idVar, { name: 'jk', label: 'Jenis kelamin', values: JK }, { name: 'hb', label: 'Kadar hemoglobin (g/dL)', decimals: 1 }],
    rows: withId([[1, 15.3], [1, 12.2], [1, 14.4], [1, 15.8], [1, 13.6], [1, 14.6], [1, 15.8], [1, 13.7], [1, 15.2], [1, 16.1], [2, 13.6], [2, 14.7], [2, 13.1], [2, 12.8], [2, 13.6], [2, 11.9], [2, 14.2], [2, 13.2], [2, 12], [2, 14.2]]),
  },
  {
    id: 'C', code: 'C', chapter: 6, fromPdf: true,
    title: 'Hb sebelum–sesudah suplementasi besi (n = 10 pasangan)',
    description: 'Sepuluh mahasiswi mendapat suplementasi zat besi 8 minggu. Paired-Samples T Test (Bab 6.4) dan studi kasus Bab 14.5.',
    analyses: ['Paired-Samples T Test', 'Compute selisih + normalitas selisih'],
    tutorialIds: ['ttest-paired'],
    vars: [idVar, { name: 'hb_sebelum', label: 'Hb sebelum suplementasi (g/dL)', decimals: 1 }, { name: 'hb_sesudah', label: 'Hb sesudah suplementasi (g/dL)', decimals: 1 }],
    rows: withId([[11.2, 12.5], [11.6, 13.2], [11.2, 12.1], [9.7, 10.9], [11.7, 12.7], [11.3, 12.9], [10.4, 11.7], [11.4, 12.5], [11.2, 12.1], [11.2, 12.4]]),
  },
  {
    id: 'D', code: 'D', chapter: 6, fromPdf: true,
    title: 'Kolesterol total pada tiga kelompok diet (n = 18)',
    description: 'Kolesterol total (mg/dL) pada diet A, B, C (masing-masing 6 subjek). One-Way ANOVA + Post Hoc Tukey (Bab 6.5).',
    analyses: ['One-Way ANOVA', 'Levene', 'Post Hoc Tukey / Games-Howell'],
    tutorialIds: ['anova'],
    vars: [idVar, { name: 'diet', label: 'Kelompok diet', values: [[1, 'Diet A'], [2, 'Diet B'], [3, 'Diet C']] }, { name: 'kolesterol', label: 'Kolesterol total (mg/dL)' }],
    rows: withId([[1, 204], [1, 210], [1, 234], [1, 221], [1, 191], [1, 212], [2, 188], [2, 198], [2, 175], [2, 199], [2, 199], [2, 216], [3, 182], [3, 185], [3, 159], [3, 207], [3, 153], [3, 192]]),
  },
  {
    id: 'E', code: 'E', chapter: 6, fromPdf: true,
    title: 'CRP kelompok obesitas vs IMT normal (n = 16)',
    description: 'Kadar CRP (sebaran miring) pada 8 subjek obesitas dan 8 subjek IMT normal. Mann-Whitney U (Bab 6.6).',
    analyses: ['Mann-Whitney U'],
    tutorialIds: ['mannwhitney'],
    vars: [idVar, { name: 'kelompok', label: 'Status IMT', values: [[1, 'Obesitas'], [2, 'Normal']] }, { name: 'crp', label: 'Kadar CRP (mg/L)', decimals: 1 }],
    rows: withId([[1, 14], [1, 23.2], [1, 1.1], [1, 6.1], [1, 13.6], [1, 17.2], [1, 10.6], [1, 19.1], [2, 3], [2, 3.6], [2, 2.8], [2, 1.2], [2, 1.4], [2, 3.2], [2, 1.6], [2, 6]]),
  },
  {
    id: 'F', code: 'F', chapter: 6, fromPdf: true,
    title: 'CRP sebelum–sesudah program olahraga (n = 10 pasangan)',
    description: 'Kadar CRP 10 pasien sebelum dan sesudah program olahraga 12 minggu. Wilcoxon Signed-Rank (Bab 6.7).',
    analyses: ['Wilcoxon Signed-Rank'],
    tutorialIds: ['wilcoxon'],
    vars: [idVar, { name: 'crp_sebelum', label: 'CRP sebelum program (mg/L)', decimals: 1 }, { name: 'crp_sesudah', label: 'CRP sesudah program (mg/L)', decimals: 1 }],
    rows: withId([[7.4, 6.1], [27, 16], [3.7, 2.9], [6.6, 7.4], [2.5, 2.4], [3.1, 2.9], [3.7, 1.9], [6.1, 3.2], [14.4, 14.2], [7, 5.8]]),
  },
  {
    id: 'G', code: 'G', chapter: 6, fromPdf: true,
    title: 'IL-6 menurut derajat penyakit (n = 18)',
    description: 'Kadar IL-6 (pg/mL) pada pasien ringan, sedang, berat (6 per kelompok). Kruskal-Wallis (Bab 6.8).',
    analyses: ['Kruskal-Wallis H', 'Mann-Whitney berpasangan + Bonferroni'],
    tutorialIds: ['kruskal'],
    vars: [idVar, { name: 'derajat', label: 'Derajat penyakit', measure: 'ordinal', values: [[1, 'Ringan'], [2, 'Sedang'], [3, 'Berat']] }, { name: 'il6', label: 'Kadar IL-6 (pg/mL)', decimals: 1 }],
    rows: withId([[1, 4.3], [1, 2.2], [1, 1.4], [1, 3.8], [1, 4.4], [1, 3.5], [2, 1.9], [2, 3.1], [2, 9.1], [2, 14.1], [2, 3.2], [2, 10.9], [3, 28.8], [3, 16.6], [3, 8.4], [3, 11.9], [3, 13.7], [3, 23.2]]),
  },
  {
    id: 'H', code: 'H', chapter: 7, fromPdf: true,
    title: 'Jenis kelamin × anemia — data rekapitulasi (N = 100)',
    description: 'Tabel 2×2 rekapitulasi 100 mahasiswa. Aktifkan Data → Weight Cases by frekuensi, lalu Crosstabs + Chi-Square + Risk (Bab 7.1).',
    analyses: ['Weight Cases', 'Crosstabs', 'Chi-Square', 'Odds Ratio', 'Phi'],
    tutorialIds: ['chisquare'],
    note: 'Data rekapitulasi: wajib Weight Cases by frekuensi sebelum analisis.',
    vars: [{ name: 'jk', label: 'Jenis kelamin', values: JK }, { name: 'anemia', label: 'Status anemia', values: [[1, 'Anemia'], [2, 'Tidak anemia']] }, { name: 'frekuensi', label: 'Jumlah subjek' }],
    rows: [[1, 1, 10], [1, 2, 40], [2, 1, 25], [2, 2, 25]],
  },
  {
    id: 'I', code: 'I', chapter: 7, fromPdf: true,
    title: 'Terapi A vs B dan kesembuhan — sel kecil (N = 16)',
    description: 'Tabel 2×2 dengan expected count < 5. Fisher’s Exact Test (Bab 7.2). Aktifkan Weight Cases by frekuensi.',
    analyses: ['Weight Cases', 'Crosstabs', 'Fisher’s Exact Test'],
    tutorialIds: ['fisher'],
    note: 'Data rekapitulasi: wajib Weight Cases by frekuensi sebelum analisis.',
    vars: [{ name: 'terapi', label: 'Jenis terapi', values: [[1, 'Terapi A'], [2, 'Terapi B']] }, { name: 'hasil', label: 'Kesembuhan', values: [[1, 'Sembuh'], [2, 'Tidak sembuh']] }, { name: 'frekuensi', label: 'Jumlah pasien' }],
    rows: [[1, 1, 7], [1, 2, 1], [2, 1, 3], [2, 2, 5]],
  },
  {
    id: 'J', code: 'J', chapter: 9, fromPdf: true,
    title: 'Merokok dan hipertensi — data rekapitulasi (N = 70)',
    description: 'Tabel merokok × hipertensi pada 70 dewasa muda. Regresi logistik biner (Bab 9.1) dan korelasi Phi (Bab 12.6).',
    analyses: ['Weight Cases', 'Binary Logistic Regression', 'Phi / Crosstabs'],
    tutorialIds: ['logistic'],
    note: 'Data rekapitulasi: wajib Weight Cases by frekuensi sebelum analisis.',
    vars: [{ name: 'merokok', label: 'Status merokok', values: [[0, 'Tidak'], [1, 'Ya']] }, { name: 'hipertensi', label: 'Hipertensi', values: [[0, 'Tidak'], [1, 'Ya']] }, { name: 'frekuensi', label: 'Jumlah subjek' }],
    rows: [[0, 0, 30], [0, 1, 10], [1, 0, 12], [1, 1, 18]],
  },
  {
    id: 'K', code: 'K', chapter: 10, fromPdf: true,
    title: 'Kuesioner sikap pencegahan anemia P1–P6 (15 responden)',
    description: 'Uji coba 6 pernyataan Likert 1–5. Uji validitas (korelasi item-total, Bab 10) dan reliabilitas Cronbach’s Alpha (Bab 11).',
    analyses: ['Compute TOTAL', 'Bivariate Pearson item–TOTAL', 'Reliability Analysis'],
    tutorialIds: ['validity', 'reliability'],
    vars: ['P1', 'P2', 'P3', 'P4', 'P5', 'P6'].map((n) => ({ name: n, label: `Pernyataan ${n.slice(1)}`, measure: 'scale' as Measure, values: [[1, 'Sangat tidak setuju'], [2, 'Tidak setuju'], [3, 'Netral'], [4, 'Setuju'], [5, 'Sangat setuju']] as [number, string][] })),
    rows: [[5, 5, 5, 5, 3, 5], [2, 1, 1, 1, 3, 2], [4, 4, 4, 3, 4, 4], [3, 3, 3, 1, 3, 2], [2, 3, 3, 3, 5, 3], [3, 4, 4, 3, 5, 3], [1, 2, 2, 1, 5, 2], [2, 3, 3, 2, 1, 3], [3, 1, 2, 3, 3, 1], [5, 5, 5, 5, 3, 5], [3, 4, 3, 3, 4, 4], [3, 3, 4, 3, 1, 3], [3, 4, 2, 3, 4, 3], [3, 2, 2, 3, 4, 3], [2, 2, 3, 2, 2, 2]],
  },
  {
    id: 'L', code: 'L', chapter: 12, fromPdf: true,
    title: 'Skor stres dan kualitas tidur (n = 12)',
    description: 'Hubungan monotonik menurun yang melengkung. Korelasi Spearman (Bab 12.3).',
    analyses: ['Spearman rho', 'Scatterplot'],
    tutorialIds: ['spearman'],
    vars: [idVar, { name: 'stres', label: 'Skor stres' }, { name: 'tidur', label: 'Skor kualitas tidur (tinggi = baik)' }],
    rows: withId([[31, 29], [13, 52], [36, 28], [20, 35], [11, 54], [21, 37], [9, 68], [15, 45], [24, 37], [12, 59], [37, 25], [14, 50]]),
  },
  {
    id: 'M', code: 'M', chapter: 12, fromPdf: true,
    title: 'Derajat nyeri dan keterbatasan aktivitas (n = 12)',
    description: 'Dua variabel ordinal dengan banyak nilai kembar. Kendall’s tau-b (Bab 12.4).',
    analyses: ['Kendall’s tau-b'],
    tutorialIds: ['kendall'],
    vars: [idVar, { name: 'nyeri', label: 'Derajat nyeri', measure: 'ordinal', values: [[1, 'Ringan'], [2, 'Sedang'], [3, 'Berat']] }, { name: 'batas', label: 'Keterbatasan aktivitas', measure: 'ordinal', values: [[1, 'Ringan'], [2, 'Sedang'], [3, 'Berat']] }],
    rows: withId([[2, 1], [2, 2], [3, 2], [3, 3], [1, 1], [1, 1], [3, 2], [3, 2], [1, 1], [1, 2], [3, 3], [2, 2]]),
  },
  {
    id: 'R', code: 'R', chapter: 8, fromPdf: true,
    title: 'IMT, usia, aktivitas fisik, dan sistolik dewasa (n = 15)',
    description: 'Regresi linear berganda dengan VIF (Bab 8.2) dan partial correlation IMT–sistolik mengontrol usia (Bab 12.7).',
    analyses: ['Multiple Linear Regression', 'Collinearity diagnostics', 'Partial Correlation'],
    tutorialIds: ['multireg', 'partial'],
    vars: [idVar, { name: 'usia', label: 'Usia (tahun)' }, { name: 'imt', label: 'IMT (kg/m²)', decimals: 1 }, { name: 'aktivitas', label: 'Aktivitas fisik (jam/minggu)', decimals: 1 }, { name: 'sistolik', label: 'Tekanan darah sistolik (mmHg)' }],
    rows: withId([[42, 26.7, 5, 137], [43, 26.5, 0.5, 142], [50, 26.1, 0.5, 139], [56, 27.9, 3.1, 144], [29, 22.7, 2.9, 126], [32, 24.6, 3.9, 125], [52, 24.7, 3.9, 138], [56, 28.1, 6.7, 143], [35, 25.4, 1.7, 135], [37, 24.5, 2.9, 130], [54, 23.9, 6.8, 137], [40, 24.7, 4.5, 136], [36, 25.3, 4.5, 133], [52, 25.3, 2.7, 137], [35, 29.1, 0.7, 146]]),
  },
  {
    id: 'P15M', code: 'P15', chapter: 15, fromPdf: true,
    title: 'Data MENTAH 20 mahasiswa (belum dibersihkan)',
    description: 'Data mentah Bab 15 dengan tiga masalah yang sengaja disisipkan: baris 7 jk = 3, baris 12 sistolik = 1140, baris 15 IMT kosong. Latihan data cleaning.',
    analyses: ['Frequencies (cek kode)', 'Descriptives (cek min–maks)', 'Identify Duplicate Cases'],
    tutorialIds: ['cleaning'],
    vars: [idVar, { name: 'jk', label: 'Jenis kelamin', values: JK }, { name: 'usia', label: 'Usia (tahun)' }, { name: 'imt', label: 'IMT (kg/m²)', decimals: 1 }, { name: 'sistolik', label: 'Tekanan darah sistolik (mmHg)' }],
    rows: withId([[1, 21, 25.6, 124], [1, 19, 19.6, 109], [2, 19, 25.2, 116], [2, 22, 23.6, 119], [2, 18, 23.2, 118], [1, 19, 24.3, 130], [3, 21, 25.5, 133], [2, 21, 18.2, 104], [2, 21, 29, 129], [1, 22, 22, 115], [2, 18, 16.8, 106], [2, 19, 23.7, 1140], [2, 20, 28.7, 123], [1, 20, 23.1, 134], [2, 19, null, 130], [1, 19, 29.8, 140], [2, 18, 21.2, 127], [2, 18, 16.1, 108], [2, 20, 20, 111], [1, 20, 28.6, 134]]),
  },
  {
    id: 'P15B', code: 'P15b', chapter: 15, fromPdf: true,
    title: 'Data BERSIH 20 mahasiswa (laporan penelitian)',
    description: 'Data Bab 15 setelah cleaning. Deskriptif, normalitas, korelasi Pearson IMT–sistolik, dan independent t-test sistolik menurut jenis kelamin.',
    analyses: ['Descriptives', 'Explore', 'Pearson', 'Independent-Samples T Test'],
    tutorialIds: ['report'],
    vars: [idVar, { name: 'jk', label: 'Jenis kelamin', values: JK }, { name: 'usia', label: 'Usia (tahun)' }, { name: 'imt', label: 'IMT (kg/m²)', decimals: 1 }, { name: 'sistolik', label: 'Tekanan darah sistolik (mmHg)' }],
    rows: withId([[1, 21, 25.6, 124], [1, 19, 19.6, 109], [2, 19, 25.2, 116], [2, 22, 23.6, 119], [2, 18, 23.2, 118], [1, 19, 24.3, 130], [1, 21, 25.5, 133], [2, 21, 18.2, 104], [2, 21, 29, 129], [1, 22, 22, 115], [2, 18, 16.8, 106], [2, 19, 23.7, 114], [2, 20, 28.7, 123], [1, 20, 23.1, 134], [2, 19, 29, 130], [1, 19, 29.8, 140], [2, 18, 21.2, 127], [2, 18, 16.1, 108], [2, 20, 20, 111], [1, 20, 28.6, 134]]),
  },
  {
    id: 'X1', code: 'X1', chapter: 2, fromPdf: false,
    title: 'Latihan Recode nilai pretest–posttest (n = 40) (SIMULASI tambahan)',
    description: 'n = 40 mahasiswa dari 3 kelas dengan jenis kelamin, usia, nilai pretest dan posttest (ada nilai tepat di batas kategori 59, 60, 79, 80). Latihan Recode: 80–100 = Baik, 60–79 = Sedang, < 60 = Buruk. Dataset SIMULASI tambahan (bukan dari e-book) — angka dibangkitkan komputer khusus untuk latihan dan tidak mewakili hasil penelitian.',
    analyses: ['Recode into Different Variables', 'Frequencies', 'Compute Variable', 'Rank Cases', 'Visual Binning'],
    tutorialIds: ['recode'],
    note: 'Dataset SIMULASI tambahan (bukan dari e-book) — angka dibangkitkan komputer khusus untuk latihan dan tidak mewakili hasil penelitian.',
    vars: [idVar, { name: 'nama', label: 'Nama responden', type: 'string', width: 30 }, { name: 'jk', label: 'Jenis kelamin', values: JK }, { name: 'kelas', label: 'Kelas', values: [[1, 'Kelas A'], [2, 'Kelas B'], [3, 'Kelas C']] }, { name: 'usia', label: 'Usia (tahun)' }, { name: 'pretest', label: 'Nilai pretest' }, { name: 'posttest', label: 'Nilai posttest' }],
    rows: withId([["Adi Nugroho",2,1,20,59,68],["Bunga Lestari",1,1,20,72,81],["Citra Dewi",2,2,21,91,100],["Dimas Pratama",2,3,20,40,63],["Eka Putri",1,3,18,88,98],["Fajar Ramadhan",2,2,19,60,81],["Gita Savitri",1,3,20,65,77],["Hendra Wijaya",1,2,20,47,42],["Intan Permata",2,2,20,58,79],["Joko Santoso",1,3,19,51,45],["Kartika Sari",2,2,18,51,63],["Lutfi Hakim",1,2,19,79,100],["Maya Anggraini",1,1,21,78,100],["Naufal Rizky",2,3,19,44,58],["Olivia Tan",2,3,20,37,40],["Putra Mahendra",1,1,18,52,72],["Qonita Azzahra",2,2,22,53,63],["Rangga Saputra",2,1,20,80,84],["Sinta Maharani",2,2,19,63,72],["Teguh Prasetyo",1,3,18,85,87],["Umi Kalsum",1,2,20,66,73],["Vina Oktaviani",2,1,21,67,73],["Wahyu Hidayat",2,3,19,66,78],["Xaverius Tri",2,1,20,100,100],["Yuni Astuti",2,2,20,83,98],["Zaki Firmansyah",1,3,18,82,100],["Alya Rahma",1,1,21,76,79],["Bayu Kurniawan",1,3,21,48,40],["Cindy Claudia",2,1,19,76,99],["Doni Setiawan",1,2,21,35,42],["Elsa Margareta",2,3,21,71,83],["Farhan Alamsyah",2,1,20,91,91],["Gilang Pramudya",1,1,22,32,49],["Hana Pertiwi",1,2,20,54,66],["Irfan Maulana",2,2,18,74,84],["Jihan Fadila",1,2,21,79,100],["Krisna Adhi",1,1,19,66,76],["Laras Ayuningtyas",2,1,19,61,66],["Mario Gunawan",1,2,21,95,100],["Nadia Salsabila",2,3,18,60,75]]),
  },
  {
    id: 'X2', code: 'X2', chapter: 15, fromPdf: false,
    title: 'Survival pasien menurut jenis terapi (n = 60) (SIMULASI tambahan)',
    description: 'Waktu (bulan) sampai kejadian kambuh/meninggal pada 60 pasien: terapi standar vs baru, usia, jenis kelamin, dan stadium; sebagian pasien tersensor. Latihan Kaplan-Meier (Log Rank) dan Cox Regression. Dataset SIMULASI tambahan (bukan dari e-book) — angka dibangkitkan komputer khusus untuk latihan dan tidak mewakili hasil penelitian.',
    analyses: ['Kaplan-Meier', 'Cox Regression'],
    note: 'Dataset SIMULASI tambahan (bukan dari e-book) — angka dibangkitkan komputer khusus untuk latihan dan tidak mewakili hasil penelitian.',
    vars: [idVar, { name: 'waktu', label: 'Waktu sampai kejadian/akhir pengamatan (bulan)' }, { name: 'status', label: 'Status', values: [[1, 'Kejadian (event)'], [0, 'Tersensor']] }, { name: 'terapi', label: 'Jenis terapi', values: [[1, 'Standar'], [2, 'Baru']] }, { name: 'usia', label: 'Usia (tahun)' }, { name: 'jk', label: 'Jenis kelamin', values: JK }, { name: 'stadium', label: 'Stadium penyakit', measure: 'ordinal', values: [[1, 'Stadium I'], [2, 'Stadium II'], [3, 'Stadium III']] }],
    rows: withId([[48,0,2,35,2,1],[48,0,2,70,2,1],[34,1,2,39,1,3],[3,1,1,44,2,2],[8,1,1,50,2,3],[1,1,1,73,1,3],[3,1,1,53,2,3],[43,0,1,39,2,1],[12,1,1,44,1,1],[7,0,2,62,1,2],[5,1,2,48,1,1],[48,0,2,36,1,1],[1,1,1,68,1,3],[2,1,2,61,1,1],[34,1,2,66,1,3],[6,1,1,48,1,2],[48,0,2,64,2,3],[1,1,2,71,1,3],[9,1,1,48,1,2],[12,1,2,61,1,2],[2,1,1,70,1,2],[5,1,1,78,1,2],[29,1,2,51,1,2],[9,1,1,34,2,2],[3,1,1,64,1,3],[32,1,1,67,2,1],[1,1,2,77,2,3],[9,1,1,61,2,2],[11,1,2,69,2,1],[48,0,1,34,1,1],[24,1,1,50,2,1],[1,1,2,62,2,2],[4,1,1,72,2,3],[18,1,2,39,1,3],[7,1,1,49,2,1],[5,1,1,60,2,1],[5,1,1,57,1,2],[22,1,1,74,1,2],[14,1,2,71,2,1],[41,1,2,76,1,3],[3,1,1,39,1,3],[47,1,2,79,2,1],[15,1,1,58,1,1],[4,1,2,46,1,3],[17,1,2,40,2,2],[1,1,1,70,2,3],[48,0,2,69,1,1],[4,1,1,37,1,1],[2,1,2,36,1,3],[2,1,2,59,1,1],[30,1,2,72,1,1],[8,1,1,79,2,2],[48,0,2,46,1,2],[12,1,2,62,1,3],[43,1,1,76,1,1],[36,1,2,72,1,2],[18,1,2,41,2,2],[34,1,1,69,2,2],[35,1,1,36,1,2],[6,1,2,66,1,3]]),
  },
  {
    id: 'X3', code: 'X3', chapter: 15, fromPdf: false,
    title: 'Uji diagnostik dua skor skrining (n = 80) (SIMULASI tambahan)',
    description: '80 pasien (32 sakit, 48 tidak sakit menurut baku emas) dengan dua skor skrining (skor lebih baik, skor_b lebih lemah), usia, dan jenis kelamin. Latihan ROC Curve: membandingkan dua tes, AUC, dan titik potong Youden. Dataset SIMULASI tambahan (bukan dari e-book) — angka dibangkitkan komputer khusus untuk latihan dan tidak mewakili hasil penelitian.',
    analyses: ['ROC Curve', 'Crosstabs (Kappa)', 'Recode'],
    note: 'Dataset SIMULASI tambahan (bukan dari e-book) — angka dibangkitkan komputer khusus untuk latihan dan tidak mewakili hasil penelitian.',
    vars: [idVar, { name: 'skor', label: 'Skor skrining A' }, { name: 'skor_b', label: 'Skor skrining B' }, { name: 'penyakit', label: 'Status penyakit (baku emas)', values: [[1, 'Sakit'], [0, 'Tidak sakit']] }, { name: 'usia', label: 'Usia (tahun)' }, { name: 'jk', label: 'Jenis kelamin', values: JK }],
    rows: withId([[13,6,1,51,2],[13,10,0,60,1],[14,17,1,20,1],[5,11,0,22,2],[14,14,0,61,2],[9,6,0,25,2],[10,11,0,70,1],[29,11,1,44,2],[11,6,0,24,1],[20,8,1,33,1],[18,16,1,34,1],[17,21,1,25,2],[3,10,0,34,2],[15,9,0,46,1],[19,23,1,37,2],[15,16,1,60,1],[18,14,1,54,1],[15,7,0,28,2],[22,22,1,48,1],[2,16,0,20,1],[18,15,1,20,1],[24,12,1,27,1],[11,18,0,37,1],[16,7,1,36,2],[11,16,0,70,1],[15,8,1,69,1],[18,12,1,54,2],[11,9,0,27,1],[15,10,0,47,1],[19,13,1,23,2],[15,6,0,30,2],[16,15,0,31,2],[15,17,0,53,2],[1,13,0,41,2],[18,13,1,48,1],[13,22,0,51,2],[21,19,0,26,1],[4,13,0,27,1],[23,23,1,67,1],[15,9,0,58,2],[17,9,1,51,2],[10,11,0,28,2],[5,16,0,35,2],[3,0,0,25,1],[17,9,1,56,2],[19,16,0,36,2],[19,15,1,42,1],[17,20,1,65,1],[20,15,0,55,1],[15,16,1,55,1],[10,13,0,62,2],[14,19,0,62,1],[5,12,0,21,1],[24,11,0,53,1],[10,8,0,47,1],[14,10,0,64,2],[13,5,0,49,2],[11,12,1,46,1],[9,17,1,20,1],[11,9,0,34,1],[4,11,0,42,1],[12,19,0,66,1],[13,7,0,70,1],[15,5,1,39,2],[10,11,0,51,1],[14,18,0,31,2],[11,6,0,37,2],[21,12,0,41,2],[16,12,1,67,1],[16,18,1,27,2],[16,20,1,70,1],[15,14,0,23,1],[21,12,1,20,2],[24,19,1,51,1],[11,15,0,34,2],[18,15,0,61,2],[9,15,0,66,1],[10,4,0,43,2],[22,8,1,24,2],[11,12,0,43,1]]),
  },
  {
    id: 'X4', code: 'X4', chapter: 9, fromPdf: false,
    title: 'Kuesioner 8 butir untuk analisis faktor (n = 120) (SIMULASI tambahan)',
    description: '120 responden, 8 butir Likert 1–5 (P1–P4 pengetahuan, P5–P8 sikap; P4 dan P8 sengaja lebih lemah) plus jenis kelamin dan usia. Latihan Factor (KMO, Bartlett, Varimax), Reliability, dan K-Means. Dataset SIMULASI tambahan (bukan dari e-book) — angka dibangkitkan komputer khusus untuk latihan dan tidak mewakili hasil penelitian.',
    analyses: ['Factor Analysis', 'Reliability Analysis', 'K-Means Cluster'],
    note: 'Dataset SIMULASI tambahan (bukan dari e-book) — angka dibangkitkan komputer khusus untuk latihan dan tidak mewakili hasil penelitian.',
    vars: [idVar, ...[1, 2, 3, 4, 5, 6, 7, 8].map((i): VarSpec => ({ name: `P${i}`, label: `Butir ${i}`, measure: 'ordinal', values: [[1, 'Sangat tidak setuju'], [2, 'Tidak setuju'], [3, 'Ragu-ragu'], [4, 'Setuju'], [5, 'Sangat setuju']] })), { name: 'jk', label: 'Jenis kelamin', values: JK }, { name: 'usia', label: 'Usia (tahun)' }],
    rows: withId([[2,2,1,1,1,2,2,1,1,22],[1,1,1,2,2,3,3,4,2,18],[2,3,4,4,1,2,4,1,2,20],[1,2,3,4,3,4,2,4,1,25],[4,4,4,2,5,5,3,5,1,18],[3,3,3,3,2,4,2,1,1,19],[4,3,3,5,1,3,2,2,1,23],[4,5,3,4,3,5,5,3,1,24],[3,3,3,4,2,3,3,1,1,23],[3,3,3,3,4,2,2,3,2,18],[3,2,1,3,1,2,2,1,2,18],[3,4,2,4,1,2,1,1,2,22],[3,3,3,2,2,4,2,1,1,22],[3,2,1,1,1,2,2,3,2,18],[2,2,2,2,2,3,2,3,1,18],[3,3,5,5,3,3,3,2,2,21],[3,3,2,2,1,1,3,1,1,23],[5,3,2,5,1,3,2,4,2,20],[4,4,4,3,2,1,2,3,2,22],[3,2,1,2,3,3,5,4,2,21],[3,3,3,3,2,2,1,2,1,21],[1,2,1,1,4,4,4,4,2,19],[3,2,3,2,2,2,1,2,1,20],[3,4,3,5,2,3,2,4,2,25],[3,4,5,3,4,5,3,3,2,24],[2,3,4,4,2,2,3,2,2,20],[2,1,3,3,5,4,5,3,2,22],[4,3,2,5,1,3,4,2,1,23],[3,3,2,3,5,5,4,5,1,23],[2,2,1,3,3,3,3,5,2,21],[4,5,4,5,1,1,1,2,2,19],[3,3,4,3,3,4,3,4,2,20],[3,3,3,5,3,4,3,3,2,21],[3,3,3,2,4,2,3,2,1,22],[3,4,2,3,2,2,1,1,1,19],[2,3,2,3,2,3,4,3,1,25],[4,3,3,4,5,5,5,2,1,18],[3,4,3,3,3,3,2,2,1,23],[2,2,1,3,1,2,3,3,2,21],[2,3,3,1,1,1,2,1,1,25],[3,2,3,1,4,5,4,3,2,25],[2,3,2,4,2,2,4,1,2,24],[2,3,2,5,3,2,2,1,1,20],[4,3,4,4,2,2,3,1,1,20],[2,2,1,3,4,5,4,3,2,23],[1,1,1,3,1,1,1,5,2,25],[4,5,4,3,4,4,3,4,1,20],[3,3,3,3,2,2,2,1,2,19],[2,3,3,2,5,5,5,5,1,20],[4,3,5,5,4,5,3,3,2,18],[1,1,2,1,3,2,3,4,2,19],[4,5,4,3,2,4,3,2,2,24],[3,2,3,4,1,2,2,3,2,22],[1,2,2,3,5,5,4,3,2,25],[3,3,4,3,2,2,3,1,1,18],[2,3,2,5,3,3,2,3,2,22],[5,5,5,5,2,3,3,2,1,23],[2,3,1,2,4,5,4,4,2,25],[3,3,2,3,2,4,3,2,2,21],[5,5,4,4,3,3,3,4,1,24],[3,2,4,3,2,2,3,3,1,20],[4,3,2,1,2,2,1,2,1,18],[2,2,3,2,1,3,3,3,2,20],[5,5,5,5,4,4,4,4,1,18],[2,2,2,2,2,3,4,3,1,24],[3,5,5,5,5,3,3,4,1,25],[4,4,3,5,2,3,4,2,1,23],[4,3,3,1,1,1,3,4,1,19],[3,3,3,3,2,5,3,5,1,24],[1,3,2,3,4,4,2,3,2,18],[2,2,3,4,2,3,2,1,2,21],[5,5,4,5,4,4,3,2,2,23],[2,2,2,3,4,5,4,5,2,24],[2,2,2,4,2,2,4,5,1,23],[3,2,2,2,3,2,4,5,1,19],[2,5,3,2,3,3,2,3,2,20],[5,5,5,5,1,1,3,3,2,25],[4,4,5,3,3,2,1,2,1,21],[2,3,2,3,4,4,4,3,1,18],[1,1,2,2,1,3,1,1,1,18],[1,2,3,2,2,4,3,3,2,23],[1,2,2,2,5,5,5,4,2,20],[2,2,3,4,3,3,2,1,2,23],[3,3,4,3,4,4,3,3,1,22],[4,3,2,3,3,2,3,2,1,25],[5,5,4,5,2,3,1,4,2,20],[5,4,3,4,4,4,4,3,2,25],[4,4,4,3,1,3,2,1,1,24],[2,2,3,5,1,1,3,3,1,18],[2,3,2,4,5,4,5,4,2,19],[3,2,3,2,2,4,3,2,2,18],[5,5,5,4,5,4,2,4,2,18],[4,4,4,4,4,3,4,1,1,22],[3,3,3,2,3,4,4,5,2,19],[5,5,5,3,2,3,2,4,1,19],[4,5,4,4,4,3,3,1,2,22],[2,3,4,3,4,3,3,5,2,18],[5,4,5,4,2,3,3,2,1,23],[5,5,5,5,3,4,3,4,1,21],[1,2,1,2,4,3,3,4,1,21],[3,3,3,1,2,5,3,3,1,18],[2,3,4,4,2,3,2,5,1,22],[4,5,4,5,3,5,4,2,1,18],[2,3,1,3,3,3,4,1,1,20],[4,5,4,3,4,4,3,3,2,24],[3,2,2,2,4,4,3,5,2,24],[2,3,3,2,3,3,2,1,1,21],[4,4,4,3,4,4,2,4,2,23],[3,4,3,1,5,5,5,4,1,25],[4,5,3,4,4,5,4,3,2,25],[3,4,3,3,4,2,2,2,2,21],[4,3,3,2,2,2,3,3,1,20],[2,2,2,3,1,4,1,1,2,21],[3,5,5,4,1,1,2,1,1,18],[4,4,3,4,2,1,3,5,2,24],[1,1,3,2,3,3,2,2,1,23],[4,3,3,2,3,5,4,5,2,20],[4,4,5,5,4,2,3,3,2,19],[1,2,1,2,2,3,3,4,2,19],[5,5,4,4,5,4,4,3,1,18]]),
  },
  {
    id: 'X5', code: 'X5', chapter: 7, fromPdf: false,
    title: 'Hb tiga kali pengukuran pada dua kelompok (n = 36) (SIMULASI tambahan)',
    description: '36 subjek (18 suplementasi, 18 plasebo) dengan Hb pada minggu 0, 4, dan 8, plus usia dan jenis kelamin. Latihan Repeated Measures (Mauchly, Greenhouse-Geisser, interaksi waktu*kelompok) dan Friedman. Dataset SIMULASI tambahan (bukan dari e-book) — angka dibangkitkan komputer khusus untuk latihan dan tidak mewakili hasil penelitian.',
    analyses: ['Repeated Measures ANOVA', 'Friedman', 'Line chart'],
    note: 'Dataset SIMULASI tambahan (bukan dari e-book) — angka dibangkitkan komputer khusus untuk latihan dan tidak mewakili hasil penelitian.',
    vars: [idVar, { name: 'kelompok', label: 'Kelompok', values: [[1, 'Suplementasi'], [2, 'Plasebo']] }, { name: 'hb_m0', label: 'Hb minggu 0 (g/dL)', decimals: 1 }, { name: 'hb_m4', label: 'Hb minggu 4 (g/dL)', decimals: 1 }, { name: 'hb_m8', label: 'Hb minggu 8 (g/dL)', decimals: 1 }, { name: 'usia', label: 'Usia (tahun)' }, { name: 'jk', label: 'Jenis kelamin', values: JK }],
    rows: withId([[2,10.2,10.4,10.0,29,1],[2,11.7,12.1,12.5,35,2],[2,11.0,11.7,10.5,20,1],[1,10.4,10.8,11.6,20,1],[1,11.2,11.8,13.1,34,2],[1,9.6,10.8,11.5,29,2],[2,10.8,11.5,12.1,25,2],[1,9.9,10.7,12.5,22,2],[1,10.6,11.6,12.9,26,2],[2,9.8,10.1,10.3,21,2],[1,9.7,10.6,11.8,43,2],[1,10.9,11.6,13.0,24,2],[2,10.9,10.9,11.2,25,2],[2,11.4,11.7,12.1,18,2],[1,11.0,11.8,12.8,27,2],[1,10.2,11.3,11.0,40,2],[1,9.9,11.1,13.0,26,2],[2,11.0,11.4,11.1,25,1],[1,9.2,10.2,11.5,42,2],[2,10.0,10.9,10.6,43,1],[1,11.7,12.6,13.2,19,2],[2,10.7,9.8,11.7,38,2],[2,10.6,11.0,10.9,34,2],[1,10.9,11.5,13.1,43,1],[2,9.4,9.5,9.2,43,2],[2,11.5,11.8,11.3,35,1],[2,10.5,11.3,11.1,32,1],[1,9.3,10.1,11.0,24,2],[1,9.9,11.4,12.1,40,2],[1,9.2,10.3,11.3,20,2],[1,10.8,12.4,13.2,39,2],[1,9.4,10.4,10.6,20,1],[2,9.6,10.1,9.7,41,2],[2,10.9,11.1,11.6,41,2],[2,10.6,11.1,10.7,37,1],[2,10.6,10.6,10.6,28,1]]),
  },
  {
    id: 'X6', code: 'X6', chapter: 7, fromPdf: false,
    title: 'Penurunan berat badan menurut diet dan jenis kelamin (n = 72) (SIMULASI tambahan)',
    description: 'Desain faktorial 3 (diet) × 2 (jenis kelamin) dengan jumlah subjek per sel berbeda (9–14) dan usia sebagai kovariat. Latihan Univariate GLM (two-way ANOVA, interaksi, Profile Plot, post hoc Tukey) dan ANCOVA. Dataset SIMULASI tambahan (bukan dari e-book) — angka dibangkitkan komputer khusus untuk latihan dan tidak mewakili hasil penelitian.',
    analyses: ['Univariate GLM (two-way ANOVA)', 'Error Bar', 'Clustered Bar'],
    note: 'Dataset SIMULASI tambahan (bukan dari e-book) — angka dibangkitkan komputer khusus untuk latihan dan tidak mewakili hasil penelitian.',
    vars: [idVar, { name: 'diet', label: 'Jenis diet', values: [[1, 'Diet A'], [2, 'Diet B'], [3, 'Diet C']] }, { name: 'jk', label: 'Jenis kelamin', values: JK }, { name: 'turun_bb', label: 'Penurunan berat badan (kg)', decimals: 1 }, { name: 'usia', label: 'Usia (tahun)' }],
    rows: withId([[3,1,4.8,52],[1,1,1.6,34],[1,1,2.9,49],[3,2,8.1,22],[2,2,5.5,31],[1,2,2.1,26],[3,2,6.0,34],[3,2,5.8,54],[3,2,6.4,48],[1,2,5.0,38],[2,1,4.2,48],[2,1,3.3,29],[1,1,2.5,47],[1,1,2.2,55],[3,2,6.5,44],[3,2,6.5,42],[1,2,4.1,55],[1,1,2.7,20],[2,1,2.0,26],[3,1,6.4,20],[1,2,2.8,23],[1,2,2.0,34],[3,2,5.6,20],[1,2,2.6,55],[1,2,4.1,28],[3,1,5.1,55],[2,1,4.3,45],[1,1,1.5,45],[3,1,4.6,49],[3,1,5.0,37],[1,2,5.3,45],[2,2,3.7,46],[3,2,7.4,37],[2,1,4.4,32],[3,1,4.6,52],[1,2,2.1,19],[1,2,2.5,25],[3,2,7.7,51],[2,1,2.2,53],[3,1,6.7,20],[2,2,4.1,30],[2,2,4.9,54],[1,2,2.3,40],[3,1,5.1,28],[2,2,3.7,39],[1,2,3.8,44],[2,1,4.0,34],[3,2,7.1,20],[2,2,4.1,32],[2,2,3.6,42],[1,1,3.1,40],[3,2,7.0,52],[2,2,4.5,43],[3,1,5.1,25],[2,1,3.0,52],[3,1,5.7,27],[1,1,2.7,45],[2,1,4.0,29],[1,2,3.9,28],[2,1,3.8,54],[3,2,7.5,26],[3,2,6.1,25],[3,2,6.6,24],[2,2,4.7,29],[3,1,5.9,23],[3,1,4.1,26],[3,1,6.2,53],[2,1,5.9,49],[2,1,4.1,40],[1,1,3.7,24],[1,1,2.4,53],[1,2,3.5,31]]),
  },
];

/** Pengelompokan dataset menurut jenis analisis (urutan = urutan belajar). */
export interface SimGroup { no: number; key: string; title: string; subtitle: string; ids: string[] }
export const SIM_GROUPS: SimGroup[] = [
  { no: 1, key: 'persiapan', title: 'Persiapan & Pembersihan Data', subtitle: 'Entri data, Recode, Compute, cek kode & duplikat sebelum analisis.', ids: ['X1', 'P15M'] },
  { no: 2, key: 'univariat', title: 'Analisis Univariat (Deskriptif & Normalitas)', subtitle: 'Satu variabel: frekuensi, mean/SD, median/IQR, uji normalitas.', ids: ['A', 'P15B'] },
  { no: 3, key: 'bivariat-beda', title: 'Analisis Bivariat — Uji Beda (numerik × kelompok)', subtitle: 'T-test, ANOVA, dan alternatif nonparametriknya (Mann-Whitney, Wilcoxon, Kruskal-Wallis).', ids: ['B', 'C', 'D', 'E', 'F', 'G'] },
  { no: 4, key: 'bivariat-kategorik', title: 'Analisis Bivariat — Kategorik × Kategorik', subtitle: 'Crosstabs, Chi-Square, Fisher’s Exact, Odds Ratio / Risk.', ids: ['H', 'I'] },
  { no: 5, key: 'bivariat-korelasi', title: 'Analisis Bivariat — Korelasi (numerik × numerik)', subtitle: 'Pearson, Spearman, Kendall’s tau-b, scatterplot.', ids: ['L', 'M'] },
  { no: 6, key: 'multivariat-regresi', title: 'Analisis Multivariat — Regresi', subtitle: 'Regresi linear berganda (kolinearitas, partial) dan regresi logistik biner (OR adjusted).', ids: ['R', 'J'] },
  { no: 7, key: 'multivariat-glm', title: 'Analisis Multivariat — ANOVA Faktorial & Repeated Measures', subtitle: 'Univariate GLM (two-way ANOVA, interaksi) dan Repeated Measures (mixed design).', ids: ['X6', 'X5'] },
  { no: 8, key: 'instrumen', title: 'Validitas, Reliabilitas & Analisis Faktor', subtitle: 'Korelasi item-total, Cronbach’s Alpha, KMO/Bartlett, Factor (Varimax), K-Means.', ids: ['K', 'X4'] },
  { no: 9, key: 'survival', title: 'Analisis Survival', subtitle: 'Kaplan-Meier (Log Rank) dan Cox Regression (Hazard Ratio).', ids: ['X2'] },
  { no: 10, key: 'diagnostik', title: 'Uji Diagnostik', subtitle: 'Kurva ROC, AUC, titik potong (Youden), Kappa.', ids: ['X3'] },
];
export const simGroupOf = (id: string) => SIM_GROUPS.find((g) => g.ids.includes(id));
/** Label singkat, mis. "Simulasi 3 — Bivariat: Uji Beda". */
export const simLabel = (id: string) => { const g = simGroupOf(id); return g ? `Simulasi ${g.no} — ${g.title}` : 'Simulasi'; };

const ALL_META: CaseMeta[] = CASES.map(({ vars, rows, ...meta }) => meta);
/** Diurutkan menurut kelompok simulasi. */
export const CASE_LIBRARY: CaseMeta[] = [...SIM_GROUPS.flatMap((g) => g.ids.map((id) => ALL_META.find((m) => m.id === id)!).filter(Boolean)), ...ALL_META.filter((m) => !simGroupOf(m.id))];

export function loadCase(id: string): Dataset {
  const def = CASES.find((c) => c.id === id);
  if (!def) throw new Error('Dataset tidak ditemukan: ' + id);
  return build(def);
}
