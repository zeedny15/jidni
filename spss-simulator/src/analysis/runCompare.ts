import { Ctx, catLabel, categories, getVar, groupBy, listwise, numVal, vlabel, measureWarning } from './context';
import { MeansSpec, OnewaySpec, T1Spec, TIndSpec, TPairSpec } from './specs';
import { E, I, Interp, N, OutputItem, P, S, T, chart, fmtNum, pText, table, text } from './output';
import { independentT, oneSampleT, oneWayAnova, pairedT, groupStat } from '../engine/compare';
import { shapiroWilk } from '../engine/normality';
import { RunResult } from './runDescriptive';
import { isMissing } from '../data/types';

const dm = (d: number) => Math.max(2, d + 1);
/** CI untuk selisih absolut (arah mengikuti tanda Mean Difference). */
function absCI(lo: number, hi: number, diff: number, f: Ctx['f']) {
  const [a, b] = diff >= 0 ? [lo, hi] : [-hi, -lo];
  return `${fmtNum(a, 2, f)}–${fmtNum(b, 2, f)}`;
}

export function runMeans(s: MeansSpec, ctx: Ctx): RunResult {
  const items: OutputItem[] = [];
  const g = getVar(ctx, s.indep[0]);
  const codes = categories(ctx, g.id);
  for (const id of s.deps) {
    const v = getVar(ctx, id);
    const groups = groupBy(ctx, id, g.id, codes);
    const body = groups.map((xs, i) => { const st = groupStat(xs); return [S(catLabel(g, codes[i], ctx.f)), N(st.mean, dm(v.decimals)), I(st.n), N(st.sd, 3)]; });
    const all = groups.flat(); const st = groupStat(all);
    body.push([S('Total'), N(st.mean, dm(v.decimals)), I(st.n), N(st.sd, 3)]);
    items.push(table(`Report — ${vlabel(v)}`, [[T(vlabel(g)), T('Mean'), T('N'), T('Std. Deviation')]], body));
    if (s.anova && groups.filter((x) => x.length).length >= 2) {
      const a = oneWayAnova(groups.filter((x) => x.length));
      items.push(table('ANOVA Table', [[E(), E(), T('Sum of Squares'), T('df'), T('Mean Square'), T('F'), T('Sig.')]], [
        [S(`${vlabel(v)} * ${vlabel(g)}`), S('Between Groups'), N(a.anova.ssb, 3), I(a.anova.dfB), N(a.anova.msb, 3), N(a.anova.F, 3), P(a.anova.p, ctx.f.alpha)],
        [S(''), S('Within Groups'), N(a.anova.ssw, 3), I(a.anova.dfW), N(a.anova.msw, 3), E(), E()],
        [S(''), S('Total'), N(a.anova.sst, 3), I(a.anova.dfT), E(), E(), E()],
      ]));
    }
  }
  return { items, interp: [{ title: 'Membaca tabel Means', steps: [{ label: 'Mean per kelompok', value: 'Kolom Mean', where: 'Tabel Report', meaning: 'Rata-rata variabel dependen pada tiap kategori variabel independen.' }], conclusion: 'Means hanya deskriptif. Untuk menguji perbedaan, gunakan Independent-Samples T Test (2 kelompok) atau One-Way ANOVA (≥ 3 kelompok).', cautions: ['Perbedaan rata-rata yang terlihat belum tentu bermakna secara statistik.'] }] };
}

export function runT1(s: T1Spec, ctx: Ctx): RunResult {
  const f = ctx.f;
  const rows = s.vars.map((id) => { const v = getVar(ctx, id); const xs = ctx.rows.map((r) => numVal(v, r[v.id])).filter((x): x is number => x !== null); return { v, r: oneSampleT(xs, s.testValue, s.ci / 100) }; });
  const items: OutputItem[] = [
    table('One-Sample Statistics', [[E(), T('N'), T('Mean'), T('Std. Deviation'), T('Std. Error Mean')]], rows.map(({ v, r }) => [S(vlabel(v)), I(r.stat.n), N(r.stat.mean, dm(v.decimals)), N(r.stat.sd, 3), N(r.stat.se, 3)])),
    table('One-Sample Test', [[E(), T(`Test Value = ${fmtNum(s.testValue, 2, f)}`, { colSpan: 6 })], [E(), T('t'), T('df'), T('Sig. (2-tailed)'), T('Mean Difference'), T(`${s.ci}% CI Lower`), T(`${s.ci}% CI Upper`)]],
      rows.map(({ v, r }) => [S(vlabel(v)), N(r.t, 3), I(r.df), P(r.p, f.alpha), N(r.meanDiff, 3), N(r.ciLow, 3), N(r.ciHigh, 3)]), [], 'ttest.one'),
  ];
  const interp: Interp[] = rows.map(({ v, r }) => ({
    title: `One-Sample T Test ${vlabel(v)}`,
    steps: [
      { label: 'Mean vs Test Value', value: `${fmtNum(r.stat.mean, 2, f)} vs ${fmtNum(s.testValue, 2, f)}`, where: 'One-Sample Statistics', meaning: 'Rata-rata sampel dibandingkan nilai acuan.' },
      { label: 'Sig. (2-tailed)', value: fmtNum(r.p, 3, f), where: 'One-Sample Test', meaning: r.p < f.alpha ? 'p < α → rata-rata berbeda bermakna dari nilai acuan.' : 'p ≥ α → belum cukup bukti berbeda.' },
    ],
    decision: r.p < f.alpha ? 'H0 ditolak.' : 'H0 gagal ditolak.',
    conclusion: `Rata-rata ${vlabel(v)} ${r.p < f.alpha ? 'berbeda bermakna' : 'tidak berbeda bermakna'} dari ${fmtNum(s.testValue, 2, f)} (t = ${fmtNum(r.t, 2, f)}; df = ${r.df}; ${pText(r.p, f)}).`,
    cautions: ['Asumsi: data kira-kira normal.'],
  }));
  return { items, interp };
}

export function runTInd(s: TIndSpec, ctx: Ctx): RunResult {
  const f = ctx.f;
  const g = getVar(ctx, s.group);
  const items: OutputItem[] = [];
  const interp: Interp[] = [];
  const codes = [s.g1, s.g2];
  const res = s.vars.map((id) => {
    const v = getVar(ctx, id);
    const [a, b] = groupBy(ctx, id, g.id, codes);
    return { v, a, b };
  });
  const bad = res.find((x) => x.a.length < 2 || x.b.length < 2);
  if (bad) {
    const present = categories(ctx, g.id).map((c) => String(c)).join(', ');
    return { items: [text('Warnings', `Tidak dapat menghitung t-test untuk ${bad.v.name}: salah satu kelompok memiliki kurang dari 2 kasus valid. Periksa Define Groups — kode yang diisi: ${s.g1} dan ${s.g2}; kode yang ada pada variabel ${g.name}: ${present || '(kosong)'}.`, 'warning')], interp: [] };
  }
  const gl = (c: number | string) => catLabel(g, c, f);
  const gs: ReturnType<typeof E>[][] = [];
  const it: ReturnType<typeof E>[][] = [];
  const computed = res.map(({ v, a, b }) => ({ v, r: independentT(a, b, s.ci / 100), a, b }));
  computed.forEach(({ v, r }) => {
    gs.push([S(vlabel(v)), S(gl(s.g1)), I(r.groups[0].n), N(r.groups[0].mean, dm(v.decimals)), N(r.groups[0].sd, 3), N(r.groups[0].se, 3)]);
    gs.push([S(''), S(gl(s.g2)), I(r.groups[1].n), N(r.groups[1].mean, dm(v.decimals)), N(r.groups[1].sd, 3), N(r.groups[1].se, 3)]);
    it.push([S(vlabel(v)), S('Equal variances assumed'), N(r.levene.F, 3), P(r.levene.p, f.alpha, { hl: false }), N(r.equal.t, 3), I(r.equal.df), P(r.equal.p, f.alpha), N(r.equal.meanDiff, 3), N(r.equal.seDiff, 3), N(r.equal.ciLow, 3), N(r.equal.ciHigh, 3)]);
    it.push([S(''), S('Equal variances not assumed'), E(), E(), N(r.unequal.t, 3), N(r.unequal.df, 3), P(r.unequal.p, f.alpha), N(r.unequal.meanDiff, 3), N(r.unequal.seDiff, 3), N(r.unequal.ciLow, 3), N(r.unequal.ciHigh, 3)]);
  });
  items.push(table('Group Statistics', [[E(), T(g.label || g.name), T('N'), T('Mean'), T('Std. Deviation'), T('Std. Error Mean')]], gs, [], 'ttest.groupstats'));
  const first = computed[0];
  items.push(table('Independent Samples Test',
    [[E(), E(), T("Levene's Test for Equality of Variances", { colSpan: 2 }), T('t-test for Equality of Means', { colSpan: 7 })],
     [E(), E(), T('F'), T('Sig.'), T('t'), T('df'), T('Sig. (2-tailed)'), T('Mean Difference'), T('Std. Error Difference'), T(`${s.ci}% CI of the Difference — Lower`), T('Upper')]],
    it, ['Catatan: SPSS versi baru menampilkan One-Sided p dan Two-Sided p; Two-Sided p = Sig. (2-tailed).'], 'ttest.independent',
    { leveneF: first.r.levene.F, leveneP: first.r.levene.p, t: first.r.equal.t, df: first.r.equal.df, p: first.r.equal.p, pWelch: first.r.unequal.p, meanDiff: first.r.equal.meanDiff, ciLow: first.r.equal.ciLow, ciHigh: first.r.equal.ciHigh }));
  for (const { v, r, a, b } of computed) {
    const eq = r.levene.p > f.alpha;
    const row = eq ? r.equal : r.unequal;
    const sig = row.p < f.alpha;
    const swA = a.length >= 3 ? shapiroWilk(a).p : NaN, swB = b.length >= 3 ? shapiroWilk(b).p : NaN;
    const hi = r.groups[0].mean > r.groups[1].mean ? [gl(s.g1), gl(s.g2)] : [gl(s.g2), gl(s.g1)];
    interp.push({
      title: `Independent-Samples T Test: ${vlabel(v)} menurut ${vlabel(g)}`,
      steps: [
        { label: 'Group Statistics', value: `${gl(s.g1)}: ${fmtNum(r.groups[0].mean, 2, f)} ± ${fmtNum(r.groups[0].sd, 2, f)} (n = ${r.groups[0].n}); ${gl(s.g2)}: ${fmtNum(r.groups[1].mean, 2, f)} ± ${fmtNum(r.groups[1].sd, 2, f)} (n = ${r.groups[1].n})`, where: 'Tabel Group Statistics', meaning: 'Rata-rata dan SD tiap kelompok.' },
        { label: "Levene's Test Sig.", value: fmtNum(r.levene.p, 3, f), where: "Independent Samples Test, kolom Sig. di bawah Levene's Test", meaning: eq ? `> ${fmtNum(f.alpha, 2, f)} → varians homogen → baca baris "Equal variances assumed".` : `≤ ${fmtNum(f.alpha, 2, f)} → varians tidak homogen → baca baris "Equal variances not assumed".` },
        { label: 'Sig. (2-tailed)', value: fmtNum(row.p, 3, f), where: `Baris "${eq ? 'Equal variances assumed' : 'Equal variances not assumed'}", kolom Sig. (2-tailed)`, meaning: sig ? `< ${fmtNum(f.alpha, 2, f)} → perbedaan rata-rata bermakna.` : `≥ ${fmtNum(f.alpha, 2, f)} → belum cukup bukti adanya perbedaan.` },
        { label: 'Mean Difference & CI', value: `${fmtNum(row.meanDiff, 2, f)} (CI ${s.ci}% ${fmtNum(row.ciLow, 2, f)} s.d. ${fmtNum(row.ciHigh, 2, f)})`, where: 'Kolom Mean Difference dan Confidence Interval', meaning: row.ciLow > 0 || row.ciHigh < 0 ? 'CI tidak mencakup 0 → konsisten dengan hasil bermakna.' : 'CI mencakup 0 → konsisten dengan hasil tidak bermakna.' },
      ],
      decision: sig ? 'H0 ditolak: rata-rata kedua kelompok berbeda.' : 'H0 gagal ditolak: belum cukup bukti adanya perbedaan rata-rata.',
      conclusion: sig ? `Rata-rata ${vlabel(v)} kelompok ${hi[0]} lebih tinggi bermakna dibandingkan ${hi[1]}.` : `Tidak terdapat perbedaan rata-rata ${vlabel(v)} yang bermakna antara ${gl(s.g1)} dan ${gl(s.g2)}.`,
      report: `“Rata-rata ${vlabel(v)} ${gl(s.g1)} (${fmtNum(r.groups[0].mean, 2, f)} ± ${fmtNum(r.groups[0].sd, 2, f)}) ${sig ? (r.groups[0].mean > r.groups[1].mean ? 'lebih tinggi dibandingkan' : 'lebih rendah dibandingkan') : 'tidak berbeda bermakna dengan'} ${gl(s.g2)} (${fmtNum(r.groups[1].mean, 2, f)} ± ${fmtNum(r.groups[1].sd, 2, f)}), dengan selisih rerata ${fmtNum(Math.abs(row.meanDiff), 2, f)} (CI ${s.ci}% ${absCI(row.ciLow, row.ciHigh, row.meanDiff, f)}; uji independent t-test, ${pText(row.p, f)}).”`,
      cautions: [
        `Asumsi normalitas per kelompok (Shapiro-Wilk): ${gl(s.g1)} p = ${fmtNum(swA, 3, f)}, ${gl(s.g2)} p = ${fmtNum(swB, 3, f)}.${(swA <= f.alpha || swB <= f.alpha) ? ' Ada kelompok tidak normal → pertimbangkan Mann-Whitney U.' : ''}`,
        'Jangan memakai independent t-test untuk data berpasangan (sebelum–sesudah).',
        'Laporkan selisih rerata dan CI, bukan hanya p. Pertimbangkan juga makna klinis.',
      ],
    });
  }
  const w = measureWarning(g, 'categorical');
  if (w) items.unshift(text('Warnings', w, 'warning'));
  return { items, interp };
}

export function runTPaired(s: TPairSpec, ctx: Ctx): RunResult {
  const f = ctx.f;
  const items: OutputItem[] = [];
  const interp: Interp[] = [];
  const st: ReturnType<typeof E>[][] = [], co: ReturnType<typeof E>[][] = [], te: ReturnType<typeof E>[][] = [];
  const computed = s.pairs.map(([a, b], i) => {
    const va = getVar(ctx, a), vb = getVar(ctx, b);
    const lw = listwise(ctx, [a, b]);
    const r = pairedT(lw.cols[0], lw.cols[1], s.ci / 100);
    st.push([S(`Pair ${i + 1}`), S(vlabel(va)), N(r.stats[0].mean, dm(va.decimals)), I(r.n), N(r.stats[0].sd, 3), N(r.stats[0].se, 3)]);
    st.push([S(''), S(vlabel(vb)), N(r.stats[1].mean, dm(vb.decimals)), I(r.n), N(r.stats[1].sd, 3), N(r.stats[1].se, 3)]);
    co.push([S(`Pair ${i + 1}`), S(`${vlabel(va)} & ${vlabel(vb)}`), I(r.n), N(r.r, 3), P(r.rP, f.alpha, { hl: false })]);
    te.push([S(`Pair ${i + 1}`), S(`${va.name} - ${vb.name}`), N(r.meanDiff, 3), N(r.sdDiff, 3), N(r.seDiff, 3), N(r.ciLow, 3), N(r.ciHigh, 3), N(r.t, 3), I(r.df), P(r.p, f.alpha)]);
    const diffs = lw.cols[1].map((y, k) => y - lw.cols[0][k]);
    return { va, vb, r, sw: diffs.length >= 3 ? shapiroWilk(diffs).p : NaN };
  });
  items.push(table('Paired Samples Statistics', [[E(), E(), T('Mean'), T('N'), T('Std. Deviation'), T('Std. Error Mean')]], st));
  items.push(table('Paired Samples Correlations', [[E(), E(), T('N'), T('Correlation'), T('Sig.')]], co));
  const c0 = computed[0];
  items.push(table('Paired Samples Test', [[E(), E(), T('Paired Differences', { colSpan: 5 }), T('t'), T('df'), T('Sig. (2-tailed)')], [E(), E(), T('Mean'), T('Std. Deviation'), T('Std. Error Mean'), T(`${s.ci}% CI Lower`), T('Upper'), E(), E(), E()]], te, [], 'ttest.paired',
    { meanDiff: c0.r.meanDiff, t: c0.r.t, df: c0.r.df, p: c0.r.p, ciLow: c0.r.ciLow, ciHigh: c0.r.ciHigh }));
  for (const { va, vb, r, sw } of computed) {
    const sig = r.p < f.alpha;
    const up = r.stats[1].mean > r.stats[0].mean;
    interp.push({
      title: `Paired-Samples T Test: ${va.name} vs ${vb.name}`,
      steps: [
        { label: 'Mean kedua pengukuran', value: `${fmtNum(r.stats[0].mean, 2, f)} → ${fmtNum(r.stats[1].mean, 2, f)}`, where: 'Paired Samples Statistics', meaning: up ? 'Nilai pengukuran kedua lebih tinggi.' : 'Nilai pengukuran kedua lebih rendah.' },
        { label: 'Mean (Paired Differences)', value: fmtNum(r.meanDiff, 3, f), where: 'Paired Samples Test, kolom Mean', meaning: `SPSS menghitung ${va.name} − ${vb.name}; tanda ${r.meanDiff < 0 ? 'negatif' : 'positif'} hanya mengikuti urutan pengurangan.` },
        { label: 'Sig. (2-tailed)', value: fmtNum(r.p, 3, f), where: 'Kolom Sig. (2-tailed)', meaning: sig ? `${pText(r.p, f)} < α → perubahan bermakna.` : 'p ≥ α → belum cukup bukti adanya perubahan.' },
        { label: 'CI selisih', value: `${fmtNum(r.ciLow, 2, f)} s.d. ${fmtNum(r.ciHigh, 2, f)}`, where: 'Kolom 95% CI Lower–Upper', meaning: r.ciLow > 0 || r.ciHigh < 0 ? 'Tidak mencakup 0.' : 'Mencakup 0.' },
      ],
      decision: sig ? 'H0 ditolak.' : 'H0 gagal ditolak.',
      conclusion: sig ? `Rata-rata ${vlabel(vb)} ${up ? 'meningkat' : 'menurun'} bermakna dibandingkan ${vlabel(va)} (selisih ${fmtNum(Math.abs(r.meanDiff), 2, f)}).` : `Tidak terdapat perubahan rata-rata yang bermakna antara ${va.name} dan ${vb.name}.`,
      report: `“Rata-rata ${va.name} ${fmtNum(r.stats[0].mean, 2, f)} ± ${fmtNum(r.stats[0].sd, 2, f)} ${sig ? (up ? 'meningkat menjadi' : 'menurun menjadi') : 'dan'} ${fmtNum(r.stats[1].mean, 2, f)} ± ${fmtNum(r.stats[1].sd, 2, f)} (selisih ${fmtNum(Math.abs(r.meanDiff), 2, f)}; CI ${s.ci}% ${absCI(r.ciLow, r.ciHigh, r.meanDiff, f)}; uji paired t-test, ${pText(r.p, f)}).”`,
      cautions: [`Normalitas diperiksa pada SELISIH (Shapiro-Wilk selisih p = ${fmtNum(sw, 3, f)}).${sw <= f.alpha ? ' Selisih tidak normal → pertimbangkan Wilcoxon.' : ''}`, 'Tanpa kelompok kontrol, perubahan tidak dapat disimpulkan sebagai akibat intervensi.'],
    });
  }
  return { items, interp };
}

const PH_NAME: Record<string, string> = { tukey: 'Tukey HSD', bonferroni: 'Bonferroni', lsd: 'LSD', scheffe: 'Scheffe', gameshowell: 'Games-Howell' };

export function runOneway(s: OnewaySpec, ctx: Ctx): RunResult {
  const f = ctx.f;
  const g = getVar(ctx, s.factor);
  const codes = categories(ctx, g.id);
  const items: OutputItem[] = [];
  const interp: Interp[] = [];
  if (codes.length < 2) return { items: [text('Warnings', `Variabel Factor "${g.name}" memiliki kurang dari 2 kategori valid.`, 'warning')], interp };
  const gl = (i: number) => catLabel(g, codes[i], f);
  for (const id of s.deps) {
    const v = getVar(ctx, id);
    const groups = groupBy(ctx, id, g.id, codes);
    const keep = groups.map((x, i) => ({ x, i })).filter((o) => o.x.length > 0);
    const r = oneWayAnova(keep.map((o) => o.x), s.posthoc, s.alpha, 0.95);
    const lab = (k: number) => gl(keep[k].i);
    if (s.descriptive) {
      const body = r.descriptives.map((d, k) => [S(lab(k)), I(d.n), N(d.mean, dm(v.decimals)), N(d.sd, 3), N(d.se, 3), N(d.ciLow, dm(v.decimals)), N(d.ciHigh, dm(v.decimals)), N(d.min, v.decimals), N(d.max, v.decimals)]);
      const t = r.total;
      body.push([S('Total'), I(t.n), N(t.mean, dm(v.decimals)), N(t.sd, 3), N(t.se, 3), N(t.ciLow, dm(v.decimals)), N(t.ciHigh, dm(v.decimals)), N(t.min, v.decimals), N(t.max, v.decimals)]);
      items.push(table(`Descriptives — ${vlabel(v)}`, [[E(), T('N'), T('Mean'), T('Std. Deviation'), T('Std. Error'), T('95% CI Lower'), T('95% CI Upper'), T('Minimum'), T('Maximum')]], body));
    }
    if (s.homogeneity) items.push(table(`Test of Homogeneity of Variances — ${vlabel(v)}`, [[E(), T('Levene Statistic'), T('df1'), T('df2'), T('Sig.')]], [[S('Based on Mean'), N(r.levene.F, 3), I(r.levene.df1), I(r.levene.df2), P(r.levene.p, f.alpha, { hl: false })]], [], 'anova.levene', { leveneP: r.levene.p }));
    const a = r.anova;
    items.push(table(`ANOVA — ${vlabel(v)}`, [[E(), T('Sum of Squares'), T('df'), T('Mean Square'), T('F'), T('Sig.')]], [
      [S('Between Groups'), N(a.ssb, 3), I(a.dfB), N(a.msb, 3), N(a.F, 3), P(a.p, f.alpha)],
      [S('Within Groups'), N(a.ssw, 3), I(a.dfW), N(a.msw, 3), E(), E()],
      [S('Total'), N(a.sst, 3), I(a.dfT), E(), E(), E()],
    ], [], 'anova.table', { F: a.F, p: a.p, dfB: a.dfB, dfW: a.dfW }));
    if (s.welch) items.push(table(`Robust Tests of Equality of Means — ${vlabel(v)}`, [[E(), T('Statistic'), T('df1'), T('df2'), T('Sig.')]], [[S('Welch'), N(r.welch.F, 3), I(r.welch.df1), N(r.welch.df2, 3), P(r.welch.p, f.alpha)]], ['a. Asymptotically F distributed.']));
    const sigPairs: string[] = [];
    for (const m of s.posthoc) {
      const rows = r.postHoc[m]!;
      const body = rows.map((x, idx) => {
        const first = idx === 0 || rows[idx - 1].i !== x.i;
        const sig = x.p < s.alpha;
        if (sig && x.i < x.j) sigPairs.push(`${lab(x.i)}–${lab(x.j)} (p = ${fmtNum(x.p, 3, f)})`);
        return [S(first ? lab(x.i) : ''), S(lab(x.j)), N(x.diff, 3, { sup: sig ? '*' : undefined }), N(x.se, 3), P(x.p, s.alpha), N(x.ciLow, 3), N(x.ciHigh, 3)];
      });
      items.push(table(`Multiple Comparisons — ${PH_NAME[m]} (${vlabel(v)})`, [[T('(I) ' + g.name), T('(J) ' + g.name), T('Mean Difference (I-J)'), T('Std. Error'), T('Sig.'), T('95% CI Lower'), T('95% CI Upper')]], body, [`*. The mean difference is significant at the ${fmtNum(s.alpha, 2, f)} level.`], `posthoc.${m}`,
        Object.fromEntries(rows.map((x) => [`${keep[x.i].i}-${keep[x.j].i}`, x.p]))));
    }
    if (s.meansPlot) items.push(chart(`Means Plot — ${vlabel(v)}`, { type: 'line', points: r.descriptives.map((d, k) => ({ label: lab(k), value: d.mean })), yLabel: `Mean of ${vlabel(v)}`, xLabel: vlabel(g) }));
    const homo = r.levene.p > f.alpha;
    const sig = a.p < f.alpha;
    interp.push({
      title: `One-Way ANOVA: ${vlabel(v)} menurut ${vlabel(g)}`,
      steps: [
        { label: 'Levene Statistic Sig.', value: fmtNum(r.levene.p, 3, f), where: 'Test of Homogeneity of Variances', meaning: homo ? 'Varians homogen → Tukey/Bonferroni layak.' : 'Varians tidak homogen → gunakan Welch dan Games-Howell.' },
        { label: 'F dan Sig.', value: `F = ${fmtNum(a.F, 3, f)}; Sig. = ${fmtNum(a.p, 3, f)}`, where: 'Tabel ANOVA, baris Between Groups', meaning: sig ? 'Minimal ada dua kelompok yang rata-ratanya berbeda.' : 'Belum cukup bukti adanya perbedaan rata-rata.' },
        ...(s.posthoc.length ? [{ label: 'Post Hoc', value: sigPairs.length ? sigPairs.join('; ') : 'Tidak ada pasangan bermakna', where: 'Tabel Multiple Comparisons (tanda *)', meaning: 'Menunjukkan pasangan kelompok yang berbeda.' }] : []),
      ],
      decision: sig ? 'H0 ditolak.' : 'H0 gagal ditolak.',
      conclusion: sig ? `Terdapat perbedaan rata-rata ${vlabel(v)} yang bermakna di antara kelompok ${vlabel(g)}${sigPairs.length ? `; perbedaan bermakna pada ${sigPairs.join(', ')}` : s.posthoc.length ? '' : '. Lanjutkan dengan Post Hoc untuk mencari pasangan yang berbeda'}.` : `Tidak terdapat perbedaan rata-rata ${vlabel(v)} yang bermakna antar kelompok; Post Hoc tidak diperlukan.`,
      report: `“${sig ? 'Terdapat' : 'Tidak terdapat'} perbedaan rata-rata ${vlabel(v)} yang bermakna di antara kelompok ${vlabel(g)} (F = ${fmtNum(a.F, 2, f)}; ${pText(a.p, f)}).${sig && sigPairs.length && s.posthoc[0] ? ` Analisis post hoc ${PH_NAME[s.posthoc[0]]} menunjukkan perbedaan bermakna antara ${sigPairs.join(', ')}.` : ''}”`,
      cautions: [!homo && s.posthoc.includes('tukey') ? 'Varians tidak homogen: hasil Tukey kurang tepat, gunakan Games-Howell.' : 'Pilih Tukey bila varians homogen, Games-Howell bila tidak.', 'Jangan mengganti ANOVA dengan beberapa t-test tanpa koreksi.', 'Asumsi normalitas tiap kelompok; bila tidak normal gunakan Kruskal-Wallis.'],
    });
  }
  return { items, interp };
}

export { isMissing };
