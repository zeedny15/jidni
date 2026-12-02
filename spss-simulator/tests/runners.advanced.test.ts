// Uji integrasi prosedur lanjutan (dataset SIMULASI tambahan X2–X6). Angka acuan dari statsmodels/sklearn.
import { describe, expect, it } from 'vitest';
import { loadCase } from '../src/data/datasets';
import { runAnalysis } from '../src/analysis/run';
import { DEFAULT_FORMAT, PivotTable } from '../src/analysis/output';
import { Dataset } from '../src/data/types';
import { AnalysisSpec } from '../src/analysis/specs';
import { toSyntax } from '../src/analysis/syntax';

const id = (d: Dataset, n: string) => d.variables.find((v) => v.name === n)!.id;
const run = (s: AnalysisSpec, d: Dataset) => runAnalysis(s, d, DEFAULT_FORMAT);
const tbl = (g: ReturnType<typeof runAnalysis>['group'], key: string) => g.items.find((i) => i.kind === 'table' && i.key === key) as PivotTable;
const clean = (g: ReturnType<typeof runAnalysis>['group']) => {
  expect(g.items.filter((i) => i.kind === 'text' && (i.title === 'Error' || i.level === 'warning'))).toHaveLength(0);
  expect(g.interp.length).toBeGreaterThan(0);
  expect(g.syntax?.length).toBeGreaterThan(10);
};

describe('Prosedur lanjutan', () => {
  it('Univariate two-way ANOVA = statsmodels Type III', () => {
    const X = loadCase('X6');
    const g = run({ proc: 'glmUni', dep: id(X, 'turun_bb'), factors: [id(X, 'diet'), id(X, 'jk')], covs: [], posthoc: ['tukey'], descriptives: true, homogeneity: true, emmeans: true, etaSq: true, params: true, profile: true }, X).group;
    clean(g);
    const v = tbl(g, 'glm.effects').values!;
    expect(v['diet.F']).toBeCloseTo(83.723373, 4);
    expect(v['jk.F']).toBeCloseTo(18.972278, 4);
    expect(v['diet * jk.F']).toBeCloseTo(1.621062, 4);
    expect(g.items.some((i) => i.title.startsWith('Multiple Comparisons'))).toBe(true);
    expect(g.syntax).toContain('UNIANOVA');
  });
  it('Repeated measures mixed design', () => {
    const X = loadCase('X5');
    const g = run({ proc: 'glmRM', factorName: 'waktu', levels: ['hb_m0', 'hb_m4', 'hb_m8'].map((n) => id(X, n)), between: id(X, 'kelompok'), descriptives: true, etaSq: true, pairwise: true, profile: true }, X).group;
    clean(g);
    expect(tbl(g, 'rm.mauchly')).toBeDefined();
    expect(tbl(g, 'rm.within').values!['waktu.Sphericity Assumed.p']).toBeLessThan(0.001);
    expect(g.items.some((i) => i.title === 'Pairwise Comparisons')).toBe(true);
  });
  it('Kaplan-Meier log rank = statsmodels survdiff; Cox', () => {
    const X = loadCase('X2');
    const g = run({ proc: 'km', time: id(X, 'waktu'), status: id(X, 'status'), event: [1], factor: id(X, 'terapi'), tests: ['logrank', 'breslow'], table: true, meanMedian: true, quartiles: true, plot: true }, X).group;
    clean(g);
    expect(tbl(g, 'km.logrank').values!['Log Rank (Mantel-Cox)']).toBeCloseTo(0.0312201, 6);
    const c = run({ proc: 'cox', time: id(X, 'waktu'), status: id(X, 'status'), event: [1], covs: [id(X, 'terapi'), id(X, 'usia')], ciExp: true, ciLevel: 95, plot: true }, X).group;
    clean(c);
    expect(tbl(c, 'cox.coef').values!['terapi.HR']).toBeGreaterThan(0);
  });
  it('ROC AUC = sklearn', () => {
    const X = loadCase('X3');
    const g = run({ proc: 'roc', tests: [id(X, 'skor')], state: id(X, 'penyakit'), stateValue: 1, largerPositive: true, se: true, coords: true, diagonal: true }, X).group;
    clean(g);
    expect(tbl(g, 'roc.auc').values!['skor.auc']).toBeCloseTo(0.8414713542, 9);
  });
  it('Factor analysis menemukan 2 faktor; K-Means menyimpan QCL_1', () => {
    const X = loadCase('X4');
    const items = [1, 2, 3, 4, 5, 6, 7, 8].map((i) => id(X, `P${i}`));
    const g = run({ proc: 'factor', vars: items, method: 'pca', extract: 'eigen', minEigen: 1, nFactors: 2, rotation: 'varimax', kmo: true, corr: true, antiImage: true, scree: true, sortSize: true, suppress: 0.3 }, X).group;
    clean(g);
    expect(tbl(g, 'factor.variance').values!.nFactors).toBe(2);
    expect(tbl(g, 'factor.kmo').values!.kmo).toBeGreaterThan(0.6);
    const k = run({ proc: 'kmeans', vars: items.slice(0, 4), k: 2, maxIter: 10, initial: true, anova: true, membership: true, saveCluster: true }, X);
    clean(k.group);
    expect(k.mutate!(X).variables.some((v) => v.name === 'QCL_1')).toBe(true);
  });
  it('Crosstabs ordinal/kappa/eta & layer CMH', () => {
    const X = loadCase('X6');
    const g = run({ proc: 'crosstabs', rows: [id(X, 'diet')], cols: [id(X, 'jk')], layers: [], ordinal: true, kappa: false, eta: true, cmh: false, chisq: true, phi: false, risk: false, mcnemar: false, observed: true, expected: false, rowPct: false, colPct: false, totalPct: false, residuals: false, bar: false }, X).group;
    expect(tbl(g, 'cross.ordinal')).toBeDefined();
    const B = loadCase('X2');
    const t = run({ proc: 'crosstabs', rows: [id(B, 'terapi')], cols: [id(B, 'status')], layers: [id(B, 'terapi')], cmh: true, chisq: true, phi: false, risk: false, mcnemar: false, observed: true, expected: false, rowPct: false, colPct: false, totalPct: false, residuals: false, bar: false }, B).group;
    expect(t.items.some((i) => i.title.includes('[terapi = Standar]'))).toBe(true);
    expect(toSyntax({ proc: 'crosstabs', rows: ['a'], cols: ['b'], layers: ['c'], cmh: true, chisq: true, phi: false, risk: false, mcnemar: false, observed: true, expected: false, rowPct: false, colPct: false, totalPct: false, residuals: false, bar: false }, B)).toContain('CMH(1)');
  });
  it('Regresi stepwise, logistik Forward LR, curve estimation, nonparametrik, reports, grafik', () => {
    const R = loadCase('R');
    const s = run({ proc: 'linreg', dep: id(R, 'sistolik'), indeps: ['imt', 'usia', 'aktivitas'].map((n) => id(R, n)), method: 'stepwise', r2change: true, ci: true, ciLevel: 95, descriptives: false, collinearity: true, durbin: true, plotZ: false, plotHist: false, plotPP: false, saveResid: false, savePred: false }, R).group;
    clean(s);
    expect(s.items.some((i) => i.title === 'Excluded Variables')).toBe(true);
    expect(s.syntax).toContain('METHOD=STEPWISE');
    const X = loadCase('X2');
    const lg = run({ proc: 'logistic', dep: id(X, 'status'), covs: [id(X, 'terapi'), id(X, 'usia')], method: 'forwardLR', categorical: [], ciExp: false, ciLevel: 95, hosmer: false, cut: 0.5 }, X).group;
    expect(lg.items.length).toBeGreaterThan(0);
    const cf = run({ proc: 'curvefit', dep: id(R, 'sistolik'), indep: id(R, 'imt'), models: ['linear', 'quadratic', 'exponential'], plot: true, anova: false }, R).group;
    clean(cf);
    const b = run({ proc: 'npBinom', vars: [id(X, 'terapi')], testProp: 0.5, cut: null }, X).group;
    clean(b);
    const ru = run({ proc: 'npRuns', vars: [id(X, 'usia')], cut: 'median' }, X).group;
    clean(ru);
    const X4 = loadCase('X4');
    const w = run({ proc: 'npCochran', vars: ['P1', 'P2', 'P3'].map((n) => id(X4, n)), test: 'kendallW' }, X4).group;
    clean(w);
    const cs = run({ proc: 'caseSummaries', vars: [id(X, 'waktu')], group: id(X, 'terapi'), limit: 5, showCases: true, stats: ['n', 'mean'] }, X).group;
    expect(cs.items.length).toBe(2);
    const cb = run({ proc: 'codebook', vars: X.variables.map((v) => v.id) }, X).group;
    expect(cb.items.length).toBe(X.variables.length);
    for (const type of ['line', 'errorbar', 'clusteredBar'] as const) {
      const gr = run({ proc: 'graph', type, x: id(X, 'terapi'), y: id(X, 'usia'), group: id(X, 'status'), summary: 'mean' }, X).group;
      expect(gr.items.some((i) => i.kind === 'chart')).toBe(true);
    }
  });
});
