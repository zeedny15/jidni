// General Linear Model: Univariate (factorial ANOVA/ANCOVA, Type III) dan Repeated Measures.
import { Matrix, inverse, matmul, transpose } from './matrix';
import { eigenSym, det, trace, olsMulti, sse, polyContrasts } from './linalg';
import { pfUpper, pt2, qt, ptukey, pchisqUpper, qtukey } from './distributions';
import { mean, sd } from './descriptives';

type Code = number | string;
const keyOf = (c: Code[]) => c.map(String).join('\u0001');
const sortCodes = (a: Code[]) => [...new Set(a.map(String))].map((s) => a.find((x) => String(x) === s)!).sort((x, y) => (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y))));

export interface EffectRow { name: string; ss: number; df: number; ms: number; F: number; p: number; eta2: number }
export interface EmmRow { levels: Code[]; mean: number; se: number; ciLow: number; ciHigh: number }
export interface PostHocPair { factor: number; i: number; j: number; diff: number; se: number; p: number; ciLow: number; ciHigh: number }

export interface UnivariateResult {
  n: number;
  levels: Code[][];
  counts: number[][];
  cells: { levels: Code[]; n: number; mean: number; sd: number }[];
  levene: { F: number; df1: number; df2: number; p: number } | null;
  rows: EffectRow[]; // Corrected Model, Intercept, efek…, Error, Total, Corrected Total
  r2: number;
  adjR2: number;
  dfE: number;
  mse: number;
  emm: { effect: number[]; rows: EmmRow[] }[];
  posthoc: { method: 'tukey' | 'bonferroni' | 'lsd'; factor: number; pairs: PostHocPair[] }[];
  params: { name: string; B: number; se: number; t: number; p: number }[];
}

/**
 * ANOVA faktorial lengkap (full factorial) + kovariat (efek utama), Type III SS dengan pengodean deviasi (sum-to-zero).
 * factors[f][i] = kode level faktor f untuk kasus i; covs[c][i] = nilai kovariat.
 */
export function univariateGLM(y: number[], factors: Code[][], covs: number[][], factorNames: string[], covNames: string[], opts: { posthoc?: ('tukey' | 'bonferroni' | 'lsd')[]; ci?: number } = {}): UnivariateResult {
  const n = y.length;
  const F = factors.length;
  const levels = factors.map((f) => sortCodes(f));
  // efek: semua subset faktor (urut menurut ukuran), lalu kovariat
  const subsets: number[][] = [];
  for (let size = 1; size <= F; size++) {
    const rec = (start: number, cur: number[]) => {
      if (cur.length === size) { subsets.push([...cur]); return; }
      for (let i = start; i < F; i++) rec(i + 1, [...cur, i]);
    };
    rec(0, []);
  }
  const codeCols = (f: number, i: number): number[] => {
    const L = levels[f];
    const k = L.length;
    const v = String(factors[f][i]);
    return L.slice(0, k - 1).map((lv) => (String(lv) === v ? 1 : String(L[k - 1]) === v ? -1 : 0));
  };
  // matriks kode per faktor per kasus
  const fc = factors.map((_, f) => y.map((_, i) => codeCols(f, i)));
  const effCols = (eff: number[], i: number): number[] => {
    let cols: number[] = [1];
    for (const f of eff) {
      const next: number[] = [];
      for (const a of cols) for (const b of fc[f][i]) next.push(a * b);
      cols = next;
    }
    return cols;
  };
  const effects: { name: string; type: 'f' | 'c'; idx: number[] }[] = [
    ...covNames.map((nm, c) => ({ name: nm, type: 'c' as const, idx: [c] })),
    ...subsets.map((s) => ({ name: s.map((f) => factorNames[f]).join(' * '), type: 'f' as const, idx: s })),
  ];
  // susun X
  const colRanges: [number, number][] = [];
  const rowsX: Matrix = y.map(() => [1]);
  let col = 1;
  for (const e of effects) {
    const start = col;
    for (let i = 0; i < n; i++) {
      const add = e.type === 'c' ? [covs[e.idx[0]][i]] : effCols(e.idx, i);
      rowsX[i].push(...add);
      if (i === 0) col += add.length;
    }
    colRanges.push([start, col]);
  }
  const p = col;
  // periksa sel kosong
  const cellMap = new Map<string, { levels: Code[]; ys: number[] }>();
  y.forEach((v, i) => {
    const lv = factors.map((f) => f[i]);
    const k = keyOf(lv);
    if (!cellMap.has(k)) cellMap.set(k, { levels: lv, ys: [] });
    cellMap.get(k)!.ys.push(v);
  });
  const expectedCells = levels.reduce((a, L) => a * L.length, 1);
  if (F > 0 && cellMap.size < expectedCells) throw new Error('Ada kombinasi sel faktor yang kosong; model full factorial tidak dapat diestimasi. Kurangi faktor atau gabungkan level.');
  const sseFull = sse(rowsX, y);
  const dfE = n - p;
  if (dfE <= 0) throw new Error('Derajat bebas error ≤ 0 (kasus terlalu sedikit untuk model ini).');
  const mse = sseFull / dfE;
  const drop = (a: number, b: number) => rowsX.map((r) => [...r.slice(0, a), ...r.slice(b)]);
  const ybar = mean(y);
  const sst = y.reduce((s, v) => s + (v - ybar) ** 2, 0);
  const row = (name: string, ss: number, df: number): EffectRow => {
    const ms = ss / df;
    const Fv = ms / mse;
    return { name, ss, df, ms, F: Fv, p: pfUpper(Fv, df, dfE), eta2: ss / (ss + sseFull) };
  };
  const rows: EffectRow[] = [];
  rows.push(row('Corrected Model', sst - sseFull, p - 1));
  rows.push(row('Intercept', sse(drop(0, 1), y) - sseFull, 1));
  effects.forEach((e, k) => {
    const [a, b] = colRanges[k];
    rows.push(row(e.name, sse(drop(a, b), y) - sseFull, b - a));
  });
  rows.push({ name: 'Error', ss: sseFull, df: dfE, ms: mse, F: NaN, p: NaN, eta2: NaN });
  rows.push({ name: 'Total', ss: y.reduce((s, v) => s + v * v, 0), df: n, ms: NaN, F: NaN, p: NaN, eta2: NaN });
  rows.push({ name: 'Corrected Total', ss: sst, df: n - 1, ms: NaN, F: NaN, p: NaN, eta2: NaN });
  const { B, XtXi } = olsMulti(rowsX, y.map((v) => [v]));
  const b = B.map((r) => r[0]);
  const ci = opts.ci ?? 0.95;
  const tc = qt(1 - (1 - ci) / 2, dfE);
  const covMeans = covs.map((c) => mean(c));
  // Estimated marginal means untuk setiap efek faktor
  const emm = subsets.map((eff) => {
    const combos: Code[][] = [];
    const rec = (d: number, cur: Code[]) => { if (d === eff.length) { combos.push(cur); return; } for (const lv of levels[eff[d]]) rec(d + 1, [...cur, lv]); };
    rec(0, []);
    return {
      effect: eff,
      rows: combos.map((lvls) => {
        const x: number[] = [1];
        effects.forEach((e) => {
          if (e.type === 'c') { x.push(covMeans[e.idx[0]]); return; }
          const sub = e.idx.every((f) => eff.includes(f));
          let cols: number[] = [1];
          for (const f of e.idx) {
            const L = levels[f];
            const k = L.length;
            const codes = sub ? (() => { const v = String(lvls[eff.indexOf(f)]); return L.slice(0, k - 1).map((lv) => (String(lv) === v ? 1 : String(L[k - 1]) === v ? -1 : 0)); })() : new Array(k - 1).fill(0);
            const next: number[] = [];
            for (const a of cols) for (const c of codes) next.push(a * c);
            cols = next;
          }
          x.push(...cols);
        });
        const m = x.reduce((s, xi, i) => s + xi * b[i], 0);
        let v = 0;
        for (let i = 0; i < p; i++) for (let j = 0; j < p; j++) v += x[i] * XtXi[i][j] * x[j];
        const se = Math.sqrt(v * mse);
        return { levels: lvls, mean: m, se, ciLow: m - tc * se, ciHigh: m + tc * se };
      }),
    };
  });
  // Levene (deviasi absolut dari rata-rata sel; dengan kovariat memakai residual model)
  let levene: UnivariateResult['levene'] = null;
  if (F > 0 && cellMap.size > 1) {
    const fitted = rowsX.map((r) => r.reduce((s, x, i) => s + x * b[i], 0));
    const groups = [...cellMap.values()].map(() => [] as number[]);
    const keys = [...cellMap.keys()];
    y.forEach((v, i) => {
      const k = keyOf(factors.map((f) => f[i]));
      const g = keys.indexOf(k);
      const dev = covs.length ? Math.abs(v - fitted[i]) : Math.abs(v - mean(cellMap.get(k)!.ys));
      groups[g].push(dev);
    });
    const all = groups.flat();
    const gm = mean(all);
    let ssb = 0, ssw = 0;
    for (const g of groups) { const m = mean(g); ssb += g.length * (m - gm) ** 2; for (const v of g) ssw += (v - m) ** 2; }
    const df1 = groups.length - 1, df2 = all.length - groups.length;
    const Fv = ssb / df1 / (ssw / df2);
    levene = { F: Fv, df1, df2, p: pfUpper(Fv, df1, df2) };
  }
  // Post hoc (memakai rata-rata teramati & MSE model, seperti SPSS GLM)
  const posthoc: UnivariateResult['posthoc'] = [];
  for (const method of opts.posthoc ?? []) {
    factors.forEach((f, fi) => {
      const L = levels[fi];
      if (L.length < 3 && method === 'tukey' && L.length < 2) return;
      const groups = L.map((lv) => y.filter((_, i) => String(f[i]) === String(lv)));
      const k = L.length;
      const m = (k * (k - 1)) / 2;
      const pairs: PostHocPair[] = [];
      for (let i = 0; i < k; i++) for (let j = 0; j < k; j++) {
        if (i === j) continue;
        const diff = mean(groups[i]) - mean(groups[j]);
        const se = Math.sqrt(mse * (1 / groups[i].length + 1 / groups[j].length));
        const t = diff / se;
        let pv: number, crit: number;
        if (method === 'tukey') { pv = 1 - ptukey(Math.abs(t) * Math.SQRT2, k, dfE); crit = qtukey(ci, k, dfE) / Math.SQRT2; }
        else if (method === 'bonferroni') { pv = Math.min(1, pt2(t, dfE) * m); crit = qt(1 - (1 - ci) / 2 / m, dfE); }
        else { pv = pt2(t, dfE); crit = tc; }
        pairs.push({ factor: fi, i, j, diff, se, p: Math.max(0, pv), ciLow: diff - crit * se, ciHigh: diff + crit * se });
      }
      posthoc.push({ method, factor: fi, pairs });
    });
  }
  const paramNames = ['Intercept'];
  effects.forEach((e) => {
    if (e.type === 'c') { paramNames.push(e.name); return; }
    let names: string[] = [''];
    for (const f of e.idx) {
      const L = levels[f];
      const next: string[] = [];
      for (const a of names) for (const lv of L.slice(0, -1)) next.push(`${a}${a ? ' * ' : ''}[${factorNames[f]}=${lv}]`);
      names = next;
    }
    paramNames.push(...names);
  });
  const params = b.map((B0, i) => { const se = Math.sqrt(XtXi[i][i] * mse); const t = B0 / se; return { name: paramNames[i], B: B0, se, t, p: pt2(t, dfE) }; });
  return {
    n, levels, counts: levels.map((L, f) => L.map((lv) => factors[f].filter((c) => String(c) === String(lv)).length)),
    cells: [...cellMap.values()].map((c) => ({ levels: c.levels, n: c.ys.length, mean: mean(c.ys), sd: c.ys.length > 1 ? sd(c.ys) : NaN })).sort((a, c) => keyOf(a.levels).localeCompare(keyOf(c.levels), undefined, { numeric: true })),
    levene, rows, r2: (sst - sseFull) / sst, adjR2: 1 - (sseFull / dfE) / (sst / (n - 1)), dfE, mse, emm, posthoc, params,
  };
}

// ---------------------------------------------------------------------------------------------
export interface MultiTest { name: string; value: number; F: number; df1: number; df2: number; p: number; eta2: number }
export interface WithinRow { effect: string; correction: string; ss: number; df: number; ms: number; F: number; p: number; eta2: number }

/** Statistik multivariat dari matriks hipotesis H dan error E (p variabel, dfh, dfe). */
export function multivariateTests(H: Matrix, E: Matrix, dfh: number, dfe: number): MultiTest[] {
  const p = H.length;
  const ev = eigenSym(E);
  const Eih = ev.vectors.map((_, i) => ev.vectors.map((__, j) => ev.vectors[i].reduce((s, v, k) => s + v * ev.vectors[j][k] / Math.sqrt(Math.max(ev.values[k], 1e-300)), 0)));
  const C = matmul(matmul(Eih, H), Eih);
  const lam = eigenSym(C).values.map((v) => Math.max(0, v)).filter((_, i) => i < Math.min(p, dfh));
  const s = Math.min(p, dfh);
  const m = (Math.abs(p - dfh) - 1) / 2;
  const nn = (dfe - p - 1) / 2;
  const V = lam.reduce((a, l) => a + l / (1 + l), 0);
  const W = lam.reduce((a, l) => a / (1 + l), 1);
  const T = lam.reduce((a, l) => a + l, 0);
  const R = lam.length ? Math.max(...lam) : 0;
  const out: MultiTest[] = [];
  const add = (name: string, value: number, Fv: number, d1: number, d2: number, eta: number) => out.push({ name, value, F: Fv, df1: d1, df2: d2, p: pfUpper(Fv, d1, d2), eta2: eta });
  // Pillai
  { const d1 = s * (2 * m + s + 1), d2 = s * (2 * nn + s + 1); add("Pillai's Trace", V, (d2 / d1) * (V / (s - V)), d1, d2, V / s); }
  // Wilks (Rao)
  {
    const t = p * p + dfh * dfh - 5 > 0 ? Math.sqrt((p * p * dfh * dfh - 4) / (p * p + dfh * dfh - 5)) : 1;
    const d1 = p * dfh;
    const d2 = (dfe - (p - dfh + 1) / 2) * t - (p * dfh - 2) / 2;
    const w = Math.pow(W, 1 / t);
    add("Wilks' Lambda", W, ((1 - w) / w) * (d2 / d1), d1, d2, 1 - w);
  }
  // Hotelling
  { const d1 = s * (2 * m + s + 1), d2 = 2 * (s * nn + 1); add("Hotelling's Trace", T, (d2 * T) / (s * s * (2 * m + s + 1)) , d1, d2, T / s / (T / s + 1)); }
  // Roy
  { const d = Math.max(p, dfh); const d1 = d, d2 = dfe - d + dfh; add("Roy's Largest Root", R, (R * d2) / d1, d1, d2, R / (1 + R)); }
  return out;
}

export interface RMResult {
  n: number;
  k: number;
  groupLevels: Code[];
  descriptives: { level: number; group: Code | null; mean: number; sd: number; n: number }[];
  multivariate: { effect: string; tests: MultiTest[] }[];
  mauchly: { W: number; chi2: number; df: number; p: number; gg: number; hf: number; lb: number } | null;
  within: WithinRow[];
  contrasts: { effect: string; component: string; ss: number; df: number; ms: number; F: number; p: number; eta2: number }[];
  between: EffectRow[];
  emm: { mean: number; se: number; ciLow: number; ciHigh: number }[];
  pairwise: { i: number; j: number; diff: number; se: number; p: number; ciLow: number; ciHigh: number }[];
}

/** Repeated measures ANOVA satu faktor within (k level) dengan faktor between opsional. */
export function repeatedMeasures(Y: Matrix, group: Code[] | null, factorName: string, groupName = 'group', ci = 0.95): RMResult {
  const n = Y.length;
  const k = Y[0].length;
  const p = k - 1;
  const gl = group ? sortCodes(group) : [];
  const g = gl.length;
  const X: Matrix = Y.map((_, i) => {
    const r = [1];
    if (group) { const v = String(group[i]); gl.slice(0, g - 1).forEach((lv) => r.push(String(lv) === v ? 1 : String(gl[g - 1]) === v ? -1 : 0)); }
    return r;
  });
  const q = group ? g - 1 : 0;
  const dfe = n - X[0].length;
  if (dfe < p) throw new Error('Jumlah subjek terlalu sedikit dibanding jumlah pengukuran berulang.');
  const M = polyContrasts(k);
  const Z = matmul(Y, M);
  const fit = olsMulti(X, Z);
  const E = fit.E;
  const hyp = (rows: number[]) => {
    const L = rows.map((r) => X[0].map((_, j) => (j === r ? 1 : 0)));
    const LB = matmul(L, fit.B);
    const mid = inverse(matmul(matmul(L, fit.XtXi), transpose(L)));
    return matmul(matmul(transpose(LB), mid), LB);
  };
  const Ht = hyp([0]);
  const Htg = group ? hyp(Array.from({ length: q }, (_, i) => i + 1)) : null;
  const S = E.map((r) => r.map((v) => v / dfe));
  const trS = trace(S);
  const gg = p === 1 ? 1 : (trS * trS) / (p * trace(matmul(S, S)));
  const hfRaw = p === 1 ? 1 : (n * p * gg - 2) / (p * (dfe - p * gg));
  const hf = Math.min(1, hfRaw);
  const lb = 1 / p;
  let mauchly: RMResult['mauchly'] = null;
  if (p >= 1) {
    const W = p === 1 ? 1 : det(S) / Math.pow(trS / p, p);
    const df = (p * (p + 1)) / 2 - 1;
    const chi2 = p === 1 ? 0 : -(dfe - (2 * p * p + p + 2) / (6 * p)) * Math.log(W);
    mauchly = { W, chi2, df, p: df > 0 ? pchisqUpper(chi2, df) : NaN, gg, hf, lb };
  }
  const ssErr = trace(E);
  const within: WithinRow[] = [];
  const corr: [string, number][] = [['Sphericity Assumed', 1], ['Greenhouse-Geisser', gg], ['Huynh-Feldt', hf], ['Lower-bound', lb]];
  const addEffect = (name: string, H: Matrix, dfh: number) => {
    const ss = trace(H);
    for (const [c, eps] of corr) {
      const df = p * dfh * eps, dfErr = p * dfe * eps;
      const Fv = (ss / (p * dfh)) / (ssErr / (p * dfe));
      within.push({ effect: name, correction: c, ss, df, ms: ss / df, F: Fv, p: pfUpper(Fv, df, dfErr), eta2: ss / (ss + ssErr) });
    }
  };
  addEffect(factorName, Ht, 1);
  if (Htg) addEffect(`${factorName} * ${groupName}`, Htg, q);
  for (const [c, eps] of corr) within.push({ effect: `Error(${factorName})`, correction: c, ss: ssErr, df: p * dfe * eps, ms: ssErr / (p * dfe * eps), F: NaN, p: NaN, eta2: NaN });
  const compNames = ['Linear', 'Quadratic', 'Cubic', 'Order 4', 'Order 5', 'Order 6', 'Order 7', 'Order 8'];
  const contrasts: RMResult['contrasts'] = [];
  for (let j = 0; j < p; j++) {
    const fx = (name: string, H: Matrix, dfh: number) => { const ss = H[j][j]; const ms = ss / dfh; const Fv = ms / (E[j][j] / dfe); contrasts.push({ effect: name, component: compNames[j] ?? `Order ${j + 1}`, ss, df: dfh, ms, F: Fv, p: pfUpper(Fv, dfh, dfe), eta2: ss / (ss + E[j][j]) }); };
    fx(factorName, Ht, 1);
    if (Htg) fx(`${factorName} * ${groupName}`, Htg, q);
  }
  for (let j = 0; j < p; j++) contrasts.push({ effect: `Error(${factorName})`, component: compNames[j] ?? `Order ${j + 1}`, ss: E[j][j], df: dfe, ms: E[j][j] / dfe, F: NaN, p: NaN, eta2: NaN });
  // Between-subjects (rata-rata transformasi 1/√k)
  const z0 = Y.map((r) => r.reduce((a, v) => a + v, 0) / Math.sqrt(k));
  const f0 = olsMulti(X, z0.map((v) => [v]));
  const e0 = f0.E[0][0];
  const between: EffectRow[] = [];
  const bRow = (name: string, rows: number[]) => {
    const L = rows.map((r) => X[0].map((_, j) => (j === r ? 1 : 0)));
    const LB = matmul(L, f0.B);
    const mid = inverse(matmul(matmul(L, f0.XtXi), transpose(L)));
    const ss = matmul(matmul(transpose(LB), mid), LB)[0][0];
    const df = rows.length;
    const Fv = (ss / df) / (e0 / dfe);
    between.push({ name, ss, df, ms: ss / df, F: Fv, p: pfUpper(Fv, df, dfe), eta2: ss / (ss + e0) });
  };
  bRow('Intercept', [0]);
  if (group) bRow(groupName, Array.from({ length: q }, (_, i) => i + 1));
  between.push({ name: 'Error', ss: e0, df: dfe, ms: e0 / dfe, F: NaN, p: NaN, eta2: NaN });
  const multivariate = [{ effect: factorName, tests: multivariateTests(Ht, E, 1, dfe) }];
  if (Htg) multivariate.push({ effect: `${factorName} * ${groupName}`, tests: multivariateTests(Htg, E, q, dfe) });
  // EMM & pairwise (Bonferroni)
  const fy = olsMulti(X, Y);
  const SY = fy.E.map((r) => r.map((v) => v / dfe));
  const c00 = fy.XtXi[0][0];
  const tc = qt(1 - (1 - ci) / 2, dfe);
  const emm = Array.from({ length: k }, (_, j) => { const m = fy.B[0][j]; const se = Math.sqrt(c00 * SY[j][j]); return { mean: m, se, ciLow: m - tc * se, ciHigh: m + tc * se }; });
  const mPairs = (k * (k - 1)) / 2;
  const tb = qt(1 - (1 - ci) / 2 / mPairs, dfe);
  const pairwise: RMResult['pairwise'] = [];
  for (let i = 0; i < k; i++) for (let j = 0; j < k; j++) {
    if (i === j) continue;
    const diff = emm[i].mean - emm[j].mean;
    const se = Math.sqrt(c00 * (SY[i][i] + SY[j][j] - 2 * SY[i][j]));
    pairwise.push({ i, j, diff, se, p: Math.min(1, pt2(diff / se, dfe) * mPairs), ciLow: diff - tb * se, ciHigh: diff + tb * se });
  }
  const descriptives: RMResult['descriptives'] = [];
  for (let j = 0; j < k; j++) {
    if (group) gl.forEach((lv) => { const v = Y.filter((_, i) => String(group[i]) === String(lv)).map((r) => r[j]); descriptives.push({ level: j, group: lv, mean: mean(v), sd: sd(v), n: v.length }); });
    const v = Y.map((r) => r[j]);
    descriptives.push({ level: j, group: null, mean: mean(v), sd: sd(v), n: v.length });
  }
  return { n, k, groupLevels: gl, descriptives, multivariate, mauchly, within, contrasts, between, emm, pairwise };
}
