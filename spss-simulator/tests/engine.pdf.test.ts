// Validasi statistical engine terhadap angka output di e-book METLIT JIDNI.
import { describe as group, expect, it } from 'vitest';
import { loadCase } from '../src/data/datasets';
import { Dataset } from '../src/data/types';
import { describe as desc } from '../src/engine/descriptives';
import { shapiroWilk, lillieforsKS } from '../src/engine/normality';
import { independentT, pairedT, oneWayAnova } from '../src/engine/compare';
import { mannWhitney, wilcoxon, kruskalWallis } from '../src/engine/nonparametric';
import { crosstab } from '../src/engine/crosstabs';
import { pearson, spearman, kendallTauB, partialCorrelation } from '../src/engine/correlation';
import { linearRegression, logisticRegression } from '../src/engine/regression';
import { reliability } from '../src/engine/reliability';
import * as ss from '../src/engine/samplesize';

const col = (d: Dataset, name: string) => {
  const v = d.variables.find((x) => x.name === name)!;
  return d.rows.map((r) => r[v.id] as number);
};
const by = (d: Dataset, y: string, g: string, code: number) => {
  const ys = col(d, y), gs = col(d, g);
  return ys.filter((_, i) => gs[i] === code);
};
const near = (a: number, b: number, dp = 3) => expect(Math.abs(a - b)).toBeLessThanOrEqual(0.5 * 10 ** -dp + 1e-9);

group('Bab 3 — Deskriptif (dataset A)', () => {
  const A = loadCase('A');
  it('IMT', () => {
    const d = desc(col(A, 'imt'));
    near(d.mean, 24.62, 2); near(d.median, 24.8, 2); near(d.sd, 2.924); near(d.variance, 8.549); near(d.range, 9.4, 1);
    expect(d.modes[0]).toBe(19.8);
  });
});

group('Bab 4 — Normalitas (dataset A)', () => {
  const A = loadCase('A');
  it('Shapiro-Wilk', () => {
    const imt = shapiroWilk(col(A, 'imt')); near(imt.W, 0.951); near(imt.p, 0.659);
    const sis = shapiroWilk(col(A, 'sistolik')); near(sis.W, 0.962); near(sis.p, 0.808);
    const crp = shapiroWilk(col(A, 'crp')); near(crp.W, 0.773); near(crp.p, 0.005);
  });
  it('Kolmogorov-Smirnov (Lilliefors)', () => {
    const imt = lillieforsKS(col(A, 'imt')); near(imt.D, 0.133); expect(imt.lowerBound).toBe(true);
    const sis = lillieforsKS(col(A, 'sistolik')); near(sis.D, 0.117); expect(sis.lowerBound).toBe(true);
    const crp = lillieforsKS(col(A, 'crp')); near(crp.D, 0.269); near(crp.p, 0.017);
  });
});

group('Bab 6 — Uji beda rerata', () => {
  it('Independent t-test (B)', () => {
    const B = loadCase('B');
    const r = independentT(by(B, 'hb', 'jk', 1), by(B, 'hb', 'jk', 2));
    near(r.groups[0].mean, 14.67); near(r.groups[0].sd, 1.227); near(r.groups[1].sd, 0.925);
    near(r.levene.F, 0.797); near(r.levene.p, 0.384);
    near(r.equal.t, 2.758); near(r.equal.p, 0.013); near(r.equal.seDiff, 0.486); near(r.equal.ciLow, 0.319); near(r.equal.ciHigh, 2.361);
    near(r.unequal.df, 16.735); near(r.unequal.p, 0.014); near(r.unequal.ciLow, 0.314); near(r.unequal.ciHigh, 2.366);
    near(shapiroWilk(by(B, 'hb', 'jk', 1)).p, 0.434); near(shapiroWilk(by(B, 'hb', 'jk', 2)).p, 0.692);
  });
  it('Paired t-test (C)', () => {
    const C = loadCase('C');
    const r = pairedT(col(C, 'hb_sebelum'), col(C, 'hb_sesudah'));
    near(r.meanDiff, -1.21); near(r.sdDiff, 0.251); near(r.seDiff, 0.08); near(r.ciLow, -1.39); near(r.ciHigh, -1.03); near(r.t, -15.218);
    expect(r.p).toBeLessThan(0.001);
    const diff = col(C, 'hb_sesudah').map((v, i) => v - col(C, 'hb_sebelum')[i]);
    near(shapiroWilk(diff).p, 0.302);
  });
  it('One-Way ANOVA + Tukey (D)', () => {
    const D = loadCase('D');
    const g = [1, 2, 3].map((k) => by(D, 'kolesterol', 'diet', k));
    const r = oneWayAnova(g, ['tukey']);
    near(r.descriptives[1].mean, 195.83, 2); near(r.descriptives[2].sd, 20.354); near(r.total.sd, 20.592);
    near(r.levene.F, 0.744); near(r.levene.p, 0.492);
    near(r.anova.ssb, 3136.333); near(r.anova.ssw, 4072.167); near(r.anova.F, 5.776); near(r.anova.p, 0.014);
    const ab = r.postHoc.tukey!.find((x) => x.i === 0 && x.j === 1)!;
    const ac = r.postHoc.tukey!.find((x) => x.i === 0 && x.j === 2)!;
    near(ab.se, 9.513); near(ab.p, 0.238); near(ab.ciLow, -8.542); near(ab.ciHigh, 40.876);
    near(ac.p, 0.01); near(ac.ciLow, 7.624); near(ac.ciHigh, 57.042);
  });
  it('Mann-Whitney (E)', () => {
    const E = loadCase('E');
    const r = mannWhitney(by(E, 'crp', 'kelompok', 1), by(E, 'crp', 'kelompok', 2));
    near(r.meanRank1, 11.5, 2); near(r.meanRank2, 5.5, 2); expect(r.U).toBe(8); expect(r.W).toBe(44);
    near(r.Z, -2.521); near(r.p, 0.012); near(r.exactP!, 0.01);
  });
  it('Wilcoxon (F)', () => {
    const F = loadCase('F');
    const r = wilcoxon(col(F, 'crp_sebelum'), col(F, 'crp_sesudah'));
    expect(r.nNeg).toBe(9); expect(r.nPos).toBe(1); near(r.meanRankNeg, 5.56, 2); near(r.sumNeg, 50, 2);
    near(r.Z, -2.293); near(r.p, 0.022); expect(r.basedOn).toBe('positive');
  });
  it('Kruskal-Wallis (G)', () => {
    const G = loadCase('G');
    const g = [1, 2, 3].map((k) => by(G, 'il6', 'derajat', k));
    const r = kruskalWallis(g);
    near(r.meanRanks[0], 5.67, 2); near(r.meanRanks[1], 8.17, 2); near(r.meanRanks[2], 14.67, 2);
    near(r.H, 9.088); near(r.p, 0.011);
    near(mannWhitney(g[0], g[1]).exactP!, 0.485); near(mannWhitney(g[0], g[2]).exactP!, 0.002); near(mannWhitney(g[1], g[2]).exactP!, 0.041);
  });
});

group('Bab 7 — Uji beda proporsi', () => {
  it('Chi-square + OR (H)', () => {
    const r = crosstab([[10, 40], [25, 25]]);
    near(r.pearson.value, 9.89); near(r.pearson.p, 0.002); near(r.continuity!.value, 8.615); near(r.continuity!.p, 0.003);
    near(r.likelihood.value, 10.134); near(r.likelihood.p, 0.001); near(r.linear!.value, 9.791);
    near(r.fisher!.p2, 0.003); near(r.fisher!.p1, 0.002); near(r.minExpected, 17.5, 2);
    near(r.risk!.or, 0.25); near(r.risk!.orLow, 0.103); near(r.risk!.orHigh, 0.607); near(Math.abs(r.phi), 0.314);
  });
  it('Fisher (I)', () => {
    const r = crosstab([[7, 1], [3, 5]]);
    near(r.pearson.value, 4.267); near(r.pearson.p, 0.039); near(r.continuity!.value, 2.4); near(r.continuity!.p, 0.121);
    near(r.fisher!.p2, 0.119); near(r.fisher!.p1, 0.059); expect(r.cellsBelow5).toBe(2); near(r.minExpected, 3, 2);
  });
});

group('Bab 8 — Regresi linear', () => {
  it('Sederhana (A)', () => {
    const A = loadCase('A');
    const r = linearRegression(col(A, 'sistolik'), [col(A, 'imt')], ['imt']);
    near(r.R, 0.784); near(r.R2, 0.615); near(r.adjR2, 0.577); near(r.see, 4.651);
    near(r.ssReg, 345.962); near(r.ssRes, 216.288); near(r.F, 15.995); near(r.p, 0.003);
    near(r.coefs[0].B, 76.519); near(r.coefs[0].se, 11.886); near(r.coefs[1].B, 1.918); near(r.coefs[1].se, 0.48);
    near(r.coefs[1].ciLow, 0.849); near(r.coefs[1].ciHigh, 2.987); near(r.coefs[1].t, 3.999);
  });
  it('Berganda + VIF (R)', () => {
    const R = loadCase('R');
    const r = linearRegression(col(R, 'sistolik'), [col(R, 'imt'), col(R, 'usia'), col(R, 'aktivitas')], ['imt', 'usia', 'aktivitas']);
    near(r.R, 0.921); near(r.R2, 0.849); near(r.adjR2, 0.807); near(r.see, 2.694);
    near(r.ssReg, 447.871); near(r.ssRes, 79.863); near(r.F, 20.563);
    near(r.coefs[0].B, 65.778); near(r.coefs[0].se, 11.455);
    near(r.coefs[1].B, 2.299); near(r.coefs[1].beta!, 0.643); near(r.coefs[1].t, 4.893); near(r.coefs[1].tolerance!, 0.797); near(r.coefs[1].vif!, 1.254);
    near(r.coefs[2].B, 0.31); near(r.coefs[2].p, 0.005); near(r.coefs[2].vif!, 1.335);
    near(r.coefs[3].B, -0.518); near(r.coefs[3].p, 0.224); near(r.coefs[3].vif!, 1.248);
  });
});

group('Bab 9 — Regresi logistik (J, weight cases)', () => {
  it('merokok → hipertensi', () => {
    const r = logisticRegression([0, 1, 0, 1], [[0, 0, 1, 1]], ['merokok(1)'], [30, 10, 12, 18]);
    near(r.chi2, 8.854); near(r.p, 0.003); near(r.model2LL, 85.368); near(r.coxSnell, 0.119); near(r.nagelkerke, 0.161);
    const b = r.coefs[0];
    near(b.B, 1.504); near(b.se, 0.522); near(b.wald, 8.31); near(b.p, 0.004); near(b.expB, 4.5); near(b.ciLow, 1.618); near(b.ciHigh, 12.512);
    const c = r.coefs[1];
    near(c.B, -1.099); near(c.se, 0.365); near(c.wald, 9.052); near(c.expB, 0.333);
    near(r.classification.pct0, 71.4, 1); near(r.classification.pct1, 64.3, 1); near(r.classification.overall, 68.6, 1);
  });
  it('Phi = 0,354', () => {
    const r = crosstab([[30, 10], [12, 18]]);
    near(r.pearson.value, 8.75); near(Math.abs(r.phi), 0.354);
  });
});

group('Bab 10–11 — Validitas & reliabilitas (K)', () => {
  const K = loadCase('K');
  const items = ['P1', 'P2', 'P3', 'P4', 'P5', 'P6'].map((n) => col(K, n));
  it('Cronbach alpha & item-total', () => {
    const r = reliability(items, ['P1', 'P2', 'P3', 'P4', 'P5', 'P6']);
    near(r.alpha, 0.852); near(r.stdAlpha, 0.86);
    const exp = [[15.2, 20.886, 0.77, 0.805], [15.067, 18.638, 0.865, 0.78], [15.067, 20.638, 0.743, 0.808], [15.4, 19.686, 0.798, 0.796], [14.8, 28.314, -0.01, 0.942], [15.133, 19.838, 0.863, 0.786]];
    r.itemTotal.forEach((it, i) => { near(it.scaleMeanIfDeleted, exp[i][0]); near(it.scaleVarIfDeleted, exp[i][1]); near(it.correctedR, exp[i][2]); near(it.alphaIfDeleted, exp[i][3]); });
  });
  it('Pearson item–TOTAL & r tabel', () => {
    const total = items[0].map((_, i) => items.reduce((s, it) => s + it[i], 0));
    const exp = [0.846, 0.918, 0.831, 0.872, 0.226, 0.911];
    items.forEach((it, i) => near(pearson(it, total).r, exp[i]));
    near(pearson(items[4], total).p, 0.418);
    near(ss.rTable(15), 0.514); near(ss.rTable(30), 0.361);
  });
});

group('Bab 12 — Korelasi', () => {
  it('Pearson IMT–sistolik (A)', () => {
    const A = loadCase('A');
    const r = pearson(col(A, 'imt'), col(A, 'sistolik')); near(r.r, 0.784); near(r.p, 0.003);
  });
  it('Spearman (L)', () => {
    const L = loadCase('L');
    near(spearman(col(L, 'stres'), col(L, 'tidur')).r, -0.97); near(pearson(col(L, 'stres'), col(L, 'tidur')).r, -0.923);
  });
  it('Kendall tau-b (M)', () => {
    const M = loadCase('M');
    const k = kendallTauB(col(M, 'nyeri'), col(M, 'batas'));
    near(k.r, 0.682); near(k.p, 0.012); near(spearman(col(M, 'nyeri'), col(M, 'batas')).r, 0.736);
  });
  it('Point-biserial (B)', () => {
    const B = loadCase('B');
    const r = pearson(col(B, 'hb'), col(B, 'jk')); near(r.r, -0.545); near(r.p, 0.013);
  });
  it('Partial (R)', () => {
    const R = loadCase('R');
    const r = partialCorrelation([col(R, 'imt'), col(R, 'sistolik')], [col(R, 'usia')]);
    near(r.r[0][1], 0.846); expect(r.df).toBe(12); near(pearson(col(R, 'imt'), col(R, 'sistolik')).r, 0.827);
  });
});

group('Bab 13 — Besar sampel', () => {
  it('rumus', () => {
    expect(ss.slovin(500, 0.05).n).toBe(223);
    expect(ss.slovin(1000, 0.05).n).toBe(286);
    expect(ss.proportionEstimate(0.3, 0.1).n).toBe(81);
    expect(ss.meanEstimate(10, 2.5).n).toBe(62);
    near(ss.twoMeans(15, 10).raw, 35.28, 1); expect(ss.twoMeans(15, 10).n).toBe(36);
    expect(ss.twoProportions(0.5, 0.3).n).toBe(93);
    expect(ss.dropout(100, 0.1).n).toBe(112);
    expect(ss.dropout(80, 0.2).n).toBe(100);
  });
});

group('Bab 15 — Data bersih', () => {
  const P = loadCase('P15B');
  it('deskriptif, normalitas, korelasi, t-test', () => {
    near(desc(col(P, 'usia')).mean, 19.7, 2); near(desc(col(P, 'usia')).sd, 1.302);
    near(desc(col(P, 'imt')).mean, 23.66, 2); near(desc(col(P, 'imt')).sd, 4.153);
    near(desc(col(P, 'sistolik')).mean, 121.2, 2); near(desc(col(P, 'sistolik')).sd, 10.68);
    near(shapiroWilk(col(P, 'imt')).p, 0.39); near(shapiroWilk(col(P, 'sistolik')).p, 0.495);
    near(shapiroWilk(by(P, 'sistolik', 'jk', 1)).p, 0.313); near(shapiroWilk(by(P, 'sistolik', 'jk', 2)).p, 0.641);
    near(pearson(col(P, 'imt'), col(P, 'sistolik')).r, 0.802);
    const t = independentT(by(P, 'sistolik', 'jk', 1), by(P, 'sistolik', 'jk', 2));
    near(t.levene.p, 0.58); near(t.equal.t, 2.349); near(t.equal.p, 0.03); near(t.equal.ciLow, 1.086); near(t.equal.ciHigh, 19.497); near(t.equal.meanDiff, 10.292);
  });
});
