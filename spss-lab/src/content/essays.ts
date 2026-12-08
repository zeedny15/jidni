// ESSAY ANSWER GENERATOR — semua angka diambil dari hasil analisis pada dataset aktif.
import type { Dataset } from '../data/types';
import type { OutputBlock } from '../analysis/output';
import { RoleMap, RoleKey } from './roles';
import { bivariate, correlation, fmtNormP, need, twoGroup, BivResult, TwoGroupResult, CorrResult } from '../analysis/answers';
import { id, idP } from '../analysis/output';

export interface Essay {
  key: string; nos: number[]; soal: 'soal2' | 'soal3' | 'soal4'; title: string; tutorialId: string;
  questions: { no: number; q: string }[];
  requirements: { label: string; met: boolean }[];
  ready: boolean;
  easy: string[]; stat: string[]; academic: string[]; short: string[];
  error?: string;
}

interface Ctx { stroke: Dataset; sRoles: RoleMap; diab: Dataset; dRoles: RoleMap; outputs: OutputBlock[]; versions: Record<string, number> }

const current = (c: Ctx, key: 'stroke' | 'diabetes') => c.outputs.filter((o) => o.datasetKey === key && o.dataVersion === c.versions[key]);
const hasCross = (c: Ctx, row: string, col: string) => current(c, 'stroke').some((o) => o.proc === 'crosstabs' && (o.meta.pairs as any[]).some((p) => p.row === row && p.col === col && p.chisq && p.risk));
const hasCrossChi = (c: Ctx, row: string, col: string) => current(c, 'stroke').some((o) => o.proc === 'crosstabs' && (o.meta.pairs as any[]).some((p) => p.row === row && p.col === col && p.chisq));
const hasExplore = (c: Ctx, key: 'stroke' | 'diabetes', deps: string[], factor: string | null) => current(c, key).some((o) => o.proc === 'explore' && o.meta.normality && deps.every((d) => (o.meta.deps as string[]).includes(d)) && (o.meta.factor ?? null) === factor);
const hasTwo = (c: Ctx, test: string, group: string) => current(c, 'stroke').some((o) => (o.proc === 'ttest' || o.proc === 'mannwhitney') && (o.meta.tests as string[]).includes(test) && o.meta.group === group);
const hasCorr = (c: Ctx, x: string, y: string) => current(c, 'diabetes').some((o) => o.proc === 'correlations' && [x, y].every((v) => (o.meta.vars as string[]).includes(v)));

const sig = (p: number) => p < 0.05;
const ciHas1 = (lo: number, hi: number) => lo <= 1 && hi >= 1;

// ---------------------------------------------------------------- 39–40
function essayOR(c: Ctx): Essay {
  const base: Essay = {
    key: 'or', nos: [39, 40], soal: 'soal2', title: 'No. 39–40 — OR & CI hubungan Physical activity dengan Obesity', tutorialId: 'soal2-active',
    questions: [{ no: 39, q: 'Tuliskan nilai OR dan nilai CI-nya hubungan antara physical activity dan obesity!' }, { no: 40, q: 'Apa maknanya?' }],
    requirements: [], ready: false, easy: [], stat: [], academic: [], short: [],
  };
  try {
    const f = need(c.sRoles, 'active'), o = need(c.sRoles, 'obesity');
    base.requirements = [{ label: `Crosstabs ${f} × ${o} dengan Chi-square + Risk (Statistics…)`, met: hasCross(c, f, o) }];
    base.ready = base.requirements.every((r) => r.met);
    if (!base.ready) return base;
    const b = bivariate(c.stroke, c.sRoles, 'active');
    return { ...base, ...orText(b) };
  } catch (e) { return { ...base, error: (e as Error).message }; }
}

function orText(b: BivResult) {
  if (!b.or || !b.spss.or) {
    return { easy: ['OR tidak dapat dihitung karena ada sel bernilai 0 pada tabel 2×2.'], stat: [], academic: [], short: [] };
  }
  const { or, lo, hi } = b.spss.or;
  const [r1, r2] = b.spss.rowOrder;
  const [c1] = b.spss.colOrder;
  const inv = 1 / or;
  const bermakna = !ciHas1(lo, hi);
  const risky = or > 1;
  const pTxt = idP(b.p);
  const expo = `${b.factorLabel} = ${r1}`;
  const meaningEasy = risky
    ? `OR = ${id(or, 2)} > 1 → kelompok ${expo} punya odds ${b.outcomeLabel} = ${c1} ${id(or, 2)} kali LEBIH BESAR dibanding kelompok ${r2}. Artinya ${expo} berperan sebagai FAKTOR RISIKO.`
    : `OR = ${id(or, 2)} < 1 → kelompok ${expo} punya odds ${b.outcomeLabel} = ${c1} lebih KECIL (sekitar ${id((1 - or) * 100, 0)}% lebih rendah) dibanding kelompok ${r2}. Artinya ${expo} bersifat PROTEKTIF. Dibalik (1/OR): kelompok ${r2} memiliki odds ${b.outcomeLabel} ${id(inv, 2)} kali dibanding kelompok ${r1}.`;
  const easy = [
    '**Apa itu Odds Ratio (OR)?** OR membandingkan "peluang relatif" (odds) terjadinya outcome antara dua kelompok paparan. Odds = jumlah yang sakit ÷ jumlah yang tidak sakit di satu kelompok. OR = odds kelompok terpapar ÷ odds kelompok pembanding.',
    '**Cara membaca:** OR > 1 → paparan meningkatkan odds (faktor risiko). OR < 1 → paparan menurunkan odds (faktor protektif). OR = 1 → tidak ada hubungan (odds kedua kelompok sama).',
    '**Confidence Interval (CI) 95%** = rentang nilai OR yang "masuk akal" untuk populasi. Analogi: OR adalah tebakan terbaik, CI adalah jaring pengamannya. Jika jaring itu MENCAKUP angka 1, kita tidak bisa yakin hubungannya nyata → tidak bermakna. Jika SELURUH CI di atas 1 atau seluruhnya di bawah 1 → bermakna.',
    `**Hasil data ini:** ${meaningEasy}`,
    `**CI 95% = ${id(lo, 3)}–${id(hi, 3)}** → ${bermakna ? `tidak mencakup 1, jadi hubungan BERMAKNA secara statistik (sejalan dengan ${pTxt}).` : `mencakup 1, jadi hubungan TIDAK bermakna secara statistik (sejalan dengan ${pTxt}).`}`,
    `**Perhatikan kategori referensi!** SPSS menghitung OR sebagai odds "${b.outcomeLabel} = ${c1}" pada baris pertama (${r1}) dibanding baris kedua (${r2}), mengikuti urutan KODE (ascending). Jika kode dibalik (mis. 0 = No, 1 = Yes untuk salah satu variabel saja), OR yang keluar menjadi kebalikannya (1/OR = ${id(inv, 3)}). Jadi selalu cek label baris "Odds Ratio for ${b.factorLabel} (${r1} / ${r2})".`,
  ];
  const stat = [
    `**H0:** tidak ada hubungan antara ${b.factorLabel} dengan ${b.outcomeLabel} (OR = 1). **H1:** ada hubungan (OR ≠ 1).`,
    `**Uji:** tabel 2×2, dua variabel kategorik → Chi-Square. Syarat: tidak ada expected count < 5 → ${b.cellsLt5 === 0 ? `terpenuhi (expected terkecil ${id(b.minExpected, 2)}) → Pearson Chi-Square` : `TIDAK terpenuhi (${b.cellsLt5} sel < 5) → Fisher's Exact Test`}.`,
    `**Nilai statistik:** χ² Pearson = ${id(b.chi, 3)}, df = 1, p = ${id(b.pPearson, 3)}; Continuity Correction p = ${id(b.pYates, 3)}; Fisher's Exact p = ${id(b.pFisher, 3)}. Dipakai: **${b.test}, ${pTxt}** → ${sig(b.p) ? 'H0 ditolak' : 'H0 gagal ditolak'}.`,
    `**Besar hubungan:** OR = ${id(or, 3)} (IK 95% ${id(lo, 3)}–${id(hi, 3)}), dihitung dengan rumus OR = (a×d)/(b×c) dan CI metode Woolf: exp(ln OR ± 1,96×SE), SE = √(1/a+1/b+1/c+1/d).`,
    `Tabel: ${r1} → ${c1}: ${b.cells[0][0]}, tidak: ${b.cells[0][1]}; ${r2} → ${c1}: ${b.cells[1][0]}, tidak: ${b.cells[1][1]} (urutan tabel PPT).`,
  ];
  const academic = [
    `39. Hasil analisis bivariat menunjukkan nilai OR hubungan ${b.factorLabel.toLowerCase()} dengan ${b.outcomeLabel.toLowerCase()} sebesar ${id(or, 3)} dengan interval kepercayaan 95% (IK 95%) ${id(lo, 3)}–${id(hi, 3)}.`,
    `40. ${risky
      ? `Nilai OR ${id(or, 2)} berarti subjek dengan ${b.factorLabel.toLowerCase()} "${r1}" memiliki odds mengalami ${b.outcomeLabel.toLowerCase()} ${id(or, 2)} kali lebih besar dibandingkan subjek dengan ${b.factorLabel.toLowerCase()} "${r2}".`
      : `Nilai OR ${id(or, 2)} (< 1) berarti subjek dengan ${b.factorLabel.toLowerCase()} "${r1}" memiliki odds mengalami ${b.outcomeLabel.toLowerCase()} ${id(or, 2)} kali (lebih rendah ${id((1 - or) * 100, 0)}%) dibandingkan subjek dengan ${b.factorLabel.toLowerCase()} "${r2}"; dengan kata lain ${b.factorLabel.toLowerCase()} bersifat protektif, atau subjek "${r2}" memiliki odds ${id(inv, 2)} kali lebih besar.`} ` +
      `IK 95% ${bermakna ? 'tidak melewati angka 1' : 'melewati angka 1'} dan uji ${b.test} menghasilkan ${pTxt}, sehingga hubungan tersebut ${bermakna ? 'bermakna' : 'tidak bermakna'} secara statistik. ` +
      `Karena analisis ini bersifat bivariat dan potong lintang, hasil ini menunjukkan adanya asosiasi${bermakna ? '' : ' (yang tidak bermakna)'}, bukan hubungan sebab-akibat; variabel perancu (mis. usia, diabetes) belum dikendalikan.`,
  ];
  const short = [
    `OR = ${id(or, 2)} (IK 95% ${id(lo, 2)}–${id(hi, 2)}), ${pTxt}.`,
    `${risky ? 'OR > 1 = faktor risiko' : 'OR < 1 = protektif'}; CI ${bermakna ? 'tidak lewat 1 → BERMAKNA' : 'lewat 1 → TIDAK bermakna'}.`,
    'Jembatan keledai: "SATU = SAMA" → bila CI memuat 1, risiko kedua kelompok bisa saja sama.',
    'Asosiasi ≠ kausalitas.',
  ];
  return { easy, stat, academic, short };
}

// ---------------------------------------------------------------- 43–45 & 48–50
export const COMPARE_TESTS = [
  ['Aspek', 'Independent T-Test', 'Paired T-Test', 'Mann-Whitney U'],
  ['Kelompok', '2 kelompok BERBEDA (independen)', 'Subjek SAMA diukur 2 kali / pasangan', '2 kelompok BERBEDA (independen)'],
  ['Contoh', 'Biaya pasien DM vs non-DM', 'Glukosa sebelum vs sesudah terapi', 'Biaya DM vs non-DM bila data tidak normal'],
  ['Syarat', 'Numerik, normal per kelompok (varians boleh beda → baris Welch)', 'Selisih pasangan berdistribusi normal', 'Minimal ordinal; tidak perlu normal'],
  ['Yang dibandingkan', 'Mean', 'Mean selisih', 'Ranking (median/distribusi)'],
  ['Penyajian', 'Mean ± SD', 'Mean ± SD', 'Median (min–max) / IQR'],
  ['Menu SPSS', 'Compare Means → Independent-Samples T Test', 'Compare Means → Paired-Samples T Test', 'Nonparametric → Legacy Dialogs → 2 Independent Samples'],
];

function essayTwo(c: Ctx, testRole: RoleKey, groupRole: RoleKey, nos: number[], tutorialId: string, title: string, qs: string[]): Essay {
  const base: Essay = { key: tutorialId, nos, soal: 'soal3', title, tutorialId, questions: nos.map((no, i) => ({ no, q: qs[i] })), requirements: [], ready: false, easy: [], stat: [], academic: [], short: [] };
  try {
    const t = need(c.sRoles, testRole), g = need(c.sRoles, groupRole);
    base.requirements = [
      { label: `Explore: ${t} (Dependent) dengan Factor ${g} + Normality plots with tests`, met: hasExplore(c, 'stroke', [t], g) },
      { label: `Uji dua kelompok: Independent-Samples T Test ATAU Mann-Whitney (${t} by ${g})`, met: hasTwo(c, t, g) },
    ];
    base.ready = base.requirements.every((r) => r.met);
    if (!base.ready) return base;
    const r = twoGroup(c.stroke, c.sRoles, testRole, groupRole);
    return { ...base, ...twoText(r, nos) };
  } catch (e) { return { ...base, error: (e as Error).message }; }
}

function twoText(r: TwoGroupResult, nos: number[]) {
  const [a, b] = r.groups;
  const nt = (g: typeof a) => `${g.label} (n = ${g.norm.n}): ${g.norm.test} p ${fmtNormP(g.norm)} → ${g.norm.normal ? 'normal' : 'tidak normal'}`;
  const isT = r.chosen === 't';
  const tRow = r.leveneEqual ? r.tt.equal : r.tt.unequal;
  const pTxt = idP(r.p);
  const dec = r.dec;
  const higher = isT ? (a.d.mean > b.d.mean ? a : b) : (r.mw.meanRank1 > r.mw.meanRank2 ? a : b);
  const lower = higher === a ? b : a;
  const testName = isT ? 'Independent-Samples T-Test (uji t tidak berpasangan)' : 'Mann-Whitney U';
  const easy = [
    `**Identifikasi:** ${r.groupLabel} = kategorik dengan 2 kelompok yang TIDAK berhubungan (pasien berbeda) → "2 kelompok independen". ${r.testLabel} = numerik. Jadi ini uji beda 2 kelompok independen.`,
    '**Kenapa harus cek normalitas dulu?** T-test membandingkan rata-rata (mean). Mean hanya mewakili data bila distribusinya simetris (normal). Kalau data miring — misalnya biaya RS yang beberapa pasiennya sangat mahal — mean "tertarik" oleh nilai ekstrem, sehingga lebih jujur membandingkan ranking/median dengan Mann-Whitney.',
    `**Hasil normalitas:** ${nt(a)}; ${nt(b)}.`,
    isT
      ? `Kedua kelompok normal → pakai **Independent T-Test**. Levene's test p = ${id(r.tt.levene.p, 3)} → varians ${r.leveneEqual ? 'sama, baca baris "Equal variances assumed"' : 'berbeda, baca baris "Equal variances not assumed"'}.`
      : '**Ada kelompok yang tidak normal** → syarat t-test tidak terpenuhi → pakai **Mann-Whitney U** (alternatif nonparametrik dari Independent T-Test). (Opsi lain yang diajarkan sebagian dosen: transformasi log dulu; jika tetap tidak normal baru Mann-Whitney.)',
    `**Hasil:** ${pTxt} → ${sig(r.p) ? `ADA perbedaan ${r.testLabel} yang bermakna; kelompok ${higher.label} lebih tinggi.` : `TIDAK ada perbedaan ${r.testLabel} yang bermakna antar kelompok.`}`,
    '**Bedakan:** Paired T-Test hanya untuk subjek yang SAMA diukur dua kali (sebelum–sesudah). Pada soal ini kelompoknya pasien berbeda, jadi BUKAN paired.',
  ];
  const stat = [
    `**H0:** tidak ada perbedaan ${r.testLabel} antara ${r.groupLabel} ${a.label} dan ${b.label} (${isT ? 'μ1 = μ2' : 'distribusi/median sama'}). **H1:** ada perbedaan (${isT ? 'μ1 ≠ μ2' : 'distribusi berbeda'}).`,
    `**Uji normalitas** (n > 50 → Kolmogorov-Smirnov; n ≤ 50 → Shapiro-Wilk): ${nt(a)}; ${nt(b)}.`,
    isT
      ? `**Asumsi homogenitas:** Levene F = ${id(r.tt.levene.F, 3)}, p = ${id(r.tt.levene.p, 3)}. **Uji t:** t = ${id(tRow.t, 3)}, df = ${id(tRow.df, r.leveneEqual ? 0 : 2)}, ${pTxt}; beda mean = ${id(tRow.md, dec)} (IK 95% ${id(tRow.lo, dec)} s.d. ${id(tRow.hi, dec)}).`
      : `**Mann-Whitney:** U = ${id(r.mw.U, 1)}, Wilcoxon W = ${id(r.mw.W, 1)}, Z = ${id(r.mw.Z, 3)}, Asymp. Sig. (2-tailed) ${pTxt}. Mean rank ${a.label} = ${id(r.mw.meanRank1, 2)}, ${b.label} = ${id(r.mw.meanRank2, 2)}.`,
    isT
      ? `**Deskriptif:** ${a.label}: mean ${id(a.d.mean, dec)} ± SD ${id(a.d.sd, dec)}; ${b.label}: ${id(b.d.mean, dec)} ± ${id(b.d.sd, dec)}.`
      : `**Deskriptif:** ${a.label}: median ${id(a.d.median, dec)} (IQR ${id(a.d.q1, dec)}–${id(a.d.q3, dec)}; min–max ${id(a.d.min, dec)}–${id(a.d.max, dec)}); ${b.label}: median ${id(b.d.median, dec)} (IQR ${id(b.d.q1, dec)}–${id(b.d.q3, dec)}; min–max ${id(b.d.min, dec)}–${id(b.d.max, dec)}). CI tidak dihasilkan oleh Mann-Whitney di SPSS.`,
    `**Keputusan:** ${pTxt} ${sig(r.p) ? '< 0,05 → H0 ditolak' : '≥ 0,05 → H0 gagal ditolak'}.`,
  ];
  const academic = [
    `${nos[0]}. Uji yang sebaiknya digunakan adalah ${testName}.`,
    `${nos[1]}. ${r.groupLabel} merupakan variabel kategorik dengan dua kelompok independen, sedangkan ${r.testLabel.toLowerCase()} merupakan variabel numerik. ` +
      (isT
        ? `Hasil uji normalitas menunjukkan data pada kedua kelompok berdistribusi normal (${a.label}: ${a.norm.test} p ${fmtNormP(a.norm)}; ${b.label}: p ${fmtNormP(b.norm)}), sehingga syarat uji parametrik terpenuhi dan digunakan Independent-Samples T-Test. Uji Levene menghasilkan p = ${id(r.tt.levene.p, 3)}, sehingga varians kedua kelompok dianggap ${r.leveneEqual ? 'sama (baris "equal variances assumed")' : 'tidak sama (baris "equal variances not assumed")'}.`
        : `Hasil uji normalitas menunjukkan data tidak berdistribusi normal (${a.label}: ${a.norm.test} p ${fmtNormP(a.norm)}; ${b.label}: p ${fmtNormP(b.norm)}), sehingga syarat Independent-Samples T-Test tidak terpenuhi dan digunakan uji alternatif nonparametrik, yaitu Mann-Whitney U.`),
    `${nos[2]}. Diperoleh ${pTxt}. ` + (sig(r.p)
      ? `Karena p < 0,05, terdapat perbedaan ${r.testLabel.toLowerCase()} yang bermakna antara kelompok ${r.groupLabel.toLowerCase()} ${a.label} dan ${b.label}; ${isT ? 'rerata' : 'median'} ${r.testLabel.toLowerCase()} pada kelompok ${higher.label} lebih tinggi (${isT ? `${id(higher.d.mean, dec)} vs ${id(lower.d.mean, dec)}` : `${id(higher.d.median, dec)} vs ${id(lower.d.median, dec)}`}).`
      : `Karena p ≥ 0,05, tidak terdapat perbedaan ${r.testLabel.toLowerCase()} yang bermakna antara kelompok ${r.groupLabel.toLowerCase()} ${a.label} dan ${b.label}.`) +
      ' Hasil ini menunjukkan perbedaan antar kelompok, bukan hubungan sebab-akibat.',
  ];
  const short = [
    `${nos[0]}: ${isT ? 'Independent T-Test' : 'Mann-Whitney U'}.`,
    `${nos[1]}: kategorik 2 kelompok independen × numerik; data ${isT ? 'normal → parametrik' : 'TIDAK normal → nonparametrik'}.`,
    `${nos[2]}: ${pTxt} → ${sig(r.p) ? 'ada beda bermakna' : 'tidak ada beda bermakna'}.`,
    'Hafalan: "NORMAL → T, TIDAK NORMAL → MANN" · "Levene p > 0,05 baca ATAS, p ≤ 0,05 baca BAWAH".',
  ];
  return { easy, stat, academic, short };
}

// ---------------------------------------------------------------- 53–55 & 58–60
function essayCorr(c: Ctx, xRole: RoleKey, nos: number[], tutorialId: string, title: string, qs: string[]): Essay {
  const base: Essay = { key: tutorialId, nos, soal: 'soal4', title, tutorialId, questions: nos.map((no, i) => ({ no, q: qs[i] })), requirements: [], ready: false, easy: [], stat: [], academic: [], short: [] };
  try {
    const x = need(c.dRoles, xRole), y = need(c.dRoles, 'cost');
    base.requirements = [
      { label: `Explore: ${x} & ${y} (tanpa Factor) + Normality plots with tests`, met: hasExplore(c, 'diabetes', [x, y], null) },
      { label: `Correlate → Bivariate: ${x} & ${y}`, met: hasCorr(c, x, y) },
    ];
    base.ready = base.requirements.every((r) => r.met);
    if (!base.ready) return base;
    return { ...base, ...corrText(correlation(c.diab, c.dRoles, xRole, 'cost'), nos) };
  } catch (e) { return { ...base, error: (e as Error).message }; }
}

function corrText(r: CorrResult, nos: number[]) {
  const P = r.method === 'Pearson';
  const sym = P ? 'r' : 'rho (rs)';
  const pTxt = idP(r.p);
  const nt = (lab: string, n: typeof r.xn) => `${lab}: ${n.test} p ${fmtNormP(n)} → ${n.normal ? 'normal' : 'tidak normal'}`;
  const easy = [
    '**Korelasi** mengukur seberapa erat dua variabel NUMERIK bergerak bersama. Nilainya −1 sampai +1.',
    '**Arah:** + (positif) = searah (X naik, Y ikut naik); − (negatif) = berlawanan arah. **Kekuatan** (Dahlan): 0–<0,2 sangat lemah; 0,2–<0,4 lemah; 0,4–<0,6 sedang; 0,6–<0,8 kuat; 0,8–1 sangat kuat.',
    '**Pearson vs Spearman:** Pearson memakai nilai asli dan butuh kedua variabel berdistribusi normal. Spearman memakai RANKING (peringkat) sehingga tahan terhadap data miring/outlier — seperti lomba lari: yang dilihat urutan juara, bukan selisih detiknya.',
    `**Normalitas data ini:** ${nt(r.xLabel, r.xn)}; ${nt(r.yLabel, r.yn)} → pakai **${r.method}**.`,
    `**Hasil:** ${sym} = ${id(r.r, 3)} → arah ${r.direction}, kekuatan ${r.strength}; ${pTxt} → ${sig(r.p) ? 'bermakna' : 'tidak bermakna'}.`,
    '**Ingat:** korelasi ≠ sebab-akibat. Korelasi glukosa–biaya tidak membuktikan glukosa tinggi MENYEBABKAN biaya naik (bisa ada faktor lain seperti komplikasi atau lama sakit).',
  ];
  const stat = [
    `**H0:** tidak ada korelasi antara ${r.xLabel} dan ${r.yLabel} (${P ? 'ρ' : 'ρs'} = 0). **H1:** ada korelasi (≠ 0), uji dua arah (two-tailed).`,
    `**Normalitas** (n = ${r.n} > 50 → Kolmogorov-Smirnov): ${nt(r.xLabel, r.xn)}; ${nt(r.yLabel, r.yn)}.`,
    `**Uji:** ${P ? 'kedua variabel numerik & normal → Korelasi Pearson.' : 'minimal satu variabel tidak normal → Korelasi Spearman (nonparametrik).'}`,
    `**Hasil:** ${sym} = ${id(r.r, 3)}, Sig. (2-tailed) ${pTxt}, N = ${r.n}. (Pembanding: Pearson r = ${id(r.pearson.r, 3)}, p = ${id(r.pearson.p, 3)}; Spearman rho = ${id(r.spearman.r, 3)}, p = ${id(r.spearman.p, 3)}.)`,
    `**Deskriptif:** ${r.xLabel} = ${r.present[0]}; ${r.yLabel} = ${r.present[1]}.`,
  ];
  const academic = [
    `${nos[0]}. Nilai koefisien korelasi (${sym}) antara ${r.xLabel.toLowerCase()} dan ${r.yLabel.toLowerCase()} adalah ${id(r.r, 3)}.`,
    `${nos[1]}. Diperoleh ${pTxt}. Nilai ${sym} = ${id(r.r, 3)} menunjukkan korelasi ${r.direction.split(' ')[0]} dengan kekuatan ${r.strength}, ` +
      (r.r > 0 ? `yaitu semakin tinggi ${r.xLabel.toLowerCase()}, cenderung semakin tinggi ${r.yLabel.toLowerCase()}. ` : r.r < 0 ? `yaitu semakin tinggi ${r.xLabel.toLowerCase()}, cenderung semakin rendah ${r.yLabel.toLowerCase()}. ` : '') +
      (sig(r.p) ? 'Karena p < 0,05, korelasi tersebut bermakna secara statistik.' : 'Karena p ≥ 0,05, korelasi tersebut tidak bermakna secara statistik.') +
      ' Korelasi ini menggambarkan keeratan hubungan, bukan hubungan sebab-akibat.',
    `${nos[2]}. Uji yang digunakan adalah korelasi ${r.method}${P ? '' : ' (rank)'}. ${P
      ? `Kedua variabel berskala numerik dan berdistribusi normal (${r.xLabel}: p ${fmtNormP(r.xn)}; ${r.yLabel}: p ${fmtNormP(r.yn)} pada uji ${r.xn.test}), sehingga syarat uji parametrik Pearson terpenuhi.`
      : `Kedua variabel berskala numerik, tetapi ${[!r.xn.normal && r.xLabel.toLowerCase(), !r.yn.normal && r.yLabel.toLowerCase()].filter(Boolean).join(' dan ')} tidak berdistribusi normal (${r.xLabel}: p ${fmtNormP(r.xn)}; ${r.yLabel}: p ${fmtNormP(r.yn)} pada uji ${r.xn.test}), sehingga syarat Pearson tidak terpenuhi dan digunakan alternatif nonparametriknya, yaitu Spearman.`}`,
  ];
  const short = [
    `${nos[0]}: ${sym} = ${id(r.r, 3)}.`,
    `${nos[1]}: ${pTxt}; arah ${r.r >= 0 ? '+' : '−'}, kekuatan ${r.strength}, ${sig(r.p) ? 'bermakna' : 'tidak bermakna'}.`,
    `${nos[2]}: ${r.method} — ${P ? 'dua numerik, keduanya normal' : 'dua numerik, ada yang tidak normal'}.`,
    'Hafalan: "DUA NORMAL → PEARSON, SALAH SATU TIDAK → SPEARMAN".',
  ];
  return { easy, stat, academic, short };
}

export function buildEssays(c: Ctx): Essay[] {
  return [
    essayOR(c),
    essayTwo(c, 'cost', 'diabetes', [43, 44, 45], 'soal3-cost', 'No. 43–45 — Perbedaan Cost menurut Diabetes', [
      'Untuk mengetahui perbedaan nilai (rerata) pada kedua kelompok, uji statistik apa yang sebaiknya digunakan pada pasien?', 'Mengapa menggunakan uji tersebut?', 'Berapa nilai p? Apa maknanya?',
    ]),
    essayTwo(c, 'age', 'smoker', [48, 49, 50], 'soal3-age', 'No. 48–50 — Perbedaan Age menurut riwayat merokok (Smokers)', [
      'Uji apa yang sebaiknya digunakan pada pasien?', 'Mengapa menggunakan uji tersebut?', 'Berapa nilai p? Apa maknanya?',
    ]),
    essayCorr(c, 'glucose', [53, 54, 55], 'soal4-glucose', 'No. 53–55 — Korelasi Glucose dengan Cost', [
      'Berapa nilai korelasi (r) antara glucose dan cost?', 'Berapa nilai p yang didapatkan? Apa makna nilai r dan p dari hasil yang Anda peroleh?', 'Uji apa yang Anda gunakan untuk mencari korelasi glucose dan cost? Mengapa harus menggunakan uji tersebut?',
    ]),
    essayCorr(c, 'age', [58, 59, 60], 'soal4-age', 'No. 58–60 — Korelasi Usia dengan Cost', [
      'Berapa nilai korelasi (r) antara usia dan cost?', 'Berapa nilai p yang didapatkan? Apa makna nilai r dan p dari hasil yang Anda peroleh?', 'Uji apa yang Anda gunakan untuk mencari korelasi usia dan cost? Mengapa harus menggunakan uji tersebut?',
    ]),
  ];
}

export { hasCrossChi };
