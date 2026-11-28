import { Ctx, catLabel, categories, column, getVar, numVal, vlabel, measureWarning } from './context';
import { DescSpec, ExploreSpec, FreqSpec, QQSpec } from './specs';
import { E, I, Interp, N, OutputItem, P, S, T, chart, fmtNum, pText, table, text } from './output';
import { describe, percentile, tukeyHinges, mean, sd } from '../engine/descriptives';
import { lillieforsKS, qqPoints, shapiroWilk } from '../engine/normality';
import { isMissing, Variable, makeVariable } from '../data/types';
import { insertVariable } from '../data/transform';
import type { Dataset } from '../data/types';

export interface RunResult { items: OutputItem[]; interp: Interp[]; mutate?: (ds: Dataset) => Dataset }
const dm = (v: Variable) => Math.max(2, v.decimals + 1);

export function runFrequencies(s: FreqSpec, ctx: Ctx): RunResult {
  const items: OutputItem[] = [];
  const interp: Interp[] = [];
  const vars = s.vars.map((id) => getVar(ctx, id));
  const f = ctx.f;
  const anyStat = Object.values(s.stats).some(Boolean);
  const stats = vars.map((v) => {
    const vals: (number | null)[] = ctx.rows.map((r) => numVal(v, r[v.id]));
    return { v, d: describe(vals), missing: vals.filter((x) => x === null).length };
  });
  // Statistics table
  const head = [[E(), E(), ...vars.map((v) => T(vlabel(v)))]];
  const body: ReturnType<typeof E>[][] = [];
  body.push([S('N'), S('Valid'), ...stats.map((x) => I(x.d.n))]);
  body.push([S(''), S('Missing'), ...stats.map((x) => I(x.missing))]);
  let multiMode = false;
  const add = (on: boolean, label: string, fn: (x: (typeof stats)[number]) => ReturnType<typeof N>) => on && body.push([S(label, { colSpan: 2 }), ...stats.map(fn)]);
  add(s.stats.mean, 'Mean', (x) => N(x.d.mean, dm(x.v)));
  add(s.stats.se, 'Std. Error of Mean', (x) => N(x.d.se, 3));
  add(s.stats.median, 'Median', (x) => N(x.d.median, dm(x.v)));
  add(s.stats.mode, 'Mode', (x) => { const multi = x.d.modes.length > 1; if (multi) multiMode = true; return N(x.d.modes[0], x.v.decimals, multi ? { sup: 'a' } : {}); });
  add(s.stats.sd, 'Std. Deviation', (x) => N(x.d.sd, 3));
  add(s.stats.variance, 'Variance', (x) => N(x.d.variance, 3));
  add(s.stats.skew, 'Skewness', (x) => N(x.d.skew.value, 3));
  add(s.stats.skew, 'Std. Error of Skewness', (x) => N(x.d.skew.se, 3));
  add(s.stats.kurt, 'Kurtosis', (x) => N(x.d.kurt.value, 3));
  add(s.stats.kurt, 'Std. Error of Kurtosis', (x) => N(x.d.kurt.se, 3));
  add(s.stats.range, 'Range', (x) => N(x.d.range, x.v.decimals));
  add(s.stats.min, 'Minimum', (x) => N(x.d.min, x.v.decimals));
  add(s.stats.max, 'Maximum', (x) => N(x.d.max, x.v.decimals));
  add(s.stats.sum, 'Sum', (x) => N(x.d.sum, x.v.decimals));
  if (s.stats.quartiles) {
    const vals = stats.map((x) => ctx.rows.map((r) => numVal(x.v, r[x.v.id])).filter((y): y is number => y !== null));
    [25, 50, 75].forEach((q, i) => body.push([S(i === 0 ? 'Percentiles' : ''), S(String(q)), ...vals.map((vv, j) => N(percentile(vv, q / 100), dm(stats[j].v)))]));
  }
  items.push(table('Statistics', head, body, multiMode ? ['a. Multiple modes exist. The smallest value is shown'] : [], 'freq.statistics', Object.fromEntries(stats.flatMap((x) => [[`${x.v.name}.mean`, x.d.mean], [`${x.v.name}.sd`, x.d.sd], [`${x.v.name}.median`, x.d.median], [`${x.v.name}.n`, x.d.n], [`${x.v.name}.missing`, x.missing], [`${x.v.name}.min`, x.d.min], [`${x.v.name}.max`, x.d.max]]))));
  if (!anyStat) body.splice(2);

  for (const { v, missing } of stats) {
    const isString = v.type === 'string';
    const counts = new Map<string, { c: number | string; n: number }>();
    let miss = 0;
    for (const r of ctx.rows) {
      const c = r[v.id];
      if (isMissing(v, c)) { miss++; continue; }
      const k = String(c);
      if (!counts.has(k)) counts.set(k, { c: c as number | string, n: 0 });
      counts.get(k)!.n++;
    }
    void missing;
    const keys = [...counts.values()].sort((a, b) => (typeof a.c === 'number' && typeof b.c === 'number' ? a.c - b.c : String(a.c).localeCompare(String(b.c))));
    const total = ctx.rows.length;
    const valid = total - miss;
    if (s.showTables) {
      const rows: ReturnType<typeof E>[][] = [];
      let cum = 0;
      keys.forEach((k, i) => {
        cum += k.n;
        rows.push([S(i === 0 ? 'Valid' : ''), S(isString ? String(k.c) : catLabel(v, k.c, ctx.f)), I(k.n), N((100 * k.n) / total, 1), N((100 * k.n) / valid, 1), N((100 * cum) / valid, 1)]);
      });
      rows.push([S(''), S('Total'), I(valid), N((100 * valid) / total, 1), N(100, 1), E()]);
      if (miss) {
        rows.push([S('Missing'), S('System'), I(miss), N((100 * miss) / total, 1), E(), E()]);
        rows.push([S('Total', { colSpan: 2 }), I(total), N(100, 1), E(), E()]);
      }
      items.push(table(vlabel(v), [[E(), E(), T('Frequency'), T('Percent'), T('Valid Percent'), T('Cumulative Percent')]], rows, [], 'freq.table', Object.fromEntries(keys.map((k) => [`${v.name}.${k.c}`, k.n]))));
    }
    if (s.chart === 'bar' || s.chart === 'pie') {
      const data = keys.map((k) => ({ label: catLabel(v, k.c, ctx.f), value: k.n }));
      items.push(chart(vlabel(v), s.chart === 'bar' ? { type: 'bar', bars: data, yLabel: 'Frequency', xLabel: vlabel(v) } : { type: 'pie', slices: data }));
    }
    if (s.chart === 'histogram' && !isString) {
      const vals = ctx.rows.map((r) => numVal(v, r[v.id])).filter((x): x is number => x !== null);
      items.push(chart(vlabel(v), { type: 'histogram', values: vals, xLabel: vlabel(v), normal: s.normalCurve ? { mean: mean(vals), sd: sd(vals), n: vals.length } : undefined }));
    }
    // Interpretasi
    if (v.measure === 'scale' && !isString) {
      const d = stats.find((x) => x.v === v)!.d;
      const skewRatio = d.skew.value / d.skew.se;
      interp.push({
        title: `Deskripsi ${vlabel(v)}`,
        steps: [
          { label: 'N Valid / Missing', value: `${d.n} / ${miss}`, where: 'Tabel Statistics, baris N', meaning: miss ? 'Ada data kosong; persentase dihitung dari data valid.' : 'Semua responden memiliki data.' },
          { label: 'Mean ± SD', value: `${fmtNum(d.mean, dm(v), f)} ± ${fmtNum(d.sd, 3, f)}`, where: 'Baris Mean dan Std. Deviation', meaning: 'Rata-rata dan sebaran data di sekitar rata-rata.' },
          { label: 'Median', value: fmtNum(d.median, dm(v), f), where: 'Baris Median', meaning: Math.abs(d.mean - d.median) < 0.25 * d.sd ? 'Mean dan median berdekatan → sebaran cukup simetris.' : 'Mean dan median cukup berbeda → kemungkinan data miring; pertimbangkan melaporkan median.' },
          { label: 'Minimum–Maximum', value: `${fmtNum(d.min, v.decimals, f)} – ${fmtNum(d.max, v.decimals, f)}`, where: 'Baris Minimum dan Maximum', meaning: 'Periksa apakah ada nilai tidak wajar (salah input) saat data cleaning.' },
        ],
        conclusion: Number.isFinite(skewRatio) && Math.abs(skewRatio) > 2
          ? `Data ${vlabel(v)} tampak miring (rasio skewness ${fmtNum(skewRatio, 2, f)}). Laporkan median (min–maks) dan periksa normalitas dengan Explore.`
          : `Data ${vlabel(v)} dapat diringkas sebagai mean ± SD bila uji normalitas mendukung.`,
        report: `“Rata-rata ${vlabel(v)} responden sebesar ${fmtNum(d.mean, 1, f)} ± ${fmtNum(d.sd, 1, f)}, dengan nilai minimum ${fmtNum(d.min, v.decimals, f)} dan maksimum ${fmtNum(d.max, v.decimals, f)}.”`,
        cautions: ['Mean ± SD hanya tepat untuk data numerik yang kira-kira normal; untuk data miring gunakan median (min–maks).', 'Jangan menghitung mean untuk data kategorik berkode (mis. rata-rata kode jenis kelamin).'],
      });
    } else if (keys.length) {
      const top = [...keys].sort((a, b) => b.n - a.n)[0];
      const parts = keys.map((k) => `${catLabel(v, k.c, ctx.f)} ${k.n} (${fmtNum((100 * k.n) / valid, 1, f)}%)`);
      interp.push({
        title: `Frekuensi ${vlabel(v)}`,
        steps: [
          { label: 'Frequency', value: parts.join('; '), where: `Tabel ${vlabel(v)}, kolom Frequency`, meaning: 'Jumlah responden pada tiap kategori.' },
          { label: 'Valid Percent', value: `${catLabel(v, top.c, ctx.f)} = ${fmtNum((100 * top.n) / valid, 1, f)}%`, where: 'Kolom Valid Percent', meaning: 'Persentase dihitung dari data yang terisi (tanpa missing).' },
        ],
        conclusion: `Kategori terbanyak adalah ${catLabel(v, top.c, ctx.f)} (${top.n} dari ${valid} responden).`,
        report: `“Responden terdiri atas ${parts.join(', ')}.”`,
        cautions: [miss ? 'Ada missing: gunakan kolom Valid Percent, bukan Percent.' : 'Bila ada missing, gunakan Valid Percent.', v.values.length === 0 && !isString ? 'Variabel belum diberi Value Labels sehingga output hanya berisi angka kode.' : 'Pastikan semua kode sesuai buku kode (kode asing = salah input).'],
      });
    }
  }
  return { items, interp };
}

export function runDescriptives(s: DescSpec, ctx: Ctx): RunResult {
  const vars = s.vars.map((id) => getVar(ctx, id));
  const ds = vars.map((v) => ({ v, d: describe(ctx.rows.map((r) => numVal(v, r[v.id]))) }));
  const listN = ctx.rows.filter((r) => vars.every((v) => numVal(v, r[v.id]) !== null)).length;
  const head: ReturnType<typeof T>[][] = [[E(), T('N')]];
  const cols: [string, (x: (typeof ds)[number]) => ReturnType<typeof N>][] = [];
  if (s.stats.range) cols.push(['Range', (x) => N(x.d.range, x.v.decimals)]);
  if (s.stats.min) cols.push(['Minimum', (x) => N(x.d.min, x.v.decimals)]);
  if (s.stats.max) cols.push(['Maximum', (x) => N(x.d.max, x.v.decimals)]);
  if (s.stats.sum) cols.push(['Sum', (x) => N(x.d.sum, x.v.decimals)]);
  if (s.stats.mean) cols.push(['Mean', (x) => N(x.d.mean, dm(x.v))]);
  if (s.stats.se) cols.push(['Std. Error', (x) => N(x.d.se, 3)]);
  if (s.stats.sd) cols.push(['Std. Deviation', (x) => N(x.d.sd, 3)]);
  if (s.stats.variance) cols.push(['Variance', (x) => N(x.d.variance, 3)]);
  if (s.stats.skew) cols.push(['Skewness', (x) => N(x.d.skew.value, 3)], ['Std. Error (Skew)', (x) => N(x.d.skew.se, 3)]);
  if (s.stats.kurt) cols.push(['Kurtosis', (x) => N(x.d.kurt.value, 3)], ['Std. Error (Kurt)', (x) => N(x.d.kurt.se, 3)]);
  head[0].push(...cols.map(([c]) => T(c)));
  const body = ds.map((x) => [S(vlabel(x.v)), I(x.d.n), ...cols.map(([, fn]) => fn(x))]);
  body.push([S('Valid N (listwise)'), I(listN), ...cols.map(() => E())]);
  const items: OutputItem[] = [table('Descriptive Statistics', head, body, [], 'desc.table', Object.fromEntries(ds.flatMap((x) => [[`${x.v.name}.mean`, x.d.mean], [`${x.v.name}.sd`, x.d.sd], [`${x.v.name}.min`, x.d.min], [`${x.v.name}.max`, x.d.max], [`${x.v.name}.n`, x.d.n]])))];
  const f = ctx.f;
  const odd = ds.filter((x) => x.d.n > 2 && (x.d.max > x.d.mean + 4 * x.d.sd || x.d.min < x.d.mean - 4 * x.d.sd));
  const interp: Interp[] = [{
    title: 'Membaca Descriptive Statistics',
    steps: ds.map((x) => ({ label: vlabel(x.v), value: `N = ${x.d.n}; ${fmtNum(x.d.mean, dm(x.v), f)} ± ${fmtNum(x.d.sd, 3, f)}; ${fmtNum(x.d.min, x.v.decimals, f)}–${fmtNum(x.d.max, x.v.decimals, f)}`, where: `Baris ${vlabel(x.v)}`, meaning: 'N, Mean ± Std. Deviation, Minimum–Maximum.' })),
    conclusion: odd.length ? `Periksa kemungkinan salah input pada: ${odd.map((x) => `${x.v.name} (maks ${fmtNum(x.d.max, x.v.decimals, f)})`).join(', ')} — nilainya jauh dari rata-rata.` : 'Tidak tampak nilai minimum/maksimum yang ekstrem. Lanjutkan dengan pemeriksaan normalitas bila akan memakai uji parametrik.',
    cautions: ['Descriptives hanya untuk variabel numerik (Scale). Untuk kategorik gunakan Frequencies.', 'Valid N (listwise) = jumlah kasus yang lengkap pada semua variabel yang dipilih.'],
  }];
  let mutate: RunResult['mutate'];
  if (s.saveZ) {
    mutate = (dsx) => {
      let d = dsx;
      for (const x of ds) {
        const name = `Z${x.v.name}`.slice(0, 64);
        if (d.variables.some((v) => v.name.toLowerCase() === name.toLowerCase())) continue;
        const nv = makeVariable(name, { label: `Zscore: ${vlabel(x.v)}`, decimals: 5 });
        d = insertVariable(d, d.variables.length, nv);
        d = { ...d, rows: d.rows.map((r) => { const val = numVal(x.v, r[x.v.id]); return { ...r, [nv.id]: val === null ? null : (val - x.d.mean) / x.d.sd }; }) };
      }
      return d;
    };
    items.push(text('Save standardized values', `Variabel Z-score baru (${ds.map((x) => 'Z' + x.v.name).join(', ')}) ditambahkan di kolom paling kanan Data View.`));
  }
  return { items, interp, mutate };
}

function boxStats(vals: number[], caseIdx: number[]) {
  const [q1, med, q3] = tukeyHinges(vals);
  const h = q3 - q1;
  const inner = vals.filter((x) => x >= q1 - 1.5 * h && x <= q3 + 1.5 * h);
  const outliers = vals.map((x, i) => ({ v: x, c: caseIdx[i] + 1, extreme: x < q1 - 3 * h || x > q3 + 3 * h })).filter((o) => o.v < q1 - 1.5 * h || o.v > q3 + 1.5 * h);
  return { min: Math.min(...inner), q1, med, q3, max: Math.max(...inner), outliers };
}

export function runExplore(s: ExploreSpec, ctx: Ctx): RunResult {
  const items: OutputItem[] = [];
  const interp: Interp[] = [];
  const charts: OutputItem[] = [];
  const f = ctx.f;
  const deps = s.deps.map((id) => getVar(ctx, id));
  const factor = s.factors[0] ? getVar(ctx, s.factors[0]) : null;
  const levels: { label: string; code: number | string | null }[] = factor ? categories(ctx, factor.id).map((c) => ({ label: catLabel(factor, c, f), code: c })) : [{ label: '', code: null }];
  // Explore memakai listwise antar dependent + factor
  const usable = ctx.rows.map((r, i) => ({ r, i })).filter(({ r }) => deps.every((v) => numVal(v, r[v.id]) !== null) && (!factor || !isMissing(factor, r[factor.id])));
  const totalByLevel = (code: number | string | null) => ctx.rows.filter((r) => !factor || String(r[factor.id]) === String(code)).length;
  // Case Processing Summary
  const cps: ReturnType<typeof E>[][] = [];
  for (const v of deps) levels.forEach((lv, li) => {
    const tot = totalByLevel(lv.code);
    const val = usable.filter(({ r }) => !factor || String(r[factor.id]) === String(lv.code)).length;
    cps.push([...(li === 0 ? [S(vlabel(v))] : [S('')]), ...(factor ? [S(lv.label)] : []), I(val), N((100 * val) / tot, 1, { pct: true }), I(tot - val), N((100 * (tot - val)) / tot, 1, { pct: true }), I(tot), N(100, 1, { pct: true })]);
  });
  const stubH = factor ? [E(), T(factor.label || factor.name)] : [E()];
  items.push(table('Case Processing Summary', [[...stubH, T('Valid', { colSpan: 2 }), T('Missing', { colSpan: 2 }), T('Total', { colSpan: 2 })], [...stubH.map(() => E()), T('N'), T('Percent'), T('N'), T('Percent'), T('N'), T('Percent')]], cps));

  const normRows: ReturnType<typeof E>[][] = [];
  let anyLB = false;
  const normFindings: { v: Variable; lv: string; sw: number; swp: number; n: number; ks: number; ksp: number }[] = [];
  for (const v of deps) {
    const descRows: ReturnType<typeof E>[][] = [];
    const boxGroups: { label: string; min: number; q1: number; med: number; q3: number; max: number; outliers: { v: number; c: number; extreme: boolean }[] }[] = [];
    levels.forEach((lv, li) => {
      const sub = usable.filter(({ r }) => !factor || String(r[factor.id]) === String(lv.code));
      const vals = sub.map(({ r }) => r[v.id] as number);
      if (!vals.length) return;
      const d = describe(vals, s.ci / 100);
      const lead = (first: boolean) => [S(first && li === 0 ? vlabel(v) : ''), ...(factor ? [S(first ? lv.label : '')] : [])];
      const dd = dm(v);
      const lines: [string, ReturnType<typeof N>, ReturnType<typeof N> | ReturnType<typeof E>][] = [
        ['Mean', N(d.mean, dd), N(d.se, 3)],
        [`${s.ci}% Confidence Interval for Mean — Lower Bound`, N(d.ciLow, dd), E()],
        ['                                              Upper Bound', N(d.ciHigh, dd), E()],
        ['5% Trimmed Mean', N(d.trimmed, dd), E()],
        ['Median', N(d.median, dd), E()],
        ['Variance', N(d.variance, 3), E()],
        ['Std. Deviation', N(d.sd, 3), E()],
        ['Minimum', N(d.min, v.decimals), E()],
        ['Maximum', N(d.max, v.decimals), E()],
        ['Range', N(d.range, v.decimals), E()],
        ['Interquartile Range', N(d.iqr, dd), E()],
        ['Skewness', N(d.skew.value, 3), N(d.skew.se, 3)],
        ['Kurtosis', N(d.kurt.value, 3), N(d.kurt.se, 3)],
      ];
      lines.forEach(([lab, a, b], i) => descRows.push([...lead(i === 0), S(lab.trim()), a, b]));
      if (s.normality) {
        const ks = lillieforsKS(vals);
        const sw = shapiroWilk(vals);
        if (ks.lowerBound) anyLB = true;
        normRows.push([S(li === 0 ? vlabel(v) : ''), ...(factor ? [S(lv.label)] : []), N(ks.D, 3), I(vals.length), P(ks.p, ctx.f.alpha, { lb: ks.lowerBound, hl: false }), N(sw.W, 3), I(vals.length), P(sw.p, ctx.f.alpha, { hl: false })]);
        normFindings.push({ v, lv: lv.label, sw: sw.W, swp: sw.p, n: vals.length, ks: ks.D, ksp: ks.p });
      }
      if (s.display !== 'stats') {
        const title = factor ? `${vlabel(v)} — ${factor.name} = ${lv.label}` : vlabel(v);
        if (s.histogram) charts.push(chart(`Histogram ${title}`, { type: 'histogram', values: vals, xLabel: vlabel(v), normal: { mean: d.mean, sd: d.sd, n: d.n } }));
        if (s.normality) {
          const q = qqPoints(vals);
          charts.push(chart(`Normal Q-Q Plot of ${title}`, { type: 'qq', points: q.map((p) => ({ x: p.observed, y: p.expectedZ })), xLabel: 'Observed Value', yLabel: 'Expected Normal', line: { a: -d.mean / d.sd, b: 1 / d.sd } }));
          charts.push(chart(`Detrended Normal Q-Q Plot of ${title}`, { type: 'detrended', points: q.map((p) => ({ x: p.observed, y: (p.observed - d.mean) / d.sd - p.expectedZ })), xLabel: 'Observed Value' }));
        }
        boxGroups.push({ label: lv.label || vlabel(v), ...boxStats(vals, sub.map((x) => x.i)) });
      }
    });
    if (s.display !== 'plots' && s.descriptives) {
      items.push(table('Descriptives', [[E(), ...(factor ? [T(factor.name)] : []), E(), T('Statistic'), T('Std. Error')]], descRows, [], 'explore.descriptives'));
    }
    if (s.display !== 'stats' && s.boxplot === 'together' && boxGroups.length) charts.push(chart(`Boxplot ${vlabel(v)}`, { type: 'boxplot', groups: boxGroups, yLabel: vlabel(v), xLabel: factor ? vlabel(factor) : undefined }));
  }
  if (s.normality && normRows.length) {
    const t = table('Tests of Normality',
      [[E(), ...(factor ? [T(factor.name)] : []), T('Kolmogorov-Smirnov', { sup: 'a', colSpan: 3 }), T('Shapiro-Wilk', { colSpan: 3 })], [E(), ...(factor ? [E()] : []), T('Statistic'), T('df'), T('Sig.'), T('Statistic'), T('df'), T('Sig.')]],
      normRows, [...(anyLB ? ['*. This is a lower bound of the true significance.'] : []), 'a. Lilliefors Significance Correction'], 'explore.normality',
      Object.fromEntries(normFindings.flatMap((x) => [[`${x.v.name}${x.lv ? '.' + x.lv : ''}.swp`, x.swp], [`${x.v.name}${x.lv ? '.' + x.lv : ''}.sw`, x.sw], [`${x.v.name}${x.lv ? '.' + x.lv : ''}.ksp`, x.ksp]])));
    // letakkan Tests of Normality setelah Descriptives pertama seperti SPSS
    const idx = items.findIndex((i) => i.kind === 'table' && i.title === 'Descriptives');
    items.splice(idx >= 0 ? idx + 1 : 1, 0, t);
    for (const x of normFindings) {
      const a = ctx.f.alpha;
      const normal = x.swp > a;
      const useKS = x.n > 50;
      const who = `${vlabel(x.v)}${x.lv ? ` (${x.lv})` : ''}`;
      interp.push({
        title: `Normalitas ${who}`,
        steps: [
          { label: useKS ? 'Kolmogorov-Smirnov Sig.' : 'Shapiro-Wilk Sig.', value: useKS ? (x.ksp >= 0.2 ? '0,200* (batas bawah)' : fmtNum(x.ksp, 3, f)) : fmtNum(x.swp, 3, f), where: `Tabel Tests of Normality, kolom Sig. bagian ${useKS ? 'Kolmogorov-Smirnov' : 'Shapiro-Wilk'}, baris ${who}`, meaning: useKS ? 'n > 50: pedoman dosen memakai Kolmogorov-Smirnov.' : `n = ${x.n} (≤ 50): gunakan Shapiro-Wilk.` },
          { label: 'Bandingkan dengan α', value: `${fmtNum(useKS ? x.ksp : x.swp, 3, f)} ${(useKS ? x.ksp : x.swp) > a ? '>' : '≤'} ${fmtNum(a, 2, f)}`, where: 'Batas signifikansi', meaning: (useKS ? x.ksp : x.swp) > a ? 'Tidak ada bukti cukup bahwa distribusi menyimpang dari normal.' : 'Distribusi menyimpang dari normal.' },
          { label: 'Konfirmasi visual', value: 'Histogram & Normal Q-Q Plot', where: 'Grafik di bawah tabel', meaning: 'Histogram berbentuk lonceng dan titik Q-Q mengikuti garis diagonal = mendukung normal.' },
        ],
        decision: (useKS ? x.ksp : x.swp) > a ? 'H0 (data berdistribusi normal) gagal ditolak.' : 'H0 (data berdistribusi normal) ditolak.',
        conclusion: (useKS ? x.ksp : x.swp) > a
          ? `Tidak terdapat bukti yang cukup untuk menyatakan distribusi ${who} berbeda dari distribusi normal; uji parametrik dapat dipertimbangkan setelah memeriksa grafik.`
          : `Distribusi ${who} menyimpang dari normal; periksa input/outlier, pertimbangkan transformasi atau uji nonparametrik.`,
        report: `“Uji normalitas ${useKS ? 'Kolmogorov-Smirnov' : 'Shapiro-Wilk'} menunjukkan data ${who} ${normal ? 'berdistribusi normal' : 'tidak berdistribusi normal'} (${pText(useKS ? x.ksp : x.swp, f)}).”`,
        cautions: ['p > 0,05 tidak “membuktikan” data normal — hanya tidak ada bukti menyimpang. Selalu cek histogram dan Q-Q plot.', 'Uji formal terlalu sensitif pada sampel besar dan kurang peka pada sampel kecil.', 'Pada uji t, yang diperiksa adalah normalitas tiap kelompok (Factor List) atau selisih pada paired t-test.'],
      });
    }
  }
  items.push(...charts);
  return { items, interp };
}

export function runQQ(s: QQSpec, ctx: Ctx): RunResult {
  const items: OutputItem[] = [];
  for (const id of s.vars) {
    const v = getVar(ctx, id);
    const vals = column(ctx, id);
    if (vals.length < 3) continue;
    const m = mean(vals), sdev = sd(vals);
    const q = qqPoints(vals);
    items.push(chart(`Normal Q-Q Plot of ${vlabel(v)}`, { type: 'qq', points: q.map((p) => ({ x: p.observed, y: p.expected })), xLabel: 'Observed Value', yLabel: 'Expected Normal Value', line: { a: 0, b: 1 } }));
    items.push(chart(`Detrended Normal Q-Q Plot of ${vlabel(v)}`, { type: 'detrended', points: q.map((p) => ({ x: p.observed, y: (p.observed - m) / sdev - p.expectedZ })), xLabel: 'Observed Value' }));
  }
  return { items, interp: [{ title: 'Membaca Q-Q Plot', steps: [{ label: 'Normal Q-Q', value: 'Titik vs garis diagonal', where: 'Grafik Normal Q-Q Plot', meaning: 'Titik yang mengikuti garis menandakan distribusi mendekati normal.' }, { label: 'Detrended', value: 'Sebaran di sekitar 0', where: 'Grafik Detrended', meaning: 'Pola lengkung/sistematis menandakan penyimpangan dari normal.' }], conclusion: 'Gunakan grafik bersama uji Shapiro-Wilk (Explore) untuk menilai normalitas.', cautions: ['Q-Q plot bersifat visual; nilai p tetap dibaca di Tests of Normality.'] }] };
}

export { measureWarning };
