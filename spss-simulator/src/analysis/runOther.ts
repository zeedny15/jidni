import { Ctx, catLabel, categories, getVar, groupBy, listwise, numVal, vlabel } from './context';
import { CorrSpec, CrossSpec, GraphSpec, LinRegSpec, LogitSpec, Np2IndSpec, Np2RelSpec, NpChiSpec, NpKIndSpec, NpKRelSpec, NpKSSpec, PartialSpec, RelSpec, SampleSizeSpec } from './specs';
import { E, I, Interp, N, OutputItem, P, S, T, VCell, chart, fmtNum, pText, table, text } from './output';
import { RunResult } from './runDescriptive';
import { chiSquareGOF, friedman, kruskalWallis, mannWhitney, signTest, wilcoxon } from '../engine/nonparametric';
import { crosstab, mcnemar } from '../engine/crosstabs';
import { kendallTauB, partialCorrelation, pearson, spearman } from '../engine/correlation';
import { linearRegression, logisticRegression } from '../engine/regression';
import { reliability } from '../engine/reliability';
import { lillieforsKS, qqPoints } from '../engine/normality';
import { describe, mean, sd, tukeyHinges } from '../engine/descriptives';
import * as SS from '../engine/samplesize';
import { isMissing, makeVariable } from '../data/types';
import { insertVariable } from '../data/transform';
import { pnorm } from '../engine/distributions';

const strength = (r: number) => { const a = Math.abs(r); return a < 0.2 ? 'sangat lemah' : a < 0.4 ? 'lemah' : a < 0.6 ? 'sedang' : a < 0.8 ? 'kuat' : 'sangat kuat'; };
const colton = (r: number) => { const a = Math.abs(r); return a <= 0.25 ? 'tidak ada hubungan' : a <= 0.5 ? 'sedang' : a <= 0.75 ? 'kuat' : 'sangat kuat/sempurna'; };

// ------------------------------- Nonparametric -------------------------------
export function runNp2Ind(s: Np2IndSpec, ctx: Ctx): RunResult {
  const f = ctx.f;
  const g = getVar(ctx, s.group);
  const gl = (c: number | string) => catLabel(g, c, f);
  const ranks: VCell[][] = [], tests: VCell[][] = [];
  const res = s.vars.map((id) => { const v = getVar(ctx, id); const [a, b] = groupBy(ctx, id, g.id, [s.g1, s.g2]); return { v, a, b }; });
  if (res.some((x) => !x.a.length || !x.b.length)) return { items: [text('Warnings', `Salah satu kelompok kosong. Periksa Define Groups (kode ${s.g1} dan ${s.g2}); kode yang ada: ${categories(ctx, g.id).join(', ')}.`, 'warning')], interp: [] };
  const computed = res.map(({ v, a, b }) => ({ v, r: mannWhitney(a, b), a, b }));
  computed.forEach(({ v, r }) => {
    ranks.push([S(vlabel(v)), S(gl(s.g1)), I(r.n1), N(r.meanRank1, 2), N(r.sumRank1, 2)], [S(''), S(gl(s.g2)), I(r.n2), N(r.meanRank2, 2), N(r.sumRank2, 2)], [S(''), S('Total'), I(r.n1 + r.n2), E(), E()]);
  });
  const head = [[E(), ...computed.map((c) => T(vlabel(c.v)))]];
  tests.push([S('Mann-Whitney U'), ...computed.map((c) => N(c.r.U, 3))]);
  tests.push([S('Wilcoxon W'), ...computed.map((c) => N(c.r.W, 3))]);
  tests.push([S('Z'), ...computed.map((c) => N(c.r.Z, 3))]);
  tests.push([S('Asymp. Sig. (2-tailed)'), ...computed.map((c) => P(c.r.p, f.alpha))]);
  const showExact = computed.every((c) => c.r.exactP !== null);
  if (showExact) tests.push([S('Exact Sig. [2*(1-tailed Sig.)]'), ...computed.map((c) => P(c.r.exactP, f.alpha, { sup: 'b' }))]);
  const items: OutputItem[] = [
    table('Ranks', [[E(), T(g.label || g.name), T('N'), T('Mean Rank'), T('Sum of Ranks')]], ranks),
    table('Test Statistics', head, tests, [`a. Grouping Variable: ${g.name}`, ...(showExact ? ['b. Not corrected for ties.'] : [])], 'np.mannwhitney', { U: computed[0].r.U, Z: computed[0].r.Z, p: computed[0].r.p, exactP: computed[0].r.exactP ?? NaN }),
  ];
  const interp: Interp[] = computed.map(({ v, r, a, b }) => {
    const useExact = r.exactP !== null && r.n1 + r.n2 < 30 && !r.hasTies;
    const p = useExact ? r.exactP! : r.p;
    const sig = p < f.alpha;
    const hi = r.meanRank1 > r.meanRank2 ? gl(s.g1) : gl(s.g2);
    const dA = describe(a), dB = describe(b);
    return {
      title: `Mann-Whitney U: ${vlabel(v)} menurut ${vlabel(g)}`,
      steps: [
        { label: 'Mean Rank', value: `${gl(s.g1)} ${fmtNum(r.meanRank1, 2, f)} vs ${gl(s.g2)} ${fmtNum(r.meanRank2, 2, f)}`, where: 'Tabel Ranks', meaning: `Peringkat ${hi} cenderung lebih tinggi.` },
        { label: useExact ? 'Exact Sig.' : 'Asymp. Sig. (2-tailed)', value: fmtNum(p, 3, f), where: `Test Statistics, baris ${useExact ? 'Exact Sig. [2*(1-tailed Sig.)]' : 'Asymp. Sig. (2-tailed)'}`, meaning: useExact ? 'Sampel kecil tanpa nilai kembar → Exact Sig. lebih tepat.' : 'Gunakan Asymp. Sig. untuk sampel cukup besar / ada ties.' },
      ],
      decision: sig ? 'H0 ditolak: distribusi kedua kelompok berbeda.' : 'H0 gagal ditolak.',
      conclusion: sig ? `${vlabel(v)} kelompok ${hi} cenderung lebih tinggi secara bermakna.` : `Tidak terdapat perbedaan ${vlabel(v)} yang bermakna antara kedua kelompok.`,
      report: `“${vlabel(v)} pada kelompok ${gl(s.g1)} (median ${fmtNum(dA.median, 1, f)} (${fmtNum(dA.min, 1, f)}–${fmtNum(dA.max, 1, f)})) ${sig ? (r.meanRank1 > r.meanRank2 ? 'lebih tinggi dibandingkan' : 'lebih rendah dibandingkan') : 'tidak berbeda bermakna dengan'} kelompok ${gl(s.g2)} (median ${fmtNum(dB.median, 1, f)} (${fmtNum(dB.min, 1, f)}–${fmtNum(dB.max, 1, f)})) (uji Mann-Whitney U = ${fmtNum(r.U, 1, f)}; ${pText(p, f)}).”`,
      cautions: ['Mann-Whitney membandingkan peringkat, bukan mean. Laporkan median (min–maks), bukan mean ± SD.', 'Gunakan bila data tidak normal atau ordinal dengan dua kelompok independen.'],
    };
  });
  return { items, interp };
}

export function runNpKInd(s: NpKIndSpec, ctx: Ctx): RunResult {
  const f = ctx.f;
  const g = getVar(ctx, s.group);
  const codes = categories(ctx, g.id).filter((c) => typeof c === 'number' && c >= s.min && c <= s.max);
  if (codes.length < 2) return { items: [text('Warnings', `Define Range (${s.min}–${s.max}) hanya mencakup < 2 kategori. Kode yang ada pada ${g.name}: ${categories(ctx, g.id).join(', ')}.`, 'warning')], interp: [] };
  const items: OutputItem[] = [];
  const interp: Interp[] = [];
  const ranks: VCell[][] = [];
  const comp = s.vars.map((id) => { const v = getVar(ctx, id); const groups = groupBy(ctx, id, g.id, codes); return { v, groups, r: kruskalWallis(groups) }; });
  comp.forEach(({ v, r }) => { codes.forEach((c, i) => ranks.push([S(i === 0 ? vlabel(v) : ''), S(catLabel(g, c, f)), I(r.n[i]), N(r.meanRanks[i], 2)])); ranks.push([S(''), S('Total'), I(r.n.reduce((a, b) => a + b, 0)), E()]); });
  items.push(table('Ranks', [[E(), T(g.label || g.name), T('N'), T('Mean Rank')]], ranks));
  items.push(table('Test Statistics', [[E(), ...comp.map((c) => T(vlabel(c.v)))]], [[S('Kruskal-Wallis H'), ...comp.map((c) => N(c.r.H, 3))], [S('df'), ...comp.map((c) => I(c.r.df))], [S('Asymp. Sig.'), ...comp.map((c) => P(c.r.p, f.alpha))]], ['a. Kruskal Wallis Test', `b. Grouping Variable: ${g.name}`], 'np.kruskal', { H: comp[0].r.H, p: comp[0].r.p }));
  for (const { v, groups, r } of comp) {
    const pairs: string[] = [];
    const k = codes.length;
    const nPairs = (k * (k - 1)) / 2;
    if (s.pairwise) {
      const body: VCell[][] = [];
      for (let i = 0; i < k; i++) for (let j = i + 1; j < k; j++) {
        const mw = mannWhitney(groups[i], groups[j]);
        const p = mw.exactP !== null && !mw.hasTies ? mw.exactP : mw.p;
        const adj = Math.min(1, p * nPairs);
        if (p < f.alpha / nPairs) pairs.push(`${catLabel(g, codes[i], f)}–${catLabel(g, codes[j], f)}`);
        body.push([S(`${catLabel(g, codes[i], f)} – ${catLabel(g, codes[j], f)}`), N(mw.U, 3), N(mw.Z, 3), P(p, f.alpha / nPairs), P(adj, f.alpha)]);
      }
      items.push(table(`Pairwise Comparisons (Mann-Whitney) — ${vlabel(v)}`, [[T('Pasangan'), T('Mann-Whitney U'), T('Z'), T('Sig.'), T('Adj. Sig. (Bonferroni)')]], body, [`Batas Bonferroni α = ${fmtNum(f.alpha, 2, f)}/${nPairs} = ${fmtNum(f.alpha / nPairs, 4, f)}. Sig. memakai Exact Sig. bila sampel kecil tanpa ties.`]));
    }
    const sig = r.p < f.alpha;
    const meds = groups.map((x) => describe(x).median);
    interp.push({
      title: `Kruskal-Wallis: ${vlabel(v)} menurut ${vlabel(g)}`,
      steps: [
        { label: 'Mean Rank', value: codes.map((c, i) => `${catLabel(g, c, f)} ${fmtNum(r.meanRanks[i], 2, f)}`).join('; '), where: 'Tabel Ranks', meaning: 'Peringkat rata-rata tiap kelompok.' },
        { label: 'Asymp. Sig.', value: fmtNum(r.p, 3, f), where: 'Test Statistics', meaning: sig ? 'Ada perbedaan distribusi pada setidaknya dua kelompok.' : 'Belum cukup bukti perbedaan.' },
        ...(s.pairwise ? [{ label: 'Perbandingan berpasangan', value: pairs.length ? pairs.join(', ') : 'tidak ada', where: 'Tabel Pairwise Comparisons', meaning: `Bermakna bila Sig. < α/${nPairs} (koreksi Bonferroni).` }] : []),
      ],
      decision: sig ? 'H0 ditolak.' : 'H0 gagal ditolak.',
      conclusion: sig ? `${vlabel(v)} berbeda bermakna antar kelompok ${vlabel(g)}.${s.pairwise ? '' : ' Lanjutkan dengan Mann-Whitney berpasangan + koreksi Bonferroni.'}` : `Tidak terdapat perbedaan ${vlabel(v)} yang bermakna antar kelompok.`,
      report: `“${vlabel(v)} ${sig ? 'berbeda bermakna' : 'tidak berbeda bermakna'} antar ${vlabel(g)} (uji Kruskal-Wallis, H = ${fmtNum(r.H, 2, f)}; df = ${r.df}; ${pText(r.p, f)}). Median ${codes.map((c, i) => `${catLabel(g, c, f)} ${fmtNum(meds[i], 1, f)}`).join(', ')}.”`,
      cautions: ['Kruskal-Wallis tidak menunjuk pasangan mana yang berbeda.', 'Jangan menghitung banyak Mann-Whitney tanpa koreksi α.'],
    });
  }
  return { items, interp };
}

export function runNp2Rel(s: Np2RelSpec, ctx: Ctx): RunResult {
  const f = ctx.f;
  const items: OutputItem[] = [];
  const interp: Interp[] = [];
  const comp = s.pairs.map(([a, b]) => { const lw = listwise(ctx, [a, b]); return { va: getVar(ctx, a), vb: getVar(ctx, b), x: lw.cols[0], y: lw.cols[1] }; });
  if (s.wilcoxon) {
    const ranks: VCell[][] = [];
    const res = comp.map((c) => ({ ...c, r: wilcoxon(c.x, c.y) }));
    res.forEach(({ va, vb, r }) => {
      const lab = `${vb.name} - ${va.name}`;
      ranks.push([S(lab), S('Negative Ranks'), I(r.nNeg, { sup: 'a' }), N(r.meanRankNeg, 2), N(r.sumNeg, 2)], [S(''), S('Positive Ranks'), I(r.nPos, { sup: 'b' }), N(r.meanRankPos, 2), N(r.sumPos, 2)], [S(''), S('Ties'), I(r.nTies, { sup: 'c' }), E(), E()], [S(''), S('Total'), I(r.nNeg + r.nPos + r.nTies), E(), E()]);
    });
    const r0 = res[0];
    items.push(table('Ranks', [[E(), E(), T('N'), T('Mean Rank'), T('Sum of Ranks')]], ranks, [`a. ${r0.vb.name} < ${r0.va.name}`, `b. ${r0.vb.name} > ${r0.va.name}`, `c. ${r0.vb.name} = ${r0.va.name}`]));
    items.push(table('Test Statistics', [[E(), ...res.map((x) => T(`${x.vb.name} - ${x.va.name}`))]], [[S('Z'), ...res.map((x) => N(x.r.Z, 3, { sup: 'b' }))], [S('Asymp. Sig. (2-tailed)'), ...res.map((x) => P(x.r.p, f.alpha))]], ['a. Wilcoxon Signed Ranks Test', `b. Based on ${r0.r.basedOn} ranks.`], 'np.wilcoxon', { Z: r0.r.Z, p: r0.r.p }));
    res.forEach(({ va, vb, r, x, y }) => {
      const sig = r.p < f.alpha;
      const down = r.nNeg > r.nPos;
      interp.push({
        title: `Wilcoxon Signed-Rank: ${va.name} → ${vb.name}`,
        steps: [
          { label: 'Negative / Positive Ranks', value: `${r.nNeg} turun, ${r.nPos} naik, ${r.nTies} tetap`, where: 'Tabel Ranks', meaning: `Negative = ${vb.name} < ${va.name}. Arah perubahan dibaca dari sini, bukan dari tanda Z.` },
          { label: 'Asymp. Sig. (2-tailed)', value: fmtNum(r.p, 3, f), where: 'Test Statistics', meaning: sig ? 'Perubahan bermakna.' : 'Belum cukup bukti perubahan.' },
        ],
        decision: sig ? 'H0 ditolak.' : 'H0 gagal ditolak.',
        conclusion: sig ? `Terjadi ${down ? 'penurunan' : 'peningkatan'} ${vlabel(vb)} yang bermakna dibandingkan ${vlabel(va)}.` : 'Tidak terdapat pergeseran nilai yang bermakna.',
        report: `“Median ${va.name} ${fmtNum(describe(x).median, 1, f)} ${sig ? (down ? 'menurun menjadi' : 'meningkat menjadi') : 'dan'} ${fmtNum(describe(y).median, 1, f)} pada ${vb.name} (uji Wilcoxon signed-rank, Z = ${fmtNum(r.Z, 2, f)}; ${pText(r.p, f)}).”`,
        cautions: ['Gunakan Wilcoxon untuk data berpasangan yang selisihnya tidak normal.', 'Jangan memakai Wilcoxon untuk dua kelompok tidak berpasangan (gunakan Mann-Whitney).'],
      });
    });
  }
  if (s.sign) {
    const res = comp.map((c) => ({ ...c, r: signTest(c.x, c.y) }));
    items.push(table('Sign Test — Frequencies', [[E(), E(), T('N')]], res.flatMap(({ va, vb, r }) => [[S(`${vb.name} - ${va.name}`), S('Negative Differences'), I(r.nNeg)], [S(''), S('Positive Differences'), I(r.nPos)], [S(''), S('Ties'), I(r.nTies)]])));
    items.push(table('Sign Test — Test Statistics', [[E(), ...res.map((x) => T(`${x.vb.name} - ${x.va.name}`))]], [[S(res[0].r.exact ? 'Exact Sig. (2-tailed)' : 'Asymp. Sig. (2-tailed)'), ...res.map((x) => P(x.r.p, f.alpha))]], res[0].r.exact ? ['a. Binomial distribution used.'] : []));
  }
  if (s.mcnemar) {
    const body = comp.map(({ va, vb, x, y }) => {
      const b = x.filter((v, i) => v !== y[i] && v < y[i]).length, c = x.filter((v, i) => v !== y[i] && v > y[i]).length;
      return [S(`${va.name} & ${vb.name}`), I(x.length), P(mcnemar(b, c), f.alpha)];
    });
    items.push(table('McNemar Test', [[E(), T('N'), T('Exact Sig. (2-tailed)')]], body, ['a. Binomial distribution used.']));
  }
  return { items, interp };
}

export function runNpKRel(s: NpKRelSpec, ctx: Ctx): RunResult {
  const lw = listwise(ctx, s.vars);
  const r = friedman(lw.cols);
  const vars = s.vars.map((id) => getVar(ctx, id));
  const f = ctx.f;
  return {
    items: [
      table('Ranks', [[E(), T('Mean Rank')]], vars.map((v, i) => [S(vlabel(v)), N(r.meanRanks[i], 2)])),
      table('Test Statistics', [[E(), E()]], [[S('N'), I(r.n)], [S('Chi-Square'), N(r.chi2, 3)], [S('df'), I(r.df)], [S('Asymp. Sig.'), P(r.p, f.alpha)]], ['a. Friedman Test'], 'np.friedman', { chi2: r.chi2, p: r.p }),
    ],
    interp: [{ title: 'Friedman Test', steps: [{ label: 'Asymp. Sig.', value: fmtNum(r.p, 3, f), where: 'Test Statistics', meaning: r.p < f.alpha ? 'Ada perbedaan di antara pengukuran berulang.' : 'Belum cukup bukti perbedaan.' }], decision: r.p < f.alpha ? 'H0 ditolak.' : 'H0 gagal ditolak.', conclusion: 'Friedman adalah alternatif nonparametrik repeated-measures ANOVA; bila bermakna lanjutkan Wilcoxon berpasangan dengan koreksi Bonferroni.', cautions: [] }],
  };
}

export function runNpChisq(s: NpChiSpec, ctx: Ctx): RunResult {
  const f = ctx.f;
  const items: OutputItem[] = [];
  for (const id of s.vars) {
    const v = getVar(ctx, id);
    const cats = categories(ctx, id);
    const obs = cats.map((c) => ctx.rows.filter((r) => String(r[v.id]) === String(c)).length);
    const r = chiSquareGOF(obs, s.expected === 'equal' ? undefined : s.expected);
    items.push(table(vlabel(v), [[E(), T('Observed N'), T('Expected N'), T('Residual')]], [...cats.map((c, i) => [S(catLabel(v, c, f)), I(obs[i]), N(r.expected[i], 1), N(r.residual[i], 1)]), [S('Total'), I(obs.reduce((a, b) => a + b, 0)), E(), E()]]));
    items.push(table('Test Statistics', [[E(), T(vlabel(v))]], [[S('Chi-Square'), N(r.chi2, 3, { sup: 'a' })], [S('df'), I(r.df)], [S('Asymp. Sig.'), P(r.p, f.alpha)]], [`a. ${r.expected.filter((e) => e < 5).length} cells have expected frequencies less than 5.`], 'np.chisqgof', { chi2: r.chi2, p: r.p }));
  }
  return { items, interp: [{ title: 'Chi-Square Goodness of Fit', steps: [{ label: 'Asymp. Sig.', value: 'lihat Test Statistics', where: 'Test Statistics', meaning: 'p < α → proporsi teramati berbeda dari proporsi harapan.' }], conclusion: 'Uji ini membandingkan distribusi satu variabel kategorik dengan proporsi yang diharapkan (bukan hubungan dua variabel — untuk itu gunakan Crosstabs).', cautions: [] }] };
}

export function runNpKS(s: NpKSSpec, ctx: Ctx): RunResult {
  const f = ctx.f;
  const vars = s.vars.map((id) => getVar(ctx, id));
  const res = vars.map((v) => { const xs = ctx.rows.map((r) => numVal(v, r[v.id])).filter((x): x is number => x !== null); return { v, xs, r: lillieforsKS(xs), m: mean(xs), sdv: sd(xs) }; });
  const body: VCell[][] = [
    [S('N', { colSpan: 2 }), ...res.map((x) => I(x.xs.length))],
    [S('Normal Parameters'), S('Mean'), ...res.map((x) => N(x.m, 3))],
    [S(''), S('Std. Deviation'), ...res.map((x) => N(x.sdv, 3))],
    [S('Most Extreme Differences'), S('Absolute'), ...res.map((x) => N(x.r.D, 3))],
    [S(''), S('Positive'), ...res.map((x) => N(x.r.dPos, 3))],
    [S(''), S('Negative'), ...res.map((x) => N(x.r.dNeg, 3))],
    [S('Test Statistic', { colSpan: 2 }), ...res.map((x) => N(x.r.D, 3))],
    [S('Asymp. Sig. (2-tailed)', { colSpan: 2 }), ...res.map((x) => P(x.r.p, f.alpha, { lb: x.r.lowerBound, hl: false }))],
  ];
  return {
    items: [table('One-Sample Kolmogorov-Smirnov Test', [[E(), E(), ...res.map((x) => T(vlabel(x.v)))]], body, ['a. Test distribution is Normal.', 'b. Calculated from data.', 'c. Lilliefors Significance Correction.', ...(res.some((x) => x.r.lowerBound) ? ['*. This is a lower bound of the true significance.'] : [])], 'np.ks')],
    interp: res.map((x) => ({ title: `K-S ${vlabel(x.v)}`, steps: [{ label: 'Asymp. Sig.', value: x.r.lowerBound ? '0,200*' : fmtNum(x.r.p, 3, f), where: 'Baris Asymp. Sig. (2-tailed)', meaning: x.r.p > f.alpha ? 'Tidak ada bukti menyimpang dari normal.' : 'Menyimpang dari normal.' }], conclusion: x.r.p > f.alpha ? `${vlabel(x.v)} dapat dianggap berdistribusi normal.` : `${vlabel(x.v)} tidak berdistribusi normal.`, cautions: ['K-S dipakai untuk sampel > 50 (pedoman dosen); untuk sampel kecil gunakan Shapiro-Wilk di Explore.'] })),
  };
}

// ------------------------------- Crosstabs -------------------------------
export function runCrosstabs(s: CrossSpec, ctx: Ctx): RunResult {
  const f = ctx.f;
  const items: OutputItem[] = [];
  const interp: Interp[] = [];
  const weightNote = ctx.ds.variables.some((v) => /frek|freq|jumlah|count/i.test(v.name)) && !ctx.weighted;
  if (weightNote) items.push(text('Warnings', 'Dataset ini tampaknya berisi data rekapitulasi (ada variabel frekuensi/jumlah), tetapi Weight Cases belum aktif. Hasil akan menghitung 1 baris = 1 subjek. Aktifkan Data → Weight Cases → Weight cases by → frekuensi.', 'warning'));
  for (const rid of s.rows) for (const cid of s.cols) {
    const rv = getVar(ctx, rid), cv = getVar(ctx, cid);
    const rc = categories(ctx, rid), cc = categories(ctx, cid);
    const tab = rc.map(() => cc.map(() => 0));
    let missing = 0;
    for (const r of ctx.rows) {
      const a = r[rv.id], b = r[cv.id];
      if (isMissing(rv, a) || isMissing(cv, b)) { missing++; continue; }
      tab[rc.findIndex((x) => String(x) === String(a))][cc.findIndex((x) => String(x) === String(b))]++;
    }
    const N0 = ctx.rows.length;
    const valid = N0 - missing;
    items.push(table('Case Processing Summary', [[E(), T('Valid', { colSpan: 2 }), T('Missing', { colSpan: 2 }), T('Total', { colSpan: 2 })], [E(), T('N'), T('Percent'), T('N'), T('Percent'), T('N'), T('Percent')]], [[S(`${vlabel(rv)} * ${vlabel(cv)}`), I(valid), N((100 * valid) / N0, 1, { pct: true }), I(missing), N((100 * missing) / N0, 1, { pct: true }), I(N0), N(100, 1, { pct: true })]]));
    if (rc.length < 2 || cc.length < 2) { items.push(text('Warnings', 'Statistik tidak dihitung karena salah satu variabel hanya memiliki satu kategori.', 'warning')); continue; }
    const res = crosstab(tab);
    const body: VCell[][] = [];
    const cellRows: [string, (i: number, j: number) => VCell, (i: number) => VCell, (j: number) => VCell, VCell][] = [];
    if (s.observed) cellRows.push(['Count', (i, j) => I(tab[i][j]), (i) => I(res.rowTotals[i]), (j) => I(res.colTotals[j]), I(res.N)]);
    if (s.expected) cellRows.push(['Expected Count', (i, j) => N(res.expected[i][j], 1), (i) => N(res.rowTotals[i], 1), (j) => N(res.colTotals[j], 1), N(res.N, 1)]);
    if (s.rowPct) cellRows.push([`% within ${vlabel(rv)}`, (i, j) => N((100 * tab[i][j]) / res.rowTotals[i], 1, { pct: true }), () => N(100, 1, { pct: true }), (j) => N((100 * res.colTotals[j]) / res.N, 1, { pct: true }), N(100, 1, { pct: true })]);
    if (s.colPct) cellRows.push([`% within ${vlabel(cv)}`, (i, j) => N((100 * tab[i][j]) / res.colTotals[j], 1, { pct: true }), (i) => N((100 * res.rowTotals[i]) / res.N, 1, { pct: true }), () => N(100, 1, { pct: true }), N(100, 1, { pct: true })]);
    if (s.totalPct) cellRows.push(['% of Total', (i, j) => N((100 * tab[i][j]) / res.N, 1, { pct: true }), (i) => N((100 * res.rowTotals[i]) / res.N, 1, { pct: true }), (j) => N((100 * res.colTotals[j]) / res.N, 1, { pct: true }), N(100, 1, { pct: true })]);
    if (s.residuals) cellRows.push(['Adjusted Residual', (i, j) => N((tab[i][j] - res.expected[i][j]) / Math.sqrt(res.expected[i][j] * (1 - res.rowTotals[i] / res.N) * (1 - res.colTotals[j] / res.N)), 1), () => E(), () => E(), E()]);
    if (!cellRows.length) cellRows.push(['Count', (i, j) => I(tab[i][j]), (i) => I(res.rowTotals[i]), (j) => I(res.colTotals[j]), I(res.N)]);
    rc.forEach((r, i) => cellRows.forEach(([lab, cell, tot], k) => body.push([S(k === 0 ? catLabel(rv, r, f) : ''), S(lab), ...cc.map((_, j) => cell(i, j)), tot(i)])));
    cellRows.forEach(([lab, , , ct, all], k) => body.push([S(k === 0 ? 'Total' : ''), S(lab), ...cc.map((_, j) => ct(j)), all]));
    items.push(table(`${vlabel(rv)} * ${vlabel(cv)} Crosstabulation`, [[E(), E(), T(vlabel(cv), { colSpan: cc.length }), E()], [S(vlabel(rv)), E(), ...cc.map((c) => T(catLabel(cv, c, f))), T('Total')]], body, [], 'crosstab.table'));
    const is22 = rc.length === 2 && cc.length === 2;
    if (s.chisq) {
      const fb = `${res.cellsBelow5} cells (${fmtNum((100 * res.cellsBelow5) / (rc.length * cc.length), 1, f)}%) have expected count less than 5. The minimum expected count is ${fmtNum(res.minExpected, 2, f)}.`;
      const cb: VCell[][] = [[S('Pearson Chi-Square'), N(res.pearson.value, 3, { sup: 'a' }), I(res.pearson.df), P(res.pearson.p, f.alpha), E(), E()]];
      if (res.continuity) cb.push([S('Continuity Correction', { sup: 'b' }), N(res.continuity.value, 3), I(1), P(res.continuity.p, f.alpha), E(), E()]);
      cb.push([S('Likelihood Ratio'), N(res.likelihood.value, 3), I(res.likelihood.df), P(res.likelihood.p, f.alpha), E(), E()]);
      if (res.fisher) cb.push([S("Fisher's Exact Test"), E(), E(), E(), P(res.fisher.p2, f.alpha), P(res.fisher.p1, f.alpha)]);
      if (res.linear) cb.push([S('Linear-by-Linear Association'), N(res.linear.value, 3), I(1), P(res.linear.p, f.alpha), E(), E()]);
      cb.push([S('N of Valid Cases'), I(res.N), E(), E(), E(), E()]);
      items.push(table('Chi-Square Tests', [[E(), T('Value'), T('df'), T('Asymptotic Significance (2-sided)'), T('Exact Sig. (2-sided)'), T('Exact Sig. (1-sided)')]], cb, [`a. ${fb}`, ...(is22 ? ['b. Computed only for a 2x2 table'] : [])], 'crosstab.chisq',
        { chi2: res.pearson.value, p: res.pearson.p, df: res.pearson.df, fisher: res.fisher?.p2 ?? NaN, minExpected: res.minExpected, cellsBelow5: res.cellsBelow5 }));
    }
    if (s.phi) items.push(table('Symmetric Measures', [[E(), E(), T('Value'), T('Approximate Significance')]], [[S('Nominal by Nominal'), S('Phi'), N(res.phi, 3), P(res.pearson.p, f.alpha, { hl: false })], [S(''), S("Cramer's V"), N(res.cramerV, 3), P(res.pearson.p, f.alpha, { hl: false })], [S('N of Valid Cases', { colSpan: 2 }), I(res.N), E()]], [], 'crosstab.phi', { phi: res.phi, v: res.cramerV }));
    if (s.risk) {
      if (res.risk) {
        const rk = res.risk;
        const l1 = catLabel(rv, rc[0], f), l2 = catLabel(rv, rc[1], f);
        items.push(table('Risk Estimate', [[E(), T('Value'), T('95% CI Lower'), T('95% CI Upper')]], [
          [S(`Odds Ratio for ${vlabel(rv)} (${l1} / ${l2})`), N(rk.or, 3), N(rk.orLow, 3), N(rk.orHigh, 3)],
          [S(`For cohort ${vlabel(cv)} = ${catLabel(cv, cc[0], f)}`), N(rk.rr1, 3), N(rk.rr1Low, 3), N(rk.rr1High, 3)],
          [S(`For cohort ${vlabel(cv)} = ${catLabel(cv, cc[1], f)}`), N(rk.rr2, 3), N(rk.rr2Low, 3), N(rk.rr2High, 3)],
          [S('N of Valid Cases'), I(res.N), E(), E()],
        ], [], 'crosstab.risk', { or: rk.or, orLow: rk.orLow, orHigh: rk.orHigh, rr: rk.rr1, rrLow: rk.rr1Low, rrHigh: rk.rr1High }));
      } else if (is22) items.push(text('Risk Estimate', 'Odds ratio tidak dapat dihitung karena ada sel bernilai 0.', 'warning'));
      else items.push(text('Risk Estimate', 'Risk Estimate hanya dihitung untuk tabel 2×2.', 'warning'));
    }
    if (s.bar) items.push(chart(`Bar Chart — ${vlabel(rv)} × ${vlabel(cv)}`, { type: 'bar', bars: rc.flatMap((r, i) => cc.map((c, j) => ({ label: catLabel(rv, r, f), group: catLabel(cv, c, f), value: tab[i][j] }))), yLabel: 'Count', xLabel: vlabel(rv) }));
    // Interpretasi
    const assumptionOk = is22 ? res.minExpected >= 5 : res.cellsBelow5 / (rc.length * cc.length) <= 0.2 && res.minExpected >= 1;
    const useFisher = is22 && !assumptionOk;
    const p = useFisher ? res.fisher!.p2 : res.pearson.p;
    const sig = p < f.alpha;
    const pctRow = rc.map((r, i) => `${catLabel(rv, r, f)} ${fmtNum((100 * tab[i][0]) / res.rowTotals[i], 1, f)}%`);
    const steps = [
      { label: 'Expected count', value: `${res.cellsBelow5} sel < 5; minimum ${fmtNum(res.minExpected, 2, f)}`, where: 'Footnote a di bawah Chi-Square Tests', meaning: assumptionOk ? 'Syarat Chi-Square terpenuhi → baca Pearson Chi-Square.' : is22 ? 'Syarat tidak terpenuhi pada tabel 2×2 → gunakan Fisher’s Exact Test.' : 'Syarat tidak terpenuhi → gabungkan kategori (sel) lalu ulangi.' },
      { label: useFisher ? 'Exact Sig. (2-sided) Fisher' : 'Pearson Chi-Square Sig.', value: fmtNum(p, 3, f), where: useFisher ? "Baris Fisher's Exact Test, kolom Exact Sig. (2-sided)" : 'Baris Pearson Chi-Square, kolom Asymptotic Significance', meaning: sig ? 'Terdapat hubungan/perbedaan proporsi yang bermakna.' : 'Belum cukup bukti adanya hubungan.' },
      { label: `% ${catLabel(cv, cc[0], f)} per ${vlabel(rv)}`, value: pctRow.join(' vs '), where: `Crosstabulation, baris % within ${vlabel(rv)}`, meaning: 'Persentase dalam kelompok faktor menunjukkan arah perbedaan.' },
    ];
    if (res.risk && s.risk) steps.push({ label: 'Odds Ratio (CI 95%)', value: `${fmtNum(res.risk.or, 3, f)} (${fmtNum(res.risk.orLow, 3, f)}–${fmtNum(res.risk.orHigh, 3, f)})`, where: 'Risk Estimate, baris Odds Ratio', meaning: res.risk.orLow > 1 || res.risk.orHigh < 1 ? 'CI tidak mencakup 1 → bermakna.' : 'CI mencakup 1 → tidak bermakna.' });
    if (s.phi) steps.push({ label: 'Phi / Cramér’s V', value: `${fmtNum(res.phi, 3, f)} / ${fmtNum(res.cramerV, 3, f)}`, where: 'Symmetric Measures', meaning: `Kekuatan asosiasi ${strength(res.cramerV)} (pedoman praktis).` });
    interp.push({
      title: `Crosstabs: ${vlabel(rv)} × ${vlabel(cv)}`,
      steps,
      decision: sig ? 'H0 ditolak.' : 'H0 gagal ditolak.',
      conclusion: sig ? `Terdapat hubungan yang bermakna antara ${vlabel(rv)} dan ${vlabel(cv)}.` : `Tidak terdapat hubungan yang bermakna antara ${vlabel(rv)} dan ${vlabel(cv)} (bukti belum cukup${res.N < 40 ? '; sampel kecil → power rendah' : ''}).`,
      report: `“Proporsi ${catLabel(cv, cc[0], f)} pada ${pctRow.join(' dibandingkan ')}; ${sig ? 'perbedaan tersebut bermakna' : 'perbedaan ini belum bermakna'} secara statistik (${useFisher ? `uji Fisher’s Exact, ${pText(p, f)}` : `uji Chi-Square, χ² = ${fmtNum(res.pearson.value, 2, f)}; df = ${res.pearson.df}; ${pText(p, f)}`}).${res.risk && s.risk ? ` OR = ${fmtNum(res.risk.or, 2, f)} (CI 95% ${fmtNum(res.risk.orLow, 2, f)}–${fmtNum(res.risk.orHigh, 2, f)}).` : ''}”`,
      cautions: ['Masukkan frekuensi, bukan persentase. Data rekapitulasi → Weight Cases.', 'OR khas case-control/cross-sectional; untuk kohort laporkan RR (baris “For cohort …”).', 'OR ≠ RR; OR dapat melebih-lebihkan bila outcome umum.', ...(ctx.weighted ? ['Weight Cases aktif — jangan lupa mematikannya (Do not weight cases) saat beralih analisis.'] : [])],
    });
  }
  return { items, interp };
}

// ------------------------------- Correlation -------------------------------
export function runCorr(s: CorrSpec, ctx: Ctx): RunResult {
  const f = ctx.f;
  const vars = s.vars.map((id) => getVar(ctx, id));
  const items: OutputItem[] = [];
  const interp: Interp[] = [];
  const pairwise = (a: string, b: string) => {
    const va = getVar(ctx, a), vb = getVar(ctx, b);
    const x: number[] = [], y: number[] = [];
    for (const r of ctx.rows) { const p = numVal(va, r[va.id]), q = numVal(vb, r[vb.id]); if (p !== null && q !== null) { x.push(p); y.push(q); } }
    return { x, y };
  };
  const kinds: ['pearson' | 'kendall' | 'spearman', string, string][] = [];
  if (s.pearson) kinds.push(['pearson', 'Correlations', 'Pearson Correlation']);
  if (s.kendall) kinds.push(['kendall', "Correlations (Kendall's tau_b)", 'Correlation Coefficient']);
  if (s.spearman) kinds.push(['spearman', "Correlations (Spearman's rho)", 'Correlation Coefficient']);
  for (const [kind, title, lab] of kinds) {
    const body: VCell[][] = [];
    let flag01 = false, flag05 = false;
    const vals: Record<string, number> = {};
    const found: { a: string; b: string; r: number; p: number; n: number }[] = [];
    vars.forEach((va, i) => {
      const rr: VCell[] = [], pp: VCell[] = [], nn: VCell[] = [];
      vars.forEach((vb, j) => {
        const { x, y } = pairwise(va.id, vb.id);
        if (i === j) { rr.push(N(kind === 'pearson' ? 1 : 1, 3)); pp.push(E()); nn.push(I(x.length)); return; }
        const res = kind === 'pearson' ? pearson(x, y) : kind === 'spearman' ? spearman(x, y) : kendallTauB(x, y);
        const p = s.tails === 'one' ? res.p / 2 : res.p;
        const mark = s.flag ? (p < 0.01 ? '**' : p < 0.05 ? '*' : '') : '';
        if (mark === '**') flag01 = true; else if (mark === '*') flag05 = true;
        rr.push(N(res.r, 3, { sup: mark || undefined }));
        pp.push(P(p, f.alpha));
        nn.push(I(x.length));
        vals[`${va.name}-${vb.name}.r`] = res.r; vals[`${va.name}-${vb.name}.p`] = p;
        if (i < j) found.push({ a: vlabel(va), b: vlabel(vb), r: res.r, p, n: x.length });
      });
      body.push([S(vlabel(va)), S(lab), ...rr], [S(''), S(s.tails === 'one' ? 'Sig. (1-tailed)' : 'Sig. (2-tailed)'), ...pp], [S(''), S('N'), ...nn]);
    });
    const tl = s.tails === 'one' ? '1-tailed' : '2-tailed';
    items.push(table(title, [[E(), E(), ...vars.map((v) => T(vlabel(v)))]], body, [...(flag01 ? [`**. Correlation is significant at the 0.01 level (${tl}).`] : []), ...(flag05 ? [`*. Correlation is significant at the 0.05 level (${tl}).`] : [])], `corr.${kind}`, vals));
    const name = kind === 'pearson' ? 'Pearson' : kind === 'spearman' ? 'Spearman' : 'Kendall’s tau-b';
    const sym = kind === 'pearson' ? 'r' : kind === 'spearman' ? 'ρ' : 'τb';
    for (const x of found.slice(0, 6)) {
      const sig = x.p < f.alpha;
      interp.push({
        title: `Korelasi ${name}: ${x.a} – ${x.b}`,
        steps: [
          { label: lab, value: fmtNum(x.r, 3, f), where: `Tabel ${title}, sel ${x.a} × ${x.b}`, meaning: `Arah ${x.r >= 0 ? 'positif (X naik → Y cenderung naik)' : 'negatif (X naik → Y cenderung turun)'}; kekuatan ${strength(x.r)} (pedoman praktis) / ${colton(x.r)} (kategori Colton dosen).` },
          { label: 'Sig.', value: fmtNum(x.p, 3, f), where: `Baris Sig. (${tl})`, meaning: sig ? 'Hubungan bermakna secara statistik.' : 'Belum cukup bukti adanya hubungan.' },
          { label: 'N', value: String(x.n), where: 'Baris N', meaning: 'Jumlah pasangan data yang dianalisis (bisa berkurang karena missing).' },
          ...(kind === 'pearson' ? [{ label: 'r²', value: fmtNum(x.r * x.r, 3, f), where: 'Dihitung: r × r', meaning: `Sekitar ${fmtNum(100 * x.r * x.r, 1, f)}% variasi berbagi di antara kedua variabel.` }] : []),
        ],
        decision: sig ? 'H0 (tidak ada korelasi) ditolak.' : 'H0 gagal ditolak.',
        conclusion: sig ? `Terdapat korelasi ${x.r >= 0 ? 'positif' : 'negatif'} yang ${strength(x.r)} dan bermakna antara ${x.a} dan ${x.b}.` : `Tidak terdapat korelasi yang bermakna antara ${x.a} dan ${x.b}.`,
        report: `“Berdasarkan uji korelasi ${name} diperoleh ${sym} = ${fmtNum(x.r, 3, f)} dan ${pText(x.p, f)}, yang menunjukkan ${sig ? `adanya hubungan ${x.r >= 0 ? 'positif' : 'negatif'} yang ${strength(x.r)} dan bermakna secara statistik` : 'tidak adanya hubungan yang bermakna secara statistik'} antara ${x.a} dengan ${x.b} (n = ${x.n}).”`,
        cautions: ['Korelasi ≠ sebab-akibat.', 'p menilai bukti, r menilai kekuatan — jangan tertukar.', kind === 'pearson' ? 'Pearson mengasumsikan hubungan linear tanpa outlier ekstrem; periksa scatterplot.' : 'Periksa arah pengkodean skor sebelum menafsirkan tanda.', 'Tanda pada point-biserial/phi bergantung pada kode kategori.'],
      });
    }
  }
  return { items, interp };
}

export function runPartial(s: PartialSpec, ctx: Ctx): RunResult {
  const f = ctx.f;
  const lw = listwise(ctx, [...s.vars, ...s.controls]);
  const k = s.vars.length;
  const vcols = lw.cols.slice(0, k), ccols = lw.cols.slice(k);
  const vars = s.vars.map((id) => getVar(ctx, id));
  const ctrl = s.controls.map((id) => getVar(ctx, id));
  const res = partialCorrelation(vcols, ccols);
  const tl = s.tails === 'one' ? '1-tailed' : '2-tailed';
  const items: OutputItem[] = [];
  const body: VCell[][] = [];
  if (s.zeroOrder) {
    const all = [...vars, ...ctrl];
    all.forEach((va, i) => {
      body.push([S(i === 0 ? '-none-' : '', { sup: i === 0 ? 'a' : undefined }), S(vlabel(va)), S('Correlation'), ...all.map((vb, j) => N(i === j ? 1 : pearson(lw.cols[i], lw.cols[j]).r, 3))]);
      body.push([S(''), S(''), S(`Significance (${tl})`), ...all.map((vb, j) => (i === j ? E() : P(pearson(lw.cols[i], lw.cols[j]).p / (s.tails === 'one' ? 2 : 1), f.alpha)))]);
      body.push([S(''), S(''), S('df'), ...all.map(() => I(lw.n - 2))]);
    });
  }
  vars.forEach((va, i) => {
    body.push([S(i === 0 ? ctrl.map((c) => vlabel(c)).join(' & ') : ''), S(vlabel(va)), S('Correlation'), ...vars.map((_, j) => N(res.r[i][j], 3)), ...(s.zeroOrder ? ctrl.map(() => E()) : [])]);
    body.push([S(''), S(''), S(`Significance (${tl})`), ...vars.map((_, j) => (i === j ? E() : P(res.p[i][j] / (s.tails === 'one' ? 2 : 1), f.alpha))), ...(s.zeroOrder ? ctrl.map(() => E()) : [])]);
    body.push([S(''), S(''), S('df'), ...vars.map((_, j) => (i === j ? I(0) : I(res.df))), ...(s.zeroOrder ? ctrl.map(() => E()) : [])]);
  });
  const heads = [...vars, ...(s.zeroOrder ? ctrl : [])].map((v) => T(vlabel(v)));
  items.push(table('Correlations', [[T('Control Variables'), E(), E(), ...heads]], body, s.zeroOrder ? ['a. Cells contain zero-order (Pearson) correlations.'] : [], 'corr.partial', { r: res.r[0][1], p: res.p[0][1], df: res.df }));
  const zero = pearson(vcols[0], vcols[1]).r;
  const sig = res.p[0][1] < f.alpha;
  return {
    items,
    interp: [{
      title: `Partial Correlation: ${vlabel(vars[0])} – ${vlabel(vars[1])} | ${ctrl.map((c) => c.name).join(', ')}`,
      steps: [
        { label: 'Partial r', value: fmtNum(res.r[0][1], 3, f), where: 'Bagian bawah tabel (baris Control Variables)', meaning: `Korelasi setelah ${ctrl.map((c) => c.name).join(', ')} dikendalikan.` },
        { label: 'Zero-order r', value: fmtNum(zero, 3, f), where: s.zeroOrder ? 'Bagian -none-' : 'Hitung Bivariate Pearson', meaning: 'Bandingkan: bila partial r jauh lebih kecil, hubungan sebagian dijelaskan variabel kontrol.' },
        { label: 'Sig. dan df', value: `${fmtNum(res.p[0][1], 3, f)}; df = ${res.df}`, where: 'Baris Significance dan df', meaning: `df = n − 2 − jumlah kontrol = ${lw.n} − 2 − ${ctrl.length}.` },
      ],
      decision: sig ? 'H0 (korelasi parsial = 0) ditolak.' : 'H0 gagal ditolak.',
      conclusion: sig ? `Setelah ${ctrl.map((c) => c.name).join(', ')} dikendalikan, masih terdapat hubungan ${res.r[0][1] > 0 ? 'positif' : 'negatif'} yang ${strength(res.r[0][1])} dan bermakna.` : 'Setelah variabel kontrol dikendalikan, hubungan tidak lagi bermakna.',
      report: `“Setelah ${ctrl.map((c) => vlabel(c)).join(', ')} dikendalikan secara statistik, ${sig ? 'masih terdapat' : 'tidak terdapat'} hubungan ${sig ? (res.r[0][1] > 0 ? 'positif' : 'negatif') + ' yang ' + strength(res.r[0][1]) + ' dan bermakna ' : 'yang bermakna '}antara ${vlabel(vars[0])} dan ${vlabel(vars[1])} (partial r = ${fmtNum(res.r[0][1], 3, f)}; df = ${res.df}; ${pText(res.p[0][1], f)}).”`,
      cautions: ['Partial correlation tidak menghilangkan seluruh confounding (variabel tak terukur tetap berpengaruh).', 'Jangan mengontrol variabel yang berada di jalur sebab-akibat (mediator).'],
    }],
  };
}

// ------------------------------- Regression -------------------------------
export function runLinReg(s: LinRegSpec, ctx: Ctx): RunResult {
  const f = ctx.f;
  const ids = [s.dep, ...s.indeps];
  const lw = listwise(ctx, ids);
  const dv = getVar(ctx, s.dep);
  const ivs = s.indeps.map((id) => getVar(ctx, id));
  if (lw.n <= ivs.length + 1) return { items: [text('Warnings', `Jumlah kasus valid (${lw.n}) terlalu sedikit untuk ${ivs.length} prediktor.`, 'warning')], interp: [] };
  let r;
  try { r = linearRegression(lw.cols[0], lw.cols.slice(1), ivs.map((v) => v.name), s.ciLevel / 100); }
  catch (e) { return { items: [text('Warnings', (e as Error).message, 'warning')], interp: [] }; }
  const items: OutputItem[] = [];
  if (s.descriptives) items.push(table('Descriptive Statistics', [[E(), T('Mean'), T('Std. Deviation'), T('N')]], [dv, ...ivs].map((v, i) => [S(vlabel(v)), N(mean(lw.cols[i]), 3), N(sd(lw.cols[i]), 3), I(lw.n)])));
  items.push(table('Variables Entered/Removed', [[T('Model'), T('Variables Entered'), T('Variables Removed'), T('Method')]], [[S('1'), T(ivs.map((v) => v.name).join(', ') + ' ᵇ'), E(), T('Enter')]], [`a. Dependent Variable: ${vlabel(dv)}`, 'b. All requested variables entered.']));
  items.push(table('Model Summary', [[T('Model'), T('R'), T('R Square'), T('Adjusted R Square'), T('Std. Error of the Estimate'), ...(s.durbin ? [T('Durbin-Watson')] : [])]], [[S('1'), N(r.R, 3, { sup: 'a' }), N(r.R2, 3), N(r.adjR2, 3), N(r.see, 3), ...(s.durbin ? [N(r.durbinWatson, 3)] : [])]], [`a. Predictors: (Constant), ${ivs.map((v) => v.name).join(', ')}`, ...(s.durbin ? [`b. Dependent Variable: ${vlabel(dv)}`] : [])], 'reg.summary', { R: r.R, R2: r.R2, adjR2: r.adjR2 }));
  items.push(table('ANOVA', [[T('Model'), E(), T('Sum of Squares'), T('df'), T('Mean Square'), T('F'), T('Sig.')]], [
    [S('1'), S('Regression'), N(r.ssReg, 3), I(r.dfReg), N(r.msReg, 3), N(r.F, 3), P(r.p, f.alpha, { sup: 'b' })],
    [S(''), S('Residual'), N(r.ssRes, 3), I(r.dfRes), N(r.msRes, 3), E(), E()],
    [S(''), S('Total'), N(r.ssTot, 3), I(r.n - 1), E(), E(), E()],
  ], [`a. Dependent Variable: ${vlabel(dv)}`, `b. Predictors: (Constant), ${ivs.map((v) => v.name).join(', ')}`], 'reg.anova', { F: r.F, p: r.p }));
  const ch = [T('Model'), E(), T('B'), T('Std. Error'), T('Beta'), T('t'), T('Sig.'), ...(s.ci ? [T(`${s.ciLevel}% CI for B — Lower`), T('Upper')] : []), ...(s.collinearity ? [T('Tolerance'), T('VIF')] : [])];
  const cb = r.coefs.map((c, i) => [S(i === 0 ? '1' : ''), S(c.name), N(c.B, 3), N(c.se, 3), c.beta === null ? E() : N(c.beta, 3), N(c.t, 3), P(c.p, f.alpha), ...(s.ci ? [N(c.ciLow, 3), N(c.ciHigh, 3)] : []), ...(s.collinearity ? (i === 0 ? [E(), E()] : [N(c.tolerance, 3), N(c.vif, 3)]) : [])]);
  items.push(table('Coefficients', [[E(), E(), T('Unstandardized Coefficients', { colSpan: 2 }), T('Standardized Coefficients'), E(), E(), ...(s.ci ? [E(), E()] : []), ...(s.collinearity ? [T('Collinearity Statistics', { colSpan: 2 })] : [])], ch], cb, [`a. Dependent Variable: ${vlabel(dv)}`], 'reg.coef',
    Object.fromEntries(r.coefs.flatMap((c) => [[`${c.name}.B`, c.B], [`${c.name}.p`, c.p], [`${c.name}.vif`, c.vif ?? NaN]]))));
  if (s.plotHist) items.push(chart('Histogram — Regression Standardized Residual', { type: 'histogram', values: r.stdResiduals, xLabel: 'Regression Standardized Residual', normal: { mean: 0, sd: sd(r.stdResiduals), n: r.n } }));
  if (s.plotPP) {
    const sr = [...r.stdResiduals].sort((x, y) => x - y);
    const m0 = mean(sr), s0 = sd(sr);
    items.push(chart('Normal P-P Plot of Regression Standardized Residual', { type: 'qq', points: sr.map((z, i) => ({ x: (i + 1 - 0.375) / (sr.length + 0.25), y: pnorm((z - m0) / s0) })), xLabel: 'Observed Cum Prob', yLabel: 'Expected Cum Prob', line: { a: 0, b: 1 } }));
  }
  if (s.plotZ) {
    const zp = r.fitted.map((y) => (y - mean(r.fitted)) / sd(r.fitted));
    items.push(chart('Scatterplot — *ZRESID vs *ZPRED', { type: 'scatter', points: zp.map((x, i) => ({ x, y: r.stdResiduals[i] })), xLabel: 'Regression Standardized Predicted Value', yLabel: 'Regression Standardized Residual' }));
  }
  if (ivs.length === 1) items.push(chart(`Scatterplot ${vlabel(dv)} vs ${vlabel(ivs[0])}`, { type: 'scatter', points: lw.cols[1].map((x, i) => ({ x, y: lw.cols[0][i] })), xLabel: vlabel(ivs[0]), yLabel: vlabel(dv), fit: { a: r.coefs[0].B, b: r.coefs[1].B, r2: r.R2 } }));
  const sigPreds = r.coefs.slice(1).filter((c) => c.p < f.alpha);
  const eq = `${dv.name} = ${fmtNum(r.coefs[0].B, 3, f)} ${r.coefs.slice(1).map((c) => `${c.B < 0 ? '−' : '+'} ${fmtNum(Math.abs(c.B), 3, f)} × ${c.name}`).join(' ')}`;
  const multi = ivs.length > 1;
  const highVif = r.coefs.slice(1).filter((c) => (c.vif ?? 0) >= 5);
  const interp: Interp[] = [{
    title: `Regresi linear ${multi ? 'berganda' : 'sederhana'}: ${vlabel(dv)}`,
    steps: [
      { label: multi ? 'Adjusted R Square' : 'R Square', value: fmtNum(multi ? r.adjR2 : r.R2, 3, f), where: 'Tabel Model Summary', meaning: `Sekitar ${fmtNum(100 * (multi ? r.adjR2 : r.R2), 1, f)}% variasi ${vlabel(dv)} dalam sampel dijelaskan oleh model.` },
      { label: 'ANOVA Sig.', value: fmtNum(r.p, 3, f), where: 'Tabel ANOVA, baris Regression', meaning: r.p < f.alpha ? 'Model secara keseluruhan bermakna.' : 'Model tidak bermakna.' },
      ...r.coefs.slice(1).map((c) => ({ label: `B ${c.name}`, value: `${fmtNum(c.B, 3, f)} (Sig. ${fmtNum(c.p, 3, f)}${s.ci ? `; CI ${fmtNum(c.ciLow, 2, f)}–${fmtNum(c.ciHigh, 2, f)}` : ''})`, where: `Tabel Coefficients, baris ${c.name}`, meaning: `Setiap kenaikan ${c.name} 1 satuan berkaitan dengan ${c.B >= 0 ? 'kenaikan' : 'penurunan'} rata-rata ${dv.name} ${fmtNum(Math.abs(c.B), 2, f)}${multi ? ' (prediktor lain dikontrol)' : ''}; ${c.p < f.alpha ? 'bermakna' : 'tidak bermakna'}.` })),
      ...(s.collinearity && multi ? [{ label: 'VIF', value: r.coefs.slice(1).map((c) => `${c.name} ${fmtNum(c.vif, 2, f)}`).join('; '), where: 'Kolom Collinearity Statistics', meaning: highVif.length ? 'Ada VIF ≥ 5 → kemungkinan multikolinearitas.' : 'Semua VIF < 5 → tidak ada multikolinearitas serius.' }] : []),
      { label: 'Persamaan', value: eq, where: 'Kolom B (Unstandardized)', meaning: 'Dipakai untuk prediksi dalam rentang data.' },
    ],
    decision: r.p < f.alpha ? 'H0 (semua koefisien = 0) ditolak.' : 'H0 gagal ditolak.',
    conclusion: sigPreds.length ? `${sigPreds.map((c) => c.name).join(' dan ')} berhubungan signifikan dengan ${vlabel(dv)}${multi ? ' setelah mengontrol prediktor lain' : ''}.` : `Tidak ada prediktor yang berhubungan signifikan dengan ${vlabel(dv)}.`,
    report: multi
      ? `“Regresi linear berganda menunjukkan bahwa ${sigPreds.length ? sigPreds.map((c) => `${c.name} (B = ${fmtNum(c.B, 2, f)}; ${pText(c.p, f)})`).join(' dan ') + ` berhubungan signifikan dengan ${vlabel(dv)}` : `tidak ada prediktor yang bermakna terhadap ${vlabel(dv)}`}. Model menjelaskan ${fmtNum(100 * r.adjR2, 1, f)}% variasi (Adjusted R² = ${fmtNum(r.adjR2, 3, f)}; ${pText(r.p, f)}).”`
      : `“Hasil regresi linear menunjukkan bahwa ${ivs[0].name} ${r.coefs[1].p < f.alpha ? 'berhubungan secara signifikan' : 'tidak berhubungan signifikan'} dengan ${vlabel(dv)} (B = ${fmtNum(r.coefs[1].B, 2, f)}; CI ${s.ciLevel}% ${fmtNum(r.coefs[1].ciLow, 2, f)}–${fmtNum(r.coefs[1].ciHigh, 2, f)}; ${pText(r.coefs[1].p, f)}). Model menjelaskan ${fmtNum(100 * r.R2, 1, f)}% variasi (R² = ${fmtNum(r.R2, 3, f)}).”`,
    cautions: ['Koefisien regresi pada data observasional bukan bukti sebab-akibat.', 'Jangan memprediksi di luar rentang data (ekstrapolasi).', 'Periksa asumsi: linearitas, normalitas residual (histogram/P-P plot), homoskedastisitas (*ZRESID vs *ZPRED tanpa pola corong).', ...(multi ? [`Jumlah prediktor sebaiknya sebanding dengan ukuran sampel (n = ${r.n}, ${ivs.length} prediktor).`, 'Gunakan Beta untuk membandingkan kekuatan relatif antar prediktor yang satuannya berbeda.'] : [])],
  }];
  let mutate: RunResult['mutate'];
  if (s.saveResid || s.savePred) {
    mutate = (dsx) => {
      let d = dsx;
      const add = (name: string, label: string, vals: number[]) => {
        let nm = name, k = 1;
        while (d.variables.some((v) => v.name.toLowerCase() === nm.toLowerCase())) nm = `${name.replace(/_\d+$/, '')}_${k++}`;
        const nv = makeVariable(nm, { label, decimals: 5 });
        d = insertVariable(d, d.variables.length, nv);
        const map = new Map(lw.rowIdx.map((ri, i) => [ctx.rows[ri], vals[i]]));
        d = { ...d, rows: d.rows.map((row, i) => ({ ...row, [nv.id]: map.get(dsx.rows[i]) ?? null })) };
      };
      if (s.savePred) add('PRE_1', 'Unstandardized Predicted Value', r.fitted);
      if (s.saveResid) add('RES_1', 'Unstandardized Residual', r.residuals);
      return d;
    };
    items.push(text('Save', 'Variabel baru (PRE_1 / RES_1) ditambahkan ke Data View. Uji normalitas residual: Explore → RES_1.'));
  }
  return { items, interp, mutate };
}

export function runLogistic(s: LogitSpec, ctx: Ctx): RunResult {
  const f = ctx.f;
  const dv = getVar(ctx, s.dep);
  const ids = [s.dep, ...s.covs];
  const lw = listwise(ctx, ids);
  const dvCodes = [...new Set(lw.cols[0])].sort((a, b) => a - b);
  if (dvCodes.length !== 2) return { items: [text('Warnings', `Variabel dependen "${dv.name}" harus tepat dua kategori (ditemukan: ${dvCodes.join(', ') || 'tidak ada'}). Regresi logistik biner memerlukan outcome dikotomis 0/1.`, 'warning')], interp: [] };
  const y = lw.cols[0].map((v) => (v === dvCodes[1] ? 1 : 0));
  const names: string[] = [];
  const cols: number[][] = [];
  const catCoding: VCell[][] = [];
  s.covs.forEach((id, k) => {
    const v = getVar(ctx, id);
    const raw = lw.cols[k + 1];
    const cat = s.categorical.find((c) => c.id === id);
    if (!cat) { names.push(v.name); cols.push(raw); return; }
    const levels = [...new Set(raw)].sort((a, b) => a - b);
    const ref = cat.ref === 'first' ? levels[0] : levels[levels.length - 1];
    const others = levels.filter((l) => l !== ref);
    others.forEach((lv, i) => { names.push(`${v.name}(${i + 1})`); cols.push(raw.map((x) => (x === lv ? 1 : 0))); });
    levels.forEach((lv) => catCoding.push([S(vlabel(v)), S(catLabel(v, lv, f)), I(raw.filter((x) => x === lv).length), ...others.map((o) => N(lv === o ? 1 : 0, 3))]));
  });
  let r;
  try { r = logisticRegression(y, cols, names, undefined, s.ciLevel / 100, s.cut); }
  catch (e) { return { items: [text('Warnings', `Model tidak dapat diestimasi: ${(e as Error).message} (kemungkinan separasi sempurna atau sel kosong).`, 'warning')], interp: [] }; }
  const items: OutputItem[] = [];
  items.push(table('Case Processing Summary', [[T('Unweighted Cases'), E(), T('N'), T('Percent')]], [[S('Selected Cases'), S('Included in Analysis'), I(lw.n), N((100 * lw.n) / ctx.rows.length, 1)], [S(''), S('Missing Cases'), I(lw.excluded), N((100 * lw.excluded) / ctx.rows.length, 1)], [S(''), S('Total'), I(ctx.rows.length), N(100, 1)]], ctx.weighted ? ['a. Weight Cases aktif: N mencerminkan jumlah tertimbang.'] : []));
  items.push(table('Dependent Variable Encoding', [[T('Original Value'), T('Internal Value')]], dvCodes.map((c, i) => [S(catLabel(dv, c, f)), I(i)])));
  if (catCoding.length) items.push(table('Categorical Variables Codings', [[E(), E(), T('Frequency'), T('Parameter coding', { colSpan: Math.max(1, catCoding[0].length - 3) })]], catCoding));
  items.push(table('Block 0: Classification Table', [[T('Observed'), E(), T('Predicted (Step 0)', { colSpan: 3 })]], [[S(vlabel(dv)), S(catLabel(dv, dvCodes[0], f)), T(`Percentage Correct = ${fmtNum(r.block0.pct0, 1, f)}`, { colSpan: 3 })], [S(''), S(catLabel(dv, dvCodes[1], f)), T(`Percentage Correct = ${fmtNum(r.block0.pct1, 1, f)}`, { colSpan: 3 })], [S('Overall Percentage', { colSpan: 2 }), N(r.block0.overall, 1, { colSpan: 3 })]], ['a. Constant is included in the model.', `b. The cut value is ${fmtNum(s.cut, 3, f)}`]));
  items.push(table('Omnibus Tests of Model Coefficients', [[E(), E(), T('Chi-square'), T('df'), T('Sig.')]], [[S('Step 1'), S('Step'), N(r.chi2, 3), I(r.df), P(r.p, f.alpha)], [S(''), S('Block'), N(r.chi2, 3), I(r.df), P(r.p, f.alpha)], [S(''), S('Model'), N(r.chi2, 3), I(r.df), P(r.p, f.alpha)]], [], 'logit.omnibus', { chi2: r.chi2, p: r.p }));
  items.push(table('Model Summary', [[T('Step'), T('-2 Log likelihood'), T('Cox & Snell R Square'), T('Nagelkerke R Square')]], [[S('1'), N(r.model2LL, 3, { sup: 'a' }), N(r.coxSnell, 3), N(r.nagelkerke, 3)]], [`a. Estimation terminated at iteration number ${r.iterations} because parameter estimates changed by less than ,001.`], 'logit.summary', { m2ll: r.model2LL, cs: r.coxSnell, nk: r.nagelkerke }));
  if (s.hosmer) {
    if (r.hosmer) {
      items.push(table('Hosmer and Lemeshow Test', [[T('Step'), T('Chi-square'), T('df'), T('Sig.')]], [[S('1'), N(r.hosmer.chi2, 3), I(r.hosmer.df), P(r.hosmer.p, f.alpha, { hl: false })]], [], 'logit.hl', { chi2: r.hosmer.chi2, p: r.hosmer.p }));
    } else items.push(text('Hosmer and Lemeshow Test', 'Uji Hosmer-Lemeshow tidak dapat dihitung karena jumlah pola prediktor terlalu sedikit (< 3 kelompok peluang). Ini wajar pada model dengan satu prediktor kategorik.', 'notes'));
  }
  const ct = r.classification.table;
  items.push(table('Classification Table', [[T('Observed'), E(), T(`Predicted — ${vlabel(dv)}`, { colSpan: 2 }), T('Percentage Correct')], [E(), E(), T(catLabel(dv, dvCodes[0], f)), T(catLabel(dv, dvCodes[1], f)), E()]], [
    [S(`Step 1  ${vlabel(dv)}`), S(catLabel(dv, dvCodes[0], f)), I(ct[0][0]), I(ct[0][1]), N(r.classification.pct0, 1)],
    [S(''), S(catLabel(dv, dvCodes[1], f)), I(ct[1][0]), I(ct[1][1]), N(r.classification.pct1, 1)],
    [S('Overall Percentage', { colSpan: 2 }), E(), E(), N(r.classification.overall, 1)],
  ], [`a. The cut value is ${fmtNum(s.cut, 3, f)}`], 'logit.class', { overall: r.classification.overall }));
  items.push(table('Variables in the Equation', [[E(), E(), T('B'), T('S.E.'), T('Wald'), T('df'), T('Sig.'), T('Exp(B)'), ...(s.ciExp ? [T(`${s.ciLevel}% C.I. for EXP(B) — Lower`), T('Upper')] : [])]],
    r.coefs.map((c, i) => [S(i === 0 ? 'Step 1ᵃ' : ''), S(c.name), N(c.B, 3), N(c.se, 3), N(c.wald, 3), I(c.df), P(c.p, f.alpha), N(c.expB, 3), ...(s.ciExp ? (c.name === 'Constant' ? [E(), E()] : [N(c.ciLow, 3), N(c.ciHigh, 3)]) : [])]),
    [`a. Variable(s) entered on step 1: ${s.covs.map((id) => getVar(ctx, id).name).join(', ')}.`], 'logit.vars',
    Object.fromEntries(r.coefs.flatMap((c) => [[`${c.name}.B`, c.B], [`${c.name}.p`, c.p], [`${c.name}.expB`, c.expB], [`${c.name}.ciLow`, c.ciLow], [`${c.name}.ciHigh`, c.ciHigh]]))));
  const preds = r.coefs.filter((c) => c.name !== 'Constant');
  const sig = preds.filter((c) => c.p < f.alpha);
  const orText = (c: (typeof preds)[number]) => c.expB >= 1 ? `odds ${vlabel(dv).toLowerCase()} ${fmtNum(c.expB, 2, f)} kali` : `odds ${fmtNum(100 * (1 - c.expB), 1, f)}% lebih rendah`;
  const interp: Interp[] = [{
    title: `Regresi logistik biner: ${vlabel(dv)}`,
    steps: [
      { label: 'Omnibus Test Sig.', value: fmtNum(r.p, 3, f), where: 'Omnibus Tests of Model Coefficients, baris Model', meaning: r.p < f.alpha ? 'Model dengan prediktor lebih baik daripada model tanpa prediktor.' : 'Model tidak lebih baik dari model kosong.' },
      { label: 'Nagelkerke R²', value: fmtNum(r.nagelkerke, 3, f), where: 'Model Summary', meaning: `Pseudo R²: prediktor menjelaskan sekitar ${fmtNum(100 * r.nagelkerke, 1, f)}% variasi (bukan R² linear).` },
      ...(r.hosmer && s.hosmer ? [{ label: 'Hosmer-Lemeshow Sig.', value: fmtNum(r.hosmer.p, 3, f), where: 'Hosmer and Lemeshow Test', meaning: r.hosmer.p > f.alpha ? 'p > α → model cocok (fit) dengan data.' : 'p ≤ α → kecocokan model kurang baik.' }] : []),
      ...preds.map((c) => ({ label: `Exp(B) ${c.name}`, value: `${fmtNum(c.expB, 3, f)}${s.ciExp ? ` (CI ${fmtNum(c.ciLow, 3, f)}–${fmtNum(c.ciHigh, 3, f)})` : ''}; Sig. ${fmtNum(c.p, 3, f)}`, where: `Variables in the Equation, baris ${c.name}`, meaning: `${c.expB >= 1 ? 'OR > 1 → meningkatkan odds' : 'OR < 1 → menurunkan odds (protektif)'}; ${s.ciExp ? (c.ciLow > 1 || c.ciHigh < 1 ? 'CI tidak mencakup 1 → bermakna' : 'CI mencakup 1 → tidak bermakna') : c.p < f.alpha ? 'bermakna' : 'tidak bermakna'}.` })),
      { label: 'Overall Percentage', value: `${fmtNum(r.classification.overall, 1, f)}%`, where: 'Classification Table', meaning: 'Persentase prediksi yang benar dengan cut value 0,5.' },
    ],
    decision: r.p < f.alpha ? 'H0 (semua koefisien = 0 / OR = 1) ditolak.' : 'H0 gagal ditolak.',
    conclusion: sig.length ? sig.map((c) => `${c.name}: ${orText(c)} dibanding kategori referensi`).join('; ') + '.' : 'Tidak ada prediktor yang berhubungan bermakna dengan outcome.',
    report: sig.length ? `“${sig.map((c) => `${c.name.replace(/\(\d+\)$/, '')} berhubungan secara signifikan dengan ${vlabel(dv).toLowerCase()} (OR = ${fmtNum(c.expB, 2, f)}${s.ciExp ? `; CI ${s.ciLevel}% ${fmtNum(c.ciLow, 2, f)}–${fmtNum(c.ciHigh, 2, f)}` : ''}; ${pText(c.p, f)})`).join('; ')}.”` : `“Tidak ditemukan hubungan bermakna antara prediktor dengan ${vlabel(dv).toLowerCase()}.”`,
    cautions: ['SPSS memodelkan peluang kategori berkode lebih tinggi (internal value 1). Pastikan 1 = kejadian yang diteliti.', 'Exp(B) adalah odds ratio, bukan risk ratio.', 'Definisikan kategori referensi lewat Categorical… (First/Last).', `Pedoman ≥ 10 kejadian per prediktor (kejadian di sini: ${y.filter((v) => v === 1).length}).`, ...(ctx.weighted ? ['Weight Cases aktif — matikan setelah selesai.'] : [])],
  }];
  return { items, interp };
}

// ------------------------------- Reliability -------------------------------
export function runReliability(s: RelSpec, ctx: Ctx): RunResult {
  const f = ctx.f;
  const lw = listwise(ctx, s.items);
  const vars = s.items.map((id) => getVar(ctx, id));
  if (vars.length < 2) return { items: [text('Warnings', 'Reliability Analysis membutuhkan minimal 2 item.', 'warning')], interp: [] };
  const r = reliability(lw.cols, vars.map((v) => v.name));
  const N0 = ctx.rows.length;
  const items: OutputItem[] = [
    text('Scale', s.scaleLabel || 'ALL VARIABLES', 'notes'),
    table('Case Processing Summary', [[E(), E(), T('N'), T('%')]], [[S('Cases'), S('Valid'), I(lw.n), N((100 * lw.n) / N0, 1)], [S(''), S('Excluded', { sup: 'a' }), I(lw.excluded), N((100 * lw.excluded) / N0, 1)], [S(''), S('Total'), I(N0), N(100, 1)]], ['a. Listwise deletion based on all variables in the procedure.']),
    table('Reliability Statistics', [[T("Cronbach's Alpha"), T("Cronbach's Alpha Based on Standardized Items"), T('N of Items')]], [[N(r.alpha, 3), N(r.stdAlpha, 3), I(r.k)]], [], 'rel.alpha', { alpha: r.alpha, stdAlpha: r.stdAlpha }),
  ];
  if (s.itemDesc) items.push(table('Item Statistics', [[E(), T('Mean'), T('Std. Deviation'), T('N')]], r.items.map((it) => [S(it.name), N(it.mean, 2), N(it.sd, 3), I(it.n)])));
  if (s.interItem) items.push(table('Inter-Item Correlation Matrix', [[E(), ...vars.map((v) => T(v.name))]], r.interItem.map((row, i) => [S(vars[i].name), ...row.map((x) => N(x, 3))])));
  if (s.ifDeleted) items.push(table('Item-Total Statistics', [[E(), T('Scale Mean if Item Deleted'), T('Scale Variance if Item Deleted'), T('Corrected Item-Total Correlation'), T("Cronbach's Alpha if Item Deleted")]], r.itemTotal.map((it) => [S(it.name), N(it.scaleMeanIfDeleted, 3), N(it.scaleVarIfDeleted, 3), N(it.correctedR, 3, { hl: it.correctedR < 0.3 }), N(it.alphaIfDeleted, 3, { hl: it.alphaIfDeleted > r.alpha })]), [], 'rel.itemtotal',
    Object.fromEntries(r.itemTotal.flatMap((it) => [[`${it.name}.r`, it.correctedR], [`${it.name}.alphaDel`, it.alphaIfDeleted]]))));
  if (s.scaleDesc) items.push(table('Scale Statistics', [[T('Mean'), T('Variance'), T('Std. Deviation'), T('N of Items')]], [[N(r.scale.mean, 2), N(r.scale.variance, 3), N(r.scale.sd, 3), I(r.k)]]));
  const cat = r.alpha >= 0.9 ? 'sangat tinggi' : r.alpha >= 0.8 ? 'baik' : r.alpha >= 0.7 ? 'dapat diterima' : r.alpha >= 0.6 ? 'perlu evaluasi' : 'rendah';
  const weak = r.itemTotal.filter((it) => it.correctedR < 0.3);
  const raise = r.itemTotal.filter((it) => it.alphaIfDeleted > r.alpha + 0.01);
  return {
    items,
    interp: [{
      title: "Reliabilitas (Cronbach's Alpha)",
      steps: [
        { label: "Cronbach's Alpha", value: `${fmtNum(r.alpha, 3, f)} (${r.k} item)`, where: 'Tabel Reliability Statistics', meaning: `Konsistensi internal ${cat} (≥ 0,90 sangat tinggi; 0,80–0,89 baik; 0,70–0,79 dapat diterima; 0,60–0,69 perlu evaluasi; < 0,60 rendah).` },
        ...(s.ifDeleted ? [
          { label: 'Corrected Item-Total Correlation', value: r.itemTotal.map((it) => `${it.name} ${fmtNum(it.correctedR, 2, f)}`).join('; '), where: 'Item-Total Statistics, kolom Corrected Item-Total Correlation', meaning: weak.length ? `${weak.map((w) => w.name).join(', ')} < 0,30 → kandidat direvisi (uji validitas).` : 'Semua item ≥ 0,30 → konsisten dengan skala.' },
          { label: "Alpha if Item Deleted", value: raise.length ? raise.map((it) => `${it.name} → ${fmtNum(it.alphaIfDeleted, 3, f)}`).join('; ') : 'tidak ada yang menaikkan alpha', where: "Kolom Cronbach's Alpha if Item Deleted", meaning: raise.length ? 'Membuang item ini menaikkan alpha → item menurunkan konsistensi.' : 'Tidak ada item yang jelas menurunkan konsistensi.' },
        ] : []),
      ],
      decision: r.alpha >= 0.7 ? 'Instrumen reliabel menurut pedoman umum (α ≥ 0,70).' : 'Instrumen belum reliabel menurut pedoman umum (α < 0,70).',
      conclusion: `Cronbach’s Alpha = ${fmtNum(r.alpha, 3, f)} menunjukkan konsistensi internal ${cat}.${weak.length ? ` Item ${weak.map((w) => w.name).join(', ')} perlu ditelaah isinya sebelum dibuang.` : ''}`,
      report: `“Uji reliabilitas menunjukkan nilai Cronbach’s Alpha sebesar ${fmtNum(r.alpha, 3, f)} untuk ${r.k} butir pernyataan${weak.length ? `; butir ${weak.map((w) => w.name).join(', ')} memiliki korelasi item-total terkoreksi rendah (r = ${weak.map((w) => fmtNum(w.correctedR, 2, f)).join(', ')}) sehingga perlu direvisi` : ''}.”`,
      cautions: ['Batas alpha adalah pedoman praktis, bukan aturan universal. Alpha > 0,95 dapat menandakan item redundan.', 'Pastikan item negatif sudah di-reverse sebelum analisis.', 'Jangan langsung menghapus item hanya karena angka — telaah isi (validitas isi).', `n = ${lw.n}${lw.n < 30 ? ' (< 30): pada uji coba instrumen sungguhan, pedoman ≥ 30 responden.' : '.'}`],
    }],
  };
}

// ------------------------------- Graphs & sample size -------------------------------
export function runGraph(s: GraphSpec, ctx: Ctx): RunResult {
  const f = ctx.f;
  const items: OutputItem[] = [];
  if (s.type === 'histogram' && s.x) {
    const v = getVar(ctx, s.x);
    const xs = ctx.rows.map((r) => numVal(v, r[v.id])).filter((x): x is number => x !== null);
    items.push(chart(`Histogram — ${vlabel(v)}`, { type: 'histogram', values: xs, xLabel: vlabel(v), normal: s.normal ? { mean: mean(xs), sd: sd(xs), n: xs.length } : undefined }));
  } else if ((s.type === 'bar' || s.type === 'pie') && s.x) {
    const v = getVar(ctx, s.x);
    const cats = categories(ctx, v.id);
    if (s.type === 'bar' && s.summary === 'mean' && s.y) {
      const yv = getVar(ctx, s.y);
      const g = groupBy(ctx, yv.id, v.id, cats);
      items.push(chart(`Mean ${vlabel(yv)} menurut ${vlabel(v)}`, { type: 'bar', bars: cats.map((c, i) => ({ label: catLabel(v, c, f), value: mean(g[i]) })), yLabel: `Mean ${vlabel(yv)}`, xLabel: vlabel(v) }));
    } else {
      const data = cats.map((c) => ({ label: catLabel(v, c, f), value: ctx.rows.filter((r) => String(r[v.id]) === String(c)).length }));
      items.push(chart(`${s.type === 'bar' ? 'Bar Chart' : 'Pie Chart'} — ${vlabel(v)}`, s.type === 'bar' ? { type: 'bar', bars: data, yLabel: 'Count', xLabel: vlabel(v) } : { type: 'pie', slices: data }));
    }
  } else if (s.type === 'boxplot' && s.y) {
    const yv = getVar(ctx, s.y);
    const gv = s.x ? getVar(ctx, s.x) : null;
    const cats = gv ? categories(ctx, gv.id) : [null];
    const groups = cats.map((c) => {
      const idx: number[] = [], vals: number[] = [];
      ctx.rows.forEach((r, i) => { const y = numVal(yv, r[yv.id]); if (y !== null && (!gv || String(r[gv.id]) === String(c))) { vals.push(y); idx.push(i); } });
      const [q1, med, q3] = tukeyHinges(vals);
      const h = q3 - q1;
      const inner = vals.filter((x) => x >= q1 - 1.5 * h && x <= q3 + 1.5 * h);
      return { label: gv ? catLabel(gv, c, f) : vlabel(yv), min: Math.min(...inner), q1, med, q3, max: Math.max(...inner), outliers: vals.map((x, i) => ({ v: x, c: idx[i] + 1, extreme: x < q1 - 3 * h || x > q3 + 3 * h })).filter((o) => o.v < q1 - 1.5 * h || o.v > q3 + 1.5 * h) };
    });
    items.push(chart(`Boxplot — ${vlabel(yv)}`, { type: 'boxplot', groups, yLabel: vlabel(yv), xLabel: gv ? vlabel(gv) : undefined }));
  } else if (s.type === 'scatter' && s.x && s.y) {
    const xv = getVar(ctx, s.x), yv = getVar(ctx, s.y);
    const lw = listwise(ctx, [s.x, s.y]);
    let fit;
    if (s.fitLine && lw.n > 2) { const r = linearRegression(lw.cols[1], [lw.cols[0]], ['x']); fit = { a: r.coefs[0].B, b: r.coefs[1].B, r2: r.R2 }; }
    const gv = s.group ? getVar(ctx, s.group) : null;
    const pts = lw.rowIdx.map((ri, i) => ({ x: lw.cols[0][i], y: lw.cols[1][i], g: gv ? catLabel(gv, ctx.rows[ri][gv.id], f) : undefined }));
    items.push(chart(`Scatter — ${vlabel(yv)} vs ${vlabel(xv)}`, { type: 'scatter', points: pts, xLabel: vlabel(xv), yLabel: vlabel(yv), fit }));
  } else if ((s.type === 'line' || s.type === 'clusteredBar') && s.x) {
    const xv = getVar(ctx, s.x);
    const gv = s.group ? getVar(ctx, s.group) : null;
    const yv = s.summary === 'mean' && s.y ? getVar(ctx, s.y) : null;
    const xc = categories(ctx, xv.id), gc = gv ? categories(ctx, gv.id) : [null];
    const pts: { label: string; value: number; group?: string }[] = [];
    for (const g of gc) for (const c of xc) {
      const rows = ctx.rows.filter((r) => String(r[xv.id]) === String(c) && (!gv || String(r[gv.id]) === String(g)));
      const value = yv ? mean(rows.map((r) => numVal(yv, r[yv.id])).filter((x): x is number => x !== null)) : rows.length;
      pts.push({ label: catLabel(xv, c, f), value: Number.isFinite(value) ? value : 0, group: gv ? catLabel(gv, g, f) : undefined });
    }
    const yl = yv ? `Mean ${vlabel(yv)}` : 'Count';
    if (s.type === 'line') items.push(chart(`Line Chart — ${yl} by ${vlabel(xv)}`, { type: 'line', points: pts, xLabel: vlabel(xv), yLabel: yl }));
    else if (!gv) items.push(text('Warnings', 'Clustered bar memerlukan variabel Define Clusters by.', 'warning'));
    else items.push(chart(`Clustered Bar — ${yl} by ${vlabel(xv)} and ${vlabel(gv)}`, { type: 'bar', bars: pts.map((p) => ({ label: p.label, value: p.value, group: p.group })), xLabel: vlabel(xv), yLabel: yl }));
  } else if (s.type === 'errorbar' && s.x && s.y) {
    const xv = getVar(ctx, s.x), yv = getVar(ctx, s.y);
    const gv = s.group ? getVar(ctx, s.group) : null;
    const its: { label: string; mean: number; lo: number; hi: number; group?: string }[] = [];
    const tb: VCell[][] = [];
    for (const g of gv ? categories(ctx, gv.id) : [null]) for (const c of categories(ctx, xv.id)) {
      const ys = ctx.rows.filter((r) => String(r[xv.id]) === String(c) && (!gv || String(r[gv.id]) === String(g))).map((r) => numVal(yv, r[yv.id])).filter((x): x is number => x !== null);
      if (ys.length < 2) continue;
      const d = describe(ys);
      its.push({ label: catLabel(xv, c, f), mean: d.mean, lo: d.ciLow, hi: d.ciHigh, group: gv ? catLabel(gv, g, f) : undefined });
      tb.push([S(catLabel(xv, c, f) + (gv ? ` / ${catLabel(gv, g, f)}` : '')), I(ys.length), N(d.mean, 3), N(d.ciLow, 3), N(d.ciHigh, 3)]);
    }
    items.push(chart(`Error Bar — 95% CI ${vlabel(yv)} by ${vlabel(xv)}`, { type: 'errorbar', items: its, xLabel: vlabel(xv), yLabel: `95% CI ${vlabel(yv)}` }));
    items.push(table('Error Bar Values (Mean dan 95% CI)', [[E(), T('N'), T('Mean'), T('Lower'), T('Upper')]], tb));
  } else items.push(text('Warnings', 'Lengkapi variabel grafik terlebih dahulu.', 'warning'));
  return { items, interp: [{ title: 'Membaca grafik', steps: [{ label: 'Bentuk', value: s.type, where: 'Grafik', meaning: s.type === 'histogram' ? 'Bentuk lonceng simetris → mendekati normal; ekor panjang → miring.' : s.type === 'boxplot' ? 'Kotak = Q1–Q3, garis tengah = median, ○ = outlier (>1,5 IQR), * = ekstrem (>3 IQR).' : s.type === 'scatter' ? 'Pola titik naik/turun menunjukkan arah hubungan; pola melengkung → pertimbangkan Spearman.' : s.type === 'errorbar' ? 'Titik = mean, garis = 95% CI. CI yang tidak tumpang tindih mengisyaratkan perbedaan bermakna (tumpang tindih sedikit belum tentu tidak bermakna).' : s.type === 'line' ? 'Garis menunjukkan tren antar kategori/waktu; garis yang tidak sejajar antar kelompok mengisyaratkan interaksi.' : 'Bandingkan tinggi batang/irisan antar kategori.' }], conclusion: 'Grafik membantu menilai bentuk data sebelum memilih uji statistik.', cautions: [] }] };
}

export function runSampleSize(s: SampleSizeSpec): RunResult {
  const f = { decimal: ',' as const, leadingZero: true, pStyle: 'lt' as const, alpha: 0.05 };
  const p = s.params;
  let res: { raw: number; n: number; total?: number };
  let formula = '', label = '';
  switch (s.method) {
    case 'slovin': res = SS.slovin(p.N, p.e); formula = 'n = N / (1 + N·e²)'; label = `N = ${p.N}; e = ${fmtNum(p.e, 3, f)}`; break;
    case 'proportion': res = SS.proportionEstimate(p.P, p.d, p.Z); formula = 'n = Z²·P(1−P) / d²'; label = `P = ${fmtNum(p.P, 2, f)}; d = ${fmtNum(p.d, 3, f)}; Z = ${fmtNum(p.Z, 2, f)}`; break;
    case 'mean': res = SS.meanEstimate(p.sigma, p.d, p.Z); formula = 'n = (Z·σ / d)²'; label = `σ = ${fmtNum(p.sigma, 2, f)}; d = ${fmtNum(p.d, 2, f)}; Z = ${fmtNum(p.Z, 2, f)}`; break;
    case 'twoMeans': res = SS.twoMeans(p.sigma, p.delta, p.Za, p.Zb); formula = 'n per kelompok = 2σ²(Zα/2 + Zβ)² / Δ²'; label = `σ = ${fmtNum(p.sigma, 2, f)}; Δ = ${fmtNum(p.delta, 2, f)}; Zα/2 = ${fmtNum(p.Za, 2, f)}; Zβ = ${fmtNum(p.Zb, 2, f)}`; break;
    default: res = SS.twoProportions(p.P1, p.P2, p.Za, p.Zb); formula = 'n per kelompok = [Zα/2√(2PQ) + Zβ√(P1Q1+P2Q2)]² / (P1−P2)²'; label = `P1 = ${fmtNum(p.P1, 2, f)}; P2 = ${fmtNum(p.P2, 2, f)}; Zα/2 = ${fmtNum(p.Za, 2, f)}; Zβ = ${fmtNum(p.Zb, 2, f)}`;
  }
  const perGroup = s.method === 'twoMeans' || s.method === 'twoProps';
  const dr = s.dropout > 0 ? SS.dropout(res.n, s.dropout) : null;
  const body: VCell[][] = [[S('Rumus'), T(formula)], [S('Parameter'), T(label)], [S('Hasil hitung'), N(res.raw, 2)], [S(perGroup ? 'Dibulatkan ke atas (per kelompok)' : 'Dibulatkan ke atas'), I(res.n)]];
  if (perGroup) body.push([S('Total dua kelompok'), I(res.n * 2)]);
  if (dr) body.push([S(`Koreksi drop-out ${fmtNum(100 * s.dropout, 0, f)}% : n/(1−f)`), I(dr.n)], ...(perGroup ? [[S('Total setelah drop-out'), I(dr.n * 2)]] : []));
  const final = dr ? dr.n : res.n;
  return {
    items: [table('Sample Size Estimation', [[E(), T('Nilai')]], body, ['Hasil selalu dibulatkan ke atas. Nilai Z umum: α 0,05 dua sisi = 1,96; power 80% → Zβ = 0,84; power 90% → Zβ = 1,28.'], 'samplesize', { n: res.n, final })],
    interp: [{ title: 'Besar sampel', steps: [{ label: 'Hasil', value: `${final}${perGroup ? ' per kelompok' : ''}`, where: 'Tabel Sample Size Estimation', meaning: 'Jumlah subjek minimal yang dibutuhkan.' }], conclusion: `Dibutuhkan minimal ${final} subjek${perGroup ? ` per kelompok (total ${final * 2})` : ''}.`, cautions: s.method === 'slovin' ? ['Slovin tidak memperhitungkan variabilitas, power, effect size, maupun desain — tidak cocok untuk penelitian analitik.'] : ['Parameter (σ, P, Δ) harus berasal dari literatur/studi pendahuluan dan bermakna klinis.', 'Bila ada beberapa pertanyaan penelitian, hitung masing-masing lalu pilih yang terbesar.'] }],
  };
}
