import { describe as d, expect, it } from 'vitest';
import ref from './reference.json';
import { chiSqSf, fSf, normCdf, normInv, tInv, tTwoTailed } from '../src/lib/dist';
import {
  crosstab, describe, fisherExact2x2, independentT, lillieforsKS, mannWhitney, pairedT,
  pearsonR, corrP, shapiroWilk, spearmanRho, percentile, riskEstimate,
} from '../src/lib/stats';

const close = (a: number, b: number, rel = 1e-6) => expect(Math.abs(a - b)).toBeLessThanOrEqual(rel * Math.max(1, Math.abs(b)));
const S = ref.samples as Record<string, number[]>;

d('distribusi vs scipy', () => {
  it('t two-tailed', () => ref.t.forEach(([t, df, p]) => close(tTwoTailed(t, df), p, 1e-9)));
  it('t inverse', () => ref.tinv.forEach(([p, df, q]) => close(tInv(p, df), q, 1e-8)));
  it('chi-square', () => ref.chi.forEach(([x, df, p]) => close(chiSqSf(x, df), p, 1e-9)));
  it('F', () => ref.f.forEach(([x, a, b, p]) => close(fSf(x, a, b), p, 1e-9)));
  it('normal', () => ref.norm.forEach(([z, p]) => close(normCdf(z), p, 1e-12)));
  it('normal inverse', () => ref.ninv.forEach(([p, z]) => close(normInv(p), z, 1e-9)));
});

d('prosedur vs scipy', () => {
  it('describe: mean, sd, skew, kurt', () => {
    for (const k of Object.keys(S)) {
      const r = describe(S[k]);
      const e = (ref.describe as any)[k];
      close(r.mean, e.mean, 1e-12); close(r.sd, e.sd, 1e-12); close(r.skew, e.skew, 1e-10); close(r.kurt, e.kurt, 1e-10);
    }
  });
  it('Shapiro-Wilk W dan p', () => {
    for (const k of Object.keys(S)) {
      const r = shapiroWilk(S[k]);
      const [w, p] = (ref.shapiro as any)[k];
      close(r.statistic, w, 1e-5); close(r.p, p, 1e-4);
    }
  });
  it('Kolmogorov-Smirnov (Lilliefors) statistic D', () => {
    for (const k of Object.keys(S)) close(lillieforsKS(S[k]).statistic, (ref.ksD as any)[k], 1e-10);
  });
  it('Independent t-test & Levene', () => {
    const r = independentT(ref.tt.a, ref.tt.b);
    close(r.equal.t, ref.tt.eq[0], 1e-10); close(r.equal.p, ref.tt.eq[1], 1e-8);
    close(r.unequal.t, ref.tt.uneq[0], 1e-10); close(r.unequal.p, ref.tt.uneq[1], 1e-8);
    close(r.levene.F, ref.tt.lev[0], 1e-10); close(r.levene.p, ref.tt.lev[1], 1e-8);
  });
  it('Paired t-test', () => {
    const r = pairedT(ref.paired.a, ref.paired.b);
    close(r.t, ref.paired.t, 1e-10); close(r.p, ref.paired.p, 1e-8);
  });
  it('Mann-Whitney U (asymptotic, tie-corrected)', () => {
    for (const m of [ref.mw, ref.mwties]) {
      const r = mannWhitney(m.a, m.b);
      const U1 = r.sumRank1 - (r.n1 * (r.n1 + 1)) / 2;
      close(U1, m.U, 1e-12); close(r.p, m.p, 1e-8);
    }
  });
  it('Pearson & Spearman', () => {
    const { x, y } = ref.corr;
    const r = pearsonR(x, y); close(r, ref.corr.pr[0], 1e-10); close(corrP(r, x.length), ref.corr.pr[1], 1e-6);
    const rho = spearmanRho(x, y); close(rho, ref.corr.sp[0], 1e-10); close(corrP(rho, x.length), ref.corr.sp[1], 1e-6);
  });
  it('Chi-square, Yates, Fisher', () => {
    const [[a, b], [c, dd]] = ref.fisher.tab;
    const rows: number[] = [], cols: number[] = [];
    const push = (r: number, cc: number, n: number) => { for (let i = 0; i < n; i++) { rows.push(r); cols.push(cc); } };
    push(1, 1, a); push(1, 2, b); push(2, 1, c); push(2, 2, dd);
    const x = crosstab(rows, cols);
    close(x.pearson.value, ref.chi2.chi, 1e-10); close(x.pearson.p, ref.chi2.p, 1e-8);
    close(x.yates!.value, ref.chi2.yates, 1e-10); close(x.yates!.p, ref.chi2.yp, 1e-8);
    close(x.fisher!.p2, ref.fisher.p, 1e-8);
    close(x.fisher!.p1, Math.min(ref.fisher.pl, ref.fisher.pg), 1e-8);
    const [[a2, b2], [c2, d2]] = ref.fisher2.tab;
    close(fisherExact2x2(a2, b2, c2, d2).p2, ref.fisher2.p, 1e-8);
  });
});

d('contoh buku teks (nilai diketahui)', () => {
  it('OR & CI Woolf: tabel 30/20/15/35 -> OR 3.5 (1.53–8.01)', () => {
    const r = riskEstimate(30, 20, 15, 35)!;
    close(r.or, 3.5, 1e-12);
    close(r.orLo, 1.5297, 1e-3); close(r.orHi, 8.0080, 1e-3);
  });
  it('persentil HAVERAGE SPSS: 1..10 -> Q1 2.75, median 5.5, Q3 8.25', () => {
    const s = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    close(percentile(s, 0.25), 2.75); close(percentile(s, 0.5), 5.5); close(percentile(s, 0.75), 8.25);
  });
  it('Lilliefors: data seragam 1..20 tidak normal-sempurna tapi p > .200 ditandai batas bawah', () => {
    const r = lillieforsKS(Array.from({ length: 20 }, (_, i) => i + 1));
    expect(r.lowerBound).toBe(true);
  });
});
