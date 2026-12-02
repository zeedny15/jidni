// Materi Tutorial SPSS — satu pelajaran untuk setiap kelompok Simulasi 1–10 (lihat SIM_GROUPS).
// Semua angka contoh TIDAK ditulis di sini: output dihitung langsung oleh engine dari dataset SIMULASI.
import { AnalysisSpec } from '../analysis/specs';
import { Dataset } from '../data/types';
import { computeVariable, recodeDifferent } from '../data/transform';

type IdFn = (name: string) => string;
export interface LessonExample {
  caseId: string;
  title: string;
  /** langkah klik di SPSS, urut */
  klik: string[];
  /** penyiapan data sebelum analisis (mis. Weight Cases, Compute) — juga dilakukan saat dibuka di simulator */
  prepare?: (ds: Dataset, id: IdFn) => Dataset;
  spec: (id: IdFn) => AnalysisSpec;
  tutorial?: string;
  /** cara membaca output: tabel → apa yang dilihat → artinya */
  baca: { tabel: string; lihat: string; arti: string }[];
}
export interface SimLesson {
  key: string;
  ringkas: string; // penjelasan paling sederhana
  analogi: string;
  tujuan: string[];
  konsep: { istilah: string; arti: string }[];
  pilihUji?: { head: string[]; rows: string[][] };
  contoh: LessonExample[];
  laporan: string[]; // pola kalimat laporan (tanpa angka)
  kesalahan: string[];
  kuis: { q: string; options: string[]; answer: number; why: string }[];
}

const weight = (name: string) => (ds: Dataset, id: IdFn): Dataset => ({ ...ds, weightVar: id(name) });
const noStats = { mean: false, median: false, mode: false, sum: false, sd: false, variance: false, range: false, min: false, max: false, se: false, skew: false, kurt: false, quartiles: false };
const descStats = { mean: true, sum: false, sd: true, variance: false, range: false, min: true, max: true, se: false, skew: false, kurt: false };
const cross = { layers: [], ordinal: false, kappa: false, eta: false, cmh: false, phi: false, risk: false, mcnemar: false, observed: true, expected: true, rowPct: true, colPct: false, totalPct: false, residuals: false, bar: false };

export const SIM_LESSONS: SimLesson[] = [
  // ------------------------------------------------------------------ 1
  {
    key: 'persiapan',
    ringkas: 'Sebelum dianalisis, data harus rapi: satu baris = satu responden, satu kolom = satu variabel, kategori ditulis sebagai kode angka (mis. 1 = Laki-laki, 2 = Perempuan), dan tidak ada nilai mustahil. Analisis secanggih apa pun akan salah kalau datanya kotor ("garbage in, garbage out").',
    analogi: 'Seperti menyiapkan bahan sebelum memasak: sayur dicuci, dipotong, yang busuk dibuang. Recode = memotong bahan menjadi ukuran yang dibutuhkan resep; data cleaning = membuang bahan yang busuk.',
    tujuan: ['Membedakan Data View dan Variable View', 'Mengisi Type, Label, Values, Measure dengan benar', 'Membuat variabel kategori baru dengan Recode into Different Variables', 'Menemukan kesalahan data (kode salah, nilai mustahil, data kosong, duplikat)'],
    konsep: [
      { istilah: 'Data View', arti: 'Lembar isi data. Baris = kasus/responden, kolom = variabel.' },
      { istilah: 'Variable View', arti: 'Lembar "kamus" variabel: Name (tanpa spasi), Type, Decimals, Label (nama lengkap), Values (arti kode), Missing, Measure.' },
      { istilah: 'Measure', arti: 'Nominal = kategori tanpa urutan (jenis kelamin); Ordinal = kategori berurutan (ringan–sedang–berat); Scale = angka hasil ukur (Hb, IMT, usia).' },
      { istilah: 'Recode into Different Variables', arti: 'Mengubah angka menjadi kategori di variabel BARU (data asli tetap aman). Contoh nilai 80–100 → 1 (Baik).' },
      { istilah: 'Compute Variable', arti: 'Membuat variabel dari rumus, mis. TOTAL = P1 + P2 + P3 atau selisih = sesudah − sebelum.' },
      { istilah: 'Data cleaning', arti: 'Cek dengan Frequencies (kode di luar pilihan), Descriptives (minimum/maksimum mustahil), dan Identify Duplicate Cases.' },
    ],
    contoh: [
      {
        caseId: 'X1', title: 'Recode nilai pretest menjadi kategori Baik/Sedang/Buruk', tutorial: 'recode',
        klik: ['Transform → Recode into Different Variables', 'Pindahkan pretest ke kotak Input Variable → Output Variable', 'Name: pretest_kat → klik Change', 'Old and New Values: Range 80 through 100 → New Value 1 → Add', 'Range 60 through 79 → 2 → Add; Range, LOWEST through 59 → 3 → Add', 'Continue → OK', 'Variable View: Values pretest_kat → 1 = Baik, 2 = Sedang, 3 = Buruk; Measure = Ordinal', 'Analyze → Descriptive Statistics → Frequencies → pretest_kat → OK'],
        prepare: (ds, id) => {
          const d = recodeDifferent(ds, [{ sourceId: id('pretest'), name: 'pretest_kat', label: 'Kategori nilai pretest' }], [
            { old: { kind: 'range', low: 80, high: 100 }, new: { kind: 'value', value: 1 } },
            { old: { kind: 'range', low: 60, high: 79 }, new: { kind: 'value', value: 2 } },
            { old: { kind: 'lowest', high: 59 }, new: { kind: 'value', value: 3 } },
          ]);
          return { ...d, variables: d.variables.map((v) => (v.name === 'pretest_kat' ? { ...v, measure: 'ordinal' as const, decimals: 0, values: [{ value: 1, label: 'Baik' }, { value: 2, label: 'Sedang' }, { value: 3, label: 'Buruk' }] } : v)) };
        },
        spec: (id) => ({ proc: 'frequencies', vars: [id('pretest_kat')], showTables: true, stats: noStats, chart: 'bar', normalCurve: false }),
        baca: [{ tabel: 'Frequency Table pretest_kat', lihat: 'Kolom Frequency dan Valid Percent', arti: 'Jumlah dan persentase responden pada tiap kategori. Pastikan total = jumlah responden (tidak ada yang hilang).' }],
      },
      {
        caseId: 'P15M', title: 'Data cleaning: menemukan kode salah dan nilai mustahil', tutorial: 'cleaning',
        klik: ['Analyze → Descriptive Statistics → Frequencies → jk → OK (cari kode selain 1 dan 2)', 'Analyze → Descriptive Statistics → Descriptives → usia, imt, sistolik → OK (cek Minimum–Maximum)', 'Klik ganda nomor baris yang bermasalah → periksa ke kuesioner asli → perbaiki atau jadikan missing'],
        spec: (id) => ({ proc: 'descriptives', vars: [id('usia'), id('imt'), id('sistolik')], stats: descStats, saveZ: false }),
        baca: [
          { tabel: 'Descriptive Statistics', lihat: 'Kolom N, Minimum, Maximum', arti: 'N lebih kecil dari jumlah responden = ada data kosong; Maximum/Minimum yang tidak masuk akal (mis. tekanan sistolik ribuan) = salah ketik.' },
        ],
      },
    ],
    laporan: ['"Data dari … responden diperiksa kelengkapan dan konsistensinya; ditemukan … kesalahan input yang diperbaiki berdasarkan kuesioner asli."', '"Nilai pretest dikategorikan menjadi baik (80–100), sedang (60–79), dan buruk (< 60)."'],
    kesalahan: ['Mengetik kategori sebagai teks ("laki-laki", "Laki") sehingga SPSS menganggapnya berbeda — gunakan kode angka + Value Labels.', 'Memakai Recode into Same Variables lalu kehilangan data asli.', 'Membiarkan Measure semua "Scale" sehingga dialog analisis menolak variabel kategori.', 'Menghapus outlier tanpa memeriksa apakah itu salah ketik atau nilai sebenarnya.'],
    kuis: [
      { q: 'Variabel "derajat nyeri" (ringan, sedang, berat) sebaiknya diberi Measure…', options: ['Nominal', 'Ordinal', 'Scale', 'String'], answer: 1, why: 'Kategorinya berurutan tetapi jaraknya tidak pasti → Ordinal.' },
      { q: 'Cara paling aman membuat variabel kategori IMT dari variabel IMT angka adalah…', options: ['Recode into Same Variables', 'Recode into Different Variables', 'Menghapus kolom IMT', 'Sort Cases'], answer: 1, why: 'Variabel baru dibuat dan data asli tetap ada.' },
      { q: 'Frequencies jenis kelamin menampilkan kode 1, 2, dan 3 (padahal hanya ada 2 kategori). Artinya…', options: ['Ada jenis kelamin ketiga', 'Ada salah input yang harus dicek', 'SPSS error', 'Data normal'], answer: 1, why: 'Kode di luar pilihan menandakan salah ketik → cek sumber data.' },
    ],
  },
  // ------------------------------------------------------------------ 2
  {
    key: 'univariat',
    ringkas: 'Analisis univariat = menggambarkan SATU variabel saja, belum menghubungkan dengan variabel lain. Variabel kategori diringkas dengan jumlah (n) dan persen (%); variabel angka diringkas dengan nilai tengah (mean atau median) dan sebaran (SD atau IQR/min–maks). Uji normalitas menentukan ringkasan mana yang dipakai dan uji apa yang boleh dipakai selanjutnya.',
    analogi: 'Seperti membuat "profil" kelas sebelum membandingkan apa pun: berapa yang laki-laki, berapa rata-rata tinggi badannya, apakah ada yang jauh berbeda dari teman-temannya.',
    tujuan: ['Memilih ringkasan yang tepat untuk tiap jenis variabel', 'Menjalankan Frequencies, Descriptives, dan Explore', 'Membaca Shapiro-Wilk / Kolmogorov-Smirnov', 'Menulis tabel karakteristik responden (Tabel 1)'],
    konsep: [
      { istilah: 'Mean ± SD', arti: 'Rata-rata dan simpangan baku — dipakai bila data angka berdistribusi normal.' },
      { istilah: 'Median (IQR) / median (min–maks)', arti: 'Nilai tengah dan sebaran — dipakai bila data tidak normal atau ada outlier.' },
      { istilah: 'Shapiro-Wilk', arti: 'Uji normalitas untuk sampel kecil (n ≤ 50). H0: data berdistribusi normal.' },
      { istilah: 'Kolmogorov-Smirnov (Lilliefors)', arti: 'Uji normalitas untuk sampel besar (n > 50).' },
      { istilah: 'Sig. > 0,05', arti: 'Tidak ada bukti data menyimpang dari normal → dianggap normal. Sig. ≤ 0,05 → tidak normal.' },
      { istilah: 'Histogram & Q-Q plot', arti: 'Pelengkap visual: lonceng simetris / titik mengikuti garis diagonal → mendekati normal.' },
    ],
    pilihUji: { head: ['Jenis variabel', 'Prosedur SPSS', 'Yang dilaporkan'], rows: [['Kategorik (jk, status)', 'Frequencies', 'n (%)'], ['Angka, normal', 'Descriptives / Explore', 'mean ± SD'], ['Angka, tidak normal', 'Explore', 'median (IQR) atau median (min–maks)']] },
    contoh: [
      {
        caseId: 'A', title: 'Frequencies jenis kelamin', tutorial: 'frequencies',
        klik: ['Analyze → Descriptive Statistics → Frequencies', 'Pindahkan jk ke Variable(s)', 'Centang Display frequency tables → OK'],
        spec: (id) => ({ proc: 'frequencies', vars: [id('jk')], showTables: true, stats: noStats, chart: 'none', normalCurve: false }),
        baca: [{ tabel: 'Frequency Table', lihat: 'Frequency dan Valid Percent', arti: 'n dan % tiap kategori → ditulis "laki-laki n (%)".' }],
      },
      {
        caseId: 'A', title: 'Uji normalitas IMT dan CRP dengan Explore', tutorial: 'normality',
        klik: ['Analyze → Descriptive Statistics → Explore', 'Pindahkan imt dan crp ke Dependent List', 'Plots… → centang Histogram dan Normality plots with tests → Continue → OK'],
        spec: (id) => ({ proc: 'explore', deps: [id('imt'), id('crp')], factors: [], display: 'both', descriptives: true, ci: 95, outliers: false, percentiles: false, boxplot: 'together', stemleaf: false, histogram: true, normality: true }),
        baca: [
          { tabel: 'Tests of Normality', lihat: 'Kolom Shapiro-Wilk → Sig. (karena n ≤ 50)', arti: 'Sig. > 0,05 → normal (laporkan mean ± SD); Sig. ≤ 0,05 → tidak normal (laporkan median dan gunakan uji nonparametrik).' },
          { tabel: 'Descriptives', lihat: 'Mean, Median, Std. Deviation, Interquartile Range', arti: 'Bila mean jauh dari median, data kemungkinan miring (skewed).' },
        ],
      },
    ],
    laporan: ['"Rerata IMT responden adalah … ± … kg/m² (data berdistribusi normal, uji Shapiro-Wilk p = …)."', '"Kadar CRP tidak berdistribusi normal (Shapiro-Wilk p = …) sehingga dilaporkan sebagai median … (min–maks …–…)."'],
    kesalahan: ['Melaporkan mean ± SD untuk data yang jelas tidak normal.', 'Memakai Kolmogorov-Smirnov untuk sampel kecil padahal Shapiro-Wilk lebih tepat.', 'Menghitung "rata-rata jenis kelamin" — variabel kategorik cukup n (%).', 'Hanya melihat nilai p normalitas tanpa melihat histogram (pada sampel besar uji normalitas terlalu sensitif).'],
    kuis: [
      { q: 'n = 30, Shapiro-Wilk Sig. = 0,003. Ringkasan yang tepat adalah…', options: ['Mean ± SD', 'Median (IQR)', 'n (%)', 'Modus saja'], answer: 1, why: 'p ≤ 0,05 → tidak normal → median dan sebarannya.' },
      { q: 'Uji normalitas yang dibaca untuk n = 20 adalah…', options: ['Kolmogorov-Smirnov', 'Shapiro-Wilk', 'Levene', 'Chi-square'], answer: 1, why: 'Shapiro-Wilk lebih kuat untuk sampel kecil (≤ 50).' },
      { q: 'H0 pada uji normalitas berbunyi…', options: ['Data tidak normal', 'Data berdistribusi normal', 'Ada perbedaan', 'Ada hubungan'], answer: 1, why: 'Karena H0 = normal, p besar (> 0,05) berarti normal.' },
    ],
  },
  // ------------------------------------------------------------------ 3
  {
    key: 'bivariat-beda',
    ringkas: 'Analisis bivariat uji beda menjawab pertanyaan: "Apakah rata-rata (atau median) suatu variabel ANGKA berbeda antara kelompok?" Contoh: apakah Hb laki-laki berbeda dengan perempuan? Pilih ujinya dengan 3 pertanyaan: berapa kelompok? kelompoknya orang berbeda atau orang yang sama (berpasangan)? datanya normal atau tidak?',
    analogi: 'Seperti membandingkan tinggi badan dua kelas: kalau beda rata-ratanya jauh dibanding variasi di dalam kelas, kemungkinan besar perbedaannya nyata, bukan kebetulan.',
    tujuan: ['Memilih uji beda yang tepat dari jumlah kelompok, desain, dan normalitas', 'Menjalankan T-Test, ANOVA, dan alternatif nonparametriknya', 'Membaca Levene, Sig. (2-tailed), mean difference, dan post hoc'],
    konsep: [
      { istilah: 'Independen vs berpasangan', arti: 'Independen = subjek berbeda (laki-laki vs perempuan). Berpasangan = subjek sama diukur dua kali (sebelum–sesudah).' },
      { istilah: 'Levene’s Test', arti: 'Menguji kesamaan varians. Sig. > 0,05 → baca baris "Equal variances assumed"; ≤ 0,05 → baris "not assumed".' },
      { istilah: 'Sig. (2-tailed)', arti: 'Nilai p. ≤ 0,05 → perbedaan bermakna (H0 ditolak).' },
      { istilah: '95% CI of the Difference', arti: 'Rentang selisih yang masuk akal. Bila tidak melewati 0 → bermakna.' },
      { istilah: 'Post hoc (Tukey / Games-Howell)', arti: 'Setelah ANOVA bermakna, mencari pasangan kelompok mana yang berbeda.' },
      { istilah: 'Uji nonparametrik', arti: 'Dipakai bila data tidak normal: membandingkan peringkat/median, bukan rata-rata.' },
    ],
    pilihUji: { head: ['Situasi', 'Data normal', 'Data tidak normal'], rows: [['2 kelompok independen', 'Independent-Samples T Test', 'Mann-Whitney U'], ['2 pengukuran berpasangan', 'Paired-Samples T Test', 'Wilcoxon Signed-Rank'], ['≥ 3 kelompok independen', 'One-Way ANOVA (+ Post Hoc)', 'Kruskal-Wallis H'], ['≥ 3 pengukuran berulang', 'Repeated Measures ANOVA (Simulasi 7)', 'Friedman']] },
    contoh: [
      {
        caseId: 'B', title: 'Independent-Samples T Test: Hb laki-laki vs perempuan', tutorial: 'ttest-ind',
        klik: ['Analyze → Compare Means → Independent-Samples T Test', 'hb → Test Variable(s); jk → Grouping Variable', 'Define Groups… → Group 1 = 1, Group 2 = 2 → Continue → OK'],
        spec: (id) => ({ proc: 'ttestInd', vars: [id('hb')], group: id('jk'), g1: 1, g2: 2, ci: 95 }),
        baca: [
          { tabel: 'Group Statistics', lihat: 'Mean dan Std. Deviation tiap kelompok', arti: 'Kelompok mana yang lebih tinggi.' },
          { tabel: 'Independent Samples Test', lihat: 'Levene Sig. → pilih baris; lalu Sig. (2-tailed), Mean Difference, 95% CI', arti: 'p ≤ 0,05 → rata-rata Hb berbeda bermakna.' },
        ],
      },
      {
        caseId: 'C', title: 'Paired-Samples T Test: Hb sebelum vs sesudah suplementasi', tutorial: 'ttest-paired',
        klik: ['Analyze → Compare Means → Paired-Samples T Test', 'Klik hb_sebelum lalu Ctrl+klik hb_sesudah → panah → Pair 1 → OK'],
        spec: (id) => ({ proc: 'ttestPaired', pairs: [[id('hb_sebelum'), id('hb_sesudah')]], ci: 95 }),
        baca: [{ tabel: 'Paired Samples Test', lihat: 'Mean (selisih), 95% CI, Sig. (2-tailed)', arti: 'Selisih negatif (sebelum − sesudah) berarti nilai sesudah lebih tinggi.' }],
      },
      {
        caseId: 'D', title: 'One-Way ANOVA + Tukey: kolesterol pada 3 kelompok diet', tutorial: 'anova',
        klik: ['Analyze → Compare Means → One-Way ANOVA', 'kolesterol → Dependent List; diet → Factor', 'Options… → Descriptive + Homogeneity of variance test', 'Post Hoc… → Tukey → Continue → OK'],
        spec: (id) => ({ proc: 'oneway', deps: [id('kolesterol')], factor: id('diet'), descriptive: true, homogeneity: true, welch: false, posthoc: ['tukey'], alpha: 0.05, meansPlot: false }),
        baca: [
          { tabel: 'ANOVA', lihat: 'F dan Sig.', arti: 'p ≤ 0,05 → minimal ada satu kelompok berbeda.' },
          { tabel: 'Multiple Comparisons', lihat: 'Pasangan dengan tanda * dan Sig. ≤ 0,05', arti: 'Pasangan kelompok yang berbeda bermakna.' },
        ],
      },
      {
        caseId: 'E', title: 'Mann-Whitney U: CRP obesitas vs normal (data tidak normal)', tutorial: 'mannwhitney',
        klik: ['Analyze → Nonparametric Tests → Legacy Dialogs → 2 Independent Samples', 'crp → Test Variable List; kelompok → Grouping Variable → Define Groups 1 dan 2', 'Test Type: Mann-Whitney U → OK'],
        spec: (id) => ({ proc: 'np2ind', vars: [id('crp')], group: id('kelompok'), g1: 1, g2: 2, mw: true, exact: true }),
        baca: [{ tabel: 'Ranks & Test Statistics', lihat: 'Mean Rank tiap kelompok; Asymp. Sig. (atau Exact Sig. untuk sampel kecil)', arti: 'Mean rank lebih tinggi = nilainya cenderung lebih tinggi.' }],
      },
      {
        caseId: 'F', title: 'Wilcoxon: CRP sebelum vs sesudah olahraga', tutorial: 'wilcoxon',
        klik: ['Analyze → Nonparametric Tests → Legacy Dialogs → 2 Related Samples', 'Pasangkan crp_sebelum – crp_sesudah → Wilcoxon → OK'],
        spec: (id) => ({ proc: 'np2rel', pairs: [[id('crp_sebelum'), id('crp_sesudah')]], wilcoxon: true, sign: false, mcnemar: false }),
        baca: [{ tabel: 'Ranks & Test Statistics', lihat: 'Negative/Positive Ranks; Z dan Asymp. Sig.', arti: 'Banyak Negative Ranks (sesudah < sebelum) + p ≤ 0,05 → menurun bermakna.' }],
      },
      {
        caseId: 'G', title: 'Kruskal-Wallis: IL-6 menurut derajat penyakit', tutorial: 'kruskal',
        klik: ['Analyze → Nonparametric Tests → Legacy Dialogs → K Independent Samples', 'il6 → Test Variable; derajat → Grouping Variable → Define Range 1 sampai 3 → OK'],
        spec: (id) => ({ proc: 'npKind', vars: [id('il6')], group: id('derajat'), min: 1, max: 3, kw: true, pairwise: true }),
        baca: [{ tabel: 'Test Statistics', lihat: 'Kruskal-Wallis H dan Asymp. Sig.', arti: 'Bermakna → lanjutkan Mann-Whitney berpasangan dengan koreksi Bonferroni.' }],
      },
    ],
    laporan: ['"Terdapat perbedaan rerata Hb yang bermakna antara laki-laki (… ± …) dan perempuan (… ± …) (independent t-test, p = …)."', '"Kadar CRP kelompok obesitas lebih tinggi secara bermakna dibanding kelompok normal (Mann-Whitney, p = …)."'],
    kesalahan: ['Memakai independent t-test untuk data sebelum–sesudah (harusnya paired).', 'Membaca baris Levene yang salah.', 'Melakukan beberapa t-test berulang untuk 3 kelompok (inflasi kesalahan tipe I) — gunakan ANOVA.', 'Membaca post hoc padahal ANOVA tidak bermakna.'],
    kuis: [
      { q: 'Membandingkan tekanan darah pasien yang sama sebelum dan sesudah terapi (data normal) memakai…', options: ['Independent t-test', 'Paired t-test', 'Mann-Whitney', 'Chi-square'], answer: 1, why: 'Subjek sama diukur dua kali → berpasangan.' },
      { q: 'Levene Sig. = 0,02. Baris yang dibaca pada Independent Samples Test adalah…', options: ['Equal variances assumed', 'Equal variances not assumed', 'Keduanya', 'Tidak perlu dibaca'], answer: 1, why: 'Varians tidak homogen (p ≤ 0,05).' },
      { q: 'Membandingkan IL-6 pada 3 derajat penyakit, data tidak normal…', options: ['One-Way ANOVA', 'Kruskal-Wallis', 'Wilcoxon', 'Pearson'], answer: 1, why: '≥ 3 kelompok independen, tidak normal.' },
    ],
  },
  // ------------------------------------------------------------------ 4
  {
    key: 'bivariat-kategorik',
    ringkas: 'Bila KEDUA variabel berupa kategori (mis. jenis kelamin dan status anemia), datanya disusun dalam tabel silang (Crosstabs) lalu diuji dengan Chi-Square. Untuk tabel 2×2 dengan sel kecil dipakai Fisher’s Exact Test. Besarnya hubungan dinyatakan dengan Odds Ratio (OR) atau Relative Risk (RR).',
    analogi: 'Seperti menghitung: dari 50 laki-laki berapa yang anemia, dari 50 perempuan berapa yang anemia — lalu menilai apakah selisih persentasenya terlalu besar untuk disebut kebetulan.',
    tujuan: ['Memakai Weight Cases untuk data rekapitulasi', 'Menjalankan Crosstabs + Chi-Square + Risk', 'Memilih baris Chi-Square yang benar (Pearson, Continuity Correction, Fisher)', 'Menafsirkan OR dan 95% CI'],
    konsep: [
      { istilah: 'Weight Cases', arti: 'Data rekapitulasi (satu baris = beberapa orang) harus dibobot dengan variabel frekuensi agar SPSS menghitung jumlah orang, bukan jumlah baris.' },
      { istilah: 'Expected count', arti: 'Jumlah yang diharapkan bila tidak ada hubungan. Syarat Chi-Square: sel dengan expected < 5 tidak lebih dari 20%.' },
      { istilah: 'Baris yang dibaca (2×2)', arti: 'Semua expected ≥ 5 → Pearson Chi-Square (banyak buku memakai Continuity Correction); ada expected < 5 → Fisher’s Exact Test.' },
      { istilah: 'Odds Ratio (OR)', arti: 'Peluang outcome pada kelompok terpapar dibanding tidak terpapar. OR = 1 tidak ada hubungan; > 1 faktor risiko; < 1 protektif. Bermakna bila 95% CI tidak mencakup 1.' },
      { istilah: 'Row % vs column %', arti: 'Persentase dihitung dalam kelompok paparan (baris) agar bisa dibandingkan.' },
    ],
    contoh: [
      {
        caseId: 'H', title: 'Chi-Square + OR: jenis kelamin × anemia (data rekap)', tutorial: 'chisquare', prepare: weight('frekuensi'),
        klik: ['Data → Weight Cases → Weight cases by → frekuensi → OK', 'Analyze → Descriptive Statistics → Crosstabs', 'jk → Row(s); anemia → Column(s)', 'Statistics… → Chi-square + Risk → Continue', 'Cells… → Observed, Expected, Row → Continue → OK'],
        spec: (id) => ({ proc: 'crosstabs', rows: [id('jk')], cols: [id('anemia')], ...cross, chisq: true, risk: true, phi: true }),
        baca: [
          { tabel: 'Crosstabulation', lihat: '% within jk', arti: 'Bandingkan persentase anemia laki-laki vs perempuan.' },
          { tabel: 'Chi-Square Tests', lihat: 'Catatan kaki expected count; Asymptotic Sig.', arti: 'Pilih baris sesuai syarat expected; p ≤ 0,05 → ada hubungan.' },
          { tabel: 'Risk Estimate', lihat: 'Odds Ratio dan 95% CI', arti: 'CI tidak mencakup 1 → OR bermakna.' },
        ],
      },
      {
        caseId: 'I', title: 'Fisher’s Exact Test: terapi A vs B (sel kecil)', tutorial: 'fisher', prepare: weight('frekuensi'),
        klik: ['Data → Weight Cases → frekuensi', 'Analyze → Descriptive Statistics → Crosstabs → terapi (Row) × hasil (Column)', 'Statistics… → Chi-square → OK'],
        spec: (id) => ({ proc: 'crosstabs', rows: [id('terapi')], cols: [id('hasil')], ...cross, chisq: true }),
        baca: [{ tabel: 'Chi-Square Tests', lihat: 'Catatan kaki "cells have expected count less than 5" dan baris Fisher’s Exact Test — Exact Sig. (2-sided)', arti: 'Karena ada sel kecil, keputusan memakai p Fisher.' }],
      },
    ],
    laporan: ['"Terdapat hubungan bermakna antara jenis kelamin dan anemia (χ², p = …); perempuan memiliki odds anemia … kali dibanding laki-laki (OR = …; 95% CI …–…)."', '"Tidak terdapat perbedaan proporsi kesembuhan yang bermakna antara terapi A dan B (Fisher’s exact, p = …)."'],
    kesalahan: ['Lupa Weight Cases pada data rekapitulasi (N menjadi jumlah baris).', 'Tetap memakai Pearson Chi-Square padahal banyak expected < 5.', 'Salah urutan kode (kategori referensi) sehingga OR terbalik — perhatikan kode 1/2.', 'Menyebut OR bermakna padahal CI-nya mencakup 1.'],
    kuis: [
      { q: 'Tabel 2×2 memiliki 2 sel dengan expected count < 5. Uji yang dibaca…', options: ['Pearson Chi-Square', 'Fisher’s Exact Test', 'Linear-by-Linear', 'Paired t-test'], answer: 1, why: 'Syarat Chi-Square tidak terpenuhi → Fisher.' },
      { q: 'OR = 2,5 (95% CI 0,8–7,6) berarti…', options: ['Faktor risiko bermakna', 'Tidak bermakna karena CI mencakup 1', 'Protektif', 'Data salah'], answer: 1, why: 'CI melewati 1.' },
      { q: 'Data berbentuk "Laki-laki–Anemia = 12" (rekap) harus diolah dengan…', options: ['Split File', 'Weight Cases', 'Select Cases', 'Recode'], answer: 1, why: 'Agar setiap baris dihitung sebanyak frekuensinya.' },
    ],
  },
  // ------------------------------------------------------------------ 5
  {
    key: 'bivariat-korelasi',
    ringkas: 'Korelasi mengukur seberapa kuat dan ke arah mana DUA variabel angka/ordinal bergerak bersama. Hasilnya koefisien r antara −1 dan +1: tanda menunjukkan arah (positif: naik bersama; negatif: satu naik yang lain turun), besarnya menunjukkan kekuatan. Korelasi BUKAN sebab-akibat.',
    analogi: 'Seperti melihat dua penari: kalau gerakannya selalu searah, korelasinya positif kuat; kalau berlawanan, negatif kuat; kalau acak, mendekati nol.',
    tujuan: ['Memilih Pearson, Spearman, atau Kendall', 'Membaca r, arah, kekuatan, dan Sig.', 'Membuat scatterplot untuk melihat bentuk hubungan'],
    konsep: [
      { istilah: 'Pearson r', arti: 'Kedua variabel angka (scale), hubungan linear, data normal.' },
      { istilah: 'Spearman rho', arti: 'Data ordinal, atau angka yang tidak normal / ada outlier.' },
      { istilah: 'Kendall’s tau-b', arti: 'Data ordinal dengan banyak nilai kembar (ties), sampel kecil.' },
      { istilah: 'Kekuatan r (pedoman praktis)', arti: '0,00–0,19 sangat lemah; 0,20–0,39 lemah; 0,40–0,59 sedang; 0,60–0,79 kuat; 0,80–1,00 sangat kuat.' },
      { istilah: 'Sig. (2-tailed)', arti: 'p ≤ 0,05 → korelasi bermakna (bukan nol di populasi).' },
    ],
    pilihUji: { head: ['Skala data', 'Uji'], rows: [['Angka × angka, normal, linear', 'Pearson'], ['Ordinal, atau angka tidak normal', 'Spearman'], ['Ordinal dengan banyak ties', 'Kendall’s tau-b'], ['Mengontrol variabel ketiga', 'Partial Correlation']] },
    contoh: [
      {
        caseId: 'A', title: 'Pearson: IMT dan tekanan sistolik', tutorial: 'pearson',
        klik: ['Analyze → Correlate → Bivariate', 'imt dan sistolik → Variables', 'Correlation Coefficients: Pearson; Two-tailed; Flag significant → OK'],
        spec: (id) => ({ proc: 'corr', vars: [id('imt'), id('sistolik')], pearson: true, kendall: false, spearman: false, tails: 'two', flag: true }),
        baca: [{ tabel: 'Correlations', lihat: 'Pearson Correlation dan Sig. (2-tailed) di sel imt × sistolik', arti: 'Tanda = arah; besar = kekuatan; p ≤ 0,05 = bermakna.' }],
      },
      {
        caseId: 'L', title: 'Spearman: skor stres dan kualitas tidur', tutorial: 'spearman',
        klik: ['Analyze → Correlate → Bivariate', 'stres dan tidur → Variables', 'Hilangkan centang Pearson, centang Spearman → OK'],
        spec: (id) => ({ proc: 'corr', vars: [id('stres'), id('tidur')], pearson: false, kendall: false, spearman: true, tails: 'two', flag: true }),
        baca: [{ tabel: 'Correlations (Spearman’s rho)', lihat: 'Correlation Coefficient dan Sig.', arti: 'Nilai negatif berarti makin tinggi stres, makin rendah skor tidur.' }],
      },
      {
        caseId: 'M', title: 'Kendall’s tau-b: derajat nyeri dan keterbatasan aktivitas', tutorial: 'kendall',
        klik: ['Analyze → Correlate → Bivariate', 'nyeri dan batas → Variables', 'Centang Kendall’s tau-b → OK'],
        spec: (id) => ({ proc: 'corr', vars: [id('nyeri'), id('batas')], pearson: false, kendall: true, spearman: false, tails: 'two', flag: true }),
        baca: [{ tabel: 'Correlations (Kendall’s tau_b)', lihat: 'Correlation Coefficient dan Sig.', arti: 'Cocok untuk dua variabel ordinal dengan banyak nilai sama.' }],
      },
    ],
    laporan: ['"Terdapat korelasi positif kuat dan bermakna antara IMT dan tekanan darah sistolik (r = …; p = …)."', '"Skor stres berkorelasi negatif dengan kualitas tidur (Spearman rho = …; p = …)."'],
    kesalahan: ['Menyimpulkan sebab-akibat dari korelasi.', 'Memakai Pearson untuk data ordinal/tidak normal.', 'Hanya melihat p tanpa melaporkan besar dan arah r.', 'Tidak melihat scatterplot (hubungan melengkung bisa memberi r kecil).'],
    kuis: [
      { q: 'r = −0,82; p < 0,001 berarti…', options: ['Hubungan positif sangat kuat', 'Hubungan negatif sangat kuat dan bermakna', 'Tidak ada hubungan', 'Sebab-akibat'], answer: 1, why: 'Tanda negatif = berlawanan arah; |r| ≥ 0,80 = sangat kuat.' },
      { q: 'Dua variabel skala Likert ordinal dengan banyak ties, n = 12. Uji yang paling cocok…', options: ['Pearson', 'Kendall’s tau-b', 'T-test', 'ANOVA'], answer: 1, why: 'Ordinal + ties + sampel kecil.' },
      { q: 'Korelasi yang bermakna membuktikan…', options: ['X menyebabkan Y', 'Ada hubungan searah/berlawanan, belum tentu sebab-akibat', 'Data normal', 'Sampel cukup'], answer: 1, why: 'Korelasi ≠ kausalitas.' },
    ],
  },
  // ------------------------------------------------------------------ 6
  {
    key: 'multivariat-regresi',
    ringkas: 'Analisis multivariat (lebih tepatnya multivariabel) menganalisis BANYAK variabel prediktor sekaligus terhadap satu outcome. Tujuannya mendapatkan pengaruh masing-masing prediktor setelah memperhitungkan prediktor lain (adjusted), sehingga pengaruh pengganggu (confounder) dikendalikan. Outcome angka → regresi linear; outcome ya/tidak → regresi logistik.',
    analogi: 'Seperti menilai pemain dalam satu tim: kontribusi seorang pemain baru terlihat adil kalau pemain lain di lapangan juga diperhitungkan, bukan dinilai sendirian.',
    tujuan: ['Membedakan regresi linear dan logistik', 'Membaca Model Summary, ANOVA, Coefficients (B, Beta, Sig., VIF)', 'Membaca Omnibus, Nagelkerke R², Hosmer-Lemeshow, Exp(B) = OR', 'Menulis kalimat "setelah dikontrol…"'],
    konsep: [
      { istilah: 'R Square (R²)', arti: 'Proporsi variasi outcome yang dijelaskan model (0–1). Pada regresi berganda baca Adjusted R².' },
      { istilah: 'ANOVA (F, Sig.)', arti: 'Apakah model secara keseluruhan bermakna.' },
      { istilah: 'B (unstandardized)', arti: 'Perubahan outcome per kenaikan 1 unit prediktor, prediktor lain konstan.' },
      { istilah: 'Beta (standardized)', arti: 'Membandingkan prediktor mana yang paling kuat pengaruhnya.' },
      { istilah: 'VIF', arti: 'Multikolinearitas: VIF < 10 (lebih ketat < 5) dianggap aman.' },
      { istilah: 'Exp(B) (regresi logistik)', arti: 'Odds Ratio adjusted. Bermakna bila 95% CI tidak mencakup 1.' },
      { istilah: 'Hosmer-Lemeshow', arti: 'Kecocokan model logistik: p > 0,05 → model cocok dengan data.' },
    ],
    pilihUji: { head: ['Outcome', 'Analisis', 'Ukuran efek'], rows: [['Angka (sistolik, Hb)', 'Regresi linear berganda', 'B (dan Beta), R²'], ['Dikotomis (ya/tidak)', 'Regresi logistik biner', 'Exp(B) = OR adjusted'], ['Waktu sampai kejadian', 'Cox regression (Simulasi 9)', 'Hazard Ratio']] },
    contoh: [
      {
        caseId: 'R', title: 'Regresi linear berganda: sistolik ← IMT, usia, aktivitas', tutorial: 'multireg',
        klik: ['Analyze → Regression → Linear', 'sistolik → Dependent; imt, usia, aktivitas → Independent(s); Method: Enter', 'Statistics… → Estimates, Confidence intervals, Model fit, Collinearity diagnostics → Continue', 'Plots… → *ZRESID (Y) vs *ZPRED (X), Normal probability plot → OK'],
        spec: (id) => ({ proc: 'linreg', dep: id('sistolik'), indeps: [id('imt'), id('usia'), id('aktivitas')], method: 'enter', r2change: false, ci: true, ciLevel: 95, descriptives: false, collinearity: true, durbin: false, plotZ: false, plotHist: false, plotPP: false, saveResid: false, savePred: false }),
        baca: [
          { tabel: 'Model Summary', lihat: 'Adjusted R Square', arti: 'Berapa persen variasi sistolik dijelaskan oleh ketiga prediktor.' },
          { tabel: 'ANOVA', lihat: 'F dan Sig.', arti: 'Model keseluruhan bermakna bila p ≤ 0,05.' },
          { tabel: 'Coefficients', lihat: 'B, Sig., 95% CI, VIF tiap prediktor', arti: 'Prediktor dengan p ≤ 0,05 berpengaruh setelah dikontrol prediktor lain; VIF < 10 berarti tidak ada multikolinearitas.' },
        ],
      },
      {
        caseId: 'J', title: 'Regresi logistik biner: merokok → hipertensi', tutorial: 'logistic', prepare: weight('frekuensi'),
        klik: ['Data → Weight Cases → frekuensi', 'Analyze → Regression → Binary Logistic', 'hipertensi → Dependent; merokok → Covariates', 'Categorical… → merokok, Reference Category: First → Change → Continue', 'Options… → Hosmer-Lemeshow, CI for exp(B) 95% → OK'],
        spec: (id) => ({ proc: 'logistic', dep: id('hipertensi'), covs: [id('merokok')], method: 'enter', categorical: [{ id: id('merokok'), ref: 'first' }], ciExp: true, ciLevel: 95, hosmer: true, cut: 0.5 }),
        baca: [
          { tabel: 'Omnibus Tests of Model Coefficients', lihat: 'Sig. baris Model', arti: 'Model dengan prediktor lebih baik daripada tanpa prediktor bila p ≤ 0,05.' },
          { tabel: 'Model Summary', lihat: 'Nagelkerke R Square', arti: 'Perkiraan kemampuan model menjelaskan outcome.' },
          { tabel: 'Variables in the Equation', lihat: 'Exp(B) dan 95% C.I.', arti: 'OR: berapa kali odds hipertensi pada perokok dibanding bukan perokok.' },
        ],
      },
    ],
    laporan: ['"IMT berpengaruh bermakna terhadap tekanan sistolik setelah dikontrol usia dan aktivitas fisik (B = …; 95% CI …–…; p = …); model menjelaskan …% variasi (Adjusted R² = …)."', '"Perokok memiliki odds hipertensi … kali lebih besar dibanding bukan perokok (OR = …; 95% CI …–…)."'],
    kesalahan: ['Memasukkan terlalu banyak prediktor untuk sampel kecil (pedoman ±10 subjek/kejadian per prediktor).', 'Mengabaikan VIF tinggi.', 'Membaca B pada regresi logistik sebagai OR (yang benar Exp(B)).', 'Lupa menyebut "setelah dikontrol…" sehingga makna adjusted hilang.'],
    kuis: [
      { q: 'Outcome "hipertensi (ya/tidak)" dengan 3 prediktor dianalisis dengan…', options: ['Regresi linear', 'Regresi logistik biner', 'Pearson', 'ANOVA'], answer: 1, why: 'Outcome dikotomis.' },
      { q: 'Pada regresi linear, VIF = 1,3 berarti…', options: ['Ada multikolinearitas berat', 'Tidak ada masalah multikolinearitas', 'Model tidak bermakna', 'R² rendah'], answer: 1, why: 'VIF jauh di bawah 10.' },
      { q: 'Exp(B) = 0,4 (95% CI 0,2–0,8) berarti prediktor bersifat…', options: ['Faktor risiko', 'Protektif dan bermakna', 'Tidak bermakna', 'Confounder'], answer: 1, why: 'OR < 1 dan CI tidak mencakup 1.' },
    ],
  },
  // ------------------------------------------------------------------ 7
  {
    key: 'multivariat-glm',
    ringkas: 'Perluasan ANOVA untuk desain yang lebih kompleks. Two-way ANOVA (Univariate GLM) menguji DUA faktor sekaligus (mis. jenis diet dan jenis kelamin) serta interaksinya. Repeated Measures ANOVA menguji variabel yang diukur BERULANG pada subjek yang sama (mis. Hb minggu 0, 4, 8), boleh ditambah faktor kelompok.',
    analogi: 'Interaksi seperti obat dan makanan: obat bisa bekerja baik pada laki-laki tetapi kurang pada perempuan — efek satu faktor bergantung pada faktor lain. Repeated measures seperti memantau tinggi tanaman yang sama setiap minggu.',
    tujuan: ['Menjalankan Univariate GLM dan membaca efek utama + interaksi', 'Membaca Profile Plot', 'Menjalankan Repeated Measures dan memakai Mauchly / Greenhouse-Geisser', 'Membaca interaksi waktu × kelompok'],
    konsep: [
      { istilah: 'Efek utama (main effect)', arti: 'Pengaruh satu faktor rata-rata terhadap semua level faktor lain.' },
      { istilah: 'Interaksi (A * B)', arti: 'Pengaruh faktor A berbeda menurut level faktor B. Bila bermakna, tafsirkan efek utama dengan hati-hati.' },
      { istilah: 'Partial Eta Squared', arti: 'Besar efek: ±0,01 kecil, ±0,06 sedang, ≥ 0,14 besar.' },
      { istilah: 'Mauchly’s Test', arti: 'Uji sferisitas pada repeated measures. Sig. ≤ 0,05 → asumsi dilanggar → baca baris Greenhouse-Geisser.' },
      { istilah: 'Wide format', arti: 'Untuk repeated measures, setiap waktu pengukuran adalah satu kolom (hb_m0, hb_m4, hb_m8).' },
    ],
    contoh: [
      {
        caseId: 'X6', title: 'Two-way ANOVA: penurunan BB menurut diet × jenis kelamin', tutorial: 'glm-twoway',
        klik: ['Analyze → General Linear Model → Univariate', 'turun_bb → Dependent Variable; diet dan jk → Fixed Factor(s)', 'Plots… → profile plot diet*jk', 'Post Hoc… → Tukey untuk diet', 'Options… → Descriptive statistics, Estimates of effect size, Homogeneity tests → OK'],
        spec: (id) => ({ proc: 'glmUni', dep: id('turun_bb'), factors: [id('diet'), id('jk')], covs: [], posthoc: ['tukey'], descriptives: true, homogeneity: true, emmeans: false, etaSq: true, params: false, profile: true }),
        baca: [
          { tabel: 'Tests of Between-Subjects Effects', lihat: 'Baris diet * jk DULU, lalu diet dan jk (Sig., Partial Eta Squared)', arti: 'Interaksi tidak bermakna → efek utama dapat ditafsirkan langsung.' },
          { tabel: 'Profile Plot', lihat: 'Apakah garis laki-laki dan perempuan sejajar', arti: 'Garis sejajar = tidak ada interaksi; bersilangan = ada interaksi.' },
        ],
      },
      {
        caseId: 'X5', title: 'Repeated Measures: Hb minggu 0–4–8 pada kelompok suplementasi vs plasebo', tutorial: 'glm-rm',
        klik: ['Analyze → General Linear Model → Repeated Measures', 'Within-Subject Factor Name: waktu; Number of Levels: 3 → Add → Define', 'hb_m0, hb_m4, hb_m8 → Within-Subjects Variables (urut); kelompok → Between-Subjects Factor(s)', 'EM Means… → Compare main effects (Bonferroni); Options… → Descriptive statistics, effect size → OK'],
        spec: (id) => ({ proc: 'glmRM', factorName: 'waktu', levels: [id('hb_m0'), id('hb_m4'), id('hb_m8')], between: id('kelompok'), descriptives: true, etaSq: true, pairwise: true, profile: true }),
        baca: [
          { tabel: 'Mauchly’s Test of Sphericity', lihat: 'Sig. dan epsilon Greenhouse-Geisser', arti: 'Menentukan baris mana yang dibaca di tabel berikutnya.' },
          { tabel: 'Tests of Within-Subjects Effects', lihat: 'Baris waktu dan waktu * kelompok (Sphericity Assumed atau Greenhouse-Geisser)', arti: 'waktu bermakna = Hb berubah; interaksi bermakna = pola perubahan berbeda antar kelompok.' },
        ],
      },
    ],
    laporan: ['"Two-way ANOVA menunjukkan efek diet yang bermakna (F(…, …) = …; p = …; partial η² = …), tanpa interaksi diet × jenis kelamin (p = …)."', '"Repeated measures ANOVA (koreksi Greenhouse-Geisser bila perlu) menunjukkan perubahan Hb yang bermakna antar waktu dan interaksi waktu × kelompok (p = …)."'],
    kesalahan: ['Langsung menafsirkan efek utama padahal interaksi bermakna.', 'Menyusun data repeated measures dalam format long (satu kolom Hb) — SPSS butuh format wide.', 'Mengabaikan Mauchly.', 'Memakai beberapa paired t-test tanpa koreksi.'],
    kuis: [
      { q: 'Mauchly Sig. = 0,01. Baris yang dibaca adalah…', options: ['Sphericity Assumed', 'Greenhouse-Geisser', 'Multivariate saja', 'Tidak ada'], answer: 1, why: 'Sferisitas dilanggar → koreksi GG.' },
      { q: 'Profile plot dua garis yang saling bersilangan menandakan…', options: ['Tidak ada efek', 'Kemungkinan ada interaksi', 'Data tidak normal', 'Sampel kecil'], answer: 1, why: 'Efek satu faktor berubah menurut faktor lain.' },
      { q: 'Partial η² = 0,20 termasuk efek…', options: ['Kecil', 'Sedang', 'Besar', 'Tidak ada'], answer: 2, why: '≥ 0,14 = besar.' },
    ],
  },
  // ------------------------------------------------------------------ 8
  {
    key: 'instrumen',
    ringkas: 'Kuesioner harus diuji dulu sebelum dipakai. VALID = butir benar-benar mengukur yang dimaksud (dinilai dari korelasi butir dengan skor total). RELIABEL = hasilnya konsisten (Cronbach’s Alpha). Analisis faktor memeriksa apakah butir-butir mengelompok sesuai konsep (mis. butir pengetahuan berkumpul dengan pengetahuan).',
    analogi: 'Timbangan yang valid menunjukkan berat yang benar; timbangan yang reliabel menunjukkan angka yang sama setiap kali ditimbang. Timbangan bisa reliabel tetapi tidak valid (selalu kelebihan 2 kg).',
    tujuan: ['Compute skor TOTAL lalu korelasi item–total', 'Membaca Corrected Item-Total Correlation dan Alpha if Item Deleted', 'Membaca KMO, Bartlett, Total Variance Explained, Rotated Component Matrix'],
    konsep: [
      { istilah: 'r hitung vs r tabel', arti: 'Butir valid bila korelasi butir–total > r tabel (bergantung n) dan bermakna; pedoman praktis Corrected Item-Total Correlation ≥ 0,30.' },
      { istilah: 'Cronbach’s Alpha', arti: '≥ 0,70 dapat diterima; ≥ 0,80 baik; ≥ 0,90 sangat baik.' },
      { istilah: 'Alpha if Item Deleted', arti: 'Bila membuang butir justru menaikkan alpha, butir itu perlu ditelaah.' },
      { istilah: 'KMO', arti: 'Kecukupan sampel untuk analisis faktor: ≥ 0,50 (lebih baik ≥ 0,70).' },
      { istilah: 'Bartlett’s Test', arti: 'Sig. ≤ 0,05 → ada korelasi antar butir yang cukup untuk difaktorkan.' },
      { istilah: 'Loading faktor', arti: 'Korelasi butir dengan faktor; ≥ 0,40 umumnya memadai. Butir dikelompokkan pada faktor dengan loading terbesar.' },
    ],
    contoh: [
      {
        caseId: 'K', title: 'Validitas: korelasi butir P1–P6 dengan TOTAL', tutorial: 'validity',
        klik: ['Transform → Compute Variable → Target: TOTAL; Numeric Expression: P1 + P2 + P3 + P4 + P5 + P6 → OK', 'Analyze → Correlate → Bivariate → P1…P6 dan TOTAL → Pearson → OK', 'Baca baris TOTAL: r dan Sig. tiap butir'],
        prepare: (ds) => computeVariable(ds, { target: 'TOTAL', expression: 'P1 + P2 + P3 + P4 + P5 + P6', label: 'Skor total' }).ds,
        spec: (id) => ({ proc: 'corr', vars: ['P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'TOTAL'].map(id), pearson: true, kendall: false, spearman: false, tails: 'two', flag: true }),
        baca: [{ tabel: 'Correlations', lihat: 'Kolom/baris TOTAL: Pearson Correlation dan Sig. tiap butir', arti: 'Butir dengan r rendah/tidak bermakna dianggap tidak valid.' }],
      },
      {
        caseId: 'K', title: 'Reliabilitas Cronbach’s Alpha', tutorial: 'reliability',
        klik: ['Analyze → Scale → Reliability Analysis', 'P1–P6 → Items; Model: Alpha', 'Statistics… → Item, Scale, Scale if item deleted → OK'],
        spec: (id) => ({ proc: 'reliability', items: ['P1', 'P2', 'P3', 'P4', 'P5', 'P6'].map(id), model: 'alpha', itemDesc: false, scaleDesc: false, ifDeleted: true, interItem: false, scaleLabel: 'Sikap' }),
        baca: [
          { tabel: 'Reliability Statistics', lihat: 'Cronbach’s Alpha', arti: 'Konsistensi internal instrumen.' },
          { tabel: 'Item-Total Statistics', lihat: 'Corrected Item-Total Correlation & Cronbach’s Alpha if Item Deleted', arti: 'Butir lemah: korelasi < 0,30 atau alpha naik bila dibuang.' },
        ],
      },
      {
        caseId: 'X4', title: 'Analisis faktor 8 butir (PCA + Varimax)', tutorial: 'factor-analysis',
        klik: ['Analyze → Dimension Reduction → Factor', 'P1–P8 → Variables', 'Descriptives… → KMO and Bartlett’s test', 'Extraction… → Principal components, Eigenvalues > 1, Scree plot', 'Rotation… → Varimax; Options… → Sorted by size, Suppress < 0,40 → OK'],
        spec: (id) => ({ proc: 'factor', vars: [1, 2, 3, 4, 5, 6, 7, 8].map((i) => id(`P${i}`)), method: 'pca', extract: 'eigen', minEigen: 1, nFactors: 2, rotation: 'varimax', kmo: true, corr: false, antiImage: false, scree: true, sortSize: true, suppress: 0.4 }),
        baca: [
          { tabel: 'KMO and Bartlett’s Test', lihat: 'KMO ≥ 0,50 dan Bartlett Sig. ≤ 0,05', arti: 'Data layak difaktorkan.' },
          { tabel: 'Total Variance Explained', lihat: 'Jumlah komponen dengan eigenvalue > 1 dan Cumulative %', arti: 'Berapa faktor yang terbentuk dan berapa persen varians yang dijelaskan.' },
          { tabel: 'Rotated Component Matrix', lihat: 'Butir mengumpul di kolom mana', arti: 'Kelompok butir = dimensi; beri nama sesuai isi butir.' },
        ],
      },
    ],
    laporan: ['"Seluruh butir valid (r butir–total … sampai …; p < 0,05) kecuali P…; reliabilitas instrumen baik (Cronbach’s α = …)."', '"Analisis faktor (KMO = …; Bartlett p < 0,001) menghasilkan … faktor yang menjelaskan …% varians."'],
    kesalahan: ['Lupa membalik (reverse) skor butir negatif sebelum dijumlah.', 'Langsung membuang butir hanya karena angka tanpa menelaah isinya.', 'Analisis faktor dengan sampel terlalu kecil (pedoman ≥ 5–10 responden per butir).', 'Menganggap alpha tinggi = valid.'],
    kuis: [
      { q: 'Corrected Item-Total Correlation butir P5 = −0,01. Artinya…', options: ['P5 sangat valid', 'P5 tidak sejalan dengan butir lain dan perlu ditelaah', 'Alpha pasti tinggi', 'Data normal'], answer: 1, why: 'Korelasi mendekati nol/negatif.' },
      { q: 'Cronbach’s Alpha = 0,85 termasuk…', options: ['Rendah', 'Dapat diterima', 'Baik', 'Tidak dapat dinilai'], answer: 2, why: '0,80–0,89 = baik.' },
      { q: 'KMO = 0,42. Keputusan yang tepat…', options: ['Lanjutkan analisis faktor', 'Data kurang layak untuk analisis faktor', 'Pakai Varimax', 'Tambah rotasi'], answer: 1, why: 'KMO < 0,50.' },
    ],
  },
  // ------------------------------------------------------------------ 9
  {
    key: 'survival',
    ringkas: 'Analisis survival dipakai bila outcome-nya adalah WAKTU sampai suatu kejadian (meninggal, kambuh, sembuh). Keunikannya: ada subjek yang belum mengalami kejadian sampai penelitian selesai atau keluar dari pengamatan (tersensor) — mereka tetap dihitung sampai waktu terakhir diamati. Kaplan-Meier menggambarkan kurva survival dan membandingkan kelompok dengan Log Rank; Cox Regression menghitung Hazard Ratio yang disesuaikan.',
    analogi: 'Seperti mencatat berapa lama bola lampu bertahan: lampu yang masih menyala ketika pengamatan berhenti tetap memberi informasi ("bertahan minimal 12 bulan") walaupun kita tidak tahu kapan ia akan mati.',
    tujuan: ['Menyiapkan variabel waktu dan status (event = 1, sensor = 0)', 'Membaca kurva Kaplan-Meier, median survival, dan Log Rank', 'Membaca Hazard Ratio Exp(B) pada Cox Regression'],
    konsep: [
      { istilah: 'Event / sensor', arti: 'Event = kejadian terjadi (kode 1). Sensor = tidak/ belum terjadi sampai akhir pengamatan (kode 0), ditandai + pada kurva.' },
      { istilah: 'Kurva Kaplan-Meier', arti: 'Kurva bertangga peluang bertahan dari waktu ke waktu; kurva lebih tinggi = prognosis lebih baik.' },
      { istilah: 'Median survival', arti: 'Waktu ketika peluang bertahan turun menjadi 50%.' },
      { istilah: 'Log Rank', arti: 'Uji perbedaan kurva survival antar kelompok (p ≤ 0,05 → berbeda).' },
      { istilah: 'Hazard Ratio (HR)', arti: 'Exp(B) pada Cox: HR > 1 risiko kejadian lebih cepat/lebih tinggi; HR < 1 protektif. Bermakna bila CI tidak mencakup 1.' },
    ],
    contoh: [
      {
        caseId: 'X2', title: 'Kaplan-Meier: survival menurut jenis terapi', tutorial: 'km',
        klik: ['Analyze → Survival → Kaplan-Meier', 'waktu → Time; status → Status → Define Event… → Single value: 1 → Continue', 'terapi → Factor', 'Compare Factor… → Log rank → Continue; Options… → Mean and median survival, plot Survival → OK'],
        spec: (id) => ({ proc: 'km', time: id('waktu'), status: id('status'), event: [1], factor: id('terapi'), tests: ['logrank'], table: false, meanMedian: true, quartiles: false, plot: true }),
        baca: [
          { tabel: 'Means and Medians for Survival Time', lihat: 'Median Estimate tiap kelompok', arti: 'Median lebih panjang = bertahan lebih lama.' },
          { tabel: 'Overall Comparisons', lihat: 'Log Rank Sig.', arti: 'p ≤ 0,05 → kurva survival berbeda bermakna.' },
          { tabel: 'Survival Functions (grafik)', lihat: 'Kurva mana yang lebih tinggi; tanda + = tersensor', arti: 'Gambaran visual prognosis.' },
        ],
      },
      {
        caseId: 'X2', title: 'Cox Regression: terapi dan usia', tutorial: 'cox',
        klik: ['Analyze → Survival → Cox Regression', 'waktu → Time; status → Status (Define Event 1)', 'terapi dan usia → Covariates; Options… → CI for exp(B) 95% → OK'],
        spec: (id) => ({ proc: 'cox', time: id('waktu'), status: id('status'), event: [1], covs: [id('terapi'), id('usia')], ciExp: true, ciLevel: 95, plot: false }),
        baca: [{ tabel: 'Variables in the Equation', lihat: 'Exp(B) dan 95% CI tiap kovariat', arti: 'Hazard ratio setelah dikontrol kovariat lain.' }],
      },
    ],
    laporan: ['"Median survival kelompok terapi baru … bulan dibanding … bulan pada terapi standar (Log Rank p = …)."', '"Setelah dikontrol usia, terapi baru menurunkan hazard kejadian (HR = …; 95% CI …–…; p = …)."'],
    kesalahan: ['Membuang subjek tersensor dari analisis.', 'Mengode event terbalik (Define Event salah).', 'Memakai t-test pada lama waktu sehingga sensor diabaikan.', 'Tidak memeriksa asumsi proportional hazard pada Cox.'],
    kuis: [
      { q: 'Pasien yang masih hidup saat penelitian berakhir disebut…', options: ['Event', 'Tersensor (censored)', 'Missing', 'Outlier'], answer: 1, why: 'Kejadiannya belum terjadi sampai akhir pengamatan.' },
      { q: 'Uji untuk membandingkan dua kurva Kaplan-Meier…', options: ['Chi-square', 'Log Rank', 'Levene', 'Shapiro-Wilk'], answer: 1, why: 'Log Rank (Mantel-Cox).' },
      { q: 'HR = 0,45 (95% CI 0,22–0,91) berarti…', options: ['Risiko 0,45 kali lebih tinggi', 'Hazard turun ±55% dan bermakna', 'Tidak bermakna', 'Median survival 0,45 bulan'], answer: 1, why: 'HR < 1 dan CI tidak mencakup 1.' },
    ],
  },
  // ------------------------------------------------------------------ 10
  {
    key: 'diagnostik',
    ringkas: 'Uji diagnostik menilai seberapa baik suatu tes (mis. skor skrining) membedakan orang sakit dan tidak sakit dibanding baku emas. Kurva ROC menggambarkan sensitivitas vs (1 − spesifisitas) untuk semua titik potong; luas di bawah kurva (AUC) menunjukkan kemampuan membedakan. Titik potong terbaik sering dipilih dengan indeks Youden.',
    analogi: 'Seperti alarm kebakaran: kalau terlalu sensitif sering berbunyi palsu (spesifisitas rendah), kalau terlalu tidak sensitif bisa melewatkan kebakaran (sensitivitas rendah). Kurva ROC menunjukkan semua pilihan pengaturannya.',
    tujuan: ['Memahami sensitivitas, spesifisitas, PPV, NPV dari tabel 2×2', 'Menjalankan ROC Curve dan membaca AUC', 'Memilih titik potong dengan indeks Youden'],
    konsep: [
      { istilah: 'Sensitivitas', arti: 'Dari yang benar-benar sakit, berapa persen tes positif: a/(a+c).' },
      { istilah: 'Spesifisitas', arti: 'Dari yang benar-benar tidak sakit, berapa persen tes negatif: d/(b+d).' },
      { istilah: 'PPV / NPV', arti: 'Peluang benar-benar sakit bila tes positif / benar-benar sehat bila tes negatif — dipengaruhi prevalensi.' },
      { istilah: 'AUC', arti: '0,5 tidak berguna; 0,7–0,8 cukup; 0,8–0,9 baik; ≥ 0,9 sangat baik.' },
      { istilah: 'Indeks Youden', arti: 'J = sensitivitas + spesifisitas − 1; titik potong dengan J terbesar.' },
      { istilah: 'State variable', arti: 'Status penyakit menurut baku emas; Value of State Variable = kode "sakit".' },
    ],
    pilihUji: { head: ['', 'Baku emas: Sakit', 'Baku emas: Tidak sakit'], rows: [['Tes positif', 'a (true positive)', 'b (false positive)'], ['Tes negatif', 'c (false negative)', 'd (true negative)']] },
    contoh: [
      {
        caseId: 'X3', title: 'Kurva ROC skor skrining', tutorial: 'roc',
        klik: ['Analyze → ROC Curve', 'skor → Test Variable; penyakit → State Variable; Value of State Variable: 1', 'Centang ROC Curve, With diagonal reference line, Standard error and confidence interval, Coordinate points → OK'],
        spec: (id) => ({ proc: 'roc', tests: [id('skor')], state: id('penyakit'), stateValue: 1, largerPositive: true, se: true, coords: true, diagonal: true }),
        baca: [
          { tabel: 'Area Under the Curve', lihat: 'Area, Asymptotic Sig., 95% CI', arti: 'AUC bermakna lebih dari 0,5 bila p ≤ 0,05.' },
          { tabel: 'Coordinates of the Curve', lihat: 'Pasangan Sensitivity dan 1 − Specificity', arti: 'Hitung J = Sens − (1 − Spes); pilih cut-off dengan J terbesar (Interpretation Assistant menghitungnya otomatis).' },
        ],
      },
    ],
    laporan: ['"Skor skrining memiliki AUC … (95% CI …–…; p = …); titik potong ≥ … memberikan sensitivitas …% dan spesifisitas …%."'],
    kesalahan: ['Value of State Variable diisi kode yang salah sehingga AUC < 0,5.', 'Memilih cut-off hanya dari angka tanpa mempertimbangkan tujuan klinis (skrining butuh sensitivitas tinggi).', 'Menyamakan PPV dengan sensitivitas.'],
    kuis: [
      { q: 'AUC = 0,52 berarti tes…', options: ['Sangat baik', 'Hampir tidak lebih baik dari tebakan', 'Baik', 'Sempurna'], answer: 1, why: 'Mendekati 0,5.' },
      { q: 'Untuk skrining penyakit serius, yang diutamakan…', options: ['Spesifisitas tinggi', 'Sensitivitas tinggi', 'PPV rendah', 'AUC 0,5'], answer: 1, why: 'Agar sedikit kasus terlewat.' },
      { q: 'Sensitivitas dihitung dari…', options: ['Semua orang yang tes positif', 'Semua orang yang benar-benar sakit', 'Semua orang sehat', 'Seluruh sampel'], answer: 1, why: 'a/(a+c).' },
    ],
  },
];

export const lessonByKey = (k: string) => SIM_LESSONS.find((l) => l.key === k);
