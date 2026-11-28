// Bank soal CBT (pilihan ganda) + generator OSPE (output SPSS aktual dari dataset simulasi).
import { Quiz } from './types';
import { CHAPTERS } from './chapters';
import { loadCase } from '../data/datasets';
import { runAnalysis } from '../analysis/run';
import { DEFAULT_FORMAT, PivotTable } from '../analysis/output';
import { AnalysisSpec } from '../analysis/specs';
import { Dataset } from '../data/types';

export interface CBTItem extends Quiz { id: string; category: string; source: string }

const EXTRA: CBTItem[] = [
  // Identifikasi jenis variabel
  { id: 'v1', category: 'Jenis variabel', source: 'Bab 1', q: 'Golongan darah (A, B, AB, O) termasuk skala…', options: ['Nominal', 'Ordinal', 'Interval', 'Rasio'], answer: 0, explain: 'Kategori tanpa urutan.' },
  { id: 'v2', category: 'Jenis variabel', source: 'Bab 1', q: 'Jumlah episode asma per bulan termasuk…', options: ['Numerik kontinu', 'Numerik diskrit', 'Ordinal', 'Nominal'], answer: 1, explain: 'Hasil menghitung.' },
  { id: 'v3', category: 'Jenis variabel', source: 'Bab 1', q: 'Stadium kanker (I–IV) termasuk…', options: ['Nominal', 'Ordinal', 'Rasio', 'Interval'], answer: 1, explain: 'Makin tinggi stadium makin parah.' },
  { id: 'v4', category: 'Jenis variabel', source: 'Bab 1', q: 'Kadar Hb (g/dL) termasuk skala…', options: ['Interval', 'Rasio', 'Ordinal', 'Nominal'], answer: 1, explain: 'Ada nol mutlak.' },
  // Pemilihan uji
  { id: 'u1', category: 'Pemilihan uji', source: 'Bab 14', q: 'Membandingkan rerata tekanan darah perokok vs bukan perokok, data normal…', options: ['Paired t-test', 'Independent t-test', 'Chi-Square', 'Spearman'], answer: 1, explain: 'Dua kelompok independen, numerik normal.' },
  { id: 'u2', category: 'Pemilihan uji', source: 'Bab 14', q: 'Pengetahuan BLS sebelum dan sesudah pelatihan (orang sama), selisih tidak normal…', options: ['Mann-Whitney', 'Wilcoxon', 'Paired t-test', 'Kruskal-Wallis'], answer: 1, explain: 'Berpasangan, tidak normal.' },
  { id: 'u3', category: 'Pemilihan uji', source: 'Bab 14', q: 'Hubungan riwayat DM (ya/tidak) dan angina (ya/tidak), semua expected ≥ 5…', options: ['Fisher', 'Pearson Chi-Square', 'Pearson correlation', 'Regresi linear'], answer: 1, explain: 'Dua kategorik, syarat terpenuhi.' },
  { id: 'u4', category: 'Pemilihan uji', source: 'Bab 14', q: 'Memprediksi kejadian stroke (ya/tidak) dari usia dan hipertensi…', options: ['Regresi linear berganda', 'Regresi logistik biner', 'ANOVA', 'Korelasi parsial'], answer: 1, explain: 'Outcome biner.' },
  { id: 'u5', category: 'Pemilihan uji', source: 'Bab 14', q: 'IL-6 pada 3 kelompok derajat penyakit, data miring…', options: ['One-way ANOVA', 'Kruskal-Wallis', 'Friedman', 'Chi-Square'], answer: 1, explain: '≥ 3 kelompok independen, tidak normal.' },
  // Interpretasi output
  { id: 'o1', category: 'Interpretasi output', source: 'Bab 6', q: "Levene Sig. 0,059; t-test p = 0,000 untuk BB pria (66 kg) vs wanita (49 kg). Kesimpulan…", options: ['Varians berbeda; tidak bermakna', 'Varians sama; rerata BB berbeda bermakna (p < 0,001)', 'Harus Mann-Whitney', 'Tidak bisa disimpulkan'], answer: 1, explain: 'Contoh interpretasi dosen.' },
  { id: 'o2', category: 'Interpretasi output', source: 'Bab 6', q: 'ANOVA tekanan darah sistolik antar kelompok Sig. = 0,142. Langkah selanjutnya…', options: ['Post hoc Tukey', 'Tidak perlu post hoc; tidak ada perbedaan bermakna', 'Ulangi dengan t-test', 'Gunakan Games-Howell'], answer: 1, explain: 'Post hoc hanya bila ANOVA bermakna.' },
  { id: 'o3', category: 'Membaca Chi-Square', source: 'Bab 7', q: 'Footnote: "2 cells (50,0%) have expected count less than 5" pada tabel 2×2. Baris yang dibaca…', options: ['Pearson Chi-Square', 'Continuity Correction', "Fisher's Exact Test", 'Likelihood Ratio'], answer: 2, explain: 'Syarat Chi-Square tidak terpenuhi.' },
  { id: 'o4', category: 'OR dan RR', source: 'Bab 7', q: 'Studi kohort: ukuran asosiasi yang tepat…', options: ['OR', 'RR (baris "For cohort …")', 'Phi', 'r'], answer: 1, explain: 'Kohort → RR.' },
  { id: 'o5', category: 'OR dan RR', source: 'Bab 7', q: 'RR = 1,515; IK 95% 1,027–2,236. Interpretasi…', options: ['Tidak bermakna', 'Risiko angina 1,515 kali, bermakna (CI tidak memuat 1)', 'Protektif', 'Odds 1,5'], answer: 1, explain: 'Contoh kalimat dosen.' },
  { id: 'o6', category: 'Membaca regresi', source: 'Bab 8', q: 'Adjusted R² = 0,412 pada model biaya stroke. Artinya…', options: ['Korelasi 0,412', 'Peranan prediktor terhadap biaya 41,2%', 'Model tidak bermakna', 'VIF 0,412'], answer: 1, explain: 'Proporsi variasi dijelaskan.' },
  { id: 'o7', category: 'Membaca regresi', source: 'Bab 8', q: 'Durbin-Watson ≈ 2 menunjukkan…', options: ['Multikolinearitas', 'Asumsi independensi residual terpenuhi', 'Residual tidak normal', 'Heteroskedastisitas'], answer: 1, explain: 'Dari slide dosen.' },
  { id: 'o8', category: 'Validitas & reliabilitas', source: 'Bab 10', q: 'N = 30, r tabel 0,361; r hitung butir 0,404–0,766. Kesimpulan…', options: ['Semua tidak valid', 'Semua butir valid', 'Hanya butir terbesar valid', 'Perlu Cronbach'], answer: 1, explain: 'Semua > r tabel.' },
  { id: 'o9', category: 'Validitas & reliabilitas', source: 'Bab 11', q: "Cronbach's Alpha 0,65 menurut pedoman…", options: ['Sangat tinggi', 'Baik', 'Dapat diterima', 'Perlu evaluasi'], answer: 3, explain: '0,60–0,69.' },
  { id: 'o10', category: 'Menentukan p-value', source: 'Bab 1', q: 'Output SPSS: Sig. = ,000. Penulisan di laporan…', options: ['p = 0,000', 'p < 0,001', 'p = 0', 'p ≤ 0,05'], answer: 1, explain: 'Hindari p = 0,000.' },
  { id: 'o11', category: 'Korelasi', source: 'Bab 12', q: 'r = 0,440; p = 0,088 (umur–tekanan darah, Colton)…', options: ['Kuat dan bermakna', 'Sedang tetapi tidak bermakna', 'Tidak ada hubungan', 'Sangat kuat'], answer: 1, explain: 'Latihan 2 slide dosen.' },
];

export function cbtBank(): CBTItem[] {
  const fromChapters = CHAPTERS.flatMap((c) => c.quiz.map((q, i) => ({ ...q, id: `c${c.n}-${i}`, category: `Bab ${c.n}: ${c.title}`, source: `Kuis Bab ${c.n}` })));
  return [...EXTRA, ...fromChapters];
}

// ------------------------------- OSPE -------------------------------
export interface OSPEStation { id: string; title: string; instruction: string; table: PivotTable; questions: { q: string; options: string[]; answer: number; explain: string }[] }

function tableFrom(datasetId: string, build: (ds: Dataset) => AnalysisSpec, key: string, weight?: string): PivotTable {
  let ds = loadCase(datasetId);
  if (weight) ds = { ...ds, weightVar: ds.variables.find((v) => v.name === weight)!.id };
  const g = runAnalysis(build(ds), ds, DEFAULT_FORMAT).group;
  return g.items.find((i) => i.kind === 'table' && i.key === key) as PivotTable;
}
const id = (ds: Dataset, n: string) => ds.variables.find((v) => v.name === n)!.id;

export function ospeStations(): OSPEStation[] {
  return [
    { id: 's1', title: 'Stasiun 1 — Independent-Samples Test', instruction: 'Output berikut membandingkan Hb laki-laki dan perempuan (dataset simulasi B).',
      table: tableFrom('B', (ds) => ({ proc: 'ttestInd', vars: [id(ds, 'hb')], group: id(ds, 'jk'), g1: 1, g2: 2, ci: 95 }), 'ttest.independent'),
      questions: [
        { q: 'Baris yang dibaca berdasarkan Levene…', options: ['Equal variances assumed', 'Equal variances not assumed'], answer: 0, explain: 'Levene Sig. 0,384 > 0,05.' },
        { q: 'Keputusan…', options: ['H0 ditolak (p = 0,013)', 'H0 gagal ditolak'], answer: 0, explain: 'Sig. (2-tailed) 0,013.' },
        { q: 'CI 95% selisih…', options: ['Mencakup 0', 'Tidak mencakup 0 (0,319–2,361)'], answer: 1, explain: 'Konsisten dengan hasil bermakna.' },
      ] },
    { id: 's2', title: 'Stasiun 2 — Chi-Square Tests', instruction: 'Output Crosstabs terapi × kesembuhan (dataset simulasi I, Weight Cases aktif).',
      table: tableFrom('I', (ds) => ({ proc: 'crosstabs', rows: [id(ds, 'terapi')], cols: [id(ds, 'hasil')], chisq: true, phi: false, risk: false, mcnemar: false, observed: true, expected: false, rowPct: false, colPct: false, totalPct: false, residuals: false, bar: false }), 'crosstab.chisq', 'frekuensi'),
      questions: [
        { q: 'Baris yang dibaca…', options: ['Pearson Chi-Square', "Fisher's Exact Test"], answer: 1, explain: '50% sel expected < 5.' },
        { q: 'p yang dilaporkan…', options: ['0,039', '0,119', '0,059', '0,121'], answer: 1, explain: 'Exact Sig. (2-sided).' },
      ] },
    { id: 's3', title: 'Stasiun 3 — Coefficients regresi', instruction: 'Output regresi linear berganda sistolik (dataset simulasi R).',
      table: tableFrom('R', (ds) => ({ proc: 'linreg', dep: id(ds, 'sistolik'), indeps: ['imt', 'usia', 'aktivitas'].map((n) => id(ds, n)), ci: true, ciLevel: 95, descriptives: false, collinearity: true, durbin: false, plotZ: false, plotHist: false, plotPP: false, saveResid: false, savePred: false }), 'reg.coef'),
      questions: [
        { q: 'Interpretasi B imt…', options: ['IMT naik 1 → sistolik naik ±2,30 mmHg (prediktor lain dikontrol)', 'IMT menyebabkan hipertensi', 'r = 2,30', 'Tidak bermakna'], answer: 0, explain: 'B unstandardized.' },
        { q: 'Prediktor terkuat relatif (Beta terbesar)…', options: ['imt', 'usia', 'aktivitas'], answer: 0, explain: 'Beta imt 0,643.' },
      ] },
    { id: 's4', title: 'Stasiun 4 — Variables in the Equation', instruction: 'Regresi logistik merokok → hipertensi (dataset simulasi J).',
      table: tableFrom('J', (ds) => ({ proc: 'logistic', dep: id(ds, 'hipertensi'), covs: [id(ds, 'merokok')], categorical: [{ id: id(ds, 'merokok'), ref: 'first' }], ciExp: true, ciLevel: 95, hosmer: false, cut: 0.5 }), 'logit.vars', 'frekuensi'),
      questions: [
        { q: 'Odds ratio merokok…', options: ['1,504', '4,500', '0,333', '8,310'], answer: 1, explain: 'Exp(B).' },
        { q: 'Apakah bermakna?', options: ['Ya, CI 1,618–12,512 tidak mencakup 1', 'Tidak, CI lebar'], answer: 0, explain: 'CI lebar = kurang presisi, tetapi tetap bermakna.' },
      ] },
    { id: 's5', title: 'Stasiun 5 — Item-Total Statistics', instruction: 'Reliability Analysis kuesioner P1–P6 (dataset simulasi K).',
      table: tableFrom('K', (ds) => ({ proc: 'reliability', items: ['P1', 'P2', 'P3', 'P4', 'P5', 'P6'].map((n) => id(ds, n)), model: 'alpha', itemDesc: false, scaleDesc: false, ifDeleted: true, interItem: false, scaleLabel: '' }), 'rel.itemtotal'),
      questions: [
        { q: 'Item yang menurunkan konsistensi…', options: ['P2', 'P4', 'P5', 'P6'], answer: 2, explain: 'Corrected −0,010; alpha if deleted 0,942.' },
        { q: 'Tindakan yang tepat…', options: ['Langsung hapus P5', 'Telaah isi P5 (ambigu/reverse?), lalu putuskan', 'Abaikan', 'Tambah item serupa P5'], answer: 1, explain: 'Keputusan menimbang isi.' },
      ] },
    { id: 's6', title: 'Stasiun 6 — Tests of Normality', instruction: 'Explore IMT, sistolik, CRP (dataset simulasi A, n = 12).',
      table: tableFrom('A', (ds) => ({ proc: 'explore', deps: ['imt', 'sistolik', 'crp'].map((n) => id(ds, n)), factors: [], display: 'stats', descriptives: false, ci: 95, outliers: false, percentiles: false, boxplot: 'none', stemleaf: false, histogram: false, normality: true }), 'explore.normality'),
      questions: [
        { q: 'Kolom yang dibaca…', options: ['Kolmogorov-Smirnov', 'Shapiro-Wilk'], answer: 1, explain: 'n ≤ 50.' },
        { q: 'Variabel yang tidak normal…', options: ['IMT', 'Sistolik', 'CRP'], answer: 2, explain: 'Sig. 0,005.' },
        { q: 'Arti 0,200* pada K-S…', options: ['p tepat 0,200', 'Batas bawah p sebenarnya (Lilliefors)', 'Tidak normal', 'Error'], answer: 1, explain: 'Footnote *.' },
      ] },
  ];
}
