// Validasi engine lanjutan terhadap statsmodels / scipy / sklearn / factor_analyzer (tests/ref/make_ref2.py).
import { describe, expect, it } from 'vitest';
import ref from './fixtures/ref2.json';
import { univariateGLM, repeatedMeasures } from '../src/engine/glm';
import { kaplanMeier, survivalCompare, coxRegression } from '../src/engine/survival';
import { rocCurve, factorAnalysis, kMeans } from '../src/engine/multivariate';
import { ordinalMeasures, cohenKappa, cmh, binomialTest, cochranQ, stepwiseRegression, curveEstimation, runsTest } from '../src/engine/extra';
import { loadCase } from '../src/data/datasets';

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const R = ref as Any;
const close = (a: number, b: number, tol = 1e-6) => expect(Math.abs(a - b)).toBeLessThanOrEqual(tol * Math.max(1, Math.abs(b)));

describe('GLM', () => {
  it('Univariate two-way + covariate Type III = statsmodels', () => {
    const g = R.glm;
    const r = univariateGLM(g.y, [g.a, g.b], [g.x], ['a', 'b'], ['x']);
    const ss = Object.fromEntries(r.rows.map((x) => [x.name, x.ss]));
    close(ss['Intercept'], g.ss['Intercept']);
    close(ss['a'], g.ss['C(a, Sum)']);
    close(ss['b'], g.ss['C(b, Sum)']);
    close(ss['a * b'], g.ss['C(a, Sum):C(b, Sum)']);
    close(ss['x'], g.ss['x']);
    close(ss['Error'], g.ss['Residual']);
    close(r.r2, g.r2);
  });
  it('Repeated measures within-only = AnovaRM; GG & Mauchly', () => {
    const r = repeatedMeasures(R.rm.Y, null, 'waktu');
    const sa = r.within.find((w) => w.effect === 'waktu' && w.correction === 'Sphericity Assumed')!;
    close(sa.F, R.rm.F); close(sa.p, R.rm.p, 1e-5);
    close(r.mauchly!.gg, R.rm.gg); close(r.mauchly!.W, R.rm.mauchlyW);
  });
  it('Multivariate tests mixed design = statsmodels MANOVA', () => {
    const r = repeatedMeasures(R.rm.Y, R.rm_mixed.g, 'waktu', 'grup');
    const map: Record<string, string> = { "Pillai's Trace": "Pillai's trace", "Wilks' Lambda": "Wilks' lambda", "Hotelling's Trace": 'Hotelling-Lawley trace', "Roy's Largest Root": "Roy's greatest root" };
    for (const [eff, key] of [[0, 'intercept'], [1, 'group']] as const) {
      for (const tst of r.multivariate[eff].tests) {
        const refv = R.rm_mixed[key][map[tst.name]];
        close(tst.value, refv[0], 1e-6);
        // SPSS memakai aproksimasi F Pillai-Samson untuk Hotelling (statsmodels: McKeon) → bandingkan bila s = 1
        if (tst.name !== "Roy's Largest Root" && (eff === 0 || tst.name !== "Hotelling's Trace")) close(tst.F, refv[1], 1e-4);
      }
    }
  });
});

describe('Survival', () => {
  const k = R.km;
  const idx = k.group.map((g: number, i: number) => (g === 0 ? i : -1)).filter((i: number) => i >= 0);
  it('Kaplan-Meier & Greenwood = statsmodels', () => {
    const r = kaplanMeier(idx.map((i: number) => k.time[i]), idx.map((i: number) => k.status[i] === 1));
    k.times.forEach((t: number, j: number) => {
      const pt = r.curve.find((c) => c.time === t)!;
      close(pt.surv, k.surv[j], 1e-9);
    });
    const withSe = r.table.filter((x) => x.se !== null);
    withSe.forEach((row, j) => close(row.se!, k.se[j], 1e-8));
  });
  it('Log rank / Breslow / Tarone-Ware = statsmodels survdiff', () => {
    const st = k.status.map((s: number) => s === 1);
    close(survivalCompare(k.time, st, k.group, 2, 'logrank').chi2, k.logrank[0], 1e-8);
    close(survivalCompare(k.time, st, k.group, 2, 'breslow').chi2, k.gb[0], 1e-8);
    close(survivalCompare(k.time, st, k.group, 2, 'tarone').chi2, k.tw[0], 1e-8);
  });
  it('Cox Breslow = statsmodels PHReg', () => {
    const c = R.cox;
    const r = coxRegression(k.time, k.status.map((s: number) => s === 1), c.X, ['grp', 'usia']);
    r.coefs.forEach((co, j) => { close(co.B, c.params[j], 1e-6); close(co.se, c.bse[j], 1e-5); });
    close(-r.model2LL / 2, c.llf, 1e-8);
  });
});

describe('ROC, faktor, cluster', () => {
  it('AUC = sklearn', () => {
    const r = rocCurve(R.roc.score, R.roc.label.map((v: number) => v === 1));
    close(r.auc, R.roc.auc, 1e-12);
    expect(r.low).toBeLessThan(r.auc);
  });
  it('PCA, varimax, KMO, Bartlett = numpy/factor_analyzer', () => {
    const f = R.factor;
    const r = factorAnalysis(f.X, { method: 'pca', nFactors: 2, rotation: 'varimax' });
    r.eigen.forEach((e, i) => close(e, f.eigen[i], 1e-8));
    close(r.kmo, f.kmo, 1e-8); close(r.bartlett.chi2, f.bartlett, 1e-8);
    for (let j = 0; j < 2; j++) {
      const sign = Math.sign(r.loadings[0][j] * f.loadings[0][j]);
      r.loadings.forEach((row, i) => close(row[j], sign * f.loadings[i][j], 1e-6));
    }
    // varimax: bandingkan nilai absolut (urutan kolom bisa berbeda)
    const absSorted = (M: number[][]) => M.flat().map(Math.abs).sort((a, b) => a - b);
    // engine mencapai optimum kriteria varimax; factor_analyzer berhenti sedikit lebih awal → toleransi 0,02
    absSorted(r.rotated!).forEach((v, i) => expect(Math.abs(v - absSorted(f.rotated)[i])).toBeLessThan(0.02));
  });
  it('PAF konvergen & K-Means memisahkan dua kelompok jelas', () => {
    const r = factorAnalysis(R.factor.X, { method: 'paf', nFactors: 2 });
    expect(r.communalities.every((c) => c.extraction > 0 && c.extraction < 1)).toBe(true);
    const data = [[1, 1], [1.2, 0.9], [0.8, 1.1], [8, 8], [8.2, 7.9], [7.9, 8.1]];
    const km = kMeans(data, 2);
    expect(new Set(km.membership.slice(0, 3)).size).toBe(1);
    expect(km.membership[0]).not.toBe(km.membership[3]);
    expect(km.counts.sort()).toEqual([3, 3]);
  });
});

describe('Ukuran asosiasi & CMH & nonparametrik', () => {
  it('gamma, tau-b, tau-c, Somers d, kappa', () => {
    const o = R.ordinal;
    const m = ordinalMeasures(o.table);
    close(m.gamma.value, o.gamma, 1e-12); close(m.tauB.value, o.taub, 1e-10); close(m.tauC.value, o.tauc, 1e-10);
    close(m.somersColDep.value, o.somersd, 1e-10);
    close(cohenKappa(o.table).value, o.kappa, 1e-10);
  });
  it('CMH = statsmodels StratifiedTable', () => {
    const c = cmh(R.cmh.tables);
    close(c.or, R.cmh.or_, 1e-10); close(c.orLow, R.cmh.ci[0], 1e-8); close(c.orHigh, R.cmh.ci[1], 1e-8);
    close(c.mh.chi2, R.cmh.mh, 1e-8); close(c.breslowDay.chi2, R.cmh.bd, 1e-6);
  });
  it('Binomial, Cochran Q, runs', () => {
    close(binomialTest(7, 13, 0.5).p, R.binom.p, 1e-10);
    close(binomialTest(7, 13, 0.3).p, R.binom.p3, 1e-10);
    const q = cochranQ(R.cochran.data);
    close(q.Q, R.cochran.Q, 1e-10); close(q.p, R.cochran.p, 1e-8);
    const rt = runsTest([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 'median');
    expect(rt.runs).toBe(2);
  });
  it('Stepwise memilih imt lalu usia (dataset R)', () => {
    const ds = loadCase('R');
    const col = (n: string) => ds.rows.map((r) => r[ds.variables.find((v) => v.name === n)!.id] as number);
    const s = stepwiseRegression(col('sistolik'), [col('imt'), col('usia'), col('aktivitas')], ['imt', 'usia', 'aktivitas'], 'stepwise');
    expect(s.models.map((m) => m.entered)).toEqual(['imt', 'usia']);
    const b = stepwiseRegression(col('sistolik'), [col('imt'), col('usia'), col('aktivitas')], ['imt', 'usia', 'aktivitas'], 'backward');
    expect(b.models[b.models.length - 1].vars.sort()).toEqual([0, 1]);
  });
  it('Curve estimation quadratic & compound', () => {
    const c = R.curve;
    const q = curveEstimation(c.x, c.y, 'quadratic');
    close(q.r2, c.r2q, 1e-10); close(q.bs[1], c.quad[0], 1e-8);
    const cp = curveEstimation(c.x, c.y, 'compound');
    close(cp.r2, c.r2c, 1e-10); close(cp.bs[0], c.b1c, 1e-8); close(cp.b0, c.b0c, 1e-8);
  });
});
