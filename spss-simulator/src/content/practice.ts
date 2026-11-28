// Practice Lab — soal kasus dengan penilaian otomatis berdasarkan state simulator & output aktual.
import { useStore } from '../store';
import { AnalysisSpec } from '../analysis/specs';
import { loadCase } from '../data/datasets';
import { runAnalysis } from '../analysis/run';
import { DEFAULT_FORMAT, PivotTable } from '../analysis/output';
import { Dataset } from '../data/types';

type St = ReturnType<typeof useStore.getState>;
export interface Result { ok: boolean; feedback: string }
export interface PTask {
  id: string;
  label: string;
  points: number;
  kind: 'check' | 'mcq' | 'num';
  check?: (s: St) => Result;
  options?: string[];
  answer?: number; // index jawaban mcq
  value?: () => number; // jawaban numerik (dihitung engine)
  tol?: number;
  explain?: string;
  hint?: string;
}
export interface Practice { id: string; level: 'Beginner' | 'Intermediate' | 'Advanced'; title: string; chapter: number; datasetId?: string; empty?: boolean; story: string; tasks: PTask[] }

const v = (s: St, name: string) => s.dataset.variables.find((x) => x.name.toLowerCase() === name.toLowerCase());
const PROC_NAME: Record<string, string> = { frequencies: 'Frequencies', descriptives: 'Descriptives', explore: 'Explore', ttestInd: 'Independent-Samples T Test', ttestPaired: 'Paired-Samples T Test', oneway: 'One-Way ANOVA', np2ind: 'Mann-Whitney U', np2rel: 'Wilcoxon', npKind: 'Kruskal-Wallis', crosstabs: 'Crosstabs/Chi-Square', corr: 'Bivariate Correlation', partial: 'Partial Correlation', linreg: 'Linear Regression', logistic: 'Binary Logistic', reliability: 'Reliability Analysis', ttest1: 'One-Sample T Test', means: 'Means' };
const runs = (s: St) => s.events.filter((e) => e.type === 'analysis.run').map((e) => (e.data as { spec: AnalysisSpec }).spec);
const usesVars = (s: St, spec: AnalysisSpec, names: string[]) => { const ids = names.map((n) => v(s, n)?.id); const json = JSON.stringify(spec); return ids.every((id) => id && json.includes(id)); };

/** Periksa apakah pengguna sudah menjalankan prosedur tertentu dengan variabel tertentu (+ syarat tambahan). */
function ran(proc: AnalysisSpec['proc'], names: string[], why: string, extra?: (spec: AnalysisSpec, s: St) => string | null) {
  return (s: St): Result => {
    const all = runs(s);
    const hit = [...all].reverse().find((sp) => sp.proc === proc && usesVars(s, sp, names));
    if (hit) {
      const e = extra?.(hit, s);
      if (e) return { ok: false, feedback: e };
      if (proc === 'crosstabs' || proc === 'logistic') {
        const needW = s.dataset.variables.some((x) => x.name === 'frekuensi');
        if (needW && !s.dataset.weightVar) return { ok: false, feedback: 'Analisis sudah dijalankan, tetapi Weight Cases belum aktif — hasil menghitung 1 baris = 1 subjek. Aktifkan Data → Weight Cases by frekuensi lalu jalankan ulang.' };
      }
      return { ok: true, feedback: `Benar: ${PROC_NAME[proc] ?? proc} dijalankan dengan variabel yang tepat.` };
    }
    const wrong = [...all].reverse().find((sp) => usesVars(s, sp, names));
    if (wrong) return { ok: false, feedback: `Kamu menjalankan ${PROC_NAME[wrong.proc] ?? wrong.proc}. Untuk kasus ini yang tepat adalah ${PROC_NAME[proc] ?? proc} — ${why}` };
    return { ok: false, feedback: `Belum ditemukan analisis ${PROC_NAME[proc] ?? proc} dengan variabel ${names.join(', ')}. Jalankan di SPSS Simulator lalu klik Periksa lagi.` };
  };
}

/** Hitung nilai acuan langsung dengan engine pada dataset Case Library. */
function compute(datasetId: string, build: (ds: Dataset) => AnalysisSpec, key: string, field: string, weight?: string): () => number {
  return () => {
    let ds = loadCase(datasetId);
    if (weight) ds = { ...ds, weightVar: ds.variables.find((x) => x.name === weight)!.id };
    const g = runAnalysis(build(ds), ds, DEFAULT_FORMAT).group;
    const t = g.items.find((i) => i.kind === 'table' && i.key === key) as PivotTable | undefined;
    return t?.values?.[field] ?? NaN;
  };
}
const id = (ds: Dataset, n: string) => ds.variables.find((x) => x.name === n)!.id;

export const PRACTICES: Practice[] = [
  {
    id: 'p-vv', level: 'Beginner', title: 'Membuat variabel di Variable View', chapter: 2, empty: true,
    story: 'Kamu diminta membuat buku kode untuk penelitian tekanan darah. Buat variabel: (1) **jk** Numeric, Decimals 0, Label "Jenis kelamin", Values 1 = Laki-laki dan 2 = Perempuan, Measure Nominal; (2) **imt** Numeric, Decimals 1, Measure Scale; (3) **nama** bertipe String.',
    tasks: [
      { id: 'jk', label: 'Variabel jk dengan Decimals 0 & Measure Nominal', points: 2, kind: 'check', check: (s) => { const x = v(s, 'jk'); if (!x) return { ok: false, feedback: 'Variabel jk belum ada. Ketik "jk" di kolom Name pada Variable View.' }; if (x.decimals !== 0) return { ok: false, feedback: 'Decimals jk harus 0 (kode kategori bilangan bulat).' }; if (x.measure !== 'nominal') return { ok: false, feedback: 'Measure jk harus Nominal (kategori tanpa urutan).' }; return { ok: true, feedback: 'Variabel jk sudah benar.' }; } },
      { id: 'jkv', label: 'Value Labels jk: 1 = Laki-laki, 2 = Perempuan', points: 2, kind: 'check', check: (s) => { const x = v(s, 'jk'); const ok = !!x && x.values.some((a) => String(a.value) === '1' && /laki/i.test(a.label)) && x.values.some((a) => String(a.value) === '2' && /perempuan/i.test(a.label)); return ok ? { ok, feedback: 'Value Labels lengkap.' } : { ok, feedback: 'Buka Values (tombol …) lalu tambahkan 1 = Laki-laki dan 2 = Perempuan dengan Add.' }; } },
      { id: 'jkl', label: 'Label jk diisi', points: 1, kind: 'check', check: (s) => { const x = v(s, 'jk'); return x && x.label.trim().length > 2 ? { ok: true, feedback: 'Label terisi.' } : { ok: false, feedback: 'Isi kolom Label, mis. "Jenis kelamin".' }; } },
      { id: 'imt', label: 'Variabel imt: Decimals 1, Measure Scale', points: 2, kind: 'check', check: (s) => { const x = v(s, 'imt'); if (!x) return { ok: false, feedback: 'Variabel imt belum ada.' }; return x.decimals === 1 && x.measure === 'scale' ? { ok: true, feedback: 'imt benar.' } : { ok: false, feedback: `imt saat ini Decimals ${x.decimals}, Measure ${x.measure}. Harus 1 dan Scale.` }; } },
      { id: 'nama', label: 'Variabel nama bertipe String', points: 1, kind: 'check', check: (s) => { const x = v(s, 'nama'); return x?.type === 'string' ? { ok: true, feedback: 'nama bertipe String.' } : { ok: false, feedback: 'Buat variabel nama, lalu klik Type (…) → String.' }; } },
      { id: 'q', label: 'Measure yang tepat untuk derajat hipertensi (normal, ringan, berat)?', points: 2, kind: 'mcq', options: ['Nominal', 'Ordinal', 'Scale'], answer: 1, explain: 'Kategori berurutan → Ordinal.' },
    ],
  },
  {
    id: 'p-input', level: 'Beginner', title: 'Input Data View & Frequencies', chapter: 3, empty: true,
    story: 'Buat variabel **jk** (1 = Laki-laki, 2 = Perempuan) dan **usia**. Masukkan data 6 responden: jk = 1, 2, 2, 1, 2, 2 dan usia = 19, 20, 21, 19, 22, 20. Lalu jalankan **Frequencies** untuk jk.',
    tasks: [
      { id: 'rows', label: 'Ada 6 responden dengan jk dan usia terisi', points: 3, kind: 'check', check: (s) => { const j = v(s, 'jk'), u = v(s, 'usia'); if (!j || !u) return { ok: false, feedback: 'Buat dulu variabel jk dan usia.' }; const n = s.dataset.rows.filter((r) => r[j.id] !== null && r[u.id] !== null).length; return n === 6 ? { ok: true, feedback: '6 responden lengkap.' } : { ok: false, feedback: `Terdapat ${n} baris lengkap; seharusnya 6.` }; } },
      { id: 'vals', label: 'Nilai jk sesuai soal (4 perempuan)', points: 2, kind: 'check', check: (s) => { const j = v(s, 'jk'); if (!j) return { ok: false, feedback: 'Variabel jk belum ada.' }; const f = s.dataset.rows.filter((r) => r[j.id] === 2).length; return f === 4 ? { ok: true, feedback: 'Benar.' } : { ok: false, feedback: `Jumlah kode 2 = ${f}; periksa input.` }; } },
      { id: 'freq', label: 'Jalankan Frequencies jk', points: 2, kind: 'check', check: ran('frequencies', ['jk'], 'variabel kategorik diringkas dengan frekuensi dan persentase.') },
      { id: 'pct', label: 'Berapa persen responden perempuan? (Valid Percent)', points: 2, kind: 'num', value: () => 66.7, tol: 0.06, explain: '4/6 = 66,7%.' },
    ],
  },
  {
    id: 'p-recode', level: 'Beginner', title: 'Recode nilai pretest menjadi kategori', chapter: 2, datasetId: 'X1',
    story: 'Kategorikan **pretest**: 80–100 = 1 (Baik), 60–79 = 2 (Sedang), < 60 = 3 (Buruk) ke variabel baru **kat_pre** dengan Recode into Different Variables. Beri Value Labels dan jalankan Frequencies kat_pre.',
    tasks: [
      { id: 'var', label: 'Variabel kat_pre dibuat dengan nilai benar', points: 4, kind: 'check', check: (s) => { const k = v(s, 'kat_pre'), p = v(s, 'pretest'); if (!k || !p) return { ok: false, feedback: 'kat_pre belum ada. Transform → Recode into Different Variables.' }; const bad = s.dataset.rows.filter((r) => { const x = r[p.id] as number; const exp = x >= 80 ? 1 : x >= 60 ? 2 : 3; return r[k.id] !== exp; }).length; return bad ? { ok: false, feedback: `${bad} kasus kategorinya belum tepat. Periksa Old and New Values (batas 79,99 dan 59,99).` } : { ok: true, feedback: 'Semua kasus terkategori dengan benar.' }; } },
      { id: 'lab', label: 'Value Labels kat_pre (1, 2, 3)', points: 2, kind: 'check', check: (s) => ((v(s, 'kat_pre')?.values.length ?? 0) >= 3 ? { ok: true, feedback: 'Label lengkap.' } : { ok: false, feedback: 'Isi Values kat_pre di Variable View.' }) },
      { id: 'freq', label: 'Jalankan Frequencies kat_pre', points: 2, kind: 'check', check: ran('frequencies', ['kat_pre'], 'untuk melihat n (%) tiap kategori.') },
      { id: 'n', label: 'Berapa responden kategori Buruk (< 60)?', points: 2, kind: 'num', value: () => 4, tol: 0, explain: 'Nilai 55, 48, 59, 52 → 4 responden.' },
    ],
  },
  {
    id: 'p-desc', level: 'Beginner', title: 'Statistik deskriptif IMT (dataset A)', chapter: 3, datasetId: 'A',
    story: 'Gambarkan IMT 12 mahasiswa: jalankan Frequencies/Descriptives untuk **imt** dengan Mean, SD, Minimum, Maximum, lalu jawab pertanyaan.',
    tasks: [
      { id: 'run', label: 'Jalankan statistik deskriptif imt', points: 2, kind: 'check', check: (s) => { const r1 = ran('frequencies', ['imt'], '')(s); if (r1.ok) return r1; return ran('descriptives', ['imt'], 'Descriptives atau Frequencies untuk data numerik.')(s); } },
      { id: 'mean', label: 'Mean IMT (2 desimal)?', points: 2, kind: 'num', value: compute('A', (ds) => ({ proc: 'descriptives', vars: [id(ds, 'imt')], stats: { mean: true, sum: false, sd: true, variance: false, range: false, min: true, max: true, se: false, skew: false, kurt: false }, saveZ: false }), 'desc.table', 'imt.mean'), tol: 0.006 },
      { id: 'sd', label: 'Std. Deviation IMT (3 desimal)?', points: 2, kind: 'num', value: compute('A', (ds) => ({ proc: 'descriptives', vars: [id(ds, 'imt')], stats: { mean: true, sum: false, sd: true, variance: false, range: false, min: true, max: true, se: false, skew: false, kurt: false }, saveZ: false }), 'desc.table', 'imt.sd'), tol: 0.0006 },
      { id: 'fmt', label: 'Format pelaporan yang tepat bila IMT normal?', points: 2, kind: 'mcq', options: ['Median (min–maks)', 'Mean ± SD', 'n (%)', 'Modus'], answer: 1, explain: 'Numerik normal → mean ± SD.' },
    ],
  },
  {
    id: 'p-norm', level: 'Intermediate', title: 'Uji normalitas CRP & IMT', chapter: 4, datasetId: 'A',
    story: 'Sebelum memilih uji korelasi, periksa normalitas **imt** dan **crp** dengan Explore → Normality plots with tests.',
    tasks: [
      { id: 'run', label: 'Jalankan Explore dengan Normality plots', points: 3, kind: 'check', check: ran('explore', ['imt', 'crp'], 'uji normalitas dilakukan lewat Explore.', (sp) => (sp.proc === 'explore' && !sp.normality ? 'Explore sudah dijalankan, tetapi "Normality plots with tests" belum dicentang (Plots…).' : null)) },
      { id: 'p', label: 'Sig. Shapiro-Wilk CRP (3 desimal)?', points: 2, kind: 'num', value: compute('A', (ds) => ({ proc: 'explore', deps: [id(ds, 'crp')], factors: [], display: 'stats', descriptives: false, ci: 95, outliers: false, percentiles: false, boxplot: 'none', stemleaf: false, histogram: false, normality: true }), 'explore.normality', 'crp.swp'), tol: 0.0006 },
      { id: 'dec', label: 'Kesimpulan untuk CRP?', points: 2, kind: 'mcq', options: ['Normal → Pearson', 'Tidak normal → pertimbangkan Spearman/nonparametrik', 'Tidak dapat ditentukan', 'Harus K-S karena n kecil'], answer: 1, explain: 'p = 0,005 < 0,05 dan histogram miring.' },
      { id: 'col', label: 'Kolom yang dibaca untuk n = 12?', points: 1, kind: 'mcq', options: ['Kolmogorov-Smirnov', 'Shapiro-Wilk'], answer: 1, explain: 'n ≤ 50 → Shapiro-Wilk.' },
    ],
  },
  {
    id: 'p-tind', level: 'Intermediate', title: 'Hb laki-laki vs perempuan', chapter: 6, datasetId: 'B',
    story: 'Bandingkan rata-rata **hb** antara laki-laki dan perempuan (jk: 1, 2). Data tiap kelompok normal. Pilih dan jalankan uji yang tepat, lalu baca Levene dan p-value.',
    tasks: [
      { id: 'run', label: 'Jalankan uji yang tepat', points: 4, kind: 'check', check: ran('ttestInd', ['hb', 'jk'], 'dua kelompok independen, numerik normal → independent t-test.') },
      { id: 'lev', label: 'Sig. Levene (3 desimal)?', points: 2, kind: 'num', value: compute('B', (ds) => ({ proc: 'ttestInd', vars: [id(ds, 'hb')], group: id(ds, 'jk'), g1: 1, g2: 2, ci: 95 }), 'ttest.independent', 'leveneP'), tol: 0.0006 },
      { id: 'row', label: 'Baris yang dibaca?', points: 2, kind: 'mcq', options: ['Equal variances assumed', 'Equal variances not assumed'], answer: 0, explain: 'Levene 0,384 > 0,05.' },
      { id: 'p', label: 'Sig. (2-tailed) (3 desimal)?', points: 2, kind: 'num', value: compute('B', (ds) => ({ proc: 'ttestInd', vars: [id(ds, 'hb')], group: id(ds, 'jk'), g1: 1, g2: 2, ci: 95 }), 'ttest.independent', 'p'), tol: 0.0006 },
      { id: 'h0', label: 'Keputusan H0?', points: 2, kind: 'mcq', options: ['H0 ditolak', 'H0 gagal ditolak'], answer: 0, explain: 'p = 0,013 < 0,05.' },
    ],
  },
  {
    id: 'p-paired', level: 'Intermediate', title: 'Hb sebelum–sesudah suplementasi', chapter: 6, datasetId: 'C',
    story: 'Sepuluh mahasiswi diukur Hb sebelum dan sesudah suplementasi besi. Buat variabel **selisih** = hb_sesudah − hb_sebelum (Compute), lalu jalankan uji yang tepat.',
    tasks: [
      { id: 'sel', label: 'Compute variabel selisih', points: 2, kind: 'check', check: (s) => { const x = v(s, 'selisih'), a = v(s, 'hb_sebelum'), b = v(s, 'hb_sesudah'); if (!x || !a || !b) return { ok: false, feedback: 'Transform → Compute Variable: Target selisih, Expression hb_sesudah - hb_sebelum.' }; const ok = s.dataset.rows.every((r) => Math.abs((r[x.id] as number) - ((r[b.id] as number) - (r[a.id] as number))) < 1e-6); return ok ? { ok, feedback: 'selisih benar.' } : { ok, feedback: 'Nilai selisih belum sesuai rumus hb_sesudah − hb_sebelum.' }; } },
      { id: 'run', label: 'Jalankan uji yang tepat', points: 4, kind: 'check', check: ran('ttestPaired', ['hb_sebelum', 'hb_sesudah'], 'dua pengukuran pada subjek yang sama → paired t-test.') },
      { id: 't', label: 'Nilai t (3 desimal, dengan tanda)?', points: 2, kind: 'num', value: compute('C', (ds) => ({ proc: 'ttestPaired', pairs: [[id(ds, 'hb_sebelum'), id(ds, 'hb_sesudah')]], ci: 95 }), 'ttest.paired', 't'), tol: 0.0006 },
      { id: 'p', label: 'Cara menulis p yang benar…', points: 2, kind: 'mcq', options: ['p = 0,000', 'p < 0,001', 'p = 0', 'p > 0,05'], answer: 1, explain: 'SPSS menampilkan 0,000 karena pembulatan.' },
    ],
  },
  {
    id: 'p-anova', level: 'Intermediate', title: 'Kolesterol tiga kelompok diet', chapter: 6, datasetId: 'D',
    story: 'Bandingkan **kolesterol** pada tiga kelompok **diet**. Jalankan uji yang tepat dengan uji homogenitas dan Post Hoc yang sesuai.',
    tasks: [
      { id: 'run', label: 'Jalankan One-Way ANOVA + Homogeneity + Post Hoc', points: 4, kind: 'check', check: ran('oneway', ['kolesterol', 'diet'], '≥ 3 kelompok independen, numerik normal.', (sp) => (sp.proc === 'oneway' && (!sp.homogeneity || !sp.posthoc.length) ? 'Aktifkan Options → Homogeneity of variance test dan pilih Post Hoc (Tukey).' : null)) },
      { id: 'F', label: 'Nilai F (3 desimal)?', points: 2, kind: 'num', value: compute('D', (ds) => ({ proc: 'oneway', deps: [id(ds, 'kolesterol')], factor: id(ds, 'diet'), descriptive: false, homogeneity: false, welch: false, posthoc: [], alpha: 0.05, meansPlot: false }), 'anova.table', 'F'), tol: 0.0006 },
      { id: 'pair', label: 'Pasangan yang berbeda bermakna (Tukey)?', points: 2, kind: 'mcq', options: ['A–B', 'A–C', 'B–C', 'Semua'], answer: 1, explain: 'Hanya A–C (p = 0,010).' },
    ],
  },
  {
    id: 'p-mw', level: 'Intermediate', title: 'CRP obesitas vs normal (data miring)', chapter: 6, datasetId: 'E',
    story: 'CRP berdistribusi miring. Bandingkan **crp** antara **kelompok** obesitas (1) dan normal (2).',
    tasks: [
      { id: 'run', label: 'Jalankan uji nonparametrik yang tepat', points: 4, kind: 'check', check: ran('np2ind', ['crp', 'kelompok'], 'dua kelompok independen, data tidak normal → Mann-Whitney U.') },
      { id: 'U', label: 'Mann-Whitney U?', points: 2, kind: 'num', value: compute('E', (ds) => ({ proc: 'np2ind', vars: [id(ds, 'crp')], group: id(ds, 'kelompok'), g1: 1, g2: 2, mw: true, exact: true }), 'np.mannwhitney', 'U'), tol: 0.001 },
      { id: 'rep', label: 'Ukuran yang dilaporkan…', points: 2, kind: 'mcq', options: ['Mean ± SD', 'Median (min–maks)', 'OR', 'r'], answer: 1, explain: 'Data tidak normal.' },
    ],
  },
  {
    id: 'p-chi', level: 'Intermediate', title: 'Jenis kelamin × anemia (rekapitulasi)', chapter: 7, datasetId: 'H',
    story: 'Data berupa rekapitulasi 4 baris dengan variabel **frekuensi**. Uji hubungan **jk** dengan **anemia** dan hitung odds ratio.',
    tasks: [
      { id: 'w', label: 'Aktifkan Weight Cases by frekuensi', points: 2, kind: 'check', check: (s) => (s.dataset.weightVar === v(s, 'frekuensi')?.id ? { ok: true, feedback: 'Weight On.' } : { ok: false, feedback: 'Data → Weight Cases → Weight cases by → frekuensi.' }) },
      { id: 'run', label: 'Crosstabs dengan Chi-square & Risk', points: 4, kind: 'check', check: ran('crosstabs', ['jk', 'anemia'], 'dua variabel kategorik.', (sp) => (sp.proc === 'crosstabs' && (!sp.chisq || !sp.risk) ? 'Centang Chi-square dan Risk pada Statistics….' : null)) },
      { id: 'chi', label: 'Pearson Chi-Square (3 desimal)?', points: 2, kind: 'num', value: compute('H', (ds) => ({ proc: 'crosstabs', rows: [id(ds, 'jk')], cols: [id(ds, 'anemia')], chisq: true, phi: false, risk: true, mcnemar: false, observed: true, expected: false, rowPct: false, colPct: false, totalPct: false, residuals: false, bar: false }), 'crosstab.chisq', 'chi2', 'frekuensi'), tol: 0.0006 },
      { id: 'or', label: 'Odds Ratio (3 desimal)?', points: 2, kind: 'num', value: compute('H', (ds) => ({ proc: 'crosstabs', rows: [id(ds, 'jk')], cols: [id(ds, 'anemia')], chisq: true, phi: false, risk: true, mcnemar: false, observed: true, expected: false, rowPct: false, colPct: false, totalPct: false, residuals: false, bar: false }), 'crosstab.risk', 'or', 'frekuensi'), tol: 0.0006 },
    ],
  },
  {
    id: 'p-corr', level: 'Intermediate', title: 'Pearson vs Spearman', chapter: 12, datasetId: 'L',
    story: 'Hubungan **stres** dan **tidur** tampak melengkung (monotonik). Jalankan korelasi yang tepat.',
    tasks: [
      { id: 'run', label: 'Jalankan korelasi Spearman', points: 4, kind: 'check', check: ran('corr', ['stres', 'tidur'], 'hubungan monotonik tidak linear → Spearman.', (sp) => (sp.proc === 'corr' && !sp.spearman ? 'Centang Spearman pada Correlation Coefficients.' : null)) },
      { id: 'rho', label: 'Nilai rho (3 desimal)?', points: 2, kind: 'num', value: compute('L', (ds) => ({ proc: 'corr', vars: [id(ds, 'stres'), id(ds, 'tidur')], pearson: false, kendall: false, spearman: true, tails: 'two', flag: true }), 'corr.spearman', 'stres-tidur.r'), tol: 0.0006 },
      { id: 'arah', label: 'Interpretasi arah…', points: 2, kind: 'mcq', options: ['Stres tinggi → tidur lebih baik', 'Stres tinggi → kualitas tidur lebih buruk', 'Tidak berhubungan', 'Stres menyebabkan insomnia'], answer: 1, explain: 'rho negatif; skor tidur tinggi = baik; bukan kausal.' },
    ],
  },
  {
    id: 'p-mlr', level: 'Advanced', title: 'Regresi linear berganda tekanan darah', chapter: 8, datasetId: 'R',
    story: 'Model **sistolik** dengan prediktor **imt**, **usia**, **aktivitas**. Periksa multikolinearitas.',
    tasks: [
      { id: 'run', label: 'Linear Regression + Collinearity diagnostics', points: 4, kind: 'check', check: ran('linreg', ['sistolik', 'imt', 'usia', 'aktivitas'], 'outcome numerik dengan beberapa prediktor.', (sp) => (sp.proc === 'linreg' && !sp.collinearity ? 'Centang Collinearity diagnostics pada Statistics….' : null)) },
      { id: 'adj', label: 'Adjusted R Square (3 desimal)?', points: 2, kind: 'num', value: compute('R', (ds) => ({ proc: 'linreg', dep: id(ds, 'sistolik'), indeps: ['imt', 'usia', 'aktivitas'].map((n) => id(ds, n)), ci: false, ciLevel: 95, descriptives: false, collinearity: true, durbin: false, plotZ: false, plotHist: false, plotPP: false, saveResid: false, savePred: false }), 'reg.summary', 'adjR2'), tol: 0.0006 },
      { id: 'sig', label: 'Prediktor yang TIDAK bermakna?', points: 2, kind: 'mcq', options: ['imt', 'usia', 'aktivitas', 'Semua bermakna'], answer: 2, explain: 'aktivitas p = 0,224.' },
      { id: 'vif', label: 'Apakah ada multikolinearitas serius?', points: 2, kind: 'mcq', options: ['Ya, VIF > 5', 'Tidak, semua VIF < 5'], answer: 1, explain: 'VIF 1,25–1,34.' },
    ],
  },
  {
    id: 'p-logit', level: 'Advanced', title: 'Regresi logistik merokok–hipertensi', chapter: 9, datasetId: 'J',
    story: 'Data rekapitulasi (frekuensi). Hitung OR merokok terhadap hipertensi dengan Binary Logistic (merokok kategorik, referensi First).',
    tasks: [
      { id: 'w', label: 'Weight Cases by frekuensi', points: 2, kind: 'check', check: (s) => (s.dataset.weightVar === v(s, 'frekuensi')?.id ? { ok: true, feedback: 'Weight On.' } : { ok: false, feedback: 'Aktifkan Weight Cases.' }) },
      { id: 'run', label: 'Binary Logistic hipertensi ~ merokok', points: 4, kind: 'check', check: ran('logistic', ['hipertensi', 'merokok'], 'outcome biner → regresi logistik.', (sp) => (sp.proc === 'logistic' && !sp.categorical.some((c) => c.ref === 'first') ? 'Definisikan merokok sebagai Categorical dengan Reference Category = First.' : null)) },
      { id: 'or', label: 'Exp(B) merokok (3 desimal)?', points: 2, kind: 'num', value: compute('J', (ds) => ({ proc: 'logistic', dep: id(ds, 'hipertensi'), covs: [id(ds, 'merokok')], categorical: [{ id: id(ds, 'merokok'), ref: 'first' }], ciExp: true, ciLevel: 95, hosmer: false, cut: 0.5 }), 'logit.vars', 'merokok(1).expB', 'frekuensi'), tol: 0.0006 },
      { id: 'int', label: 'Interpretasi Exp(B)…', points: 2, kind: 'mcq', options: ['Risiko hipertensi 4,5 kali', 'Odds hipertensi perokok 4,5 kali bukan perokok', 'Merokok menurunkan odds', 'Tidak bermakna'], answer: 1, explain: 'Exp(B) = odds ratio, bukan risk ratio.' },
    ],
  },
  {
    id: 'p-rel', level: 'Advanced', title: 'Validitas & reliabilitas kuesioner', chapter: 11, datasetId: 'K',
    story: 'Uji konsistensi internal P1–P6 dan tentukan item bermasalah.',
    tasks: [
      { id: 'run', label: 'Reliability Analysis P1–P6 dengan Scale if item deleted', points: 4, kind: 'check', check: ran('reliability', ['P1', 'P2', 'P3', 'P4', 'P5', 'P6'], 'konsistensi internal → Cronbach’s Alpha.', (sp) => (sp.proc === 'reliability' && !sp.ifDeleted ? 'Centang "Scale if item deleted" pada Statistics….' : null)) },
      { id: 'a', label: "Cronbach's Alpha (3 desimal)?", points: 2, kind: 'num', value: compute('K', (ds) => ({ proc: 'reliability', items: ['P1', 'P2', 'P3', 'P4', 'P5', 'P6'].map((n) => id(ds, n)), model: 'alpha', itemDesc: false, scaleDesc: false, ifDeleted: true, interItem: false, scaleLabel: '' }), 'rel.alpha', 'alpha'), tol: 0.0006 },
      { id: 'item', label: 'Item yang perlu direvisi?', points: 2, kind: 'mcq', options: ['P1', 'P3', 'P5', 'P6'], answer: 2, explain: 'Corrected item-total −0,01; alpha if deleted 0,942.' },
    ],
  },
  {
    id: 'p-partial', level: 'Advanced', title: 'Partial correlation & analisis terintegrasi', chapter: 12, datasetId: 'R',
    story: 'Apakah hubungan **imt**–**sistolik** tetap ada setelah **usia** dikontrol? Jalankan uji yang tepat.',
    tasks: [
      { id: 'run', label: 'Jalankan Partial Correlation', points: 4, kind: 'check', check: ran('partial', ['imt', 'sistolik', 'usia'], 'ada variabel pengontrol → partial correlation.') },
      { id: 'r', label: 'Partial r (3 desimal)?', points: 2, kind: 'num', value: compute('R', (ds) => ({ proc: 'partial', vars: [id(ds, 'imt'), id(ds, 'sistolik')], controls: [id(ds, 'usia')], tails: 'two', zeroOrder: false }), 'corr.partial', 'r'), tol: 0.0006 },
      { id: 'df', label: 'df?', points: 2, kind: 'num', value: () => 12, tol: 0, explain: 'n − 2 − 1 = 12.' },
    ],
  },
];
