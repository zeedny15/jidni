// Validasi silang engine dengan SciPy / statsmodels (fixtures dibuat oleh tests/ref/make_scipy_ref.py).
import { describe, expect, it } from 'vitest';
import ref from './fixtures/scipy_ref.json';
import { pt, qt, pchisqUpper, pfUpper, ptukey } from '../src/engine/distributions';
import { shapiroWilk } from '../src/engine/normality';
import { independentT, oneWayAnova } from '../src/engine/compare';
import { mannWhitney, kruskalWallis } from '../src/engine/nonparametric';
import { pearson, spearman, kendallTauB } from '../src/engine/correlation';
import { linearRegression, logisticRegression } from '../src/engine/regression';
import { crosstab } from '../src/engine/crosstabs';

const close = (a: number, b: number, tol = 1e-6) => expect(Math.abs(a - b)).toBeLessThanOrEqual(tol * Math.max(1, Math.abs(b)));
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const R = ref as Any;

describe('Distribusi', () => {
  it('t, chi2, F, studentized range', () => {
    for (const d of R.dist) {
      if (d.kind === 't') close(pt(d.x, d.df), d.cdf, 1e-9);
      if (d.kind === 'qt') close(qt(d.p, d.df), d.q, 1e-8);
      if (d.kind === 'chi2') close(pchisqUpper(d.x, d.df), d.sf, 1e-9);
      if (d.kind === 'f') close(pfUpper(d.x, d.d1, d.d2), d.sf, 1e-9);
      if (d.kind === 'tukey') close(ptukey(d.q, d.k, d.df), d.cdf, 1e-5);
    }
  });
});

describe('Uji', () => {
  it('Shapiro-Wilk', () => R.sw.forEach((s: Any) => { const r = shapiroWilk(s.x); close(r.W, s.W, 1e-5); close(r.p, s.p, 2e-4); }));
  it('t-test & Levene', () => R.ttest.forEach((s: Any) => {
    const r = independentT(s.a, s.b);
    close(r.equal.t, s.t, 1e-9); close(r.equal.p, s.p, 1e-8); close(r.unequal.t, s.tw, 1e-9); close(r.unequal.p, s.pw, 1e-8);
    close(r.levene.F, s.levF, 1e-9); close(r.levene.p, s.levP, 1e-8);
  }));
  it('ANOVA & Tukey', () => R.anova.forEach((s: Any) => {
    const r = oneWayAnova(s.groups, ['tukey']);
    close(r.anova.F, s.F, 1e-9); close(r.anova.p, s.p, 1e-8);
    const k = s.groups.length; let idx = 0;
    for (let i = 0; i < k; i++) for (let j = i + 1; j < k; j++) {
      const row = r.postHoc.tukey!.find((x) => x.i === i && x.j === j)!;
      expect(Math.abs(row.p - s.tukeyP[idx++])).toBeLessThan(2e-3);
    }
  }));
  it('Kruskal-Wallis', () => R.kw.forEach((s: Any) => { const r = kruskalWallis(s.groups); close(r.H, s.H, 1e-9); close(r.p, s.p, 1e-8); }));
  it('Mann-Whitney', () => R.mw.forEach((s: Any) => { const r = mannWhitney(s.a, s.b); close(r.U, s.U, 1e-9); close(r.p, s.p, 1e-8); }));
  it('Korelasi', () => R.corr.forEach((s: Any) => {
    close(pearson(s.x, s.y).r, s.pearson, 1e-10); close(pearson(s.x, s.y).p, s.pearsonP, 1e-8);
    close(spearman(s.x, s.y).r, s.spearman, 1e-10); close(spearman(s.x, s.y).p, s.spearmanP, 1e-8);
    const k = kendallTauB(s.xo, s.yo); close(k.r, s.kendall, 1e-10); close(k.p, s.kendallP, 1e-6);
  }));
  it('OLS', () => R.reg.forEach((s: Any) => {
    const r = linearRegression(s.y, s.X, ['x1', 'x2', 'x3']);
    r.coefs.forEach((c, i) => { close(c.B, s.params[i], 1e-8); close(c.se, s.bse[i], 1e-8); close(c.p, s.pvalues[i], 1e-7); });
    close(r.R2, s.r2, 1e-10); close(r.F, s.F, 1e-8);
  }));
  it('Logistic', () => R.logit.forEach((s: Any) => {
    const r = logisticRegression(s.y, s.X, ['x1', 'x2']);
    const B = [r.coefs[2].B, r.coefs[0].B, r.coefs[1].B];
    const SE = [r.coefs[2].se, r.coefs[0].se, r.coefs[1].se];
    B.forEach((b, i) => close(b, s.params[i], 1e-4)); SE.forEach((b, i) => close(b, s.bse[i], 1e-4));
    close(r.model2LL, -2 * s.llf, 1e-6); close(r.null2LL, -2 * s.llnull, 1e-9);
  }));
  it('Chi-square & Fisher', () => R.chi.forEach((s: Any) => {
    const r = crosstab(s.t); close(r.pearson.value, s.chi2, 1e-10); close(r.pearson.p, s.p, 1e-9);
    if (s.fisher !== undefined) close(r.fisher!.p2, s.fisher, 1e-8);
  }));
});
