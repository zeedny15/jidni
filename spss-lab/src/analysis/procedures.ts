// Prosedur analisis: menghitung dari dataset aktif lalu membentuk tabel output ala SPSS.
import { Dataset, Variable, numVal, valueLabel } from '../data/types';
import {
  corrP, crosstab, describe, independentT, lillieforsKS, mannWhitney, pairedT, pearsonR, shapiroWilk,
  spearmanRho, sortAsc, percentile, mean as meanOf, sd as sdOf,
} from '../lib/stats';
import { normInv } from '../lib/dist';
import { Chart, OutputItem, SpssTable, TCell, fmtInt, fmtPct, fmtSig, spss } from './output';

export const vlab = (v: Variable) => v.label || v.name;
const H = (t: string, extra: Partial<TCell> = {}): TCell => ({ t, h: true, ...extra });
const D = (t: string, extra: Partial<TCell> = {}): TCell => ({ t, a: 'r', ...extra });

export function getVar(ds: Dataset, name: string): { v: Variable; i: number } {
  const i = ds.variables.findIndex((v) => v.name === name);
  if (i < 0) throw new Error(`Variabel "${name}" tidak ada di dataset aktif (${ds.fileName}).`);
  return { v: ds.variables[i], i };
}

/** Nilai numerik valid untuk satu variabel (pairwise). */
export function column(ds: Dataset, name: string): number[] {
  const { v, i } = getVar(ds, name);
  const out: number[] = [];
  for (const r of ds.rows) { const x = numVal(v, r[i]); if (x !== null) out.push(x); }
  return out;
}

/** Baris yang valid untuk semua variabel (listwise). */
export function listwise(ds: Dataset, names: string[]): number[][] {
  const vs = names.map((n) => getVar(ds, n));
  const out: number[][] = [];
  for (const r of ds.rows) {
    const vals = vs.map(({ v, i }) => numVal(v, r[i]));
    if (vals.every((x) => x !== null)) out.push(vals as number[]);
  }
  return out;
}

const catLabel = (v: Variable, x: number) => valueLabel(v, x);

// ======================================================= FREQUENCIES
export interface FreqOpts {
  table: boolean;
  stats: { mean?: boolean; median?: boolean; mode?: boolean; sd?: boolean; variance?: boolean; min?: boolean; max?: boolean; range?: boolean; quartiles?: boolean; se?: boolean };
  chart?: 'none' | 'histogram';
}

export function runFrequencies(ds: Dataset, names: string[], o: FreqOpts) {
  const items: OutputItem[] = [];
  const vs = names.map((n) => getVar(ds, n).v);
  const statRows: [string, (x: number[], v: Variable) => string][] = [];
  const dp = (v: Variable) => v.decimals + 2;
  if (o.stats.mean) statRows.push(['Mean', (x, v) => spss(meanOf(x), dp(v))]);
  if (o.stats.se) statRows.push(['Std. Error of Mean', (x, v) => spss(sdOf(x) / Math.sqrt(x.length), dp(v) + 1)]);
  if (o.stats.median) statRows.push(['Median', (x, v) => spss(percentile(sortAsc(x), 0.5), dp(v))]);
  if (o.stats.mode) statRows.push(['Mode', (x, v) => spss(mode(x), v.decimals)]);
  if (o.stats.sd) statRows.push(['Std. Deviation', (x, v) => spss(sdOf(x), dp(v) + 1)]);
  if (o.stats.variance) statRows.push(['Variance', (x, v) => spss(sdOf(x) ** 2, dp(v))]);
  if (o.stats.range) statRows.push(['Range', (x, v) => spss(Math.max(...x) - Math.min(...x), v.decimals)]);
  if (o.stats.min) statRows.push(['Minimum', (x, v) => spss(Math.min(...x), v.decimals)]);
  if (o.stats.max) statRows.push(['Maximum', (x, v) => spss(Math.max(...x), v.decimals)]);
  const quart: number[] = o.stats.quartiles ? [25, 50, 75] : [];

  const header: TCell[][] = [[H('', { cs: 2 }), ...vs.map((v) => H(vlab(v), { a: 'c' }))]];
  const body: TCell[][] = [];
  const cols = names.map((n) => column(ds, n));
  body.push([H('N', { rs: 2 }), H('Valid'), ...cols.map((c) => D(fmtInt(c.length)))]);
  body.push([H('Missing'), ...cols.map((c) => D(fmtInt(ds.rows.length - c.length)))]);
  for (const [lab, f] of statRows) body.push([H(lab, { cs: 2 }), ...cols.map((c, k) => D(c.length ? f(c, vs[k]) : ''))]);
  quart.forEach((q, qi) => body.push([
    ...(qi === 0 ? [H('Percentiles', { rs: quart.length })] : []), H(String(q)),
    ...cols.map((c, k) => D(spss(percentile(sortAsc(c), q / 100), dp(vs[k])))),
  ]));
  items.push({ kind: 'table', table: { title: 'Statistics', header, body } });

  if (o.table) {
    vs.forEach((v, k) => {
      const x = cols[k];
      const N = ds.rows.length;
      const vals = [...new Set(x)].sort((a, b) => a - b);
      const b: TCell[][] = [];
      let cum = 0;
      vals.forEach((val, j) => {
        const f = x.filter((y) => y === val).length;
        cum += f;
        b.push([
          ...(j === 0 ? [H('Valid', { rs: vals.length + 1 })] : []),
          H(catLabel(v, val)), D(fmtInt(f)), D(fmtPct((100 * f) / N)), D(fmtPct((100 * f) / x.length)), D(fmtPct((100 * cum) / x.length)),
        ]);
      });
      b.push([H('Total'), D(fmtInt(x.length)), D(fmtPct((100 * x.length) / N)), D('100.0'), D('')]);
      if (x.length < N) {
        b.push([H('Missing'), H('System'), D(fmtInt(N - x.length)), D(fmtPct((100 * (N - x.length)) / N)), D(''), D('')]);
        b.push([H('Total', { cs: 2 }), D(fmtInt(N)), D('100.0'), D(''), D('')]);
      }
      items.push({
        kind: 'table',
        table: { title: vlab(v), header: [[H('', { cs: 2 }), H('Frequency'), H('Percent'), H('Valid Percent'), H('Cumulative Percent')]], body: b },
      });
    });
  }
  if (o.chart === 'histogram') vs.forEach((v, k) => items.push({ kind: 'chart', chart: histogram(cols[k], vlab(v), true) }));
  const st = Object.entries(o.stats).filter(([, on]) => on).map(([k]) => ({ mean: 'MEAN', median: 'MEDIAN', mode: 'MODE', sd: 'STDDEV', variance: 'VARIANCE', min: 'MINIMUM', max: 'MAXIMUM', range: 'RANGE', quartiles: 'QUARTILES', se: 'SEMEAN' } as Record<string, string>)[k]);
  const syntax = `FREQUENCIES VARIABLES=${names.join(' ')}${o.table ? '' : '\n  /FORMAT=NOTABLE'}${st.length ? `\n  /STATISTICS=${st.join(' ')}` : ''}${o.chart === 'histogram' ? '\n  /HISTOGRAM NORMAL' : ''}\n  /ORDER=ANALYSIS.`;
  return { title: 'Frequencies', syntax, items, meta: { vars: names } };
}

function mode(x: number[]): number {
  const m = new Map<number, number>();
  x.forEach((v) => m.set(v, (m.get(v) ?? 0) + 1));
  let best = NaN, bc = -1;
  [...m.entries()].sort((a, b) => a[0] - b[0]).forEach(([v, c]) => { if (c > bc) { bc = c; best = v; } });
  return best;
}

// ======================================================= DESCRIPTIVES
export function runDescriptives(ds: Dataset, names: string[], o: { mean: boolean; sd: boolean; min: boolean; max: boolean; variance?: boolean; range?: boolean; se?: boolean; skew?: boolean }) {
  const vs = names.map((n) => getVar(ds, n).v);
  const cols: [string, string, (d: ReturnType<typeof describe>, v: Variable) => string][] = [['N', '', (d) => fmtInt(d.n)]];
  if (o.range) cols.push(['Range', '', (d, v) => spss(d.range, v.decimals)]);
  if (o.min) cols.push(['Minimum', '', (d, v) => spss(d.min, v.decimals)]);
  if (o.max) cols.push(['Maximum', '', (d, v) => spss(d.max, v.decimals)]);
  if (o.mean) cols.push(['Mean', '', (d, v) => spss(d.mean, v.decimals + 2)]);
  if (o.se) cols.push(['Std. Error', '', (d, v) => spss(d.se, v.decimals + 3)]);
  if (o.sd) cols.push(['Std. Deviation', '', (d, v) => spss(d.sd, v.decimals + 3)]);
  if (o.variance) cols.push(['Variance', '', (d, v) => spss(d.variance, v.decimals + 3)]);
  if (o.skew) { cols.push(['Skewness', 'Statistic', (d) => spss(d.skew, 3)]); cols.push(['Skewness', 'Std. Error', (d) => spss(d.seSkew, 3)]); }
  const body: TCell[][] = vs.map((v, k) => {
    const d = describe(column(ds, names[k]));
    return [H(vlab(v)), ...cols.map(([, , f]) => D(d.n ? f(d, v) : ''))];
  });
  body.push([H('Valid N (listwise)'), D(fmtInt(listwise(ds, names).length)), ...cols.slice(1).map(() => D(''))]);
  const header: TCell[][] = [[H(''), ...cols.map(([a]) => H(a))]];
  const st = ['MEAN', 'STDDEV', 'MIN', 'MAX'].filter((_, i) => [o.mean, o.sd, o.min, o.max][i]);
  return {
    title: 'Descriptives',
    syntax: `DESCRIPTIVES VARIABLES=${names.join(' ')}\n  /STATISTICS=${st.join(' ')}.`,
    items: [{ kind: 'table', table: { title: 'Descriptive Statistics', header, body } } as OutputItem],
    meta: { vars: names },
  };
}

// ======================================================= EXPLORE
export interface ExploreOpts { stats: boolean; normality: boolean; histogram: boolean; boxplot: boolean }

export function runExplore(ds: Dataset, deps: string[], factor: string | null, o: ExploreOpts) {
  const items: OutputItem[] = [];
  const all = factor ? [...deps, factor] : deps;
  const rows = listwise(ds, all);
  const N = ds.rows.length;
  const dvs = deps.map((n) => getVar(ds, n).v);
  const fv = factor ? getVar(ds, factor).v : null;
  const groups: { label: string; val: number | null }[] = fv
    ? [...new Set(rows.map((r) => r[deps.length]))].sort((a, b) => a - b).map((g) => ({ label: catLabel(fv, g), val: g }))
    : [{ label: '', val: null }];
  const sub = (k: number, g: number | null) => rows.filter((r) => g === null || r[deps.length] === g).map((r) => r[k]);
  const totalIn = (g: number | null) => (fv && g !== null ? ds.rows.filter((r) => numVal(fv, r[getVar(ds, factor!).i]) === g).length : N);
  const lead = fv ? 2 : 1;

  // Case Processing Summary
  {
    const header: TCell[][] = [
      [H('', { cs: lead, rs: 3 }), H('Cases', { cs: 6, a: 'c' })],
      [H('Valid', { cs: 2, a: 'c' }), H('Missing', { cs: 2, a: 'c' }), H('Total', { cs: 2, a: 'c' })],
      [H('N'), H('Percent'), H('N'), H('Percent'), H('N'), H('Percent')],
    ];
    const body: TCell[][] = [];
    dvs.forEach((v, k) => groups.forEach((g, gi) => {
      const valid = sub(k, g.val).length;
      const tot = totalIn(g.val);
      body.push([
        ...(gi === 0 ? [H(vlab(v), { rs: groups.length })] : []),
        ...(fv ? [H(g.label)] : []),
        D(fmtInt(valid)), D(fmtPct((100 * valid) / tot) + '%'), D(fmtInt(tot - valid)), D(fmtPct((100 * (tot - valid)) / tot) + '%'), D(fmtInt(tot)), D('100.0%'),
      ]);
    }));
    items.push({ kind: 'table', table: { title: 'Case Processing Summary', header, body } });
  }
  const descByKey: Record<string, ReturnType<typeof describe>> = {};
  if (o.stats) {
    const body: TCell[][] = [];
    dvs.forEach((v, k) => groups.forEach((g, gi) => {
      const d = describe(sub(k, g.val));
      descByKey[`${v.name}|${g.val}`] = d;
      const dp = v.decimals + 2;
      const lines: [string, string | null, string, string][] = [
        ['Mean', null, spss(d.mean, dp), spss(d.se, dp + 1)],
        ['95% Confidence Interval for Mean', 'Lower Bound', spss(d.ciLo, dp), ''],
        ['', 'Upper Bound', spss(d.ciHi, dp), ''],
        ['5% Trimmed Mean', null, spss(d.trimmed5, dp), ''],
        ['Median', null, spss(d.median, dp), ''],
        ['Variance', null, spss(d.variance, 3), ''],
        ['Std. Deviation', null, spss(d.sd, dp + 1), ''],
        ['Minimum', null, spss(d.min, v.decimals), ''],
        ['Maximum', null, spss(d.max, v.decimals), ''],
        ['Range', null, spss(d.range, v.decimals), ''],
        ['Interquartile Range', null, spss(d.iqr, dp), ''],
        ['Skewness', null, spss(d.skew, 3), spss(d.seSkew, 3)],
        ['Kurtosis', null, spss(d.kurt, 3), spss(d.seKurt, 3)],
      ];
      lines.forEach(([a, b, s, se], li) => {
        const row: TCell[] = [];
        if (li === 0 && gi === 0) row.push(H(vlab(v), { rs: 13 * groups.length }));
        if (li === 0 && fv) row.push(H(g.label, { rs: 13 }));
        if (b === null) row.push(H(a, { cs: 2 }));
        else if (a) row.push(H(a, { rs: 2 }), H(b));
        else row.push(H(b));
        row.push(D(s), D(se));
        body.push(row);
      });
    }));
    items.push({
      kind: 'table',
      table: { title: 'Descriptives', header: [[H('', { cs: lead + 2 }), H('Statistic'), H('Std. Error')]], body },
    });
  }
  const normByKey: Record<string, { ks: ReturnType<typeof lillieforsKS>; sw: ReturnType<typeof shapiroWilk>; n: number }> = {};
  if (o.normality) {
    const body: TCell[][] = [];
    let anyLB = false;
    dvs.forEach((v, k) => groups.forEach((g, gi) => {
      const x = sub(k, g.val);
      const ks = lillieforsKS(x), sw = shapiroWilk(x);
      normByKey[`${v.name}|${g.val}`] = { ks, sw, n: x.length };
      if (ks.lowerBound) anyLB = true;
      body.push([
        ...(gi === 0 ? [H(vlab(v), { rs: groups.length })] : []),
        ...(fv ? [H(g.label)] : []),
        D(spss(ks.statistic, 3)), D(fmtInt(ks.df)), D(ks.lowerBound ? '.200*' : fmtSig(ks.p)),
        D(spss(sw.statistic, 3)), D(fmtInt(sw.df)), D(fmtSig(sw.p)),
      ]);
    }));
    items.push({
      kind: 'table',
      table: {
        title: 'Tests of Normality',
        header: [
          [H('', { cs: lead, rs: 2 }), H('Kolmogorov-Smirnovᵃ', { cs: 3, a: 'c' }), H('Shapiro-Wilk', { cs: 3, a: 'c' })],
          [H('Statistic'), H('df'), H('Sig.'), H('Statistic'), H('df'), H('Sig.')],
        ],
        body,
        footnotes: [...(anyLB ? ['*. This is a lower bound of the true significance.'] : []), 'a. Lilliefors Significance Correction'],
      },
    });
  }
  if (o.histogram || o.boxplot) {
    dvs.forEach((v, k) => {
      if (o.histogram) groups.forEach((g) => {
        const x = sub(k, g.val);
        const t = fv ? `Histogram — ${vlab(v)} (${vlab(fv)} = ${g.label})` : `Histogram — ${vlab(v)}`;
        items.push({ kind: 'chart', chart: { ...histogram(x, vlab(v), false), title: t } });
        items.push({ kind: 'chart', chart: qqPlot(x, fv ? `Normal Q-Q Plot of ${vlab(v)} (${g.label})` : `Normal Q-Q Plot of ${vlab(v)}`, vlab(v)) });
      });
      if (o.boxplot) items.push({ kind: 'chart', chart: boxplot(groups.map((g) => ({ label: g.label || vlab(v), x: sub(k, g.val) })), vlab(v)) });
    });
  }
  const plots = [o.boxplot && 'BOXPLOT', o.histogram && 'HISTOGRAM', o.normality && 'NPPLOT'].filter(Boolean).join(' ') || 'NONE';
  const syntax = `EXAMINE VARIABLES=${deps.join(' ')}${factor ? ` BY ${factor}` : ''}\n  /PLOT ${plots}\n  /COMPARE GROUPS\n  /STATISTICS ${o.stats ? 'DESCRIPTIVES' : 'NONE'}\n  /CINTERVAL 95\n  /MISSING LISTWISE\n  /NOTOTAL.`;
  return { title: 'Explore', syntax, items, meta: { deps, factor, normality: o.normality, norm: normByKey, desc: descByKey } };
}

// ======================================================= CROSSTABS
export interface CrossOpts {
  chisq: boolean; risk: boolean;
  cells: { observed: boolean; expected: boolean; row: boolean; column: boolean; total: boolean };
}

export function runCrosstabs(ds: Dataset, rowNames: string[], colNames: string[], o: CrossOpts) {
  const items: OutputItem[] = [];
  const metas: Record<string, unknown>[] = [];
  for (const rn of rowNames) for (const cn of colNames) {
    const rv = getVar(ds, rn).v, cv = getVar(ds, cn).v;
    const data = listwise(ds, [rn, cn]);
    const N = ds.rows.length;
    const x = crosstab(data.map((r) => r[0]), data.map((r) => r[1]));
    const tname = `${vlab(rv)} * ${vlab(cv)}`;
    items.push({
      kind: 'table',
      table: {
        title: 'Case Processing Summary',
        header: [
          [H('', { rs: 3 }), H('Cases', { cs: 6, a: 'c' })],
          [H('Valid', { cs: 2, a: 'c' }), H('Missing', { cs: 2, a: 'c' }), H('Total', { cs: 2, a: 'c' })],
          [H('N'), H('Percent'), H('N'), H('Percent'), H('N'), H('Percent')],
        ],
        body: [[H(tname), D(fmtInt(x.N)), D(fmtPct((100 * x.N) / N) + '%'), D(fmtInt(N - x.N)), D(fmtPct((100 * (N - x.N)) / N) + '%'), D(fmtInt(N)), D('100.0%')]],
      },
    });
    // tabel silang
    const stats: [string, (i: number, j: number) => string, (j: number) => string, (i: number) => string, string][] = [];
    const c = o.cells;
    if (c.observed || (!c.expected && !c.row && !c.column && !c.total)) stats.push(['Count', (i, j) => fmtInt(x.counts[i][j]), (j) => fmtInt(x.colTot[j]), (i) => fmtInt(x.rowTot[i]), fmtInt(x.N)]);
    if (c.expected) stats.push(['Expected Count', (i, j) => x.expected[i][j].toFixed(1), (j) => x.colTot[j].toFixed(1), (i) => x.rowTot[i].toFixed(1), x.N.toFixed(1)]);
    if (c.row) stats.push([`% within ${vlab(rv)}`, (i, j) => fmtPct((100 * x.counts[i][j]) / x.rowTot[i]) + '%', (j) => fmtPct((100 * x.colTot[j]) / x.N) + '%', () => '100.0%', '100.0%']);
    if (c.column) stats.push([`% within ${vlab(cv)}`, (i, j) => fmtPct((100 * x.counts[i][j]) / x.colTot[j]) + '%', () => '100.0%', (i) => fmtPct((100 * x.rowTot[i]) / x.N) + '%', '100.0%']);
    if (c.total) stats.push(['% of Total', (i, j) => fmtPct((100 * x.counts[i][j]) / x.N) + '%', (j) => fmtPct((100 * x.colTot[j]) / x.N) + '%', (i) => fmtPct((100 * x.rowTot[i]) / x.N) + '%', '100.0%']);
    const k = stats.length;
    const body: TCell[][] = [];
    x.rowVals.forEach((rval, i) => stats.forEach(([lab, f, , rt], s) => body.push([
      ...(i === 0 && s === 0 ? [H(vlab(rv), { rs: x.rowVals.length * k })] : []),
      ...(s === 0 ? [H(catLabel(rv, rval), { rs: k })] : []),
      H(lab), ...x.colVals.map((_, j) => D(f(i, j))), D(rt(i)),
    ])));
    stats.forEach(([lab, , ct, , tt], s) => body.push([
      ...(s === 0 ? [H('Total', { cs: 2, rs: k })] : []), H(lab), ...x.colVals.map((_, j) => D(ct(j))), D(tt),
    ]));
    items.push({
      kind: 'table',
      table: {
        title: `${tname} Crosstabulation`,
        header: [
          [H('', { cs: 3, rs: 2 }), H(vlab(cv), { cs: x.colVals.length, a: 'c' }), H('Total', { rs: 2 })],
          x.colVals.map((cval) => H(catLabel(cv, cval), { a: 'c' })),
        ],
        body,
      },
    });
    if (o.chisq) {
      const is22 = !!x.yates;
      const b: TCell[][] = [
        [H('Pearson Chi-Square'), D(spss(x.pearson.value, 3) + 'ᵃ'), D(fmtInt(x.pearson.df)), D(fmtSig(x.pearson.p)), ...(is22 ? [D(''), D('')] : [])],
      ];
      if (is22) b.push([H('Continuity Correctionᵇ'), D(spss(x.yates!.value, 3)), D('1'), D(fmtSig(x.yates!.p)), D(''), D('')]);
      b.push([H('Likelihood Ratio'), D(spss(x.lr.value, 3)), D(fmtInt(x.lr.df)), D(fmtSig(x.lr.p)), ...(is22 ? [D(''), D('')] : [])]);
      if (is22) b.push([H("Fisher's Exact Test"), D(''), D(''), D(''), D(fmtSig(x.fisher!.p2)), D(fmtSig(x.fisher!.p1))]);
      if (x.linear) b.push([H('Linear-by-Linear Association'), D(spss(x.linear.value, 3)), D('1'), D(fmtSig(x.linear.p)), ...(is22 ? [D(''), D('')] : [])]);
      b.push([H('N of Valid Cases'), D(fmtInt(x.N)), D(''), D(''), ...(is22 ? [D(''), D('')] : [])]);
      const pctLt5 = (100 * x.cellsLt5) / x.nCells;
      items.push({
        kind: 'table',
        table: {
          title: 'Chi-Square Tests',
          header: [[H(''), H('Value'), H('df'), H('Asymp. Sig. (2-sided)'), ...(is22 ? [H('Exact Sig. (2-sided)'), H('Exact Sig. (1-sided)')] : [])]],
          body: b,
          footnotes: [
            `a. ${x.cellsLt5} cells (${pctLt5.toFixed(1)}%) have expected count less than 5. The minimum expected count is ${x.minExpected.toFixed(2)}.`,
            ...(is22 ? ['b. Computed only for a 2x2 table'] : []),
          ],
        },
      });
    }
    if (o.risk) {
      if (x.risk) {
        const r = x.risk;
        const l = (v: Variable, vals: number[]) => vals.map((q) => catLabel(v, q));
        const [r1, r2] = l(rv, x.rowVals);
        const [c1, c2] = l(cv, x.colVals);
        items.push({
          kind: 'table',
          table: {
            title: 'Risk Estimate',
            header: [[H('', { rs: 2 }), H('Value', { rs: 2 }), H('95% Confidence Interval', { cs: 2, a: 'c' })], [H('Lower'), H('Upper')]],
            body: [
              [H(`Odds Ratio for ${vlab(rv)} (${r1} / ${r2})`), D(spss(r.or, 3)), D(spss(r.orLo, 3)), D(spss(r.orHi, 3))],
              [H(`For cohort ${vlab(cv)} = ${c1}`), D(spss(r.rr1, 3)), D(spss(r.rr1Lo, 3)), D(spss(r.rr1Hi, 3))],
              [H(`For cohort ${vlab(cv)} = ${c2}`), D(spss(r.rr2, 3)), D(spss(r.rr2Lo, 3)), D(spss(r.rr2Hi, 3))],
              [H('N of Valid Cases'), D(fmtInt(x.N)), D(''), D('')],
            ],
          },
        });
      } else {
        items.push({
          kind: 'table',
          table: {
            title: 'Risk Estimate', header: [[H(''), H('Value')]], body: [[H('Odds Ratio'), D('ᵃ')]],
            footnotes: ['a. Risk Estimate statistics cannot be computed. They are only computed for a 2*2 table without empty cells.'],
          },
        });
      }
    }
    metas.push({ row: rn, col: cn, chisq: o.chisq, risk: o.risk, expected: o.cells.expected });
  }
  const cells = [o.cells.observed && 'COUNT', o.cells.expected && 'EXPECTED', o.cells.row && 'ROW', o.cells.column && 'COLUMN', o.cells.total && 'TOTAL'].filter(Boolean).join(' ') || 'COUNT';
  const st = [o.chisq && 'CHISQ', o.risk && 'RISK'].filter(Boolean).join(' ');
  const syntax = `CROSSTABS\n  /TABLES=${rowNames.join(' ')} BY ${colNames.join(' ')}\n  /FORMAT=AVALUE TABLES\n${st ? `  /STATISTICS=${st}\n` : ''}  /CELLS=${cells}\n  /COUNT ROUND CELL.`;
  return { title: 'Crosstabs', syntax, items, meta: { pairs: metas } };
}

// ======================================================= DUA KELOMPOK
function twoGroups(ds: Dataset, test: string, group: string, g1: number, g2: number) {
  const data = listwise(ds, [test, group]);
  return { a: data.filter((r) => r[1] === g1).map((r) => r[0]), b: data.filter((r) => r[1] === g2).map((r) => r[0]) };
}

export function runTTest(ds: Dataset, tests: string[], group: string, g1: number, g2: number) {
  const gv = getVar(ds, group).v;
  const gs: TCell[][] = [];
  const ts: TCell[][] = [];
  const meta: Record<string, unknown> = {};
  for (const tn of tests) {
    const tv = getVar(ds, tn).v;
    const { a, b } = twoGroups(ds, tn, group, g1, g2);
    if (a.length < 2 || b.length < 2) throw new Error(`Kelompok ${g1} atau ${g2} pada ${group} kosong/terlalu kecil. Periksa Define Groups.`);
    const dp = tv.decimals + 2;
    [[g1, a], [g2, b]].forEach(([g, x], gi) => {
      const xs = x as number[];
      gs.push([
        ...(gi === 0 ? [H(vlab(tv), { rs: 2 })] : []), H(catLabel(gv, g as number)),
        D(fmtInt(xs.length)), D(spss(meanOf(xs), dp)), D(spss(sdOf(xs), dp + 1)), D(spss(sdOf(xs) / Math.sqrt(xs.length), dp + 1)),
      ]);
    });
    const r = independentT(a, b);
    ts.push([
      H(vlab(tv), { rs: 2 }), H('Equal variances assumed'), D(spss(r.levene.F, 3)), D(fmtSig(r.levene.p)),
      D(spss(r.equal.t, 3)), D(fmtInt(r.equal.df)), D(fmtSig(r.equal.p)), D(spss(r.equal.md, dp + 1)), D(spss(r.equal.se, dp + 1)), D(spss(r.equal.lo, dp + 1)), D(spss(r.equal.hi, dp + 1)),
    ]);
    ts.push([
      H('Equal variances not assumed'), D(''), D(''),
      D(spss(r.unequal.t, 3)), D(spss(r.unequal.df, 3)), D(fmtSig(r.unequal.p)), D(spss(r.unequal.md, dp + 1)), D(spss(r.unequal.se, dp + 1)), D(spss(r.unequal.lo, dp + 1)), D(spss(r.unequal.hi, dp + 1)),
    ]);
    meta[tn] = { ...r, n1: a.length, n2: b.length, m1: meanOf(a), m2: meanOf(b), sd1: sdOf(a), sd2: sdOf(b) };
  }
  const items: OutputItem[] = [
    { kind: 'table', table: { title: 'Group Statistics', header: [[H(''), H(vlab(gv)), H('N'), H('Mean'), H('Std. Deviation'), H('Std. Error Mean')]], body: gs } },
    {
      kind: 'table',
      table: {
        title: 'Independent Samples Test',
        header: [
          [H('', { cs: 2, rs: 3 }), H("Levene's Test for Equality of Variances", { cs: 2, a: 'c' }), H('t-test for Equality of Means', { cs: 7, a: 'c' })],
          [H('F', { rs: 2 }), H('Sig.', { rs: 2 }), H('t', { rs: 2 }), H('df', { rs: 2 }), H('Sig. (2-tailed)', { rs: 2 }), H('Mean Difference', { rs: 2 }), H('Std. Error Difference', { rs: 2 }), H('95% Confidence Interval of the Difference', { cs: 2, a: 'c' })],
          [H('Lower'), H('Upper')],
        ],
        body: ts,
      },
    },
  ];
  return {
    title: 'T-Test',
    syntax: `T-TEST GROUPS=${group}(${g1} ${g2})\n  /MISSING=ANALYSIS\n  /VARIABLES=${tests.join(' ')}\n  /CRITERIA=CI(.95).`,
    items, meta: { tests, group, g1, g2, res: meta },
  };
}

export function runPaired(ds: Dataset, pairs: [string, string][]) {
  const st: TCell[][] = [], co: TCell[][] = [], te: TCell[][] = [];
  pairs.forEach(([x, y], k) => {
    const xv = getVar(ds, x).v, yv = getVar(ds, y).v;
    const data = listwise(ds, [x, y]);
    const a = data.map((r) => r[0]), b = data.map((r) => r[1]);
    const r = pairedT(a, b);
    const dp = Math.max(xv.decimals, yv.decimals) + 2;
    st.push([H(`Pair ${k + 1}`, { rs: 2 }), H(vlab(xv)), D(spss(meanOf(a), dp)), D(fmtInt(a.length)), D(spss(sdOf(a), dp + 1)), D(spss(sdOf(a) / Math.sqrt(a.length), dp + 1))]);
    st.push([H(vlab(yv)), D(spss(meanOf(b), dp)), D(fmtInt(b.length)), D(spss(sdOf(b), dp + 1)), D(spss(sdOf(b) / Math.sqrt(b.length), dp + 1))]);
    co.push([H(`Pair ${k + 1}`), H(`${vlab(xv)} & ${vlab(yv)}`), D(fmtInt(r.n)), D(spss(r.r, 3)), D(fmtSig(r.rP))]);
    te.push([H(`Pair ${k + 1}`), H(`${vlab(xv)} - ${vlab(yv)}`), D(spss(r.md, dp + 1)), D(spss(r.sd, dp + 1)), D(spss(r.se, dp + 1)), D(spss(r.lo, dp + 1)), D(spss(r.hi, dp + 1)), D(spss(r.t, 3)), D(fmtInt(r.df)), D(fmtSig(r.p))]);
  });
  const items: OutputItem[] = [
    { kind: 'table', table: { title: 'Paired Samples Statistics', header: [[H('', { cs: 2 }), H('Mean'), H('N'), H('Std. Deviation'), H('Std. Error Mean')]], body: st } },
    { kind: 'table', table: { title: 'Paired Samples Correlations', header: [[H('', { cs: 2 }), H('N'), H('Correlation'), H('Sig.')]], body: co } },
    {
      kind: 'table',
      table: {
        title: 'Paired Samples Test',
        header: [
          [H('', { cs: 2, rs: 3 }), H('Paired Differences', { cs: 5, a: 'c' }), H('t', { rs: 3 }), H('df', { rs: 3 }), H('Sig. (2-tailed)', { rs: 3 })],
          [H('Mean', { rs: 2 }), H('Std. Deviation', { rs: 2 }), H('Std. Error Mean', { rs: 2 }), H('95% Confidence Interval of the Difference', { cs: 2, a: 'c' })],
          [H('Lower'), H('Upper')],
        ],
        body: te,
      },
    },
  ];
  return { title: 'T-Test', syntax: `T-TEST PAIRS=${pairs.map((p) => p[0]).join(' ')} WITH ${pairs.map((p) => p[1]).join(' ')} (PAIRED)\n  /CRITERIA=CI(.9500)\n  /MISSING=ANALYSIS.`, items, meta: { pairs } };
}

export function runMannWhitney(ds: Dataset, tests: string[], group: string, g1: number, g2: number) {
  const gv = getVar(ds, group).v;
  const rk: TCell[][] = [];
  const tsCols: TCell[][] = [];
  const meta: Record<string, unknown> = {};
  const results = tests.map((tn) => {
    const tv = getVar(ds, tn).v;
    const { a, b } = twoGroups(ds, tn, group, g1, g2);
    if (!a.length || !b.length) throw new Error(`Kelompok ${g1} atau ${g2} pada ${group} kosong. Periksa Define Groups.`);
    const r = mannWhitney(a, b);
    rk.push([H(vlab(tv), { rs: 3 }), H(catLabel(gv, g1)), D(fmtInt(r.n1)), D(r.meanRank1.toFixed(2)), D(r.sumRank1.toFixed(2))]);
    rk.push([H(catLabel(gv, g2)), D(fmtInt(r.n2)), D(r.meanRank2.toFixed(2)), D(r.sumRank2.toFixed(2))]);
    rk.push([H('Total'), D(fmtInt(r.n1 + r.n2)), D(''), D('')]);
    const sa = sortAsc(a), sb = sortAsc(b);
    meta[tn] = { ...r, med1: percentile(sa, 0.5), med2: percentile(sb, 0.5), q1a: percentile(sa, 0.25), q3a: percentile(sa, 0.75), q1b: percentile(sb, 0.25), q3b: percentile(sb, 0.75), min1: sa[0], max1: sa[sa.length - 1], min2: sb[0], max2: sb[sb.length - 1] };
    return { tv, r };
  });
  const hasExact = results.some(({ r }) => r.exactP !== undefined);
  const lab = ['Mann-Whitney U', 'Wilcoxon W', 'Z', 'Asymp. Sig. (2-tailed)', ...(hasExact ? ['Exact Sig. [2*(1-tailed Sig.)]'] : [])];
  lab.forEach((l, li) => tsCols.push([H(l), ...results.map(({ r }) => D([spss(r.U, 3), spss(r.W, 3), spss(r.Z, 3), fmtSig(r.p), r.exactP !== undefined ? fmtSig(r.exactP) + 'ᵇ' : ''][li]))]));
  const items: OutputItem[] = [
    { kind: 'table', table: { title: 'Ranks', header: [[H(''), H(vlab(gv)), H('N'), H('Mean Rank'), H('Sum of Ranks')]], body: rk } },
    {
      kind: 'table',
      table: {
        title: 'Test Statisticsᵃ', header: [[H(''), ...results.map(({ tv }) => H(vlab(tv)))]], body: tsCols,
        footnotes: [`a. Grouping Variable: ${vlab(gv)}`, ...(hasExact ? ['b. Not corrected for ties.'] : [])],
      },
    },
  ];
  return {
    title: 'NPar Tests — Mann-Whitney Test',
    syntax: `NPAR TESTS\n  /M-W= ${tests.join(' ')} BY ${group}(${g1} ${g2})\n  /MISSING ANALYSIS.`,
    items, meta: { tests, group, g1, g2, res: meta },
  };
}

// ======================================================= KORELASI
export function runCorrelations(ds: Dataset, names: string[], o: { pearson: boolean; spearman: boolean; twoTailed: boolean; flag: boolean }) {
  const vs = names.map((n) => getVar(ds, n).v);
  const items: OutputItem[] = [];
  const meta: Record<string, unknown> = { vars: names, pearson: o.pearson, spearman: o.spearman, pairs: {} as Record<string, unknown> };
  const tails = o.twoTailed ? 2 : 1;
  const tailLab = o.twoTailed ? '2-tailed' : '1-tailed';
  const flag = (r: number, p: number) => (o.flag && p < 0.01 ? '**' : o.flag && p < 0.05 ? '*' : '');
  const build = (kind: 'pearson' | 'spearman') => {
    let s1 = false, s5 = false;
    const body: TCell[][] = [];
    vs.forEach((vi, i) => {
      const rowsP: TCell[] = [], rowsS: TCell[] = [], rowsN: TCell[] = [];
      vs.forEach((_, j) => {
        const data = listwise(ds, [names[i], names[j]]);
        const x = data.map((r) => r[0]), y = data.map((r) => r[1]);
        if (i === j) { rowsP.push(D(kind === 'pearson' ? '1' : '1.000')); rowsS.push(D('')); rowsN.push(D(fmtInt(x.length))); return; }
        const r = kind === 'pearson' ? pearsonR(x, y) : spearmanRho(x, y);
        const p = corrP(r, x.length) / (tails === 2 ? 1 : 2);
        const f = flag(r, p);
        if (f === '**') s1 = true; else if (f === '*') s5 = true;
        rowsP.push(D(spss(r, 3) + f, { hl: false }));
        rowsS.push(D(fmtSig(p)));
        rowsN.push(D(fmtInt(x.length)));
        if (i < j) (meta.pairs as Record<string, unknown>)[`${kind}|${names[i]}|${names[j]}`] = { r, p, n: x.length };
      });
      const lead = kind === 'spearman' && i === 0 ? [H("Spearman's rho", { rs: 3 * vs.length })] : [];
      body.push([...lead, H(vlab(vi), { rs: 3 }), H(kind === 'pearson' ? 'Pearson Correlation' : 'Correlation Coefficient'), ...rowsP]);
      body.push([H(`Sig. (${tailLab})`), ...rowsS]);
      body.push([H('N'), ...rowsN]);
    });
    const lead = kind === 'spearman' ? 3 : 2;
    items.push({
      kind: 'table',
      table: {
        title: kind === 'pearson' ? 'Correlations' : 'Correlations (Nonparametric)',
        header: [[H('', { cs: lead }), ...vs.map((v) => H(vlab(v)))]],
        body,
        footnotes: [
          ...(s1 ? [`**. Correlation is significant at the 0.01 level (${tailLab}).`] : []),
          ...(s5 ? [`*. Correlation is significant at the 0.05 level (${tailLab}).`] : []),
        ],
      },
    });
  };
  if (o.pearson) build('pearson');
  if (o.spearman) build('spearman');
  const syn: string[] = [];
  if (o.pearson) syn.push(`CORRELATIONS\n  /VARIABLES=${names.join(' ')}\n  /PRINT=${o.twoTailed ? 'TWOTAIL' : 'ONETAIL'} ${o.flag ? 'NOSIG' : 'SIG'}\n  /MISSING=PAIRWISE.`);
  if (o.spearman) syn.push(`NONPAR CORR\n  /VARIABLES=${names.join(' ')}\n  /PRINT=SPEARMAN ${o.twoTailed ? 'TWOTAIL' : 'ONETAIL'} ${o.flag ? 'NOSIG' : 'SIG'}\n  /MISSING=PAIRWISE.`);
  return { title: o.pearson ? 'Correlations' : 'Nonparametric Correlations', syntax: syn.join('\n'), items, meta };
}

// ======================================================= GRAFIK
export function histogram(x: number[], label: string, normal: boolean): Chart {
  const s = sortAsc(x);
  const n = s.length;
  const k = Math.max(5, Math.min(25, Math.ceil(Math.log2(n) + 1) + 3));
  const lo = s[0], hi = s[n - 1];
  const raw = (hi - lo) / k || 1;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((w) => w >= raw) ?? raw;
  const start = Math.floor(lo / step) * step;
  const bins: { x0: number; x1: number; count: number }[] = [];
  for (let b = start; b <= hi; b += step) bins.push({ x0: b, x1: b + step, count: 0 });
  for (const v of s) {
    const idx = Math.min(bins.length - 1, Math.floor((v - start) / step));
    bins[idx].count++;
  }
  return { type: 'histogram', title: `Histogram — ${label}`, varLabel: label, bins, mean: meanOf(x), sd: sdOf(x), n, normal };
}

export function qqPlot(x: number[], title: string, label: string): Chart {
  const s = sortAsc(x);
  const n = s.length;
  // Blom: (i - 3/8)/(n + 1/4) — default SPSS
  return { type: 'qq', title, varLabel: label, points: s.map((v, i) => ({ x: v, z: normInv((i + 1 - 0.375) / (n + 0.25)) })), mean: meanOf(x), sd: sdOf(x) };
}

export function boxplot(groups: { label: string; x: number[] }[], label: string): Chart {
  return {
    type: 'box', title: `Boxplot — ${label}`, varLabel: label,
    groups: groups.map(({ label: gl, x }) => {
      const s = sortAsc(x);
      const q1 = percentile(s, 0.25), q3 = percentile(s, 0.75), iqr = q3 - q1;
      const inside = s.filter((v) => v >= q1 - 1.5 * iqr && v <= q3 + 1.5 * iqr);
      return { label: gl, q1, q3, med: percentile(s, 0.5), lo: inside[0], hi: inside[inside.length - 1], out: s.filter((v) => v < q1 - 1.5 * iqr || v > q3 + 1.5 * iqr) };
    }),
  };
}

export function runHistogram(ds: Dataset, name: string, normal: boolean) {
  const v = getVar(ds, name).v;
  return {
    title: 'Graph', syntax: `GRAPH\n  /HISTOGRAM${normal ? '(NORMAL)' : ''}=${name}.`,
    items: [{ kind: 'chart', chart: histogram(column(ds, name), vlab(v), normal) } as OutputItem], meta: { var: name },
  };
}
