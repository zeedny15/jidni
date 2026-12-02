// Uji interpreter sintaks: Paste (toSyntax) → parse kembali menghasilkan spesifikasi yang sama; transformasi via sintaks.
import { describe, expect, it } from 'vitest';
import { loadCase } from '../src/data/datasets';
import { toSyntax } from '../src/analysis/syntax';
import { parseCommand, runSyntax, splitCommands } from '../src/analysis/syntaxRun';
import { AnalysisSpec } from '../src/analysis/specs';
import { Dataset } from '../src/data/types';
import { runAnalysis } from '../src/analysis/run';
import { DEFAULT_FORMAT } from '../src/analysis/output';
import { countValues, rankCases, visualBin, binCutpoints, replaceMissing, transpose, aggregate } from '../src/data/transform2';

const id = (d: Dataset, n: string) => d.variables.find((v) => v.name === n)!.id;
const roundTrip = (spec: AnalysisSpec, ds: Dataset, keys: string[]) => {
  const text = toSyntax(spec, ds);
  const cmds = splitCommands(text);
  const c = parseCommand(cmds[0].text, cmds[0].line, ds);
  if (c.kind !== 'spec') throw new Error(`${spec.proc}: ${c.kind === 'error' ? c.message : c.kind}\n${text}`);
  const got = c.spec as unknown as Record<string, unknown>, exp = spec as unknown as Record<string, unknown>;
  for (const k of keys) expect([spec.proc, k, got[k]]).toEqual([spec.proc, k, exp[k]]);
};

describe('Syntax interpreter', () => {
  it('Paste → Run menghasilkan spesifikasi yang sama', () => {
    const A = loadCase('A'), R = loadCase('R'), X2 = loadCase('X2'), X3 = loadCase('X3'), X4 = loadCase('X4'), X5 = loadCase('X5'), X6 = loadCase('X6'), B = loadCase('B');
    roundTrip({ proc: 'descriptives', vars: [id(A, 'imt'), id(A, 'sistolik')], stats: { mean: true, sum: false, sd: true, variance: false, range: false, min: true, max: true, se: false, skew: true, kurt: false }, saveZ: true }, A, ['vars', 'stats', 'saveZ']);
    roundTrip({ proc: 'frequencies', vars: [id(A, 'jk')], showTables: true, stats: { mean: true, median: true, mode: false, sum: false, sd: true, variance: false, range: false, min: false, max: false, se: false, skew: false, kurt: false, quartiles: true }, chart: 'histogram', normalCurve: true }, A, ['vars', 'showTables', 'stats', 'chart', 'normalCurve']);
    roundTrip({ proc: 'ttestInd', vars: [id(A, 'imt')], group: id(A, 'jk'), g1: 1, g2: 2, ci: 95 }, A, ['vars', 'group', 'g1', 'g2', 'ci']);
    roundTrip({ proc: 'ttest1', vars: [id(A, 'imt')], testValue: 23, ci: 95 }, A, ['vars', 'testValue']);
    roundTrip({ proc: 'oneway', deps: [id(X6, 'turun_bb')], factor: id(X6, 'diet'), descriptive: true, homogeneity: true, welch: true, posthoc: ['tukey', 'gameshowell'], alpha: 0.05, meansPlot: true }, X6, ['deps', 'factor', 'descriptive', 'homogeneity', 'welch', 'posthoc', 'meansPlot']);
    roundTrip({ proc: 'crosstabs', rows: [id(X6, 'diet')], cols: [id(X6, 'jk')], layers: [], ordinal: true, kappa: false, eta: true, cmh: false, chisq: true, phi: true, risk: false, mcnemar: false, observed: true, expected: true, rowPct: true, colPct: false, totalPct: false, residuals: false, bar: false }, X6, ['rows', 'cols', 'chisq', 'phi', 'ordinal', 'eta', 'expected', 'rowPct']);
    roundTrip({ proc: 'linreg', dep: id(R, 'sistolik'), indeps: [id(R, 'imt'), id(R, 'usia')], method: 'stepwise', r2change: true, ci: true, ciLevel: 95, descriptives: false, collinearity: true, durbin: true, plotZ: true, plotHist: true, plotPP: false, saveResid: true, savePred: false }, R, ['dep', 'indeps', 'method', 'r2change', 'ci', 'collinearity', 'durbin', 'plotZ', 'plotHist', 'saveResid']);
    roundTrip({ proc: 'logistic', dep: id(X2, 'status'), covs: [id(X2, 'terapi'), id(X2, 'usia')], method: 'forwardLR', categorical: [{ id: id(X2, 'terapi'), ref: 'first' }], ciExp: true, ciLevel: 95, hosmer: true, cut: 0.5 }, X2, ['dep', 'covs', 'method', 'categorical', 'ciExp', 'hosmer', 'cut']);
    roundTrip({ proc: 'reliability', items: [1, 2, 3, 4].map((i) => id(X4, `P${i}`)), model: 'alpha', itemDesc: true, scaleDesc: true, ifDeleted: true, interItem: false, scaleLabel: 'Pengetahuan' }, X4, ['items', 'itemDesc', 'scaleDesc', 'ifDeleted', 'scaleLabel']);
    roundTrip({ proc: 'np2ind', vars: [id(B, 'hb')], group: id(B, 'jk'), g1: 1, g2: 2, mw: true, exact: false }, B, ['vars', 'group', 'g1', 'g2']);
    roundTrip({ proc: 'npKrel', vars: ['hb_m0', 'hb_m4', 'hb_m8'].map((n) => id(X5, n)), friedman: true }, X5, ['vars']);
    roundTrip({ proc: 'glmUni', dep: id(X6, 'turun_bb'), factors: [id(X6, 'diet'), id(X6, 'jk')], covs: [], posthoc: ['tukey'], descriptives: true, homogeneity: true, emmeans: true, etaSq: true, params: false, profile: true }, X6, ['dep', 'factors', 'posthoc', 'descriptives', 'homogeneity', 'etaSq', 'profile', 'emmeans']);
    roundTrip({ proc: 'glmRM', factorName: 'waktu', levels: ['hb_m0', 'hb_m4', 'hb_m8'].map((n) => id(X5, n)), between: id(X5, 'kelompok'), descriptives: true, etaSq: true, pairwise: true, profile: true }, X5, ['factorName', 'levels', 'between', 'descriptives', 'etaSq', 'pairwise', 'profile']);
    roundTrip({ proc: 'km', time: id(X2, 'waktu'), status: id(X2, 'status'), event: [1], factor: id(X2, 'terapi'), tests: ['logrank', 'breslow'], table: true, meanMedian: true, quartiles: true, plot: true }, X2, ['time', 'status', 'event', 'factor', 'tests', 'table', 'meanMedian', 'quartiles', 'plot']);
    roundTrip({ proc: 'cox', time: id(X2, 'waktu'), status: id(X2, 'status'), event: [1], covs: [id(X2, 'terapi'), id(X2, 'usia')], ciExp: true, ciLevel: 95, plot: true }, X2, ['time', 'status', 'event', 'covs', 'ciExp', 'plot']);
    roundTrip({ proc: 'roc', tests: [id(X3, 'skor')], state: id(X3, 'penyakit'), stateValue: 1, largerPositive: true, se: true, coords: true, diagonal: true }, X3, ['tests', 'state', 'stateValue', 'largerPositive', 'se', 'coords', 'diagonal']);
    roundTrip({ proc: 'factor', vars: [1, 2, 3, 4, 5, 6].map((i) => id(X4, `P${i}`)), method: 'paf', extract: 'fixed', minEigen: 1, nFactors: 2, rotation: 'varimax', kmo: true, corr: true, antiImage: true, scree: true, sortSize: true, suppress: 0.3 }, X4, ['vars', 'method', 'extract', 'nFactors', 'rotation', 'kmo', 'corr', 'antiImage', 'scree', 'sortSize', 'suppress']);
    roundTrip({ proc: 'kmeans', vars: [id(X4, 'P1'), id(X4, 'P5')], k: 3, maxIter: 10, initial: true, anova: true, membership: false, saveCluster: true }, X4, ['vars', 'k', 'maxIter', 'anova', 'saveCluster']);
    roundTrip({ proc: 'curvefit', dep: id(R, 'sistolik'), indep: id(R, 'imt'), models: ['linear', 'quadratic', 'exponential'], plot: true, anova: false }, R, ['dep', 'indep', 'models', 'plot']);
    roundTrip({ proc: 'npBinom', vars: [id(X2, 'terapi')], testProp: 0.3, cut: null }, X2, ['vars', 'testProp', 'cut']);
    roundTrip({ proc: 'npRuns', vars: [id(X2, 'usia')], cut: 'mean' }, X2, ['vars', 'cut']);
    roundTrip({ proc: 'graph', type: 'errorbar', x: id(X6, 'diet'), y: id(X6, 'turun_bb'), group: id(X6, 'jk') }, X6, ['type', 'x', 'y', 'group']);
    roundTrip({ proc: 'graph', type: 'clusteredBar', x: id(X6, 'diet'), y: id(X6, 'turun_bb'), group: id(X6, 'jk'), summary: 'mean' }, X6, ['type', 'x', 'y', 'group', 'summary']);
  });

  it('transformasi + analisis lewat sintaks', () => {
    const A = loadCase('A');
    const src = `* Latihan sintaks.
COMPUTE imt2 = imt ** 2.
RECODE imt (LOWEST THRU 18.4=1) (18.5 THRU 24.9=2) (25 THRU HIGHEST=3) INTO imt_kat.
VARIABLE LABELS imt_kat 'Kategori IMT'.
VALUE LABELS imt_kat 1 'Kurus' 2 'Normal' 3 'Gemuk'.
VARIABLE LEVEL imt_kat (ORDINAL).
EXECUTE.
FREQUENCIES VARIABLES=imt_kat
  /ORDER=ANALYSIS.
SELECT IF (jk = 1).
DESCRIPTIVES VARIABLES=imt2
  /STATISTICS=MEAN STDDEV.
PERINTAHANEH x.`;
    const ran: AnalysisSpec[] = [];
    const { ds, log } = runSyntax(src, A, (spec, d) => { ran.push(spec); runAnalysis(spec, d, DEFAULT_FORMAT); });
    const v = ds.variables.find((x) => x.name === 'imt_kat')!;
    expect(v.label).toBe('Kategori IMT');
    expect(v.values.map((x) => x.label)).toEqual(['Kurus', 'Normal', 'Gemuk']);
    expect(v.measure).toBe('ordinal');
    expect(ds.rows.length).toBe(A.rows.filter((r) => r[id(A, 'jk')] === 1).length);
    expect(ran.map((s) => s.proc)).toEqual(['frequencies', 'descriptives']);
    expect(log.filter((l) => l.status === 'error')).toHaveLength(1);
    expect(log[log.length - 1].message).toContain('belum didukung');
  });

  it('Count, Rank, Visual Binning, RMV, Transpose, Aggregate', () => {
    const X4 = loadCase('X4');
    const ids = [1, 2, 3, 4].map((i) => id(X4, `P${i}`));
    const c = countValues(X4, 'n_setuju', '', ids, [{ kind: 'range', low: 4, high: 5 }]);
    const nv = c.variables[c.variables.length - 1];
    expect(c.rows[0][nv.id]).toBe(ids.filter((i) => (X4.rows[0][i] as number) >= 4).length);
    const r = rankCases(X4, [id(X4, 'P1')], { order: 'asc', ties: 'mean', fns: ['rank', 'ntiles', 'normal'], ntiles: 4 });
    expect(r.created).toEqual(['RP1', 'NP1', 'NP1_1']);
    const rk = r.ds.variables.find((v) => v.name === 'RP1')!;
    const ranks = r.ds.rows.map((x) => x[rk.id] as number);
    expect(ranks.reduce((a, b) => a + b, 0)).toBeCloseTo((X4.rows.length * (X4.rows.length + 1)) / 2, 8);
    const A = loadCase('A');
    const cuts = binCutpoints(A.rows.map((x) => x[id(A, 'imt')] as number), 'percentiles', 3);
    expect(cuts).toHaveLength(2);
    const b = visualBin(A, id(A, 'imt'), 'imt_bin', [18.5, 25], ['Kurus', 'Normal', 'Gemuk']);
    const bv = b.variables[b.variables.length - 1];
    expect(b.rows.map((x) => x[bv.id])).toEqual(A.rows.map((x) => { const y = x[id(A, 'imt')] as number; return y <= 18.5 ? 1 : y <= 25 ? 2 : 3; }));
    const withNull = { ...A, rows: A.rows.map((x, i) => (i === 3 ? { ...x, [id(A, 'imt')]: null } : x)) };
    const rm = replaceMissing(withNull, id(A, 'imt'), 'imt_1', 'linear');
    const rv = rm.variables[rm.variables.length - 1];
    expect(rm.rows[3][rv.id]).toBeCloseTo(((A.rows[2][id(A, 'imt')] as number) + (A.rows[4][id(A, 'imt')] as number)) / 2, 10);
    const t = transpose(A, [id(A, 'usia'), id(A, 'imt')], null);
    expect(t.rows).toHaveLength(2);
    expect(t.variables).toHaveLength(A.rows.length + 1);
    const ag = aggregate(A, [id(A, 'jk')], [{ name: 'imt_mean', fn: 'mean', src: id(A, 'imt') }], 'new', 'N_BREAK');
    expect(ag.rows).toHaveLength(2);
    const men = A.rows.filter((x) => x[id(A, 'jk')] === 1).map((x) => x[id(A, 'imt')] as number);
    expect(ag.rows[0][ag.variables[1].id]).toBeCloseTo(men.reduce((a, b2) => a + b2, 0) / men.length, 10);
    expect(ag.rows[0][ag.variables[2].id]).toBe(men.length);
  });
});
