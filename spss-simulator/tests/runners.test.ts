// Uji integrasi: setiap prosedur menghasilkan output dinamis tanpa error dan angka sesuai PDF.
import { describe, expect, it } from 'vitest';
import { loadCase } from '../src/data/datasets';
import { runAnalysis } from '../src/analysis/run';
import { DEFAULT_FORMAT, PivotTable, cellText } from '../src/analysis/output';
import { Dataset } from '../src/data/types';
import { AnalysisSpec } from '../src/analysis/specs';
import { computeVariable, recodeDifferent, selectCases, sortCases, identifyDuplicates, autoRecode } from '../src/data/transform';
import { parseCSV, datasetFromMatrix } from '../src/data/io';

const id = (d: Dataset, n: string) => d.variables.find((v) => v.name === n)!.id;
const tbl = (g: ReturnType<typeof runAnalysis>['group'], key: string) => g.items.find((i) => i.kind === 'table' && i.key === key) as PivotTable;
const noErr = (g: ReturnType<typeof runAnalysis>['group']) => expect(g.items.filter((i) => i.kind === 'text' && i.title === 'Error')).toHaveLength(0);
const allStats = { mean: true, median: true, mode: true, sum: true, sd: true, variance: true, range: true, min: true, max: true, se: true, skew: true, kurt: true, quartiles: true };

describe('Runners', () => {
  it('frequencies/descriptives/explore', () => {
    const A = loadCase('A');
    const g = runAnalysis({ proc: 'frequencies', vars: [id(A, 'jk'), id(A, 'imt')], showTables: true, stats: allStats, chart: 'histogram', normalCurve: true }, A, DEFAULT_FORMAT).group;
    noErr(g);
    expect(tbl(g, 'freq.statistics').values!['imt.mean']).toBeCloseTo(24.625, 3);
    expect(g.interp.length).toBeGreaterThan(0);
    const e = runAnalysis({ proc: 'explore', deps: [id(A, 'imt'), id(A, 'crp')], factors: [], display: 'both', descriptives: true, ci: 95, outliers: false, percentiles: false, boxplot: 'together', stemleaf: false, histogram: true, normality: true }, A, DEFAULT_FORMAT).group;
    noErr(e);
    const nt = tbl(e, 'explore.normality');
    expect(cellText(nt.body[0][3], DEFAULT_FORMAT)).toBe('0,200*');
    expect(nt.values!['crp.swp']).toBeCloseTo(0.005, 3);
    const d = runAnalysis({ proc: 'descriptives', vars: [id(A, 'imt'), id(A, 'sistolik')], stats: { mean: true, sum: false, sd: true, variance: false, range: false, min: true, max: true, se: false, skew: false, kurt: false }, saveZ: true }, A, DEFAULT_FORMAT);
    noErr(d.group);
    expect(d.mutate).toBeDefined();
    expect(d.mutate!(A).variables.some((v) => v.name === 'Zimt')).toBe(true);
  });
  it('explore by factor + split file', () => {
    const B = loadCase('B');
    const e = runAnalysis({ proc: 'explore', deps: [id(B, 'hb')], factors: [id(B, 'jk')], display: 'both', descriptives: true, ci: 95, outliers: false, percentiles: false, boxplot: 'together', stemleaf: false, histogram: true, normality: true }, B, DEFAULT_FORMAT).group;
    noErr(e);
    expect(tbl(e, 'explore.normality').values!['hb.Laki-laki.swp']).toBeCloseTo(0.434, 3);
    const split = { ...B, splitVars: [id(B, 'jk')], splitMode: 'organize' as const };
    const f = runAnalysis({ proc: 'descriptives', vars: [id(B, 'hb')], stats: { mean: true, sum: false, sd: true, variance: false, range: false, min: true, max: true, se: false, skew: false, kurt: false }, saveZ: false }, split, DEFAULT_FORMAT).group;
    expect(f.items.filter((i) => i.kind === 'table').length).toBe(2);
  });
  it('t-tests, anova, nonparametric', () => {
    const B = loadCase('B');
    const t = runAnalysis({ proc: 'ttestInd', vars: [id(B, 'hb')], group: id(B, 'jk'), g1: 1, g2: 2, ci: 95 }, B, DEFAULT_FORMAT).group;
    noErr(t);
    expect(tbl(t, 'ttest.independent').values!.p).toBeCloseTo(0.013, 3);
    expect(t.interp[0].report).toContain('p = 0,013');
    const bad = runAnalysis({ proc: 'ttestInd', vars: [id(B, 'hb')], group: id(B, 'jk'), g1: 1, g2: 3, ci: 95 }, B, DEFAULT_FORMAT).group;
    expect(bad.items[0].kind).toBe('text');
    const C = loadCase('C');
    const p = runAnalysis({ proc: 'ttestPaired', pairs: [[id(C, 'hb_sebelum'), id(C, 'hb_sesudah')]], ci: 95 }, C, DEFAULT_FORMAT).group;
    noErr(p);
    expect(p.interp[0].report).toContain('p < 0,001');
    const D = loadCase('D');
    const o = runAnalysis({ proc: 'oneway', deps: [id(D, 'kolesterol')], factor: id(D, 'diet'), descriptive: true, homogeneity: true, welch: true, posthoc: ['tukey', 'gameshowell', 'bonferroni', 'scheffe', 'lsd'], alpha: 0.05, meansPlot: true }, D, DEFAULT_FORMAT).group;
    noErr(o);
    expect(tbl(o, 'posthoc.tukey').values!['0-2']).toBeCloseTo(0.01, 2);
    const E = loadCase('E');
    noErr(runAnalysis({ proc: 'np2ind', vars: [id(E, 'crp')], group: id(E, 'kelompok'), g1: 1, g2: 2, mw: true, exact: true }, E, DEFAULT_FORMAT).group);
    const F = loadCase('F');
    noErr(runAnalysis({ proc: 'np2rel', pairs: [[id(F, 'crp_sebelum'), id(F, 'crp_sesudah')]], wilcoxon: true, sign: true, mcnemar: false }, F, DEFAULT_FORMAT).group);
    const G = loadCase('G');
    noErr(runAnalysis({ proc: 'npKind', vars: [id(G, 'il6')], group: id(G, 'derajat'), min: 1, max: 3, kw: true, pairwise: true }, G, DEFAULT_FORMAT).group);
    noErr(runAnalysis({ proc: 'npKS', vars: [id(G, 'il6')] }, G, DEFAULT_FORMAT).group);
    noErr(runAnalysis({ proc: 'npChisq', vars: [id(G, 'derajat')], expected: 'equal' }, G, DEFAULT_FORMAT).group);
    noErr(runAnalysis({ proc: 'means', deps: [id(G, 'il6')], indep: [id(G, 'derajat')], anova: true }, G, DEFAULT_FORMAT).group);
    noErr(runAnalysis({ proc: 'ttest1', vars: [id(G, 'il6')], testValue: 5, ci: 95 }, G, DEFAULT_FORMAT).group);
  });
  it('crosstabs with weights, logistic', () => {
    const H = loadCase('H');
    const w = { ...H, weightVar: id(H, 'frekuensi') };
    const c = runAnalysis({ proc: 'crosstabs', rows: [id(H, 'jk')], cols: [id(H, 'anemia')], chisq: true, phi: true, risk: true, mcnemar: false, observed: true, expected: true, rowPct: true, colPct: false, totalPct: false, residuals: false, bar: true }, w, DEFAULT_FORMAT).group;
    noErr(c);
    expect(tbl(c, 'crosstab.chisq').values!.chi2).toBeCloseTo(9.89, 2);
    expect(tbl(c, 'crosstab.risk').values!.or).toBeCloseTo(0.25, 3);
    const unweighted = runAnalysis({ proc: 'crosstabs', rows: [id(H, 'jk')], cols: [id(H, 'anemia')], chisq: true, phi: false, risk: false, mcnemar: false, observed: true, expected: false, rowPct: false, colPct: false, totalPct: false, residuals: false, bar: false }, H, DEFAULT_FORMAT).group;
    expect(unweighted.items.some((i) => i.kind === 'text' && i.text.includes('Weight Cases'))).toBe(true);
    const J = loadCase('J');
    const lj = runAnalysis({ proc: 'logistic', dep: id(J, 'hipertensi'), covs: [id(J, 'merokok')], categorical: [{ id: id(J, 'merokok'), ref: 'first' }], ciExp: true, ciLevel: 95, hosmer: true, cut: 0.5 }, { ...J, weightVar: id(J, 'frekuensi') }, DEFAULT_FORMAT).group;
    noErr(lj);
    expect(tbl(lj, 'logit.vars').values!['merokok(1).expB']).toBeCloseTo(4.5, 3);
  });
  it('correlations, regression, reliability, graphs, sample size', () => {
    const R = loadCase('R');
    const cr = runAnalysis({ proc: 'corr', vars: [id(R, 'imt'), id(R, 'sistolik'), id(R, 'usia')], pearson: true, kendall: true, spearman: true, tails: 'two', flag: true }, R, DEFAULT_FORMAT).group;
    noErr(cr);
    noErr(runAnalysis({ proc: 'partial', vars: [id(R, 'imt'), id(R, 'sistolik')], controls: [id(R, 'usia')], tails: 'two', zeroOrder: true }, R, DEFAULT_FORMAT).group);
    const lr = runAnalysis({ proc: 'linreg', dep: id(R, 'sistolik'), indeps: [id(R, 'imt'), id(R, 'usia'), id(R, 'aktivitas')], ci: true, ciLevel: 95, descriptives: true, collinearity: true, durbin: true, plotZ: true, plotHist: true, plotPP: true, saveResid: true, savePred: true }, R, DEFAULT_FORMAT);
    noErr(lr.group);
    expect(tbl(lr.group, 'reg.summary').values!.adjR2).toBeCloseTo(0.807, 3);
    const after = lr.mutate!(R);
    expect(after.variables.map((v) => v.name)).toContain('RES_1');
    const K = loadCase('K');
    const rel = runAnalysis({ proc: 'reliability', items: ['P1', 'P2', 'P3', 'P4', 'P5', 'P6'].map((n) => id(K, n)), model: 'alpha', itemDesc: true, scaleDesc: true, ifDeleted: true, interItem: true, scaleLabel: 'Sikap' }, K, DEFAULT_FORMAT).group;
    noErr(rel);
    expect(tbl(rel, 'rel.alpha').values!.alpha).toBeCloseTo(0.852, 3);
    for (const g of [
      { proc: 'graph', type: 'histogram', x: id(R, 'imt'), normal: true },
      { proc: 'graph', type: 'boxplot', y: id(R, 'sistolik') },
      { proc: 'graph', type: 'scatter', x: id(R, 'imt'), y: id(R, 'sistolik'), fitLine: true },
      { proc: 'qq', vars: [id(R, 'imt')] },
    ] as AnalysisSpec[]) noErr(runAnalysis(g, R, DEFAULT_FORMAT).group);
    const ss = runAnalysis({ proc: 'samplesize', method: 'twoMeans', params: { sigma: 15, delta: 10, Za: 1.96, Zb: 0.84 }, dropout: 0.1 }, R, DEFAULT_FORMAT).group;
    expect(tbl(ss, 'samplesize').values!.final).toBe(40);
  });
});

describe('Transform & IO', () => {
  it('compute, recode, select, sort, duplicates, autorecode', () => {
    const C = loadCase('C');
    const c = computeVariable(C, { target: 'selisih', expression: 'hb_sesudah - hb_sebelum' }).ds;
    const sv = c.variables.find((v) => v.name === 'selisih')!;
    expect(c.rows[0][sv.id]).toBeCloseTo(1.3, 6);
    expect(() => computeVariable(C, { target: 'x y', expression: '1' })).toThrow();
    const X = loadCase('X1');
    const r = recodeDifferent(X, [{ sourceId: id(X, 'pretest'), name: 'kat_pre', label: 'Kategori pretest' }], [
      { old: { kind: 'range', low: 80, high: 100 }, new: { kind: 'value', value: 1 } },
      { old: { kind: 'range', low: 60, high: 79.99 }, new: { kind: 'value', value: 2 } },
      { old: { kind: 'lowest', high: 59.99 }, new: { kind: 'value', value: 3 } },
    ]);
    const kv = r.variables.find((v) => v.name === 'kat_pre')!;
    expect(r.rows.map((x) => x[kv.id])).toEqual(X.rows.map((x) => { const v = x[id(X, 'pretest')] as number; return v >= 80 ? 1 : v >= 60 ? 2 : 3; }));
    expect(new Set(r.rows.map((x) => x[kv.id]))).toEqual(new Set([1, 2, 3]));
    const s = selectCases(X, { kind: 'if', condition: 'jk = 2 & pretest >= 60' }, 'filter');
    expect(s.selected).toBe(X.rows.filter((x) => x[id(X, 'jk')] === 2 && (x[id(X, 'pretest')] as number) >= 60).length);
    const so = sortCases(X, [{ id: id(X, 'pretest'), dir: 'desc' }]);
    expect(so.rows[0][id(X, 'pretest')]).toBe(Math.max(...X.rows.map((x) => x[id(X, 'pretest')] as number)));
    const dup = identifyDuplicates(X, [id(X, 'jk')]);
    expect(dup.duplicates).toBe(X.rows.length - 2);
    const ar = autoRecode(X, id(X, 'nama'), 'nama_kode');
    expect(ar.variables.find((v) => v.name === 'nama_kode')!.values.length).toBe(X.rows.length);
    const m = computeVariable(X, { target: 'rerata', expression: 'MEAN(pretest, posttest)', ifCondition: 'jk = 1' }).ds;
    const mv = m.variables.find((v) => v.name === 'rerata')!;
    const first = X.rows[0], second = X.rows.find((x) => x[id(X, 'jk')] === 2)!;
    const mi = m.rows[0], ms = m.rows[X.rows.indexOf(second)];
    expect(first[id(X, 'jk')] === 1 ? mi[mv.id] : null).toBe(first[id(X, 'jk')] === 1 ? ((first[id(X, 'pretest')] as number) + (first[id(X, 'posttest')] as number)) / 2 : null);
    expect(ms[mv.id]).toBe(null);
  });
  it('CSV import with decimal comma', () => {
    const ds = datasetFromMatrix(parseCSV('jk;imt;nama\n1;24,5;Ani\n2;22,1;Budi\n'), 'x');
    expect(ds.variables.map((v) => v.type)).toEqual(['numeric', 'numeric', 'string']);
    expect(ds.rows[0][ds.variables[1].id]).toBe(24.5);
  });
});
