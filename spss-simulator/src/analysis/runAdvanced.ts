// Runner prosedur lanjutan ala SPSS: GLM Univariate & Repeated Measures, Kaplan-Meier, Cox, ROC,
// Factor Analysis, K-Means, Curve Estimation, uji nonparametrik tambahan, serta Reports.
import { Ctx, catLabel, categories, getVar, listwise, numVal, vlabel } from './context';
import { CaseSumSpec, CodebookSpec, CoxSpec, CrossSpec, CurveSpec, LinRegSpec, LogitSpec, FactorSpec, GlmRMSpec, GlmUniSpec, KMSpec, KMeansSpec, NpBinomSpec, NpCochranSpec, NpRunsSpec, ROCSpec } from './specs';
import { E, I, Interp, N, OutputItem, P, S, T, VCell, chart, fmtNum, pText, table, text } from './output';
import { RunResult } from './runDescriptive';
import { univariateGLM, repeatedMeasures } from '../engine/glm';
import { kaplanMeier, survivalCompare, coxRegression } from '../engine/survival';
import { rocCurve, factorAnalysis, kMeans } from '../engine/multivariate';
import { binomialTest, runsTest, cochranQ, curveEstimation, CURVE_LABEL, ordinalMeasures, cohenKappa, eta, cmh, stepwiseRegression, logisticStepwise } from '../engine/extra';
import { friedman } from '../engine/nonparametric';
import { mean, median, sd } from '../engine/descriptives';
import { Cell, isMissing, makeVariable, valueLabel } from '../data/types';
import { insertVariable } from '../data/transform';

type Code = number | string;
const warn = (m: string): RunResult => ({ items: [text('Warnings', m, 'warning')], interp: [] });
const sig = (p: number, a: number) => (p < a ? 'signifikan' : 'tidak signifikan');
const effSize = (e: number) => (e >= 0.14 ? 'besar' : e >= 0.06 ? 'sedang' : e >= 0.01 ? 'kecil' : 'sangat kecil');

/** Baris valid: semua variabel numerik terisi dan semua faktor non-missing. */
function collect(ctx: Ctx, numIds: string[], catIds: string[]) {
  const nv = numIds.map((id) => getVar(ctx, id));
  const cv = catIds.map((id) => getVar(ctx, id));
  const nums: number[][] = nv.map(() => []);
  const cats: Code[][] = cv.map(() => []);
  const rowIdx: number[] = [];
  ctx.rows.forEach((r, i) => {
    const xs = nv.map((v) => numVal(v, r[v.id]));
    if (xs.some((x) => x === null)) return;
    if (cv.some((v) => isMissing(v, r[v.id]) || r[v.id] === '')) return;
    xs.forEach((x, j) => nums[j].push(x as number));
    cv.forEach((v, j) => cats[j].push(r[v.id] as Code));
    rowIdx.push(i);
  });
  return { nums, cats, rowIdx, n: rowIdx.length, excluded: ctx.rows.length - rowIdx.length };
}

// ======================================================================================
// GLM Univariate
// ======================================================================================
export function runGlmUni(s: GlmUniSpec, ctx: Ctx): RunResult {
  const f = ctx.f;
  const dv = getVar(ctx, s.dep);
  const fv = s.factors.map((id) => getVar(ctx, id));
  const cv = s.covs.map((id) => getVar(ctx, id));
  const d = collect(ctx, [s.dep, ...s.covs], s.factors);
  if (d.n < 3) return warn('Kasus valid terlalu sedikit untuk Univariate GLM.');
  let r;
  try { r = univariateGLM(d.nums[0], d.cats, d.nums.slice(1), fv.map((v) => v.name), cv.map((v) => v.name), { posthoc: s.posthoc, ci: 0.95 }); }
  catch (e) { return warn((e as Error).message); }
  const items: OutputItem[] = [];
  const bsf: VCell[][] = [];
  fv.forEach((v, i) => r.levels[i].forEach((lv, j) => bsf.push([S(j === 0 ? v.name : ''), S(String(lv)), T(valueLabel(v, lv as Cell) ?? ''), I(r.counts[i][j])])));
  if (fv.length) items.push(table('Between-Subjects Factors', [[E(), E(), T('Value Label'), T('N')]], bsf));
  if (s.descriptives && fv.length) {
    items.push(table('Descriptive Statistics', [[...fv.map((v) => T(v.name)), T('Mean'), T('Std. Deviation'), T('N')]],
      r.cells.map((c) => [...c.levels.map((lv, i) => S(catLabel(fv[i], lv as Cell, f))), N(c.mean, 4), N(c.sd, 4), I(c.n)]), [`Dependent Variable: ${vlabel(dv)}`]));
  }
  if (s.homogeneity && r.levene) items.push(table("Levene's Test of Equality of Error Variances", [[T('F'), T('df1'), T('df2'), T('Sig.')]], [[N(r.levene.F, 3), I(r.levene.df1), I(r.levene.df2), P(r.levene.p, f.alpha)]],
    ['Tests the null hypothesis that the error variance of the dependent variable is equal across groups.', `a. Dependent variable: ${vlabel(dv)}`, `b. Design: Intercept${[...cv, ...fv].map((v) => ` + ${v.name}`).join('')}`], 'glm.levene', { F: r.levene.F, p: r.levene.p }));
  const head = [T('Source'), T('Type III Sum of Squares'), T('df'), T('Mean Square'), T('F'), T('Sig.'), ...(s.etaSq ? [T('Partial Eta Squared')] : [])];
  const body = r.rows.map((x) => {
    const isEff = Number.isFinite(x.F);
    return [S(x.name), N(x.ss, 3, x.name === 'Corrected Model' ? { sup: 'a' } : {}), I(x.df), isEff || x.name === 'Error' ? N(x.ms, 3) : E(), isEff ? N(x.F, 3) : E(), isEff ? P(x.p, f.alpha) : E(), ...(s.etaSq ? [isEff ? N(x.eta2, 3) : E()] : [])];
  });
  items.push(table('Tests of Between-Subjects Effects', [head], body, [`Dependent Variable: ${vlabel(dv)}`, `a. R Squared = ${fmtNum(r.r2, 3, f)} (Adjusted R Squared = ${fmtNum(r.adjR2, 3, f)})`], 'glm.effects',
    Object.fromEntries(r.rows.filter((x) => Number.isFinite(x.F)).flatMap((x) => [[`${x.name}.F`, x.F], [`${x.name}.p`, x.p], [`${x.name}.eta2`, x.eta2]]))));
  if (s.params) items.push(table('Parameter Estimates', [[T('Parameter'), T('B'), T('Std. Error'), T('t'), T('Sig.')]], r.params.map((p) => [S(p.name), N(p.B, 3), N(p.se, 3), N(p.t, 3), P(p.p, f.alpha)]), ['Parameter dengan kode deviation (sum-to-zero), sehingga dapat berbeda dari tampilan SPSS yang memakai kategori terakhir sebagai referensi.']));
  if (s.emmeans) r.emm.forEach((e) => {
    const vs = e.effect.map((i) => fv[i]);
    items.push(table(`Estimated Marginal Means — ${vs.map((v) => v.name).join(' * ')}`, [[...vs.map((v) => T(v.name)), T('Mean'), T('Std. Error'), T('95% CI Lower Bound'), T('Upper Bound')]],
      e.rows.map((row) => [...row.levels.map((lv, i) => S(catLabel(vs[i], lv as Cell, f))), N(row.mean, 3, { sup: cv.length ? 'a' : undefined }), N(row.se, 3), N(row.ciLow, 3), N(row.ciHigh, 3)]),
      cv.length ? [`a. Covariates appearing in the model are evaluated at the following values: ${cv.map((v, i) => `${v.name} = ${fmtNum(mean(d.nums[i + 1]), 4, f)}`).join(', ')}.`] : []));
  });
  for (const ph of r.posthoc) {
    const v = fv[ph.factor];
    const L = r.levels[ph.factor];
    const label = { tukey: 'Tukey HSD', bonferroni: 'Bonferroni', lsd: 'LSD' }[ph.method];
    const rows: VCell[][] = [];
    L.forEach((_, i) => L.forEach((__, j) => {
      if (i === j) return;
      const pr = ph.pairs.find((p) => (p.i === i && p.j === j) || (p.i === j && p.j === i))!;
      const sign = pr.i === i ? 1 : -1;
      const diff = sign * pr.diff;
      rows.push([S(rows.filter((x) => x.length).length % (L.length - 1) === 0 ? label : ''), S(j === (i === 0 ? 1 : 0) ? catLabel(v, L[i] as Cell, f) : ''), S(catLabel(v, L[j] as Cell, f)), N(diff, 4, { sup: pr.p < f.alpha ? '*' : undefined }), N(pr.se, 4), P(pr.p, f.alpha), N(sign === 1 ? pr.ciLow : -pr.ciHigh, 4), N(sign === 1 ? pr.ciHigh : -pr.ciLow, 4)]);
    }));
    items.push(table(`Multiple Comparisons — ${v.name}`, [[E(), T(`(I) ${v.name}`), T(`(J) ${v.name}`), T('Mean Difference (I-J)'), T('Std. Error'), T('Sig.'), T('95% CI Lower Bound'), T('Upper Bound')]], rows,
      [`Dependent Variable: ${vlabel(dv)}`, `Based on observed means. The error term is Mean Square(Error) = ${fmtNum(r.mse, 3, f)}.`, '*. The mean difference is significant at the .05 level.']));
  }
  if (s.profile && fv.length) {
    const e1 = r.emm.find((e) => e.effect.length === Math.min(2, fv.length) && e.effect[0] === 0);
    if (e1) items.push(chart(`Profile Plot — Estimated Marginal Means of ${vlabel(dv)}`, { type: 'line', points: e1.rows.map((row) => ({ label: catLabel(fv[0], row.levels[0] as Cell, f), value: row.mean, group: row.levels.length > 1 ? catLabel(fv[1], row.levels[1] as Cell, f) : undefined })), xLabel: fv[0].name, yLabel: 'Estimated Marginal Means' }));
  }
  const effects = r.rows.filter((x) => Number.isFinite(x.F) && x.name !== 'Corrected Model' && x.name !== 'Intercept');
  const sigs = effects.filter((x) => x.p < f.alpha);
  const inter = effects.find((x) => x.name.includes(' * '));
  return {
    items,
    interp: [{
      title: `Univariate GLM (ANOVA ${fv.length > 1 ? 'faktorial' : 'satu arah'}${cv.length ? ' + kovariat/ANCOVA' : ''}) — ${vlabel(dv)}`,
      steps: [
        ...(r.levene && s.homogeneity ? [{ label: "Levene's Test", value: pText(r.levene.p, f), where: "Tabel Levene's Test of Equality of Error Variances", meaning: r.levene.p >= f.alpha ? 'Varians error homogen (asumsi terpenuhi).' : 'Varians error tidak homogen → hati-hati, pertimbangkan transformasi atau uji robust.' }] : []),
        ...effects.map((x) => ({ label: `Efek ${x.name}`, value: `F(${x.df}, ${r.dfE}) = ${fmtNum(x.F, 3, f)}; ${pText(x.p, f)}; partial η² = ${fmtNum(x.eta2, 3, f)}`, where: 'Tests of Between-Subjects Effects, baris ' + x.name, meaning: `${x.p < f.alpha ? 'Signifikan' : 'Tidak signifikan'}; besar efek ${effSize(x.eta2)}.` })),
        { label: 'R Squared', value: `${fmtNum(r.r2, 3, f)} (Adj. ${fmtNum(r.adjR2, 3, f)})`, where: 'Catatan kaki a. tabel Tests of Between-Subjects Effects', meaning: `Model menjelaskan ${fmtNum(r.r2 * 100, 1, f)}% variasi ${vlabel(dv)}.` },
      ],
      decision: sigs.length ? `Efek yang signifikan (α = ${fmtNum(f.alpha, 2, f)}): ${sigs.map((x) => x.name).join(', ')}.` : 'Tidak ada efek yang signifikan.',
      conclusion: inter && inter.p < f.alpha ? `Terdapat interaksi ${inter.name} yang signifikan: pengaruh satu faktor bergantung pada level faktor lain — interpretasikan efek utama dengan hati-hati dan lihat Profile Plot/EMM.` : sigs.length ? `Rata-rata ${vlabel(dv)} berbeda bermakna menurut ${sigs.map((x) => x.name).join(', ')}.` : `Tidak terbukti ada perbedaan rata-rata ${vlabel(dv)} antar kelompok.`,
      report: `“Analisis ${fv.length > 1 ? 'two-way ANOVA' : 'ANOVA'}${cv.length ? ' dengan kovariat' : ''} menunjukkan ${effects.map((x) => `efek ${x.name} ${sig(x.p, f.alpha)} (F(${x.df}, ${r.dfE}) = ${fmtNum(x.F, 2, f)}, ${pText(x.p, f)}, partial η² = ${fmtNum(x.eta2, 3, f)})`).join('; ')}.”`,
      cautions: ['Type III SS dihitung dengan kode deviation, sama seperti SPSS (GLM default).', 'Asumsi: residual normal, varians homogen, independensi observasi; untuk ANCOVA juga homogenitas slope regresi.', 'Bila interaksi signifikan, efek utama tidak dapat ditafsirkan berdiri sendiri.'],
    }],
  };
}

// ======================================================================================
// GLM Repeated Measures
// ======================================================================================
export function runGlmRM(s: GlmRMSpec, ctx: Ctx): RunResult {
  const f = ctx.f;
  const lvVars = s.levels.map((id) => getVar(ctx, id));
  if (lvVars.length < 2) return warn('Repeated Measures memerlukan minimal 2 level (2 variabel pengukuran berulang).');
  const gv = s.between ? getVar(ctx, s.between) : null;
  const d = collect(ctx, s.levels, gv ? [gv.id] : []);
  if (d.n < lvVars.length + 1) return warn(`Kasus valid (${d.n}) terlalu sedikit untuk ${lvVars.length} level.`);
  const Y = d.rowIdx.map((_, i) => d.nums.map((c) => c[i]));
  let r;
  try { r = repeatedMeasures(Y, gv ? d.cats[0] : null, s.factorName, gv?.name ?? 'group'); }
  catch (e) { return warn((e as Error).message); }
  const F = s.factorName;
  const items: OutputItem[] = [];
  items.push(table('Within-Subjects Factors', [[T(F), T('Dependent Variable')]], lvVars.map((v, i) => [S(String(i + 1)), T(v.name)]), [`Measure: MEASURE_1`]));
  if (gv) items.push(table('Between-Subjects Factors', [[E(), T('Value Label'), T('N')]], r.groupLevels.map((g) => [S(String(g)), T(valueLabel(gv, g as Cell) ?? ''), I(d.cats[0].filter((c) => String(c) === String(g)).length)])));
  if (s.descriptives) items.push(table('Descriptive Statistics', [[E(), ...(gv ? [T(gv.name)] : []), T('Mean'), T('Std. Deviation'), T('N')]],
    r.descriptives.map((x, i, arr) => [S(i === 0 || arr[i - 1].level !== x.level ? lvVars[x.level].name : ''), ...(gv ? [S(x.group === null ? 'Total' : catLabel(gv, x.group as Cell, f))] : []), N(x.mean, 4), N(x.sd, 4), I(x.n)])));
  const mvHead = [T('Effect'), E(), T('Value'), T('F'), T('Hypothesis df'), T('Error df'), T('Sig.'), ...(s.etaSq ? [T('Partial Eta Squared')] : [])];
  items.push(table('Multivariate Tests', [mvHead], r.multivariate.flatMap((m) => m.tests.map((t, i) => [S(i === 0 ? m.effect : ''), S(t.name), N(t.value, 3), N(t.F, 3, { sup: i === 3 ? 'b' : 'a' }), N(t.df1, 3), N(t.df2, 3), P(t.p, f.alpha), ...(s.etaSq ? [N(t.eta2, 3)] : [])])),
    ['a. Exact statistic', 'b. The statistic is an upper bound on F that yields a lower bound on the significance level.', `c. Design: Intercept${gv ? ` + ${gv.name}` : ''}  Within Subjects Design: ${F}`]));
  const m = r.mauchly;
  if (m) items.push(table("Mauchly's Test of Sphericity", [[T('Within Subjects Effect'), T("Mauchly's W"), T('Approx. Chi-Square'), T('df'), T('Sig.'), T('Epsilon — Greenhouse-Geisser'), T('Huynh-Feldt'), T('Lower-bound')]],
    [[S(F), N(m.W, 3), N(m.chi2, 3), I(m.df), P(m.p, f.alpha), N(m.gg, 3), N(m.hf, 3), N(m.lb, 3)]],
    ['Tests the null hypothesis that the error covariance matrix of the orthonormalized transformed dependent variables is proportional to an identity matrix.', 'a. May be used to adjust the degrees of freedom for the averaged tests of significance.'], 'rm.mauchly', { W: m.W, p: m.p, gg: m.gg }));
  const wHead = [T('Source'), E(), T('Type III Sum of Squares'), T('df'), T('Mean Square'), T('F'), T('Sig.'), ...(s.etaSq ? [T('Partial Eta Squared')] : [])];
  items.push(table('Tests of Within-Subjects Effects', [wHead], r.within.map((w, i, arr) => {
    const isEff = Number.isFinite(w.F);
    return [S(i === 0 || arr[i - 1].effect !== w.effect ? w.effect : ''), S(w.correction), N(w.ss, 3), N(w.df, 3), N(w.ms, 3), isEff ? N(w.F, 3) : E(), isEff ? P(w.p, f.alpha) : E(), ...(s.etaSq ? [isEff ? N(w.eta2, 3) : E()] : [])];
  }), ['Measure: MEASURE_1'], 'rm.within', Object.fromEntries(r.within.filter((w) => Number.isFinite(w.F)).flatMap((w) => [[`${w.effect}.${w.correction}.F`, w.F], [`${w.effect}.${w.correction}.p`, w.p]]))));
  items.push(table('Tests of Within-Subjects Contrasts', [[T('Source'), T(F), T('Type III Sum of Squares'), T('df'), T('Mean Square'), T('F'), T('Sig.'), ...(s.etaSq ? [T('Partial Eta Squared')] : [])]],
    r.contrasts.map((c, i, arr) => { const isEff = Number.isFinite(c.F); return [S(i === 0 || arr[i - 1].effect !== c.effect ? c.effect : ''), S(c.component), N(c.ss, 3), I(c.df), N(c.ms, 3), isEff ? N(c.F, 3) : E(), isEff ? P(c.p, f.alpha) : E(), ...(s.etaSq ? [isEff ? N(c.eta2, 3) : E()] : [])]; }), ['Measure: MEASURE_1']));
  items.push(table('Tests of Between-Subjects Effects', [[T('Source'), T('Type III Sum of Squares'), T('df'), T('Mean Square'), T('F'), T('Sig.'), ...(s.etaSq ? [T('Partial Eta Squared')] : [])]],
    r.between.map((b) => { const isEff = Number.isFinite(b.F); return [S(b.name), N(b.ss, 3), I(b.df), N(b.ms, 3), isEff ? N(b.F, 3) : E(), isEff ? P(b.p, f.alpha) : E(), ...(s.etaSq ? [isEff ? N(b.eta2, 3) : E()] : [])]; }), ['Measure: MEASURE_1', 'Transformed Variable: Average']));
  items.push(table(`Estimated Marginal Means — ${F}`, [[T(F), T('Mean'), T('Std. Error'), T('95% CI Lower Bound'), T('Upper Bound')]], r.emm.map((e, i) => [S(String(i + 1)), N(e.mean, 3), N(e.se, 3), N(e.ciLow, 3), N(e.ciHigh, 3)])));
  if (s.pairwise) items.push(table('Pairwise Comparisons', [[T(`(I) ${F}`), T(`(J) ${F}`), T('Mean Difference (I-J)'), T('Std. Error'), T('Sig.ᵇ'), T('95% CI for Difference — Lower'), T('Upper')]],
    lvVars.flatMap((_, i) => lvVars.map((__, j) => {
      if (i === j) return null;
      const pr = r.pairwise.find((p) => (p.i === i && p.j === j) || (p.i === j && p.j === i))!;
      const sg = pr.i === i ? 1 : -1;
      return [S(j === (i === 0 ? 1 : 0) ? String(i + 1) : ''), S(String(j + 1)), N(sg * pr.diff, 3, { sup: pr.p < f.alpha ? '*' : undefined }), N(pr.se, 3), P(pr.p, f.alpha), N(sg === 1 ? pr.ciLow : -pr.ciHigh, 3), N(sg === 1 ? pr.ciHigh : -pr.ciLow, 3)];
    }).filter(Boolean) as VCell[][]), ['Based on estimated marginal means', '*. The mean difference is significant at the .05 level.', 'b. Adjustment for multiple comparisons: Bonferroni.']));
  if (s.profile) {
    const pts = gv
      ? r.groupLevels.flatMap((g) => lvVars.map((_, l) => ({ label: String(l + 1), value: r.descriptives.find((x) => x.level === l && x.group !== null && String(x.group) === String(g))?.mean ?? NaN, group: catLabel(gv, g as Cell, f) })))
      : r.emm.map((e, i) => ({ label: String(i + 1), value: e.mean }));
    items.push(chart('Profile Plot — Estimated Marginal Means of MEASURE_1', { type: 'line', points: pts, xLabel: F, yLabel: 'Estimated Marginal Means' }));
  }
  const useGG = m ? m.p < f.alpha : false;
  const corr = useGG ? 'Greenhouse-Geisser' : 'Sphericity Assumed';
  const main = r.within.find((w) => w.effect === F && w.correction === corr)!;
  const inter = gv ? r.within.find((w) => w.effect.includes('*') && w.correction === corr) : undefined;
  return {
    items,
    interp: [{
      title: `Repeated Measures ANOVA — faktor ${F} (${lvVars.length} level)`,
      steps: [
        ...(m ? [{ label: "Mauchly's Test", value: `W = ${fmtNum(m.W, 3, f)}; ${pText(m.p, f)}`, where: "Tabel Mauchly's Test of Sphericity", meaning: m.p < f.alpha ? `Sferisitas dilanggar → gunakan baris Greenhouse-Geisser (ε = ${fmtNum(m.gg, 3, f)}).` : 'Sferisitas terpenuhi → gunakan baris Sphericity Assumed.' }] : [{ label: 'Sferisitas', value: '2 level', where: '-', meaning: 'Dengan 2 level, sferisitas selalu terpenuhi.' }]),
        { label: `Efek ${F}`, value: `F(${fmtNum(main.df, 2, f)}, ${fmtNum(r.within.find((w) => w.effect === `Error(${F})` && w.correction === corr)!.df, 2, f)}) = ${fmtNum(main.F, 3, f)}; ${pText(main.p, f)}; partial η² = ${fmtNum(main.eta2, 3, f)}`, where: `Tests of Within-Subjects Effects, baris ${F} — ${corr}`, meaning: `${main.p < f.alpha ? 'Ada' : 'Tidak ada'} perubahan rata-rata yang bermakna antar waktu/kondisi; efek ${effSize(main.eta2)}.` },
        ...(inter ? [{ label: `Interaksi ${inter.effect}`, value: `F = ${fmtNum(inter.F, 3, f)}; ${pText(inter.p, f)}`, where: `Baris ${inter.effect} — ${corr}`, meaning: inter.p < f.alpha ? 'Pola perubahan berbeda antar kelompok.' : 'Pola perubahan serupa antar kelompok.' }] : []),
      ],
      decision: main.p < f.alpha ? `H0 ditolak: rata-rata berbeda antar level ${F}.` : `H0 gagal ditolak.`,
      conclusion: main.p < f.alpha ? `Terdapat perbedaan rata-rata yang bermakna antar level ${F}${s.pairwise ? '; lihat Pairwise Comparisons (Bonferroni) untuk pasangan yang berbeda.' : '.'}` : `Tidak terbukti ada perbedaan rata-rata antar level ${F}.`,
      report: `“Repeated measures ANOVA${useGG ? ' dengan koreksi Greenhouse-Geisser' : ''} menunjukkan efek ${F} ${sig(main.p, f.alpha)}, F(${fmtNum(main.df, 2, f)}, ${fmtNum(r.within.find((w) => w.effect === `Error(${F})` && w.correction === corr)!.df, 2, f)}) = ${fmtNum(main.F, 2, f)}, ${pText(main.p, f)}, partial η² = ${fmtNum(main.eta2, 3, f)}.”`,
      cautions: ['Data harus berformat wide (satu kolom per waktu pengukuran).', 'Asumsi: normalitas selisih/residual, sferisitas (atau koreksi), tidak ada outlier ekstrem.', 'Alternatif nonparametrik: Friedman Test.'],
    }],
  };
}

// ======================================================================================
// Survival: Kaplan-Meier & Cox
// ======================================================================================
function survData(ctx: Ctx, timeId: string, statusId: string, events: number[], extraNum: string[] = [], extraCat: string[] = []) {
  const d = collect(ctx, [timeId, statusId, ...extraNum], extraCat);
  const status = d.nums[1].map((v) => events.includes(v));
  return { ...d, time: d.nums[0], status };
}

export function runKM(s: KMSpec, ctx: Ctx): RunResult {
  const f = ctx.f;
  const tv = getVar(ctx, s.time), sv = getVar(ctx, s.status);
  const fv = s.factor ? getVar(ctx, s.factor) : null;
  if (!s.event.length) return warn('Klik Define Event... dan isi nilai yang menandakan kejadian (event), mis. 1.');
  const d = survData(ctx, s.time, s.status, s.event, [], fv ? [fv.id] : []);
  if (!d.n) return warn('Tidak ada kasus valid.');
  const codes = fv ? [...new Set(d.cats[0].map(String))].map((c) => d.cats[0].find((x) => String(x) === c)!).sort((a, b) => (typeof a === 'number' && typeof b === 'number' ? a - b : String(a).localeCompare(String(b)))) : [null];
  const groups = codes.map((c) => {
    const idx = d.time.map((_, i) => i).filter((i) => c === null || String(d.cats[0][i]) === String(c));
    return { code: c, label: c === null ? 'Overall' : catLabel(fv!, c as Cell, f), km: kaplanMeier(idx.map((i) => d.time[i]), idx.map((i) => d.status[i])) };
  });
  const items: OutputItem[] = [];
  const tot = groups.reduce((a, g) => ({ n: a.n + g.km.n, e: a.e + g.km.events, c: a.c + g.km.censored }), { n: 0, e: 0, c: 0 });
  items.push(table('Case Processing Summary', [[...(fv ? [T(fv.name)] : []), T('Total N'), T('N of Events'), T('Censored — N'), T('Percent')]],
    [...groups.map((g) => [...(fv ? [S(g.label)] : []), I(g.km.n), I(g.km.events), I(g.km.censored), N((100 * g.km.censored) / g.km.n, 1, { pct: true })]), ...(fv ? [[S('Overall'), I(tot.n), I(tot.e), I(tot.c), N((100 * tot.c) / tot.n, 1, { pct: true })]] : [])]));
  if (s.table) items.push(table('Survival Table', [[...(fv ? [T(fv.name)] : []), E(), T('Time'), T('Status'), T('Cumulative Proportion Surviving at the Time — Estimate'), T('Std. Error'), T('N of Cumulative Events'), T('N of Remaining Cases')]],
    groups.flatMap((g) => g.km.table.map((row, i) => [...(fv ? [S(i === 0 ? g.label : '')] : []), S(String(i + 1)), N(row.time, 3), T(row.event ? (valueLabel(sv, s.event[0]) ?? 'Event') : 'Censored'), row.surv === null ? E() : N(row.surv, 3), row.se === null ? E() : N(row.se, 3), I(row.cumEvents), I(row.atRisk)]))));
  if (s.meanMedian) items.push(table('Means and Medians for Survival Time', [[...(fv ? [T(fv.name)] : []), T('Mean — Estimate'), T('Std. Error'), T('95% CI Lower'), T('Upper'), T('Median — Estimate'), T('Std. Error'), T('95% CI Lower'), T('Upper')]],
    groups.map((g) => [...(fv ? [S(g.label)] : []), N(g.km.mean.est, 3, { sup: g.km.mean.limited ? 'a' : undefined }), N(g.km.mean.se, 3), N(g.km.mean.low, 3), N(g.km.mean.high, 3), N(g.km.median.est, 3), N(g.km.median.se, 3), N(g.km.median.low, 3), N(g.km.median.high, 3)]),
    ['a. Estimation is limited to the largest survival time if it is censored.'], 'km.median', Object.fromEntries(groups.map((g) => [`${g.label}.median`, g.km.median.est ?? NaN]))));
  if (s.quartiles) items.push(table('Percentiles', [[...(fv ? [T(fv.name)] : []), T('25% Estimate'), T('50% Estimate'), T('75% Estimate')]], groups.map((g) => [...(fv ? [S(g.label)] : []), N(g.km.quartiles.p25, 3), N(g.km.quartiles.p50, 3), N(g.km.quartiles.p75, 3)])));
  const tests: { name: string; chi2: number; df: number; p: number }[] = [];
  if (fv && groups.length > 1) {
    const gIdx = d.cats[0].map((c) => codes.findIndex((x) => String(x) === String(c)));
    for (const t of s.tests) {
      const res = survivalCompare(d.time, d.status, gIdx, groups.length, t);
      tests.push({ name: { logrank: 'Log Rank (Mantel-Cox)', breslow: 'Breslow (Generalized Wilcoxon)', tarone: 'Tarone-Ware' }[t], ...res });
    }
    if (tests.length) items.push(table('Overall Comparisons', [[E(), T('Chi-Square'), T('df'), T('Sig.')]], tests.map((t) => [S(t.name), N(t.chi2, 3), I(t.df), P(t.p, f.alpha)]), [`Test of equality of survival distributions for the different levels of ${fv.name}.`], 'km.logrank', Object.fromEntries(tests.map((t) => [t.name, t.p]))));
  }
  if (s.plot) items.push(chart('Survival Functions', { type: 'xy', series: groups.map((g) => ({ name: g.label, points: [...g.km.curve, ...(g.km.table.length ? [{ time: Math.max(...g.km.table.map((x) => x.time)), surv: g.km.curve[g.km.curve.length - 1].surv }] : [])].map((p) => ({ x: p.time, y: p.surv })), step: true, marks: g.km.censorPts.map((p) => ({ x: p.time, y: p.surv })) })), xLabel: vlabel(tv), yLabel: 'Cum Survival', yRange: [0, 1.05], xRange: [0, Math.max(...d.time) * 1.03] }));
  const lr = tests[0];
  return {
    items,
    interp: [{
      title: `Kaplan-Meier — ${vlabel(tv)}${fv ? ` menurut ${fv.name}` : ''}`,
      steps: [
        ...groups.map((g) => ({ label: `Median survival ${g.label}`, value: g.km.median.est === null ? 'tidak tercapai (survival > 50% sampai akhir)' : fmtNum(g.km.median.est, 2, f), where: 'Means and Medians for Survival Time', meaning: `${g.km.events} event dari ${g.km.n} subjek (${fmtNum((100 * g.km.censored) / g.km.n, 1, f)}% tersensor).` })),
        ...(lr ? [{ label: lr.name, value: `χ²(${lr.df}) = ${fmtNum(lr.chi2, 3, f)}; ${pText(lr.p, f)}`, where: 'Overall Comparisons', meaning: lr.p < f.alpha ? 'Kurva survival berbeda bermakna antar kelompok.' : 'Tidak terbukti ada perbedaan kurva survival.' }] : []),
      ],
      decision: lr ? (lr.p < f.alpha ? 'H0 (kurva survival sama) ditolak.' : 'H0 gagal ditolak.') : undefined,
      conclusion: lr ? `${lr.p < f.alpha ? 'Terdapat' : 'Tidak terdapat'} perbedaan probabilitas survival yang bermakna antar kelompok ${fv!.name}.` : `Estimasi survival kumulatif dihitung dengan metode product-limit Kaplan-Meier.`,
      report: lr ? `“Analisis Kaplan-Meier menunjukkan median survival ${groups.map((g) => `${g.label} ${g.km.median.est === null ? 'tidak tercapai' : fmtNum(g.km.median.est, 1, f)}`).join(' vs ')}; uji log-rank ${pText(lr.p, f)}.”` : undefined,
      cautions: ['Sensor harus non-informatif (alasan tersensor tidak berkaitan dengan prognosis).', 'Log Rank paling kuat bila hazard proporsional; Breslow memberi bobot lebih besar pada waktu awal.', 'Status: nilai yang dimasukkan di Define Event = kejadian; nilai lain = tersensor.'],
    }],
  };
}

export function runCox(s: CoxSpec, ctx: Ctx): RunResult {
  const f = ctx.f;
  const tv = getVar(ctx, s.time);
  const cv = s.covs.map((id) => getVar(ctx, id));
  if (!s.event.length) return warn('Klik Define Event... dan isi nilai event, mis. 1.');
  if (!cv.length) return warn('Masukkan minimal satu covariate.');
  const d = survData(ctx, s.time, s.status, s.event, s.covs);
  if (d.n <= cv.length + 1) return warn('Kasus valid terlalu sedikit.');
  const X = d.time.map((_, i) => cv.map((__, j) => d.nums[j + 2][i]));
  let r;
  try { r = coxRegression(d.time, d.status, X, cv.map((v) => v.name), s.ciLevel / 100); } catch (e) { return warn((e as Error).message); }
  const items: OutputItem[] = [];
  items.push(table('Case Processing Summary', [[E(), E(), T('N'), T('Percent')]], [
    [S('Cases available in analysis'), S('Event'), I(r.events), N((100 * r.events) / ctx.rows.length, 1, { pct: true })],
    [S(''), S('Censored'), I(r.n - r.events), N((100 * (r.n - r.events)) / ctx.rows.length, 1, { pct: true })],
    [S(''), S('Total'), I(r.n), N((100 * r.n) / ctx.rows.length, 1, { pct: true })],
    [S('Cases dropped'), S('Cases with missing values'), I(d.excluded), N((100 * d.excluded) / ctx.rows.length, 1, { pct: true })],
    [S('Total'), E(), I(ctx.rows.length), N(100, 1, { pct: true })],
  ]));
  items.push(table('Block 0: Beginning Block — Omnibus Tests of Model Coefficients', [[T('-2 Log Likelihood')]], [[N(r.null2LL, 3)]]));
  items.push(table('Omnibus Tests of Model Coefficients', [[T('-2 Log Likelihood'), T('Overall (score) — Chi-square'), T('df'), T('Sig.'), T('Change From Previous Step — Chi-square'), T('df'), T('Sig.')]],
    [[N(r.model2LL, 3), N(r.scoreChi2, 3), I(r.df), P(r.pScore, f.alpha), N(r.lrChi2, 3), I(r.df), P(r.pLR, f.alpha)]], ['a. Beginning Block Number 1. Method = Enter'], 'cox.omnibus', { chi2: r.lrChi2, p: r.pLR }));
  items.push(table('Variables in the Equation', [[E(), T('B'), T('SE'), T('Wald'), T('df'), T('Sig.'), T('Exp(B)'), ...(s.ciExp ? [T(`${s.ciLevel}% CI for Exp(B) — Lower`), T('Upper')] : [])]],
    r.coefs.map((c) => [S(c.name), N(c.B, 3), N(c.se, 3), N(c.wald, 3), I(1), P(c.p, f.alpha), N(c.expB, 3), ...(s.ciExp ? [N(c.low, 3), N(c.high, 3)] : [])]), [], 'cox.coef', Object.fromEntries(r.coefs.flatMap((c) => [[`${c.name}.HR`, c.expB], [`${c.name}.p`, c.p]]))));
  items.push(table('Covariate Means', [[E(), T('Mean')]], cv.map((v, j) => [S(v.name), N(r.means[j], 3)])));
  if (s.plot) items.push(chart('Survival Function at mean of covariates', { type: 'xy', series: [{ name: 'Survival', points: [{ x: 0, y: 1 }, ...r.baseline.map((b) => ({ x: b.time, y: b.surv }))], step: true }], xLabel: vlabel(tv), yLabel: 'Cum Survival', yRange: [0, 1.05] }));
  const sigC = r.coefs.filter((c) => c.p < f.alpha);
  return {
    items,
    interp: [{
      title: `Regresi Cox — ${vlabel(tv)}`,
      steps: [
        { label: 'Omnibus (Change from previous step)', value: `χ²(${r.df}) = ${fmtNum(r.lrChi2, 3, f)}; ${pText(r.pLR, f)}`, where: 'Omnibus Tests of Model Coefficients', meaning: r.pLR < f.alpha ? 'Model dengan kovariat lebih baik daripada model kosong.' : 'Kovariat secara bersama-sama tidak memperbaiki model.' },
        ...r.coefs.map((c) => ({ label: `Hazard ratio ${c.name}`, value: `Exp(B) = ${fmtNum(c.expB, 3, f)}${s.ciExp ? ` (${s.ciLevel}% CI ${fmtNum(c.low, 3, f)}–${fmtNum(c.high, 3, f)})` : ''}; ${pText(c.p, f)}`, where: 'Variables in the Equation', meaning: `${c.expB > 1 ? `Hazard naik ${fmtNum((c.expB - 1) * 100, 1, f)}%` : `Hazard turun ${fmtNum((1 - c.expB) * 100, 1, f)}%`} per kenaikan 1 unit ${c.name} (${c.p < f.alpha ? 'bermakna' : 'tidak bermakna'}), dengan kovariat lain konstan.` })),
      ],
      decision: sigC.length ? `Prediktor bermakna: ${sigC.map((c) => c.name).join(', ')}.` : 'Tidak ada prediktor yang bermakna.',
      conclusion: sigC.length ? `${sigC.map((c) => `${c.name} (HR = ${fmtNum(c.expB, 2, f)})`).join(', ')} berhubungan bermakna dengan hazard kejadian.` : 'Tidak terbukti ada kovariat yang memengaruhi hazard.',
      report: `“Regresi Cox menunjukkan ${r.coefs.map((c) => `${c.name} HR = ${fmtNum(c.expB, 2, f)}${s.ciExp ? ` (${s.ciLevel}% CI ${fmtNum(c.low, 2, f)}–${fmtNum(c.high, 2, f)})` : ''}, ${pText(c.p, f)}`).join('; ')}.”`,
      cautions: ['Asumsi hazard proporsional perlu diperiksa (mis. plot log-minus-log atau kovariat bergantung waktu).', 'Ties ditangani dengan metode Breslow seperti SPSS.', 'Kovariat kategorik >2 level perlu dibuat dummy terlebih dahulu.'],
    }],
  };
}

// ======================================================================================
// ROC
// ======================================================================================
export function runROC(s: ROCSpec, ctx: Ctx): RunResult {
  const f = ctx.f;
  const sv = getVar(ctx, s.state);
  const tvs = s.tests.map((id) => getVar(ctx, id));
  const d = collect(ctx, [s.state, ...s.tests], []);
  const pos = d.nums[0].map((v) => v === s.stateValue);
  const nPos = pos.filter(Boolean).length;
  if (!nPos || nPos === d.n) return warn(`Value of State Variable (${s.stateValue}) harus ada pada sebagian (bukan semua) kasus. Nilai yang tersedia: ${[...new Set(d.nums[0])].join(', ')}.`);
  const res = tvs.map((v, j) => ({ v, r: rocCurve(d.nums[j + 1], pos, 0.95, s.largerPositive) }));
  const items: OutputItem[] = [];
  items.push(table('Case Processing Summary', [[T(sv.name), T('Valid N (listwise)')]], [[S('Positive', { sup: 'a' }), I(nPos)], [S('Negative'), I(d.n - nPos)]], [`Larger values of the test result variable(s) indicate ${s.largerPositive ? 'stronger' : 'weaker'} evidence for a positive actual state.`, `a. The positive actual state is ${valueLabel(sv, s.stateValue) ?? s.stateValue}.`]));
  items.push(chart('ROC Curve', { type: 'xy', series: res.map(({ v, r }) => ({ name: v.name, points: [...r.points].sort((a, b) => a.fpr - b.fpr || a.sens - b.sens).map((p) => ({ x: p.fpr, y: p.sens })) })), xLabel: '1 - Specificity', yLabel: 'Sensitivity', xRange: [0, 1], yRange: [0, 1], diagonal: s.diagonal }));
  items.push(table('Area Under the Curve', [[T('Test Result Variable(s)'), T('Area'), ...(s.se ? [T('Std. Error'), T('Asymptotic Sig.'), T('Asymptotic 95% CI — Lower Bound'), T('Upper Bound')] : [])]],
    res.map(({ v, r }) => [S(v.name), N(r.auc, 3), ...(s.se ? [N(r.se, 3, { sup: 'a' }), P(r.p, f.alpha, { sup: 'b' }), N(r.low, 3), N(r.high, 3)] : [])]),
    [...(res.some((x) => x.r.ties) ? ['The test result variable(s) has at least one tie between the positive actual state group and the negative actual state group. Statistics may be biased.'] : []), 'a. Under the nonparametric assumption', 'b. Null hypothesis: true area = 0.5'], 'roc.auc', Object.fromEntries(res.map(({ v, r }) => [`${v.name}.auc`, r.auc]))));
  if (s.coords) res.forEach(({ v, r }) => items.push(table(`Coordinates of the Curve — ${v.name}`, [[T(`Positive if ${s.largerPositive ? 'Greater Than or Equal To' : 'Less Than or Equal To'}ᵃ`), T('Sensitivity'), T('1 - Specificity')]],
    r.points.map((p) => [N(p.cutoff, 4), N(p.sens, 3), N(p.fpr, 3)]), ['a. The smallest cutoff value is the minimum observed test value minus 1, and the largest cutoff value is the maximum observed test value plus 1. All the other cutoff values are the averages of two consecutive ordered observed test values.'])));
  const cat = (a: number) => (a >= 0.9 ? 'sangat baik' : a >= 0.8 ? 'baik' : a >= 0.7 ? 'cukup' : a >= 0.6 ? 'lemah' : 'gagal/tidak berguna');
  return {
    items,
    interp: res.map(({ v, r }) => ({
      title: `Kurva ROC — ${v.name}`,
      steps: [
        { label: 'AUC', value: `${fmtNum(r.auc, 3, f)} (95% CI ${fmtNum(r.low, 3, f)}–${fmtNum(r.high, 3, f)}); ${pText(r.p, f)}`, where: 'Area Under the Curve', meaning: `Kemampuan diskriminasi ${cat(r.auc)}: peluang subjek positif acak memiliki skor ${s.largerPositive ? 'lebih tinggi' : 'lebih rendah'} daripada subjek negatif acak = ${fmtNum(r.auc * 100, 1, f)}%.` },
        { label: 'Titik potong optimal (Youden)', value: `≥ ${fmtNum(r.youden.cutoff, 2, f)} → sensitivitas ${fmtNum(r.youden.sens * 100, 1, f)}%, spesifisitas ${fmtNum(r.youden.spec * 100, 1, f)}% (J = ${fmtNum(r.youden.J, 3, f)})`, where: 'Coordinates of the Curve (maksimalkan Sensitivity − (1 − Specificity))', meaning: 'Cut-off yang memaksimalkan indeks Youden; pilihan akhir tetap mempertimbangkan konsekuensi klinis.' },
      ],
      decision: r.p < f.alpha ? 'AUC berbeda bermakna dari 0,5 (lebih baik daripada tebakan acak).' : 'AUC tidak berbeda bermakna dari 0,5.',
      conclusion: `${v.name} memiliki kemampuan diagnostik ${cat(r.auc)} dalam membedakan ${valueLabel(sv, s.stateValue) ?? 'kasus positif'} (AUC = ${fmtNum(r.auc, 3, f)}).`,
      report: `“Analisis ROC menunjukkan AUC ${v.name} sebesar ${fmtNum(r.auc, 3, f)} (95% CI ${fmtNum(r.low, 3, f)}–${fmtNum(r.high, 3, f)}; ${pText(r.p, f)}); titik potong optimal ${fmtNum(r.youden.cutoff, 2, f)} memberikan sensitivitas ${fmtNum(r.youden.sens * 100, 1, f)}% dan spesifisitas ${fmtNum(r.youden.spec * 100, 1, f)}%.”`,
      cautions: ['State variable = status penyakit menurut baku emas.', 'Bila nilai kecil menandakan positif, ubah arah di Options (Test Direction).', 'SE dan CI memakai pendekatan nonparametrik (DeLong/Hanley-McNeil), konsisten dengan SPSS.'],
    })),
  };
}

// ======================================================================================
// Factor analysis
// ======================================================================================
export function runFactor(s: FactorSpec, ctx: Ctx): RunResult {
  const f = ctx.f;
  const vs = s.vars.map((id) => getVar(ctx, id));
  if (vs.length < 3) return warn('Factor Analysis memerlukan minimal 3 variabel.');
  const lw = listwise(ctx, s.vars);
  if (lw.n <= vs.length) return warn(`Kasus valid (${lw.n}) harus lebih banyak dari jumlah variabel (${vs.length}).`);
  let r;
  try { r = factorAnalysis(lw.cols, { method: s.method, nFactors: s.extract === 'fixed' ? s.nFactors : undefined, minEigen: s.minEigen, rotation: s.rotation }); } catch (e) { return warn((e as Error).message); }
  const comp = s.method === 'pca' ? 'Component' : 'Factor';
  const methodLbl = s.method === 'pca' ? 'Principal Component Analysis' : 'Principal Axis Factoring';
  const items: OutputItem[] = [];
  const p = vs.length, m = r.nFactors;
  if (s.corr) items.push(table('Correlation Matrix', [[E(), ...vs.map((v) => T(v.name))]], r.R.map((row, i) => [S(vs[i].name), ...row.map((x) => N(x, 3))]), [`a. Determinant = ${fmtNum(r.detR, 3, f)}`]));
  if (s.kmo) items.push(table("KMO and Bartlett's Test", [[E(), E(), E()]], [
    [S('Kaiser-Meyer-Olkin Measure of Sampling Adequacy.'), E(), N(r.kmo, 3)],
    [S("Bartlett's Test of Sphericity"), S('Approx. Chi-Square'), N(r.bartlett.chi2, 3)],
    [S(''), S('df'), I(r.bartlett.df)],
    [S(''), S('Sig.'), P(r.bartlett.p, f.alpha)],
  ], [], 'factor.kmo', { kmo: r.kmo, bartlettP: r.bartlett.p }));
  if (s.antiImage) items.push(table('Anti-image Correlation', [[E(), ...vs.map((v) => T(v.name))]], r.antiImageCorr.map((row, i) => [S(vs[i].name), ...row.map((x, j) => (i === j ? N(r.msa[i], 3, { sup: 'a', hl: r.msa[i] < 0.5 }) : N(x, 3)))]), ['a. Measures of Sampling Adequacy (MSA)']));
  items.push(table('Communalities', [[E(), T('Initial'), T('Extraction')]], r.communalities.map((c, i) => [S(vs[i].name), N(c.initial, 3), N(c.extraction, 3, { hl: c.extraction < 0.5 })]), [`Extraction Method: ${methodLbl}.`]));
  const pct = (x: number) => (100 * x) / p;
  let cum0 = 0, cum1 = 0, cum2 = 0;
  items.push(table('Total Variance Explained', [[T(comp), T('Initial Eigenvalues', { colSpan: 3 }), T('Extraction Sums of Squared Loadings', { colSpan: 3 }), ...(r.rotationSS ? [T('Rotation Sums of Squared Loadings', { colSpan: 3 })] : [])], [E(), T('Total'), T('% of Variance'), T('Cumulative %'), T('Total'), T('% of Variance'), T('Cumulative %'), ...(r.rotationSS ? [T('Total'), T('% of Variance'), T('Cumulative %')] : [])]],
    r.eigen.map((e, i) => {
      cum0 += pct(e);
      const ex = i < m ? r.extractionSS[i] : null;
      if (ex !== null) cum1 += pct(ex);
      const ro = r.rotationSS && i < m ? r.rotationSS[i] : null;
      if (ro !== null) cum2 += pct(ro);
      return [S(String(i + 1)), N(e, 3), N(pct(e), 3), N(cum0, 3), ...(ex !== null ? [N(ex, 3), N(pct(ex), 3), N(cum1, 3)] : [E(), E(), E()]), ...(r.rotationSS ? (ro !== null ? [N(ro, 3), N(pct(ro), 3), N(cum2, 3)] : [E(), E(), E()]) : [])];
    }), [`Extraction Method: ${methodLbl}.`], 'factor.variance', { nFactors: m, cumPct: (100 * r.extractionSS.reduce((a, b) => a + b, 0)) / p }));
  if (s.scree) items.push(chart('Scree Plot', { type: 'xy', series: [{ name: 'Eigenvalue', points: r.eigen.map((e, i) => ({ x: i + 1, y: e })), dots: true }], xLabel: `${comp} Number`, yLabel: 'Eigenvalue', xRange: [0.5, p + 0.5] }));
  const order = (L: number[][]) => {
    const idx = vs.map((_, i) => i);
    if (!s.sortSize) return idx;
    const big = L.map((row) => row.reduce((b, v, j) => (Math.abs(v) > Math.abs(row[b]) ? j : b), 0));
    return idx.sort((a, b) => big[a] - big[b] || Math.abs(L[b][big[b]]) - Math.abs(L[a][big[a]]));
  };
  const cellL = (v: number) => (Math.abs(v) < s.suppress ? T('') : N(v, 3));
  const matTable = (title: string, L: number[][], key: string) => table(title, [[E(), ...Array.from({ length: m }, (_, j) => T(String(j + 1)))]], order(L).map((i) => [S(vs[i].name), ...L[i].map(cellL)]),
    [`Extraction Method: ${methodLbl}.`, ...(title.startsWith('Rotated') ? ['Rotation Method: Varimax with Kaiser Normalization.'] : []), `a. ${m} ${comp.toLowerCase()}s extracted.`], key);
  items.push(matTable(`${comp} Matrix`, r.loadings, 'factor.loadings'));
  if (r.rotated) {
    items.push(matTable(`Rotated ${comp} Matrix`, r.rotated, 'factor.rotated'));
    if (r.transform) items.push(table(`${comp} Transformation Matrix`, [[T(comp), ...r.transform.map((_, j) => T(String(j + 1)))]], r.transform.map((row, i) => [S(String(i + 1)), ...row.map((x) => N(x, 3))]), [`Extraction Method: ${methodLbl}.`, 'Rotation Method: Varimax with Kaiser Normalization.']));
  }
  const L = r.rotated ?? r.loadings;
  const groups = Array.from({ length: m }, (_, j) => vs.filter((_, i) => L[i].reduce((b, v, k) => (Math.abs(v) > Math.abs(L[i][b]) ? k : b), 0) === j).map((v) => v.name));
  const lowComm = r.communalities.map((c, i) => ({ c, v: vs[i] })).filter((x) => x.c.extraction < 0.5);
  const kmoCat = r.kmo >= 0.9 ? 'marvelous' : r.kmo >= 0.8 ? 'meritorious' : r.kmo >= 0.7 ? 'middling' : r.kmo >= 0.6 ? 'mediocre' : r.kmo >= 0.5 ? 'miserable' : 'unacceptable';
  const totPct = (100 * (r.rotationSS ?? r.extractionSS).reduce((a, b) => a + b, 0)) / p;
  return {
    items,
    interp: [{
      title: `Analisis Faktor (${methodLbl}${r.rotated ? ', Varimax' : ''})`,
      steps: [
        { label: 'KMO', value: fmtNum(r.kmo, 3, f), where: "KMO and Bartlett's Test", meaning: `Kecukupan sampel ${kmoCat} (Kaiser). KMO ≥ 0,50 diperlukan agar analisis faktor layak.` },
        { label: "Bartlett's Test", value: `χ²(${r.bartlett.df}) = ${fmtNum(r.bartlett.chi2, 2, f)}; ${pText(r.bartlett.p, f)}`, where: "KMO and Bartlett's Test", meaning: r.bartlett.p < f.alpha ? 'Matriks korelasi bukan matriks identitas → ada korelasi yang cukup untuk difaktorkan.' : 'Korelasi antar variabel terlalu lemah untuk analisis faktor.' },
        { label: `Jumlah ${comp.toLowerCase()}`, value: `${m} (${s.extract === 'eigen' ? `eigenvalue > ${fmtNum(s.minEigen, 1, f)}` : 'ditetapkan'}); menjelaskan ${fmtNum(totPct, 1, f)}% varians`, where: 'Total Variance Explained, kolom Cumulative %', meaning: 'Periksa juga Scree Plot (titik siku/elbow).' },
        { label: 'Pengelompokan item', value: groups.map((g, j) => `${comp} ${j + 1}: ${g.join(', ') || '-'}`).join(' | '), where: r.rotated ? `Rotated ${comp} Matrix` : `${comp} Matrix`, meaning: 'Item dikelompokkan berdasarkan loading absolut terbesar (loading ≥ 0,40 umumnya dianggap memadai).' },
        ...(lowComm.length ? [{ label: 'Communalities rendah', value: lowComm.map((x) => `${x.v.name} ${fmtNum(x.c.extraction, 2, f)}`).join('; '), where: 'Communalities', meaning: 'Item dengan communality < 0,50 kurang terwakili oleh faktor.' }] : []),
      ],
      decision: r.kmo >= 0.5 && r.bartlett.p < f.alpha ? 'Data layak untuk analisis faktor (KMO ≥ 0,50 dan Bartlett signifikan).' : 'Kelayakan data untuk analisis faktor diragukan.',
      conclusion: `Terbentuk ${m} ${comp.toLowerCase()} yang menjelaskan ${fmtNum(totPct, 1, f)}% varians total.`,
      report: `“Analisis faktor eksploratori (${methodLbl}${r.rotated ? ' dengan rotasi Varimax' : ''}; KMO = ${fmtNum(r.kmo, 3, f)}, Bartlett ${pText(r.bartlett.p, f)}) menghasilkan ${m} ${comp.toLowerCase()} yang menjelaskan ${fmtNum(totPct, 1, f)}% varians.”`,
      cautions: ['Pedoman ukuran sampel: ≥ 5–10 responden per item (minimal ±100).', 'Nama faktor ditentukan peneliti berdasarkan isi item, bukan oleh software.', 'Tanda (+/−) loading per kolom dapat terbalik antar software; yang penting pola besarnya.'],
    }],
  };
}

// ======================================================================================
// K-Means
// ======================================================================================
export function runKMeans(s: KMeansSpec, ctx: Ctx): RunResult {
  const f = ctx.f;
  const vs = s.vars.map((id) => getVar(ctx, id));
  const lw = listwise(ctx, s.vars);
  if (lw.n < s.k) return warn(`Kasus valid (${lw.n}) lebih sedikit dari jumlah cluster (${s.k}).`);
  const data = lw.rowIdx.map((_, i) => lw.cols.map((c) => c[i]));
  let r;
  try { r = kMeans(data, s.k, s.maxIter); } catch (e) { return warn((e as Error).message); }
  const cl = Array.from({ length: s.k }, (_, j) => T(String(j + 1)));
  const items: OutputItem[] = [];
  if (s.initial) items.push(table('Initial Cluster Centers', [[E(), ...cl]], vs.map((v, i) => [S(v.name), ...r.initial.map((c) => N(c[i], 2))])));
  items.push(table('Iteration History', [[T('Iteration'), ...cl.map((c) => T(`Change in Cluster Centers — ${c.t}`))]], r.history.map((h, i) => [S(String(i + 1)), ...h.map((x) => N(x, 3))]),
    [`a. ${r.history[r.history.length - 1].every((x) => x === 0) ? 'Convergence achieved due to no or small change in cluster centers.' : `Iterations stopped because the maximum number of iterations (${s.maxIter}) was performed.`} The current iteration is ${r.iterations}.`]));
  if (s.membership) items.push(table('Cluster Membership', [[T('Case Number'), T('Cluster'), T('Distance')]], lw.rowIdx.map((ri, i) => [S(String(ctx.ds.rows.indexOf(ctx.rows[ri]) + 1)), I(r.membership[i] + 1), N(r.distances[i], 3)])));
  items.push(table('Final Cluster Centers', [[E(), ...cl]], vs.map((v, i) => [S(v.name), ...r.final.map((c) => N(c[i], 2))]), [], 'kmeans.final'));
  items.push(table('Distances between Final Cluster Centers', [[T('Cluster'), ...cl]], r.between.map((row, i) => [S(String(i + 1)), ...row.map((x, j) => (i === j ? E() : N(x, 3)))])));
  if (s.anova) items.push(table('ANOVA', [[E(), T('Cluster — Mean Square'), T('df'), T('Error — Mean Square'), T('df'), T('F'), T('Sig.')]], vs.map((v, i) => { const a = r.anova[i]; return [S(v.name), N(a.msCluster, 3), I(a.df1), N(a.msError, 3), I(a.df2), N(a.F, 3), P(a.p, f.alpha)]; }),
    ['The F tests should be used only for descriptive purposes because the clusters have been chosen to maximize the differences among cases in different clusters. The observed significance levels are not corrected for this and thus cannot be interpreted as tests of the hypothesis that the cluster means are equal.']));
  items.push(table('Number of Cases in each Cluster', [[E(), E(), E()]], [...r.counts.map((c, j) => [S(j === 0 ? 'Cluster' : ''), S(String(j + 1)), I(c)]), [S('Valid'), E(), I(lw.n)], [S('Missing'), E(), I(lw.excluded)]], [], 'kmeans.counts', Object.fromEntries(r.counts.map((c, j) => [`c${j + 1}`, c]))));
  if (vs.length >= 2) items.push(chart(`Cluster — ${vs[0].name} vs ${vs[1].name}`, { type: 'scatter', points: data.map((x, i) => ({ x: x[0], y: x[1], g: `Cluster ${r.membership[i] + 1}` })), xLabel: vs[0].name, yLabel: vs[1].name }));
  let mutate: RunResult['mutate'];
  if (s.saveCluster && !ctx.weighted) mutate = (dsx) => {
    let nm = 'QCL_1', k = 2;
    while (dsx.variables.some((v) => v.name.toLowerCase() === nm.toLowerCase())) nm = `QCL_${k++}`;
    const nv = makeVariable(nm, { label: 'Cluster Number of Case', decimals: 0, measure: 'nominal' });
    const d2 = insertVariable(dsx, dsx.variables.length, nv);
    const map = new Map(lw.rowIdx.map((ri, i) => [ctx.rows[ri], r.membership[i] + 1]));
    return { ...d2, rows: d2.rows.map((row, i) => ({ ...row, [nv.id]: map.get(dsx.rows[i]) ?? null })) };
  };
  return {
    items, mutate,
    interp: [{
      title: `K-Means Cluster (${s.k} cluster)`,
      steps: [
        { label: 'Ukuran cluster', value: r.counts.map((c, j) => `Cluster ${j + 1}: ${c}`).join('; '), where: 'Number of Cases in each Cluster', meaning: 'Hindari cluster yang sangat kecil (kurang stabil).' },
        { label: 'Profil cluster', value: r.final.map((c, j) => `C${j + 1}: ${vs.map((v, i) => `${v.name} ${fmtNum(c[i], 1, f)}`).join(', ')}`).join(' | '), where: 'Final Cluster Centers', meaning: 'Beri nama cluster berdasarkan rata-rata variabel pada pusat akhir.' },
        { label: 'Variabel pembeda', value: vs.map((v, i) => `${v.name} F = ${fmtNum(r.anova[i].F, 1, f)}`).join('; '), where: 'ANOVA', meaning: 'F besar = variabel paling membedakan cluster (hanya deskriptif).' },
      ],
      conclusion: `Kasus dikelompokkan ke dalam ${s.k} cluster dengan ${r.iterations} iterasi.`,
      cautions: ['Standarkan variabel (Descriptives → Save standardized values) bila satuannya berbeda.', 'Hasil bergantung pada pusat awal dan urutan kasus.', 'Jumlah cluster ditentukan peneliti; coba beberapa nilai k.'],
    }],
  };
}

// ======================================================================================
// Curve estimation
// ======================================================================================
export function runCurveFit(s: CurveSpec, ctx: Ctx): RunResult {
  const f = ctx.f;
  const yv = getVar(ctx, s.dep), xv = getVar(ctx, s.indep);
  const lw = listwise(ctx, [s.dep, s.indep]);
  if (lw.n < 4) return warn('Kasus valid terlalu sedikit.');
  const [y, x] = lw.cols;
  const fits = s.models.map((m) => { try { return curveEstimation(x, y, m); } catch { return null; } }).filter(Boolean) as ReturnType<typeof curveEstimation>[];
  if (!fits.length) return warn('Tidak ada model yang dapat diestimasi.');
  const nb = Math.max(...fits.map((c) => c.bs.length));
  const items: OutputItem[] = [];
  items.push(table('Model Description', [[E(), E()]], [[S('Model Name'), T('MOD_1')], [S('Dependent Variable'), T(yv.name)], [S('Equation'), T(fits.map((c) => CURVE_LABEL[c.model]).join(', '))], [S('Independent Variable'), T(xv.name)], [S('Constant'), T('Included')]]));
  items.push(table('Model Summary and Parameter Estimates', [[T('Equation'), T('Model Summary — R Square'), T('F'), T('df1'), T('df2'), T('Sig.'), T('Parameter Estimates — Constant'), ...Array.from({ length: nb }, (_, i) => T(`b${i + 1}`))]],
    fits.map((c) => [S(CURVE_LABEL[c.model]), N(c.r2, 3), N(c.F, 3), I(c.df1), I(c.df2), P(c.p, f.alpha), N(c.b0, 3), ...Array.from({ length: nb }, (_, i) => (i < c.bs.length ? N(c.bs[i], 3) : E()))]),
    [`Dependent Variable: ${vlabel(yv)}`, `The independent variable is ${vlabel(xv)}.`, ...(fits.some((c) => c.excluded) ? ['Beberapa kasus dikeluarkan dari model log/inverse karena nilai ≤ 0 atau 0.'] : [])], 'curve.summary', Object.fromEntries(fits.map((c) => [`${c.model}.r2`, c.r2]))));
  if (s.plot) {
    const lo = Math.min(...x), hi = Math.max(...x);
    const grid = Array.from({ length: 60 }, (_, i) => lo + ((hi - lo) * i) / 59);
    items.push(chart(vlabel(yv), { type: 'xy', series: [{ name: 'Observed', points: x.map((v, i) => ({ x: v, y: y[i] })), dots: true, noLine: true }, ...fits.map((c) => ({ name: CURVE_LABEL[c.model], points: grid.filter((g) => Number.isFinite(c.predict(g))).map((g) => ({ x: g, y: c.predict(g) })) }))], xLabel: vlabel(xv), yLabel: vlabel(yv) }));
  }
  const best = [...fits].sort((a, b) => b.r2 - a.r2)[0];
  return {
    items,
    interp: [{
      title: `Curve Estimation — ${vlabel(yv)} oleh ${vlabel(xv)}`,
      steps: fits.map((c) => ({ label: CURVE_LABEL[c.model], value: `R² = ${fmtNum(c.r2, 3, f)}; ${pText(c.p, f)}`, where: 'Model Summary and Parameter Estimates', meaning: c === best ? 'R² tertinggi di antara model yang dicoba.' : '' })),
      conclusion: `Model ${CURVE_LABEL[best.model]} paling sesuai (R² = ${fmtNum(best.r2, 3, f)}).`,
      cautions: ['Jangan memilih model hanya karena R² tertinggi — pertimbangkan teori, kesederhanaan, dan plot residual.', 'R² model berbasis ln(y) dihitung pada skala log.'],
    }],
  };
}

// ======================================================================================
// Nonparametric extra
// ======================================================================================
export function runNpBinom(s: NpBinomSpec, ctx: Ctx): RunResult {
  const f = ctx.f;
  const rows: VCell[][] = [];
  const interp: Interp[] = [];
  for (const id of s.vars) {
    const v = getVar(ctx, id);
    const xs = ctx.rows.map((r) => numVal(v, r[v.id])).filter((x): x is number => x !== null);
    let g1: number[], g2: number[], l1: string, l2: string;
    if (s.cut !== null) { g1 = xs.filter((x) => x <= s.cut!); g2 = xs.filter((x) => x > s.cut!); l1 = `<= ${fmtNum(s.cut, 2, f)}`; l2 = `> ${fmtNum(s.cut, 2, f)}`; }
    else {
      const u = [...new Set(xs)];
      if (u.length !== 2) { rows.push([S(v.name), T(`Variabel harus dikotomis (ditemukan ${u.length} nilai). Gunakan Cut point.`, { colSpan: 6 })]); continue; }
      const first = xs[0];
      g1 = xs.filter((x) => x === first); g2 = xs.filter((x) => x !== first);
      l1 = catLabel(v, first, f); l2 = catLabel(v, u.find((q) => q !== first)!, f);
    }
    const r = binomialTest(g1.length, g2.length, s.testProp);
    rows.push([S(v.name), S('Group 1'), S(l1), I(g1.length), N(r.obsProp1, 2), N(s.testProp, 2), P(r.p, f.alpha)], [S(''), S('Group 2'), S(l2), I(g2.length), N(r.obsProp2, 2), E(), E()], [S(''), S('Total'), E(), I(r.n), N(1, 2), E(), E()]);
    interp.push({ title: `Uji Binomial — ${v.name}`, steps: [{ label: 'Proporsi kelompok 1', value: `${fmtNum(r.obsProp1, 3, f)} vs test prop ${fmtNum(s.testProp, 2, f)}`, where: 'Binomial Test', meaning: r.label }, { label: r.label, value: pText(r.p, f), where: 'Binomial Test', meaning: r.p < f.alpha ? 'Proporsi berbeda bermakna dari nilai uji.' : 'Proporsi tidak berbeda bermakna dari nilai uji.' }], conclusion: `Proporsi ${l1} = ${fmtNum(r.obsProp1 * 100, 1, f)}% ${r.p < f.alpha ? 'berbeda bermakna' : 'tidak berbeda bermakna'} dari ${fmtNum(s.testProp * 100, 0, f)}%.`, cautions: ['Uji eksak; cocok untuk sampel kecil.', 'Bila test proportion ≠ 0,5, SPSS melaporkan p satu sisi.'] });
  }
  return { items: [table('Binomial Test', [[E(), E(), T('Category'), T('N'), T('Observed Prop.'), T('Test Prop.'), T('Exact Sig.')]], rows, [], 'np.binom')], interp };
}

export function runNpRuns(s: NpRunsSpec, ctx: Ctx): RunResult {
  const f = ctx.f;
  const res = s.vars.map((id) => { const v = getVar(ctx, id); const xs = ctx.rows.map((r) => numVal(v, r[v.id])).filter((x): x is number => x !== null); return { v, r: runsTest(xs, s.cut) }; });
  const cutName = typeof s.cut === 'number' ? 'Custom' : { median: 'Median', mean: 'Mean', mode: 'Mode' }[s.cut];
  const body: VCell[][] = [
    [S(`Test Value${'ᵃ'}`), ...res.map((x) => N(x.r.cut, 2))], [S('Cases < Test Value'), ...res.map((x) => I(x.r.below))], [S('Cases >= Test Value'), ...res.map((x) => I(x.r.above))],
    [S('Total Cases'), ...res.map((x) => I(x.r.total))], [S('Number of Runs'), ...res.map((x) => I(x.r.runs))], [S('Z'), ...res.map((x) => N(x.r.Z, 3))], [S('Asymp. Sig. (2-tailed)'), ...res.map((x) => P(x.r.p, f.alpha))],
  ];
  return {
    items: [table('Runs Test', [[E(), ...res.map((x) => T(x.v.name))]], body, [`a. ${cutName}`], 'np.runs')],
    interp: res.map(({ v, r }) => ({ title: `Runs Test — ${v.name}`, steps: [{ label: 'Jumlah runs', value: `${r.runs}; Z = ${fmtNum(r.Z, 3, f)}; ${pText(r.p, f)}`, where: 'Runs Test', meaning: r.p < f.alpha ? 'Urutan data tidak acak.' : 'Urutan data dapat dianggap acak.' }], conclusion: `Urutan nilai ${v.name} ${r.p < f.alpha ? 'tidak' : ''} acak terhadap ${cutName.toLowerCase()}.`.replace('  ', ' '), cautions: ['Urutan kasus di Data View menentukan hasil.'] })),
  };
}

export function runNpCochran(s: NpCochranSpec, ctx: Ctx): RunResult {
  const f = ctx.f;
  const vs = s.vars.map((id) => getVar(ctx, id));
  if (vs.length < 2) return warn('Minimal 2 variabel.');
  const lw = listwise(ctx, s.vars);
  if (s.test === 'kendallW') {
    const fr = friedman(lw.cols);
    const W = fr.chi2 / (fr.n * (vs.length - 1));
    return {
      items: [table('Ranks', [[E(), T('Mean Rank')]], vs.map((v, i) => [S(v.name), N(fr.meanRanks[i], 2)])), table('Test Statistics', [[E(), E()]], [[S('N'), I(fr.n)], [S("Kendall's Wᵃ"), N(W, 3)], [S('Chi-Square'), N(fr.chi2, 3)], [S('df'), I(fr.df)], [S('Asymp. Sig.'), P(fr.p, f.alpha)]], ["a. Kendall's Coefficient of Concordance"], 'np.kendallW', { W, p: fr.p })],
      interp: [{ title: "Kendall's W", steps: [{ label: "Kendall's W", value: `${fmtNum(W, 3, f)}; ${pText(fr.p, f)}`, where: 'Test Statistics', meaning: `Tingkat kesepakatan ${W >= 0.7 ? 'kuat' : W >= 0.3 ? 'sedang' : 'lemah'} (0 = tidak ada, 1 = sempurna).` }], conclusion: `Kesepakatan antar penilai ${fr.p < f.alpha ? 'bermakna' : 'tidak bermakna'} (W = ${fmtNum(W, 3, f)}).`, cautions: ['Baris = penilai (rater), kolom = objek yang dinilai.'] }],
    };
  }
  const bad = lw.cols.some((c) => c.some((x) => x !== 0 && x !== 1));
  if (bad) return warn("Cochran's Q memerlukan variabel dikotomis berkode 0 dan 1.");
  const q = cochranQ(lw.cols);
  return {
    items: [table('Frequencies', [[E(), T('Value — 0'), T('1')]], vs.map((v, i) => [S(v.name), I(q.counts[i].zero), I(q.counts[i].one)])), table('Test Statistics', [[E(), E()]], [[S('N'), I(q.n)], [S("Cochran's Q"), N(q.Q, 3, { sup: 'a' })], [S('df'), I(q.df)], [S('Asymp. Sig.'), P(q.p, f.alpha)]], ['a. 1 is treated as a success.'], 'np.cochran', { Q: q.Q, p: q.p })],
    interp: [{ title: "Cochran's Q", steps: [{ label: "Cochran's Q", value: `Q(${q.df}) = ${fmtNum(q.Q, 3, f)}; ${pText(q.p, f)}`, where: 'Test Statistics', meaning: q.p < f.alpha ? 'Proporsi "1" berbeda antar kondisi.' : 'Proporsi "1" tidak berbeda antar kondisi.' }], conclusion: `Proporsi keberhasilan ${q.p < f.alpha ? 'berbeda bermakna' : 'tidak berbeda bermakna'} di antara ${vs.length} pengukuran berpasangan.`, cautions: ['Lanjutkan dengan McNemar berpasangan (koreksi Bonferroni) bila signifikan.'] }],
  };
}

// ======================================================================================
// Reports
// ======================================================================================
export function runCaseSummaries(s: CaseSumSpec, ctx: Ctx): RunResult {
  const f = ctx.f;
  const vs = s.vars.map((id) => getVar(ctx, id));
  const gv = s.group ? getVar(ctx, s.group) : null;
  const items: OutputItem[] = [];
  const disp = (v: (typeof vs)[number], c: Cell) => (c === null || c === undefined || c === '' ? T('') : typeof c === 'number' && !valueLabel(v, c) ? N(c, v.decimals) : T(catLabel(v, c, f)));
  const groups = gv ? categories(ctx, gv.id).map((c) => ({ label: catLabel(gv, c as Cell, f), rows: ctx.rows.filter((r) => String(r[gv.id]) === String(c)) })) : [{ label: '', rows: ctx.rows }];
  if (s.showCases) {
    const body: VCell[][] = [];
    groups.forEach((g) => g.rows.slice(0, s.limit).forEach((row, i) => body.push([...(gv ? [S(i === 0 ? g.label : '')] : []), S(String(i + 1)), ...vs.map((v) => disp(v, row[v.id]))])));
    items.push(table('Case Summaries', [[...(gv ? [T(gv.name)] : []), E(), ...vs.map((v) => T(vlabel(v)))]], body, [`a. Limited to first ${s.limit} cases.`]));
  }
  const lbl = { n: 'N', mean: 'Mean', sd: 'Std. Deviation', median: 'Median', min: 'Minimum', max: 'Maximum', sum: 'Sum' };
  const st = (xs: number[], k: keyof typeof lbl) => (k === 'n' ? I(xs.length) : !xs.length ? E() : k === 'mean' ? N(mean(xs), 2) : k === 'sd' ? N(xs.length > 1 ? sd(xs) : null, 2) : k === 'median' ? N(median(xs), 2) : k === 'min' ? N(Math.min(...xs), 2) : k === 'max' ? N(Math.max(...xs), 2) : N(xs.reduce((a, b) => a + b, 0), 2));
  if (s.stats.length) {
    const body: VCell[][] = [];
    for (const g of [...groups, ...(gv ? [{ label: 'Total', rows: ctx.rows }] : [])]) s.stats.forEach((k, i) => body.push([...(gv ? [S(i === 0 ? g.label : '')] : []), S(lbl[k]), ...vs.map((v) => st(g.rows.map((r) => numVal(v, r[v.id])).filter((x): x is number => x !== null), k))]));
    items.push(table('Case Summaries — Statistics', [[...(gv ? [T(gv.name)] : []), E(), ...vs.map((v) => T(vlabel(v)))]], body));
  }
  return { items, interp: [] };
}

export function runCodebook(s: CodebookSpec, ctx: Ctx): RunResult {
  const f = ctx.f;
  const items: OutputItem[] = [];
  for (const id of s.vars) {
    const v = getVar(ctx, id);
    const body: VCell[][] = [
      [S('Standard Attributes'), S('Position'), T(String(ctx.ds.variables.indexOf(v) + 1))], [S(''), S('Label'), T(v.label || '<none>')], [S(''), S('Type'), T(v.type === 'numeric' ? 'Numeric' : 'String')],
      [S(''), S('Format'), T(v.type === 'numeric' ? `F${v.width}.${v.decimals}` : `A${v.width}`)], [S(''), S('Measurement'), T({ scale: 'Scale', ordinal: 'Ordinal', nominal: 'Nominal' }[v.measure])], [S(''), S('Role'), T('Input')],
    ];
    const xs = ctx.rows.map((r) => r[v.id]);
    const valid = xs.filter((c) => !isMissing(v, c) && c !== '' && c !== null);
    body.push([S('N'), S('Valid'), I(valid.length)], [S(''), S('Missing'), I(xs.length - valid.length)]);
    if (v.measure === 'scale' && v.type === 'numeric') {
      const nums = valid.filter((c): c is number => typeof c === 'number');
      body.push([S('Central Tendency and Dispersion'), S('Mean'), N(nums.length ? mean(nums) : null, 2)], [S(''), S('Standard Deviation'), N(nums.length > 1 ? sd(nums) : null, 3)], [S(''), S('Percentile 25'), N(nums.length ? [...nums].sort((a, b) => a - b)[Math.floor((nums.length - 1) * 0.25)] : null, 2)], [S(''), S('Percentile 50'), N(nums.length ? median(nums) : null, 2)], [S(''), S('Percentile 75'), N(nums.length ? [...nums].sort((a, b) => a - b)[Math.ceil((nums.length - 1) * 0.75)] : null, 2)]);
    } else {
      const counts = new Map<string, { c: Cell; n: number }>();
      valid.forEach((c) => { const k = String(c); counts.set(k, { c, n: (counts.get(k)?.n ?? 0) + 1 }); });
      [...counts.values()].sort((a, b) => (typeof a.c === 'number' && typeof b.c === 'number' ? a.c - b.c : String(a.c).localeCompare(String(b.c)))).forEach((x, i) => body.push([S(i === 0 ? 'Valid Values' : ''), S(`${x.c}${valueLabel(v, x.c) ? ` ${valueLabel(v, x.c)}` : ''}`), T(`${x.n} (${fmtNum((100 * x.n) / xs.length, 1, f)}%)`)]));
    }
    items.push(table(v.name, [[E(), E(), T('Value')]], body));
  }
  return { items, interp: [] };
}

// ======================================================================================
// Crosstabs: statistik tambahan (ordinal, kappa, eta) & lapisan (CMH)
// ======================================================================================
function crossTable(rows: Ctx['rows'], rv: ReturnType<typeof getVar>, cv: ReturnType<typeof getVar>, rc: Code[], cc: Code[]) {
  const tab = rc.map(() => cc.map(() => 0));
  for (const r of rows) {
    const a = r[rv.id], b = r[cv.id];
    if (isMissing(rv, a) || isMissing(cv, b)) continue;
    const i = rc.findIndex((x) => String(x) === String(a)), j = cc.findIndex((x) => String(x) === String(b));
    if (i >= 0 && j >= 0) tab[i][j]++;
  }
  return tab;
}

export function runCrossExtras(s: CrossSpec, ctx: Ctx): RunResult {
  const f = ctx.f;
  const items: OutputItem[] = [];
  const interp: Interp[] = [];
  for (const rid of s.rows) for (const cid of s.cols) {
    const rv = getVar(ctx, rid), cv = getVar(ctx, cid);
    const rc = categories(ctx, rid) as Code[], cc = categories(ctx, cid) as Code[];
    if (rc.length < 2 || cc.length < 2) continue;
    const tab = crossTable(ctx.rows, rv, cv, rc, cc);
    const title = `${vlabel(rv)} * ${vlabel(cv)}`;
    if (s.ordinal || s.eta) {
      const o = ordinalMeasures(tab);
      const dir: VCell[][] = [];
      if (s.ordinal) {
        dir.push([S('Ordinal by Ordinal'), S("Somers' d"), S('Symmetric'), N(o.somersSym.value, 3), N(o.somersSym.ase, 3), N(o.somersSym.t, 3), P(o.somersSym.p, f.alpha)]);
        dir.push([S(''), S(''), S(`${rv.name} Dependent`), N(o.somersRowDep.value, 3), N(o.somersRowDep.ase, 3), N(o.somersRowDep.t, 3), P(o.somersRowDep.p, f.alpha)]);
        dir.push([S(''), S(''), S(`${cv.name} Dependent`), N(o.somersColDep.value, 3), N(o.somersColDep.ase, 3), N(o.somersColDep.t, 3), P(o.somersColDep.p, f.alpha)]);
      }
      if (s.eta) {
        const rowGroups = (codes: Code[], other: Code[], byRow: boolean) => codes.map((_, i) => other.flatMap((oc, j) => Array(byRow ? tab[i][j] : tab[j][i]).fill(typeof oc === 'number' ? oc : j + 1)));
        const etaColDep = eta(rowGroups(rc, cc, true));
        const etaRowDep = eta(cc.map((_, j) => rc.flatMap((rcode, i) => Array(tab[i][j]).fill(typeof rcode === 'number' ? rcode : i + 1))));
        dir.push([S('Nominal by Interval'), S('Eta'), S(`${rv.name} Dependent`), N(etaRowDep, 3), E(), E(), E()], [S(''), S(''), S(`${cv.name} Dependent`), N(etaColDep, 3), E(), E(), E()]);
      }
      items.push(table(`Directional Measures — ${title}`, [[E(), E(), E(), T('Value'), T('Asymptotic Std. Errorᵃ'), T('Approximate Tᵇ'), T('Approximate Significance')]], dir, ['a. Not assuming the null hypothesis.', 'b. Using the asymptotic standard error assuming the null hypothesis.']));
      if (s.ordinal) {
        const sym: VCell[][] = [
          [S('Ordinal by Ordinal'), S("Kendall's tau-b"), N(o.tauB.value, 3), N(o.tauB.ase, 3), N(o.tauB.t, 3), P(o.tauB.p, f.alpha)],
          [S(''), S("Kendall's tau-c"), N(o.tauC.value, 3), N(o.tauC.ase, 3), N(o.tauC.t, 3), P(o.tauC.p, f.alpha)],
          [S(''), S('Gamma'), N(o.gamma.value, 3), N(o.gamma.ase, 3), N(o.gamma.t, 3), P(o.gamma.p, f.alpha)],
          ...(s.kappa && rc.length === cc.length ? (() => { const k = cohenKappa(tab); return [[S('Measure of Agreement'), S('Kappa'), N(k.value, 3), N(k.ase, 3), N(k.t, 3), P(k.p, f.alpha)]]; })() : []),
          [S('N of Valid Cases'), E(), I(tab.flat().reduce((a, b) => a + b, 0)), E(), E(), E()],
        ];
        items.push(table(`Symmetric Measures — ${title}`, [[E(), E(), T('Value'), T('Asymptotic Std. Errorᵃ'), T('Approximate Tᵇ'), T('Approximate Significance')]], sym, ['a. Not assuming the null hypothesis.', 'b. Using the asymptotic standard error assuming the null hypothesis.'], 'cross.ordinal', { gamma: o.gamma.value, tauB: o.tauB.value, pGamma: o.gamma.p }));
        interp.push({ title: `Asosiasi ordinal — ${title}`, steps: [
          { label: 'Gamma', value: `${fmtNum(o.gamma.value, 3, f)}; ${pText(o.gamma.p, f)}`, where: 'Symmetric Measures', meaning: `Arah ${o.gamma.value >= 0 ? 'positif' : 'negatif'}; kekuatan ${Math.abs(o.gamma.value) < 0.3 ? 'lemah' : Math.abs(o.gamma.value) < 0.6 ? 'sedang' : 'kuat'}.` },
          { label: "Kendall's tau-b", value: `${fmtNum(o.tauB.value, 3, f)}; ${pText(o.tauB.p, f)}`, where: 'Symmetric Measures', meaning: 'Koreksi untuk ties; cocok untuk tabel persegi.' },
          { label: "Somers' d", value: `${fmtNum(o.somersColDep.value, 3, f)} (${cv.name} dependen)`, where: 'Directional Measures', meaning: 'Versi asimetris; gunakan bila ada variabel dependen yang jelas.' },
        ], conclusion: `Terdapat asosiasi ordinal ${o.gamma.p < f.alpha ? 'yang bermakna' : 'yang tidak bermakna'} antara ${rv.name} dan ${cv.name} (γ = ${fmtNum(o.gamma.value, 3, f)}).`, cautions: ['Gamma, tau, dan Somers hanya bermakna bila kedua variabel ordinal dengan kode berurutan.'] });
      }
    }
    if (s.kappa && !s.ordinal) {
      if (rc.length !== cc.length) items.push(text('Warnings', 'Kappa memerlukan tabel persegi dengan kategori yang sama di baris dan kolom.', 'warning'));
      else {
        const k = cohenKappa(tab);
        items.push(table(`Symmetric Measures — ${title}`, [[E(), E(), T('Value'), T('Asymptotic Std. Errorᵃ'), T('Approximate Tᵇ'), T('Approximate Significance')]], [[S('Measure of Agreement'), S('Kappa'), N(k.value, 3), N(k.ase, 3), N(k.t, 3), P(k.p, f.alpha)], [S('N of Valid Cases'), E(), I(tab.flat().reduce((a, b) => a + b, 0)), E(), E(), E()]], ['a. Not assuming the null hypothesis.', 'b. Using the asymptotic standard error assuming the null hypothesis.'], 'cross.kappa', { kappa: k.value, p: k.p }));
        interp.push({ title: `Cohen's Kappa — ${title}`, steps: [{ label: 'Kappa', value: `${fmtNum(k.value, 3, f)}; ${pText(k.p, f)}`, where: 'Symmetric Measures', meaning: `Kesepakatan ${k.value < 0.2 ? 'buruk/ringan' : k.value < 0.4 ? 'cukup (fair)' : k.value < 0.6 ? 'sedang (moderate)' : k.value < 0.8 ? 'baik (substantial)' : 'sangat baik (almost perfect)'} menurut Landis & Koch.` }], conclusion: `Kesepakatan antara ${rv.name} dan ${cv.name}: κ = ${fmtNum(k.value, 3, f)}.`, cautions: ['Kappa dipengaruhi prevalensi; laporkan juga persentase kesepakatan.'] });
      }
    }
  }
  return { items, interp };
}

export function runCrossLayers(s: CrossSpec, ctx: Ctx, base: (s: CrossSpec, c: Ctx) => RunResult): RunResult {
  const f = ctx.f;
  const out: RunResult = { items: [], interp: [] };
  for (const lid of s.layers ?? []) {
    const lv = getVar(ctx, lid);
    const lc = categories(ctx, lid) as Code[];
    const sub = { ...s, layers: [] };
    for (const code of lc) {
      const cx: Ctx = { ...ctx, rows: ctx.rows.filter((r) => String(r[lv.id]) === String(code)), warnings: [] };
      const r = base(sub, cx);
      const lab = `${lv.name} = ${catLabel(lv, code as Cell, f)}`;
      r.items.forEach((it) => (it.title = `${it.title}  [${lab}]`));
      r.interp.forEach((it) => (it.title = `${it.title} — ${lab}`));
      out.items.push(...r.items); out.interp.push(...r.interp);
    }
    if (!s.cmh) continue;
    for (const rid of s.rows) for (const cid of s.cols) {
      const rv = getVar(ctx, rid), cv = getVar(ctx, cid);
      const rc = categories(ctx, rid) as Code[], cc = categories(ctx, cid) as Code[];
      if (rc.length !== 2 || cc.length !== 2) { out.items.push(text('Warnings', `Statistik Cochran-Mantel-Haenszel hanya untuk tabel 2×2 per lapisan (${rv.name} × ${cv.name}).`, 'warning')); continue; }
      const tabs = lc.map((code) => crossTable(ctx.rows.filter((r) => String(r[lv.id]) === String(code)), rv, cv, rc, cc));
      const c = cmh(tabs);
      out.items.push(table('Tests of Homogeneity of the Odds Ratio', [[E(), T('Chi-Squared'), T('df'), T('Asymptotic Significance (2-sided)')]], [[S('Breslow-Day'), N(c.breslowDay.chi2, 3), I(c.breslowDay.df), P(c.breslowDay.p, f.alpha)], [S("Tarone's"), N(c.tarone.chi2, 3), I(c.tarone.df), P(c.tarone.p, f.alpha)]]));
      out.items.push(table('Tests of Conditional Independence', [[E(), T('Chi-Squared'), T('df'), T('Asymptotic Significance (2-sided)')]], [[S("Cochran's"), N(c.cochran.chi2, 3), I(1), P(c.cochran.p, f.alpha)], [S('Mantel-Haenszel'), N(c.mh.chi2, 3), I(1), P(c.mh.p, f.alpha)]], ['Under the conditional independence assumption, Cochran\'s statistic is asymptotically distributed as a 1 df chi-squared distribution, only if the number of strata is fixed, while the Mantel-Haenszel statistic is always asymptotically distributed as a 1 df chi-squared distribution. Note that the continuity correction is removed from the Mantel-Haenszel statistic when the sum of the differences between the observed and the expected is 0.']));
      out.items.push(table('Mantel-Haenszel Common Odds Ratio Estimate', [[E(), E(), E(), T('Value')]], [
        [S('Estimate'), E(), E(), N(c.or, 3)], [S('ln(Estimate)'), E(), E(), N(c.lnOr, 3)], [S('Std. Error of ln(Estimate)'), E(), E(), N(c.seLnOr, 3)], [S('Asymptotic Significance (2-sided)'), E(), E(), P(c.pOr, f.alpha)],
        [S('Asymptotic 95% Confidence Interval'), S('Common Odds Ratio'), S('Lower Bound'), N(c.orLow, 3)], [S(''), S(''), S('Upper Bound'), N(c.orHigh, 3)], [S(''), S('ln(Common Odds Ratio)'), S('Lower Bound'), N(c.lnLow, 3)], [S(''), S(''), S('Upper Bound'), N(c.lnHigh, 3)],
      ], ['The Mantel-Haenszel common odds ratio estimate is asymptotically normally distributed under the common odds ratio of 1.000 assumption. So is the natural log of the estimate.'], 'cross.cmh', { or: c.or, p: c.mh.p, bd: c.breslowDay.p }));
      out.interp.push({ title: `Cochran-Mantel-Haenszel — ${rv.name} × ${cv.name} dikontrol ${lv.name}`, steps: [
        { label: 'Breslow-Day', value: pText(c.breslowDay.p, f), where: 'Tests of Homogeneity of the Odds Ratio', meaning: c.breslowDay.p < f.alpha ? `OR berbeda antar lapisan ${lv.name} → ada modifikasi efek (interaksi); laporkan OR per lapisan.` : 'OR homogen antar lapisan → OR gabungan Mantel-Haenszel layak dipakai.' },
        { label: 'Mantel-Haenszel χ²', value: `${fmtNum(c.mh.chi2, 3, f)}; ${pText(c.mh.p, f)}`, where: 'Tests of Conditional Independence', meaning: c.mh.p < f.alpha ? 'Hubungan tetap bermakna setelah dikontrol variabel lapisan.' : 'Hubungan tidak bermakna setelah dikontrol.' },
        { label: 'OR Mantel-Haenszel', value: `${fmtNum(c.or, 3, f)} (95% CI ${fmtNum(c.orLow, 3, f)}–${fmtNum(c.orHigh, 3, f)})`, where: 'Mantel-Haenszel Common Odds Ratio Estimate', meaning: 'OR yang sudah disesuaikan (adjusted) terhadap variabel lapisan — bandingkan dengan OR kasar untuk menilai confounding.' },
      ], conclusion: `Setelah mengontrol ${lv.name}, OR = ${fmtNum(c.or, 2, f)} (${pText(c.mh.p, f)}).`, report: `“Analisis stratifikasi Mantel-Haenszel dengan kontrol ${lv.name} menghasilkan OR = ${fmtNum(c.or, 2, f)} (95% CI ${fmtNum(c.orLow, 2, f)}–${fmtNum(c.orHigh, 2, f)}; ${pText(c.mh.p, f)}); uji Breslow-Day ${pText(c.breslowDay.p, f)}.”`, cautions: ['Bila OR kasar dan OR adjusted berbeda > 10%, variabel lapisan kemungkinan confounder.'] });
    }
  }
  return out;
}

// ======================================================================================
// Regresi linear Stepwise/Forward/Backward & logistik Forward/Backward LR
// ======================================================================================
export function runLinRegStep(s: LinRegSpec, ctx: Ctx): RunResult {
  const f = ctx.f;
  const dv = getVar(ctx, s.dep);
  const ivs = s.indeps.map((id) => getVar(ctx, id));
  const lw = listwise(ctx, [s.dep, ...s.indeps]);
  if (lw.n <= ivs.length + 1) return warn(`Jumlah kasus valid (${lw.n}) terlalu sedikit.`);
  const method = s.method as 'stepwise' | 'forward' | 'backward';
  const res = stepwiseRegression(lw.cols[0], lw.cols.slice(1), ivs.map((v) => v.name), method, 0.05, 0.1, s.ciLevel / 100);
  const M = res.models;
  const methodLbl = { stepwise: 'Stepwise (Criteria: Probability-of-F-to-enter <= .050, Probability-of-F-to-remove >= .100).', forward: 'Forward (Criterion: Probability-of-F-to-enter <= .050)', backward: 'Backward (criterion: Probability of F-to-remove >= .100).' }[method];
  if (!M.length) return { items: [text('Warnings', 'No variables were entered into the equation. (Tidak ada prediktor yang memenuhi kriteria PIN = 0,05.)', 'warning')], interp: [{ title: `Regresi ${method}`, steps: [], conclusion: 'Tidak ada prediktor yang bermakna untuk dimasukkan.', cautions: [] }] };
  const preds = (m: typeof M[number]) => `(Constant), ${m.vars.map((v) => ivs[v].name).join(', ')}`;
  const items: OutputItem[] = [];
  items.push(table('Variables Entered/Removed', [[T('Model'), T('Variables Entered'), T('Variables Removed'), T('Method')]], M.map((m, i) => [S(String(i + 1)), T(i === 0 && method === 'backward' ? ivs.map((v) => v.name).join(', ') : m.entered ?? '.'), T(m.removed ?? '.'), T(i === 0 && method === 'backward' ? 'Enter' : methodLbl)]), [`a. Dependent Variable: ${vlabel(dv)}`]));
  items.push(table('Model Summary', [[T('Model'), T('R'), T('R Square'), T('Adjusted R Square'), T('Std. Error of the Estimate'), ...(s.r2change ? [T('R Square Change'), T('F Change'), T('df1'), T('df2'), T('Sig. F Change')] : []), ...(s.durbin ? [T('Durbin-Watson')] : [])]],
    M.map((m, i) => [S(String(i + 1)), N(m.reg.R, 3), N(m.reg.R2, 3), N(m.reg.adjR2, 3), N(m.reg.see, 3), ...(s.r2change ? [N(m.r2Change, 3), N(m.fChange, 3), I(m.df1), I(m.df2), P(m.pChange, f.alpha)] : []), ...(s.durbin ? [i === M.length - 1 ? N(m.reg.durbinWatson, 3) : E()] : [])]),
    M.map((m, i) => `${String.fromCharCode(97 + i)}. Predictors: ${preds(m)}`), 'reg.summary', { R2: M[M.length - 1].reg.R2 }));
  items.push(table('ANOVA', [[T('Model'), E(), T('Sum of Squares'), T('df'), T('Mean Square'), T('F'), T('Sig.')]], M.flatMap((m, i) => [
    [S(String(i + 1)), S('Regression'), N(m.reg.ssReg, 3), I(m.reg.dfReg), N(m.reg.msReg, 3), N(m.reg.F, 3), P(m.reg.p, f.alpha)], [S(''), S('Residual'), N(m.reg.ssRes, 3), I(m.reg.dfRes), N(m.reg.msRes, 3), E(), E()], [S(''), S('Total'), N(m.reg.ssTot, 3), I(m.reg.n - 1), E(), E(), E()],
  ]), [`a. Dependent Variable: ${vlabel(dv)}`]));
  items.push(table('Coefficients', [[T('Model'), E(), T('B'), T('Std. Error'), T('Beta'), T('t'), T('Sig.'), ...(s.ci ? [T(`${s.ciLevel}% CI Lower`), T('Upper')] : []), ...(s.collinearity ? [T('Tolerance'), T('VIF')] : [])]],
    M.flatMap((m, i) => m.reg.coefs.map((c, j) => [S(j === 0 ? String(i + 1) : ''), S(c.name), N(c.B, 3), N(c.se, 3), c.beta === null ? E() : N(c.beta, 3), N(c.t, 3), P(c.p, f.alpha), ...(s.ci ? [N(c.ciLow, 3), N(c.ciHigh, 3)] : []), ...(s.collinearity ? (j === 0 ? [E(), E()] : [N(c.tolerance, 3), N(c.vif, 3)]) : [])])),
    [`a. Dependent Variable: ${vlabel(dv)}`], 'reg.coef', Object.fromEntries(M[M.length - 1].reg.coefs.flatMap((c) => [[`${c.name}.B`, c.B], [`${c.name}.p`, c.p]]))));
  if (res.excluded.length) items.push(table('Excluded Variables', [[T('Model'), E(), T('Beta In'), T('t'), T('Sig.'), T('Partial Correlation'), T('Collinearity Statistics — Tolerance')]],
    res.excluded.map((e, i, arr) => [S(i === 0 || arr[i - 1].model !== e.model ? String(e.model) : ''), S(ivs[e.varIdx].name), N(e.betaIn, 3), N(e.t, 3), P(e.p, f.alpha), N(e.partial, 3), N(e.tolerance, 3)]), [`a. Dependent Variable: ${vlabel(dv)}`]));
  const last = M[M.length - 1];
  return {
    items,
    interp: [{
      title: `Regresi linear ${method} — ${vlabel(dv)}`,
      steps: [
        { label: 'Urutan model', value: M.map((m, i) => `Model ${i + 1}: ${m.entered ? `+${m.entered}` : m.removed ? `−${m.removed}` : 'semua'}`).join('; '), where: 'Variables Entered/Removed', meaning: 'Prediktor dimasukkan/dikeluarkan berdasarkan probabilitas F (PIN 0,05; POUT 0,10).' },
        { label: 'Model akhir', value: `R² = ${fmtNum(last.reg.R2, 3, f)}; F = ${fmtNum(last.reg.F, 2, f)}; ${pText(last.reg.p, f)}`, where: `Model Summary & ANOVA, Model ${M.length}`, meaning: `Model akhir menjelaskan ${fmtNum(last.reg.R2 * 100, 1, f)}% variasi ${vlabel(dv)}.` },
        ...last.reg.coefs.slice(1).map((c) => ({ label: `Koefisien ${c.name}`, value: `B = ${fmtNum(c.B, 3, f)}; β = ${fmtNum(c.beta, 3, f)}; ${pText(c.p, f)}`, where: `Coefficients, Model ${M.length}`, meaning: `Setiap kenaikan 1 unit ${c.name} → ${vlabel(dv)} ${c.B >= 0 ? 'naik' : 'turun'} ${fmtNum(Math.abs(c.B), 3, f)} (prediktor lain konstan).` })),
      ],
      conclusion: `Prediktor yang bertahan pada model akhir: ${last.vars.map((v) => ivs[v].name).join(', ')}.`,
      report: `“Regresi linear metode ${method} menghasilkan model akhir dengan prediktor ${last.vars.map((v) => ivs[v].name).join(', ')} (R² = ${fmtNum(last.reg.R2, 3, f)}; F(${last.reg.dfReg}, ${last.reg.dfRes}) = ${fmtNum(last.reg.F, 2, f)}; ${pText(last.reg.p, f)}).”`,
      cautions: ['Metode stepwise bersifat data-driven: hasil tidak stabil dan p-value terlalu optimistis; utamakan pemilihan prediktor berbasis teori.', 'Periksa asumsi residual dan multikolinearitas pada model akhir.'],
    }],
  };
}

export function runLogisticStep(s: LogitSpec, ctx: Ctx): RunResult {
  const f = ctx.f;
  const dv = getVar(ctx, s.dep);
  const lw = listwise(ctx, [s.dep, ...s.covs]);
  const codes = [...new Set(lw.cols[0])].sort((a, b) => a - b);
  if (codes.length !== 2) return warn(`Variabel dependen "${dv.name}" harus tepat dua kategori.`);
  const y = lw.cols[0].map((v) => (v === codes[1] ? 1 : 0));
  const names: string[] = [], cols: number[][] = [];
  s.covs.forEach((id, k) => {
    const v = getVar(ctx, id);
    const raw = lw.cols[k + 1];
    const cat = s.categorical.find((c) => c.id === id);
    if (!cat) { names.push(v.name); cols.push(raw); return; }
    const levels = [...new Set(raw)].sort((a, b) => a - b);
    const ref = cat.ref === 'first' ? levels[0] : levels[levels.length - 1];
    levels.filter((l) => l !== ref).forEach((lv, i) => { names.push(`${v.name}(${i + 1})`); cols.push(raw.map((x) => (x === lv ? 1 : 0))); });
  });
  let res;
  try { res = logisticStepwise(y, cols, names, s.method as 'forwardLR' | 'backwardLR'); } catch (e) { return warn((e as Error).message); }
  const steps = res.steps.filter((st) => st.fit);
  if (!steps.length) return { items: [text('Warnings', 'No variables were entered into the equation (skor tidak memenuhi PIN = 0,05).', 'warning')], interp: [] };
  const null2LL = steps[0].fit!.null2LL;
  const items: OutputItem[] = [];
  items.push(table('Omnibus Tests of Model Coefficients', [[E(), E(), T('Chi-square'), T('df'), T('Sig.')]], steps.flatMap((st, i) => {
    const m = st.fit!;
    const stepChi = Number.isFinite(st.chi2Step) ? st.chi2Step : m.chi2;
    return [[S(`Step ${i + 1}`), S('Step'), N(stepChi, 3), I(Number.isFinite(st.chi2Step) ? st.dfStep : m.df), P(Number.isFinite(st.pStep) ? st.pStep : m.p, f.alpha)], [S(''), S('Block'), N(m.chi2, 3), I(m.df), P(m.p, f.alpha)], [S(''), S('Model'), N(m.chi2, 3), I(m.df), P(m.p, f.alpha)]];
  }), [`Method = ${s.method === 'forwardLR' ? 'Forward Stepwise (Likelihood Ratio)' : 'Backward Stepwise (Likelihood Ratio)'}`, 'A negative Chi-squares value indicates that the Chi-squares value has decreased from the previous step.']));
  items.push(table('Model Summary', [[T('Step'), T('-2 Log likelihood'), T('Cox & Snell R Square'), T('Nagelkerke R Square')]], steps.map((st, i) => [S(String(i + 1)), N(st.fit!.model2LL, 3), N(st.fit!.coxSnell, 3), N(st.fit!.nagelkerke, 3)]), [`Null -2 Log likelihood = ${fmtNum(null2LL, 3, f)}`]));
  items.push(table('Variables in the Equation', [[E(), E(), T('B'), T('S.E.'), T('Wald'), T('df'), T('Sig.'), T('Exp(B)')]], steps.flatMap((st, i) => st.fit!.coefs.map((c, j) => [S(j === 0 ? `Step ${i + 1}ᵃ` : ''), S(c.name), N(c.B, 3), N(c.se, 3), N(c.wald, 3), I(c.df), P(c.p, f.alpha), N(c.expB, 3)])),
    steps.map((st, i) => `${String.fromCharCode(97 + i)}. ${st.action}.`), 'logit.coef', Object.fromEntries(steps[steps.length - 1].fit!.coefs.flatMap((c) => [[`${c.name}.OR`, c.expB], [`${c.name}.p`, c.p]]))));
  const last = steps[steps.length - 1].fit!;
  return {
    items,
    interp: [{
      title: `Regresi logistik ${s.method === 'forwardLR' ? 'Forward LR' : 'Backward LR'} — ${vlabel(dv)}`,
      steps: [
        { label: 'Langkah', value: steps.map((st, i) => `Step ${i + 1}: ${st.action}`).join('; '), where: 'Catatan kaki Variables in the Equation', meaning: 'Masuk berdasarkan uji skor (PIN 0,05), keluar berdasarkan likelihood ratio (POUT 0,10).' },
        { label: 'Model akhir', value: `χ² = ${fmtNum(last.chi2, 3, f)}; ${pText(last.p, f)}; Nagelkerke R² = ${fmtNum(last.nagelkerke, 3, f)}`, where: 'Omnibus Tests & Model Summary (step terakhir)', meaning: 'Kemampuan model akhir dibanding model kosong.' },
        ...last.coefs.filter((c) => c.name !== 'Constant').map((c) => ({ label: `OR ${c.name}`, value: `${fmtNum(c.expB, 3, f)}; ${pText(c.p, f)}`, where: 'Variables in the Equation (step terakhir)', meaning: `Odds ${vlabel(dv)} ${c.expB >= 1 ? `${fmtNum(c.expB, 2, f)}× lebih besar` : `${fmtNum(1 / c.expB, 2, f)}× lebih kecil`} per kenaikan 1 unit/kategori ${c.name}.` })),
      ],
      conclusion: `Prediktor pada model akhir: ${last.coefs.filter((c) => c.name !== 'Constant').map((c) => c.name).join(', ')}.`,
      cautions: ['Seleksi otomatis sebaiknya hanya untuk eksplorasi; model konfirmatori disusun berdasarkan teori/kerangka konsep.'],
    }],
  };
}
