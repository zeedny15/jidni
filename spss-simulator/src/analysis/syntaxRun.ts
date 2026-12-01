// Interpreter sintaks SPSS (subset luas): mem-parsing teks Syntax Editor menjadi perintah analisis
// (AnalysisSpec) dan transformasi data, lalu menjalankannya berurutan seperti "Run All" di SPSS.
import { AnalysisSpec } from './specs';
import { Dataset, MissingSpec, Measure, isMissing } from '../data/types';
import * as TR from '../data/transform';
import * as T2 from '../data/transform2';
import { CurveModel } from '../engine/extra';
import { PostHocMethod } from '../engine/compare';

export type Command =
  | { kind: 'spec'; spec: AnalysisSpec; line: number; text: string }
  | { kind: 'data'; apply: (ds: Dataset) => Dataset; label: string; line: number; text: string }
  | { kind: 'note'; text: string; line: number }
  | { kind: 'error'; message: string; line: number; text: string };

/** Pecah teks menjadi perintah: diakhiri titik di akhir baris (atau baris kosong). Komentar "*" dan "COMMENT" dilewati. */
export function splitCommands(src: string): { text: string; line: number }[] {
  const lines = src.replace(/\r/g, '').split('\n');
  const out: { text: string; line: number }[] = [];
  let cur: string[] = [];
  let start = 0;
  let inQuote: string | null = null;
  const flush = () => { const t = cur.join('\n').trim(); if (t) out.push({ text: t, line: start + 1 }); cur = []; };
  lines.forEach((ln, i) => {
    if (!cur.length) { if (!ln.trim()) return; start = i; }
    cur.push(ln);
    for (const ch of ln) { if (inQuote) { if (ch === inQuote) inQuote = null; } else if (ch === '"' || ch === "'") inQuote = ch; }
    if (!inQuote && /\.\s*$/.test(ln)) flush();
    else if (!inQuote && !ln.trim()) flush();
  });
  flush();
  return out;
}

// ------------------------------------------------------------------ util
const U = (s: string) => s.toUpperCase();
function subcommands(body: string): { head: string; subs: { name: string; value: string; raw: string }[] } {
  const parts: string[] = [];
  let cur = '', q: string | null = null, depth = 0;
  for (const ch of body) {
    if (q) { cur += ch; if (ch === q) q = null; continue; }
    if (ch === '"' || ch === "'") { q = ch; cur += ch; continue; }
    if (ch === '(') depth++;
    if (ch === ')') depth--;
    if (ch === '/' && depth === 0) { parts.push(cur); cur = ''; continue; }
    cur += ch;
  }
  parts.push(cur);
  const head = parts[0].trim();
  const subs = parts.slice(1).map((p) => {
    const t = p.trim();
    const m = /^([A-Za-z][A-Za-z0-9_-]*(?:\s*\([^)]*\))?)\s*(=)?\s*([\s\S]*)$/.exec(t);
    return m ? { name: U(m[1]).replace(/\s+\(/, '('), value: m[3].trim(), raw: t } : { name: U(t), value: '', raw: t };
  });
  return { head, subs };
}
const tokens = (s: string) => s.replace(/,/g, ' ').split(/\s+/).filter(Boolean);
const numArg = (s: string, def: number) => { const m = /\(\s*([-+]?[\d.]+)\s*\)/.exec(s); return m ? Number(m[1]) : def; };

class Ctx {
  constructor(public ds: Dataset) {}
  id(name: string): string {
    const v = TR.varByName(this.ds, name);
    if (!v) throw new Error(`Variabel "${name}" tidak ditemukan di dataset aktif.`);
    return v.id;
  }
  /** Daftar variabel; dukung ALL dan "a TO d". */
  list(s: string): string[] {
    const toks = tokens(s);
    const out: string[] = [];
    for (let i = 0; i < toks.length; i++) {
      const t = toks[i];
      if (U(t) === 'ALL') { out.push(...this.ds.variables.map((v) => v.id)); continue; }
      if (U(toks[i + 1] ?? '') === 'TO' && toks[i + 2]) {
        const a = this.ds.variables.findIndex((v) => v.id === this.id(t)), b = this.ds.variables.findIndex((v) => v.id === this.id(toks[i + 2]));
        out.push(...this.ds.variables.slice(Math.min(a, b), Math.max(a, b) + 1).map((v) => v.id));
        i += 2; continue;
      }
      out.push(this.id(t));
    }
    return out;
  }
}
const sub = (subs: { name: string; value: string; raw: string }[], ...names: string[]) => subs.find((s) => names.some((n) => s.name === n || s.name.startsWith(n + '(')));
const has = (s: string | undefined, kw: string) => !!s && new RegExp(`(^|[\\s(,=])${kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([\\s(),]|$)`, 'i').test(s);
/** "a b BY c d" → [[a,b],[c,d]] */
const splitBy = (s: string, kw = 'BY') => s.split(new RegExp(`\\s${kw}\\s`, 'i')).map((x) => x.trim());
const codeVal = (s: string): number | string => { const t = s.trim().replace(/^['"]|['"]$/g, ''); const n = Number(t); return t !== '' && Number.isFinite(n) ? n : t; };
const unq = (s: string) => s.trim().replace(/^['"]|['"]$/g, '');

// ------------------------------------------------------------------ parsing analisis
function parseAnalysis(cmd: string, body: string, c: Ctx): AnalysisSpec | null {
  const { head, subs } = subcommands(body);
  switch (cmd) {
    case 'FREQUENCIES': {
      const vars = c.list((sub(subs, 'VARIABLES')?.value ?? head.replace(/^VARIABLES\s*=\s*/i, '')));
      const st = sub(subs, 'STATISTICS')?.value ?? '';
      const S = (k: string) => has(st, k) || has(st, 'ALL');
      const chart = sub(subs, 'BARCHART') ? 'bar' : sub(subs, 'PIECHART') ? 'pie' : sub(subs, 'HISTOGRAM') ? 'histogram' : 'none';
      return { proc: 'frequencies', vars, showTables: !has(sub(subs, 'FORMAT')?.value, 'NOTABLE'), stats: { mean: S('MEAN'), median: S('MEDIAN'), mode: S('MODE'), sum: S('SUM'), sd: S('STDDEV'), variance: S('VARIANCE'), range: S('RANGE'), min: S('MINIMUM'), max: S('MAXIMUM'), se: S('SEMEAN'), skew: S('SKEWNESS'), kurt: S('KURTOSIS'), quartiles: has(st, 'QUARTILES') || !!sub(subs, 'NTILES') }, chart, normalCurve: has(sub(subs, 'HISTOGRAM')?.raw, 'NORMAL') } as AnalysisSpec;
    }
    case 'DESCRIPTIVES': {
      const vars = c.list(sub(subs, 'VARIABLES')?.value ?? head.replace(/^VARIABLES\s*=\s*/i, ''));
      const st = sub(subs, 'STATISTICS')?.value ?? 'MEAN STDDEV MIN MAX';
      const S = (k: string) => has(st, k) || has(st, 'ALL');
      return { proc: 'descriptives', vars, saveZ: !!sub(subs, 'SAVE') || has(head, '/SAVE'), stats: { mean: S('MEAN'), sum: S('SUM'), sd: S('STDDEV'), variance: S('VARIANCE'), range: S('RANGE'), min: S('MIN'), max: S('MAX'), se: S('SEMEAN'), skew: S('SKEWNESS'), kurt: S('KURTOSIS') } };
    }
    case 'EXAMINE': {
      const [deps, fac] = splitBy(sub(subs, 'VARIABLES')?.value ?? head.replace(/^VARIABLES\s*=\s*/i, ''));
      const plot = sub(subs, 'PLOT')?.value ?? 'BOXPLOT STEMLEAF';
      return { proc: 'explore', deps: c.list(deps), factors: fac ? c.list(fac) : [], display: 'both', descriptives: true, ci: numArg(sub(subs, 'CINTERVAL')?.raw ?? '', 95) || Number(sub(subs, 'CINTERVAL')?.value) || 95, outliers: has(sub(subs, 'STATISTICS')?.value, 'EXTREME'), percentiles: !!sub(subs, 'PERCENTILES'), boxplot: has(plot, 'BOXPLOT') ? 'together' : 'none', stemleaf: has(plot, 'STEMLEAF'), histogram: has(plot, 'HISTOGRAM'), normality: has(plot, 'NPPLOT') };
    }
    case 'CROSSTABS': {
      const tb = splitBy(sub(subs, 'TABLES')?.value ?? head.replace(/^TABLES\s*=\s*/i, ''));
      const st = sub(subs, 'STATISTICS')?.value ?? '';
      const cells = sub(subs, 'CELLS')?.value ?? 'COUNT';
      return { proc: 'crosstabs', rows: c.list(tb[0]), cols: c.list(tb[1] ?? ''), layers: tb[2] ? c.list(tb[2]) : [], ordinal: ['GAMMA', 'D', 'BTAU', 'CTAU'].some((k) => has(st, k)), kappa: has(st, 'KAPPA'), eta: has(st, 'ETA'), cmh: has(st, 'CMH'), chisq: has(st, 'CHISQ'), phi: has(st, 'PHI'), risk: has(st, 'RISK'), mcnemar: has(st, 'MCNEMAR'), observed: has(cells, 'COUNT'), expected: has(cells, 'EXPECTED'), rowPct: has(cells, 'ROW'), colPct: has(cells, 'COLUMN'), totalPct: has(cells, 'TOTAL'), residuals: has(cells, 'ASRESID'), bar: !!sub(subs, 'BARCHART') };
    }
    case 'MEANS': {
      const [d, i] = splitBy(head.replace(/^TABLES\s*=\s*/i, '') || sub(subs, 'TABLES')?.value || '');
      return { proc: 'means', deps: c.list(d), indep: c.list(i ?? ''), anova: has(sub(subs, 'STATISTICS')?.value, 'ANOVA') };
    }
    case 'T-TEST': {
      const ci = (() => { const m = /CI\s*\(\s*\.?(\d+)\s*\)/i.exec(sub(subs, 'CRITERIA')?.value ?? ''); if (!m) return 95; const v = Number(m[1]); return v < 1 ? v * 100 : v > 100 ? Number(`0.${m[1]}`) * 100 : v; })();
      const vars = sub(subs, 'VARIABLES')?.value;
      const tv = sub(subs, 'TESTVAL');
      if (/^PAIRS\s*=/i.test(head)) {
        const p = head.replace(/^PAIRS\s*=\s*/i, '').replace(/\(PAIRED\)/i, '');
        const [a, b] = splitBy(p, 'WITH');
        const A = c.list(a), B = c.list(b);
        return { proc: 'ttestPaired', pairs: A.map((x, i) => [x, B[i]] as [string, string]), ci };
      }
      if (/^GROUPS\s*=/i.test(head)) {
        const m = /^GROUPS\s*=\s*(\S+)\s*\(([^)]*)\)/i.exec(head);
        if (!m) throw new Error('Format GROUPS=var(kode1 kode2) tidak dikenali.');
        const codes = tokens(m[2]).map(codeVal);
        return { proc: 'ttestInd', vars: c.list(vars ?? ''), group: c.id(m[1]), g1: codes[0], g2: codes[1], ci };
      }
      return { proc: 'ttest1', vars: c.list(vars ?? ''), testValue: Number((tv?.value ?? /TESTVAL\s*=\s*([-\d.]+)/i.exec(head)?.[1] ?? '0')), ci };
    }
    case 'ONEWAY': {
      const [d, f] = splitBy(head);
      const st = sub(subs, 'STATISTICS')?.value ?? '';
      const ph = sub(subs, 'POSTHOC')?.value ?? '';
      const map: Record<string, PostHocMethod> = { TUKEY: 'tukey', BONFERRONI: 'bonferroni', LSD: 'lsd', SCHEFFE: 'scheffe', GH: 'gameshowell' };
      return { proc: 'oneway', deps: c.list(d), factor: c.id(tokens(f ?? '')[0] ?? ''), descriptive: has(st, 'DESCRIPTIVES'), homogeneity: has(st, 'HOMOGENEITY'), welch: has(st, 'WELCH'), posthoc: Object.keys(map).filter((k) => has(ph, k)).map((k) => map[k]), alpha: numArg(/ALPHA\s*\([^)]*\)/i.exec(ph)?.[0] ?? '', 0.05), meansPlot: has(sub(subs, 'PLOT')?.value, 'MEANS') };
    }
    case 'CORRELATIONS':
    case 'NONPAR CORR': {
      const vars = c.list(sub(subs, 'VARIABLES')?.value ?? head.replace(/^VARIABLES\s*=\s*/i, ''));
      const pr = sub(subs, 'PRINT')?.value ?? '';
      const np = cmd === 'NONPAR CORR';
      return { proc: 'corr', vars, pearson: !np, kendall: np && (has(pr, 'KENDALL') || has(pr, 'BOTH')), spearman: np && (has(pr, 'SPEARMAN') || has(pr, 'BOTH') || !has(pr, 'KENDALL')), tails: has(pr, 'ONETAIL') ? 'one' : 'two', flag: has(pr, 'NOSIG') };
    }
    case 'PARTIAL CORR': {
      const [v, ctrl] = splitBy(sub(subs, 'VARIABLES')?.value ?? head.replace(/^VARIABLES\s*=\s*/i, ''));
      return { proc: 'partial', vars: c.list(v), controls: c.list(ctrl ?? ''), tails: has(sub(subs, 'SIGNIFICANCE')?.value, 'ONETAIL') ? 'one' : 'two', zeroOrder: has(sub(subs, 'STATISTICS')?.value, 'CORR') };
    }
    case 'REGRESSION': {
      const st = sub(subs, 'STATISTICS')?.value ?? '';
      const res = sub(subs, 'RESIDUALS')?.value ?? '';
      const meth = subs.find((s) => s.name.startsWith('METHOD'))?.value ?? '';
      const mm = /^(ENTER|STEPWISE|FORWARD|BACKWARD)\s*([\s\S]*)$/i.exec(meth);
      if (!mm) throw new Error('/METHOD=ENTER|STEPWISE|FORWARD|BACKWARD daftar_variabel wajib ada.');
      const save = sub(subs, 'SAVE')?.value ?? '';
      return { proc: 'linreg', dep: c.id(tokens(sub(subs, 'DEPENDENT')?.value ?? '')[0] ?? ''), indeps: c.list(mm[2]), method: U(mm[1]).toLowerCase() as 'enter', r2change: has(st, 'CHANGE'), ci: has(st, 'CI'), ciLevel: numArg(/CI\s*\([^)]*\)/i.exec(st)?.[0] ?? '', 95), descriptives: !!sub(subs, 'DESCRIPTIVES'), collinearity: has(st, 'COLLIN') || has(st, 'TOL'), durbin: has(res, 'DURBIN'), plotZ: !!sub(subs, 'SCATTERPLOT'), plotHist: has(res, 'HISTOGRAM'), plotPP: has(res, 'NORMPROB'), saveResid: has(save, 'RESID'), savePred: has(save, 'PRED') };
    }
    case 'LOGISTIC REGRESSION': {
      const dep = c.id(tokens(head.replace(/^VARIABLES\s*/i, '').replace(/^=/, ''))[0] ?? '');
      const meth = subs.find((s) => s.name.startsWith('METHOD'))?.value ?? '';
      const mm = /^(ENTER|FSTEP\s*\(\s*LR\s*\)|BSTEP\s*\(\s*LR\s*\)|FSTEP|BSTEP)\s*([\s\S]*)$/i.exec(meth);
      if (!mm) throw new Error('/METHOD=ENTER daftar_variabel wajib ada.');
      const pr = sub(subs, 'PRINT')?.value ?? '';
      const cats = subs.filter((s) => s.name.startsWith('CONTRAST')).map((s) => ({ id: c.id(/\(([^)]+)\)/.exec(s.name)?.[1] ?? /\(([^)]+)\)/.exec(s.raw)?.[1] ?? ''), ref: (/Indicator\s*\(\s*1\s*\)/i.test(s.value) ? 'first' : 'last') as 'first' }));
      return { proc: 'logistic', dep, covs: c.list(mm[2]), method: /^F/i.test(mm[1]) ? 'forwardLR' : /^B/i.test(mm[1]) ? 'backwardLR' : 'enter', categorical: cats, ciExp: has(pr, 'CI'), ciLevel: numArg(/CI\s*\([^)]*\)/i.exec(pr)?.[0] ?? '', 95), hosmer: has(pr, 'GOODFIT'), cut: numArg(/CUT\s*\([^)]*\)/i.exec(sub(subs, 'CRITERIA')?.value ?? '')?.[0] ?? '', 0.5) };
    }
    case 'RELIABILITY': {
      const st = sub(subs, 'STATISTICS')?.value ?? '';
      return { proc: 'reliability', items: c.list(sub(subs, 'VARIABLES')?.value ?? ''), model: 'alpha', itemDesc: has(st, 'DESCRIPTIVE'), scaleDesc: has(st, 'SCALE'), ifDeleted: has(sub(subs, 'SUMMARY')?.value, 'TOTAL'), interItem: has(st, 'CORR'), scaleLabel: /\(\s*['"]([^'"]*)['"]\s*\)/.exec(sub(subs, 'SCALE')?.raw ?? '')?.[1] ?? '' };
    }
    case 'NPAR TESTS': {
      const t = subs.find((s) => !['MISSING', 'STATISTICS', 'EXPECTED', 'METHOD'].includes(s.name.replace(/\(.*$/, '')));
      if (!t) throw new Error('Subperintah uji NPAR TESTS tidak ditemukan.');
      const nm = t.name.replace(/\(.*$/, '');
      const val = t.value;
      const grp = () => { const [v, g] = splitBy(val); const m = /^(\S+)\s*\(([^)]*)\)/.exec(g ?? ''); if (!m) throw new Error('Format "var BY grup(kode1 kode2)".'); return { vars: c.list(v), group: c.id(m[1]), codes: tokens(m[2]).map(codeVal) }; };
      const pairs = () => { const [a, b] = splitBy(val.replace(/\(PAIRED\)/i, ''), 'WITH'); const A = c.list(a), B = c.list(b); return A.map((x, i) => [x, B[i]] as [string, string]); };
      switch (nm) {
        case 'CHISQUARE': { const e = sub(subs, 'EXPECTED')?.value ?? 'EQUAL'; return { proc: 'npChisq', vars: c.list(val), expected: has(e, 'EQUAL') ? 'equal' : tokens(e).map(Number) }; }
        case 'K-S': return { proc: 'npKS', vars: c.list(val) };
        case 'M-W': { const g = grp(); return { proc: 'np2ind', vars: g.vars, group: g.group, g1: g.codes[0], g2: g.codes[1], mw: true, exact: false }; }
        case 'K-W': { const g = grp(); return { proc: 'npKind', vars: g.vars, group: g.group, min: Number(g.codes[0]), max: Number(g.codes[1]), kw: true, pairwise: false }; }
        case 'WILCOXON': return { proc: 'np2rel', pairs: pairs(), wilcoxon: true, sign: !!sub(subs, 'SIGN'), mcnemar: !!sub(subs, 'MCNEMAR') };
        case 'SIGN': return { proc: 'np2rel', pairs: pairs(), wilcoxon: false, sign: true, mcnemar: false };
        case 'MCNEMAR': return { proc: 'np2rel', pairs: pairs(), wilcoxon: false, sign: false, mcnemar: true };
        case 'FRIEDMAN': return { proc: 'npKrel', vars: c.list(val), friedman: true };
        case 'KENDALL': return { proc: 'npCochran', vars: c.list(val), test: 'kendallW' };
        case 'COCHRAN': return { proc: 'npCochran', vars: c.list(val), test: 'cochran' };
        case 'BINOMIAL': { const cut = /\(\s*([-\d.]+)\s*\)\s*$/.exec(val); return { proc: 'npBinom', vars: c.list(val.replace(/\([^)]*\)\s*$/, '')), testProp: numArg(t.name, 0.5), cut: cut ? Number(cut[1]) : null }; }
        case 'RUNS': { const a = /\(([^)]*)\)/.exec(t.name)?.[1] ?? 'MEDIAN'; const n = Number(a); return { proc: 'npRuns', vars: c.list(val), cut: Number.isFinite(n) ? n : (a.toLowerCase() as 'median') }; }
      }
      throw new Error(`Uji /${nm} belum didukung.`);
    }
    case 'UNIANOVA': {
      const [dep, rest] = splitBy(head);
      const [fac, cov] = rest ? splitBy(rest, 'WITH') : ['', ''];
      const [d0, cov0] = !rest ? splitBy(head, 'WITH') : [dep, cov];
      const pr = sub(subs, 'PRINT')?.value ?? '';
      const ph = sub(subs, 'POSTHOC')?.value ?? '';
      return { proc: 'glmUni', dep: c.id(tokens(d0)[0]), factors: fac ? c.list(fac) : [], covs: cov0 ? c.list(cov0) : [], posthoc: (['tukey', 'bonferroni', 'lsd'] as const).filter((m) => has(ph, U(m))), descriptives: has(pr, 'DESCRIPTIVE'), homogeneity: has(pr, 'HOMOGENEITY'), emmeans: !!sub(subs, 'EMMEANS'), etaSq: has(pr, 'ETASQ'), params: has(pr, 'PARAMETER'), profile: has(sub(subs, 'PLOT')?.value, 'PROFILE') };
    }
    case 'GLM': {
      const ws = sub(subs, 'WSFACTOR');
      if (!ws) throw new Error('Simulator mendukung GLM repeated measures (/WSFACTOR); untuk GLM univariat gunakan UNIANOVA.');
      const [lv, btw] = splitBy(head);
      const [fname, k] = tokens(ws.value);
      const levels = c.list(lv);
      if (levels.length !== Number(k)) throw new Error(`Jumlah variabel (${levels.length}) ≠ jumlah level WSFACTOR (${k}).`);
      const pr = sub(subs, 'PRINT')?.value ?? '';
      return { proc: 'glmRM', factorName: fname, levels, between: btw ? c.id(tokens(btw)[0]) : '', descriptives: has(pr, 'DESCRIPTIVE'), etaSq: has(pr, 'ETASQ'), pairwise: subs.some((s) => s.name === 'EMMEANS' && has(s.value, 'COMPARE')), profile: has(sub(subs, 'PLOT')?.value, 'PROFILE') };
    }
    case 'KM': {
      const [time, fac] = splitBy(head);
      const stv = sub(subs, 'STATUS')?.value ?? '';
      const m = /^(\S+)\s*\(([^)]*)\)/.exec(stv);
      if (!m) throw new Error('/STATUS=var(kode_event) wajib.');
      const tst = subs.find((s) => s.name === 'TEST')?.value ?? '';
      const pr = sub(subs, 'PRINT')?.value ?? 'TABLE MEAN';
      return { proc: 'km', time: c.id(tokens(time)[0]), status: c.id(m[1]), event: tokens(m[2]).map(Number), factor: fac ? c.id(tokens(fac)[0]) : '', tests: (['logrank', 'breslow', 'tarone'] as const).filter((x) => has(tst, U(x))), table: has(pr, 'TABLE'), meanMedian: has(pr, 'MEAN'), quartiles: !!sub(subs, 'PERCENTILES'), plot: has(sub(subs, 'PLOT')?.value, 'SURVIVAL') };
    }
    case 'COXREG': {
      const stv = sub(subs, 'STATUS')?.value ?? '';
      const m = /^(\S+)\s*\(([^)]*)\)/.exec(stv);
      if (!m) throw new Error('/STATUS=var(kode_event) wajib.');
      const meth = subs.find((s) => s.name.startsWith('METHOD'))?.value.replace(/^ENTER\s*/i, '') ?? '';
      const pr = sub(subs, 'PRINT')?.value ?? '';
      return { proc: 'cox', time: c.id(tokens(head)[0]), status: c.id(m[1]), event: tokens(m[2]).map(Number), covs: c.list(meth), ciExp: has(pr, 'CI'), ciLevel: numArg(/CI\s*\([^)]*\)/i.exec(pr)?.[0] ?? '', 95), plot: has(sub(subs, 'PLOT')?.value, 'SURVIVAL') };
    }
    case 'ROC': {
      const [t, st] = splitBy(head);
      const m = /^(\S+)\s*\(([^)]*)\)/.exec(st ?? '');
      if (!m) throw new Error('Format ROC skor BY status (nilai_positif).');
      const pr = sub(subs, 'PRINT')?.value ?? '';
      return { proc: 'roc', tests: c.list(t), state: c.id(m[1]), stateValue: Number(m[2]), largerPositive: !has(sub(subs, 'CRITERIA')?.value, 'TESTPOS(SMALL)'), se: has(pr, 'SE'), coords: has(pr, 'COORDINATES'), diagonal: has(sub(subs, 'PLOT')?.value, 'REFERENCE') || !sub(subs, 'PLOT') };
    }
    case 'FACTOR': {
      const pr = sub(subs, 'PRINT')?.value ?? '';
      const fm = sub(subs, 'FORMAT')?.value ?? '';
      const crit = subs.filter((s) => s.name === 'CRITERIA').map((s) => s.value).join(' ');
      const nf = /FACTORS\s*\(\s*(\d+)\s*\)/i.exec(crit);
      return { proc: 'factor', vars: c.list(sub(subs, 'VARIABLES')?.value ?? ''), method: has(sub(subs, 'EXTRACTION')?.value, 'PAF') ? 'paf' : 'pca', extract: nf ? 'fixed' : 'eigen', minEigen: numArg(/MINEIGEN\s*\([^)]*\)/i.exec(crit)?.[0] ?? '', 1), nFactors: nf ? Number(nf[1]) : 2, rotation: has(sub(subs, 'ROTATION')?.value, 'VARIMAX') ? 'varimax' : 'none', kmo: has(pr, 'KMO'), corr: has(pr, 'CORRELATION'), antiImage: has(pr, 'AIC'), scree: has(sub(subs, 'PLOT')?.value, 'EIGEN'), sortSize: has(fm, 'SORT'), suppress: numArg(/BLANK\s*\([^)]*\)/i.exec(fm)?.[0] ?? '', 0) };
    }
    case 'QUICK CLUSTER': {
      const cr = sub(subs, 'CRITERIA')?.value ?? '';
      const pr = sub(subs, 'PRINT')?.value ?? 'INITIAL';
      return { proc: 'kmeans', vars: c.list(head), k: numArg(/CLUSTER\s*\([^)]*\)/i.exec(cr)?.[0] ?? '', 2), maxIter: numArg(/MXITER\s*\([^)]*\)/i.exec(cr)?.[0] ?? '', 10), initial: has(pr, 'INITIAL'), anova: has(pr, 'ANOVA'), membership: has(pr, 'CLUSTER'), saveCluster: has(sub(subs, 'SAVE')?.value, 'CLUSTER') };
    }
    case 'CURVEFIT': {
      const [y, x] = splitBy(sub(subs, 'VARIABLES')?.value ?? '', 'WITH');
      const models = tokens(sub(subs, 'MODEL')?.value ?? 'LINEAR').map((m) => m.toLowerCase()).map((m) => (m === 'logarithmic' || m === 'log' ? 'logarithmic' : m === 'exponential' || m === 'exp' ? 'exponential' : m)) as CurveModel[];
      return { proc: 'curvefit', dep: c.id(tokens(y)[0]), indep: c.id(tokens(x ?? '')[0] ?? ''), models, plot: has(sub(subs, 'PLOT')?.value, 'FIT'), anova: has(sub(subs, 'PRINT')?.value, 'ANOVA') };
    }
    case 'SUMMARIZE': {
      const [v, g] = splitBy(sub(subs, 'TABLES')?.value ?? '');
      const fm = sub(subs, 'FORMAT')?.value ?? '';
      const cl = sub(subs, 'CELLS')?.value ?? 'COUNT';
      const map = { COUNT: 'n', MEAN: 'mean', STDDEV: 'sd', MEDIAN: 'median', MIN: 'min', MAX: 'max', SUM: 'sum' } as const;
      return { proc: 'caseSummaries', vars: c.list(v), group: g ? c.id(tokens(g)[0]) : '', showCases: !has(fm, 'NOLIST'), limit: Number(/LIMIT\s*=\s*(\d+)/i.exec(fm)?.[1] ?? 100), stats: (Object.keys(map) as (keyof typeof map)[]).filter((k) => has(cl, k)).map((k) => map[k]) };
    }
    case 'CODEBOOK': return { proc: 'codebook', vars: c.list(head) };
    case 'PPLOT': return { proc: 'qq', vars: c.list(sub(subs, 'VARIABLES')?.value ?? head) };
    case 'GRAPH': {
      const g = subs[0];
      if (!g) throw new Error('Subperintah GRAPH tidak ditemukan.');
      const nm = g.name.replace(/\(.*$/, '');
      const val = g.value;
      const statVar = (s: string) => { const m = /MEAN\s*\(\s*(\S+?)\s*\)/i.exec(s); return m ? c.id(m[1]) : undefined; };
      if (nm === 'HISTOGRAM') return { proc: 'graph', type: 'histogram', x: c.id(tokens(val)[0]), normal: has(g.name, 'NORMAL') };
      if (nm === 'SCATTERPLOT') { const [xy, gg] = splitBy(val); const [x, y] = splitBy(xy, 'WITH'); return { proc: 'graph', type: 'scatter', x: c.id(tokens(x)[0]), y: c.id(tokens(y)[0]), group: gg ? c.id(tokens(gg)[0]) : undefined, fitLine: false }; }
      if (nm === 'PIE') { const [, x] = splitBy(val); return { proc: 'graph', type: 'pie', x: c.id(tokens(x)[0]), summary: 'count' }; }
      if (nm === 'ERRORBAR') { const [y, x, gg] = splitBy(val); return { proc: 'graph', type: 'errorbar', y: c.id(tokens(y)[0]), x: c.id(tokens(x)[0]), group: gg ? c.id(tokens(gg)[0]) : undefined }; }
      if (nm === 'BAR' || nm === 'LINE') {
        const [stat, x, gg] = splitBy(val);
        const y = statVar(stat);
        const type = nm === 'LINE' ? 'line' : has(g.name, 'GROUPED') || gg ? 'clusteredBar' : 'bar';
        return { proc: 'graph', type, x: c.id(tokens(x)[0]), y, group: gg ? c.id(tokens(gg)[0]) : undefined, summary: y ? 'mean' : 'count' };
      }
      throw new Error(`GRAPH /${nm} belum didukung.`);
    }
  }
  return null;
}

// ------------------------------------------------------------------ parsing transformasi
function parseRecodeRules(spec: string): TR.RecodeRule[] {
  const rules: TR.RecodeRule[] = [];
  for (const m of spec.matchAll(/\(([^)]*)\)/g)) {
    const [lhs, rhs] = m[1].split('=').map((s) => s.trim());
    if (rhs === undefined) throw new Error(`Aturan RECODE "(${m[1]})" harus berbentuk (lama=baru).`);
    const nv: TR.NewValue = U(rhs) === 'SYSMIS' ? { kind: 'sysmis' } : U(rhs) === 'COPY' ? { kind: 'copy' } : { kind: 'value', value: codeVal(rhs) };
    for (const part of lhs.split(/\s+(?=[^\s]+(?:\s+THRU|\s*$))/i).length > 1 && !/THRU/i.test(lhs) ? lhs.split(/\s+/) : [lhs]) {
      const p = part.trim();
      const thru = /^(\S+)\s+THRU\s+(\S+)$/i.exec(p);
      let old: TR.OldValue;
      if (thru) {
        const [a, b] = [U(thru[1]), U(thru[2])];
        old = a.startsWith('LO') ? { kind: 'lowest', high: Number(thru[2]) } : b.startsWith('HI') ? { kind: 'highest', low: Number(thru[1]) } : { kind: 'range', low: Number(thru[1]), high: Number(thru[2]) };
      } else if (U(p) === 'ELSE') old = { kind: 'else' };
      else if (U(p) === 'SYSMIS') old = { kind: 'sysmis' };
      else if (U(p) === 'MISSING') old = { kind: 'missing' };
      else old = { kind: 'value', value: codeVal(p) };
      rules.push({ old, new: nv });
    }
  }
  return rules;
}

function parseData(cmd: string, body: string, c: Ctx): ((ds: Dataset) => Dataset) | null {
  switch (cmd) {
    case 'COMPUTE': {
      const m = /^(\S+)\s*=\s*([\s\S]+)$/.exec(body);
      if (!m) throw new Error('Format COMPUTE target = ekspresi.');
      return (ds) => TR.computeVariable(ds, { target: m[1], expression: m[2] }).ds;
    }
    case 'IF': {
      const m = /^\(([\s\S]+)\)\s*(\S+)\s*=\s*([\s\S]+)$/.exec(body);
      if (!m) throw new Error('Format IF (kondisi) target = ekspresi.');
      return (ds) => TR.computeVariable(ds, { target: m[2], expression: m[3], ifCondition: m[1] }).ds;
    }
    case 'RECODE': {
      const into = /\bINTO\b([\s\S]+)$/i.exec(body);
      const main = into ? body.slice(0, into.index) : body;
      const varsPart = main.slice(0, main.indexOf('(')).trim();
      const rules = parseRecodeRules(main.slice(main.indexOf('(')));
      const ids = c.list(varsPart);
      if (into) {
        const names = tokens(into[1]);
        return (ds) => TR.recodeDifferent(ds, ids.map((id, i) => ({ sourceId: id, name: names[i], label: '' })), rules);
      }
      return (ds) => TR.recodeSame(ds, ids, rules);
    }
    case 'AUTORECODE': {
      const m = /^VARIABLES\s*=\s*(\S+)\s*\/\s*INTO\s+(\S+)/i.exec(body);
      if (!m) throw new Error('Format AUTORECODE VARIABLES=var /INTO var_baru.');
      const id = c.id(m[1]);
      return (ds) => TR.autoRecode(ds, id, m[2], /\/DESCENDING/i.test(body));
    }
    case 'SORT CASES': {
      const keys: { id: string; dir: 'asc' | 'desc' }[] = [];
      for (const m of body.replace(/^BY\s+/i, '').matchAll(/(\S+?)(?:\s*\(\s*([AD])\s*\))?(?=\s|$)/gi)) keys.push({ id: c.id(m[1]), dir: U(m[2] ?? 'A') === 'D' ? 'desc' : 'asc' });
      return (ds) => TR.sortCases(ds, keys);
    }
    case 'SELECT IF': return (ds) => TR.selectCases(ds, { kind: 'if', condition: body.replace(/^\(|\)$/g, '') }, 'delete').ds;
    case 'FILTER': {
      if (/^OFF$/i.test(body)) return (ds) => ({ ...ds, filterVar: null });
      const id = c.id(tokens(body.replace(/^BY\s+/i, ''))[0]);
      return (ds) => ({ ...ds, filterVar: id });
    }
    case 'WEIGHT': {
      if (/^OFF$/i.test(body)) return (ds) => ({ ...ds, weightVar: null });
      const id = c.id(tokens(body.replace(/^BY\s+/i, ''))[0]);
      return (ds) => ({ ...ds, weightVar: id });
    }
    case 'SPLIT FILE': {
      if (/^OFF$/i.test(body)) return (ds) => ({ ...ds, splitVars: [], splitMode: null });
      const mode = /^SEPARATE/i.test(body) ? 'organize' : 'compare';
      const ids = c.list(body.replace(/^(LAYERED|SEPARATE)\s+/i, '').replace(/^BY\s+/i, ''));
      return (ds) => ({ ...TR.sortCases(ds, ids.map((id) => ({ id, dir: 'asc' as const }))), splitVars: ids, splitMode: mode });
    }
    case 'VARIABLE LABELS': {
      const pairs = [...body.matchAll(/(\S+)\s+(['"])([\s\S]*?)\2/g)].map((m) => [c.id(m[1].replace(/^\//, '')), m[3]] as const);
      return (ds) => pairs.reduce((d, [id, l]) => TR.updateVariable(d, id, { label: l }), ds);
    }
    case 'VALUE LABELS':
    case 'ADD VALUE LABELS': {
      const groups = body.split(/\s*\/\s*/).filter(Boolean).map((g) => {
        const firstQ = g.search(/(['"])|\s[-\d.]+\s+['"]/);
        const head = firstQ >= 0 ? g.slice(0, g.search(/\s[-\d.]+\s+['"]|\s['"][^'"]*['"]\s+['"]/) + 1 || firstQ) : g;
        const vals = [...g.slice(head.length).matchAll(/(?:(['"])([^'"]*)\1|([-\d.]+))\s+(['"])([\s\S]*?)\4/g)].map((m) => ({ value: m[3] !== undefined ? Number(m[3]) : m[2], label: m[5] }));
        return { ids: c.list(head), vals };
      });
      const add = cmd === 'ADD VALUE LABELS';
      return (ds) => groups.reduce((d, g) => g.ids.reduce((dd, id) => { const v = TR.varById(dd, id)!; return TR.updateVariable(dd, id, { values: add ? [...v.values.filter((x) => !g.vals.some((n) => String(n.value) === String(x.value))), ...g.vals] : g.vals }); }, d), ds);
    }
    case 'MISSING VALUES': {
      const groups = [...body.matchAll(/([^()/]+)\(([^)]*)\)/g)].map((m) => {
        const inner = m[2].trim();
        const thru = /^(\S+)\s+THRU\s+(\S+)(?:\s*,?\s*(\S+))?$/i.exec(inner);
        let ms: MissingSpec;
        if (!inner) ms = { type: 'none', values: [] };
        else if (thru) { const lo = /^LO/i.test(thru[1]) ? -Infinity : Number(thru[1]); const hi = /^HI/i.test(thru[2]) ? Infinity : Number(thru[2]); ms = thru[3] ? { type: 'range+1', values: [Number(thru[3])], low: lo, high: hi } : { type: 'range', values: [], low: lo, high: hi }; }
        else ms = { type: 'discrete', values: tokens(inner).map(Number).slice(0, 3) };
        return { ids: c.list(m[1]), ms };
      });
      return (ds) => groups.reduce((d, g) => g.ids.reduce((dd, id) => TR.updateVariable(dd, id, { missing: g.ms }), d), ds);
    }
    case 'VARIABLE LEVEL': {
      const groups = [...body.matchAll(/([^()/]+)\(\s*(SCALE|ORDINAL|NOMINAL)\s*\)/gi)].map((m) => ({ ids: c.list(m[1]), lv: m[2].toLowerCase() as Measure }));
      return (ds) => groups.reduce((d, g) => g.ids.reduce((dd, id) => TR.updateVariable(dd, id, { measure: g.lv }), d), ds);
    }
    case 'FORMATS': {
      const groups = [...body.matchAll(/([^()/]+)\(\s*[FA](\d+)(?:\.(\d+))?\s*\)/gi)].map((m) => ({ ids: c.list(m[1]), w: Number(m[2]), d: Number(m[3] ?? 0) }));
      return (ds) => groups.reduce((d, g) => g.ids.reduce((dd, id) => TR.updateVariable(dd, id, { width: g.w, decimals: g.d }), d), ds);
    }
    case 'RENAME VARIABLES': {
      const pairs = [...body.matchAll(/\(?\s*(\S+)\s*=\s*([^\s)]+)\s*\)?/g)].map((m) => [c.id(m[1]), m[2]] as const);
      return (ds) => pairs.reduce((d, [id, n]) => { const e = TR.validateVarName(n, d, id); if (e) throw new Error(e); return TR.updateVariable(d, id, { name: n }); }, ds);
    }
    case 'DELETE VARIABLES': { const ids = c.list(body); return (ds) => TR.deleteVariables(ds, ids); }
    case 'COUNT': {
      const m = /^(\S+)\s*=\s*([^(]+)\(([^)]*)\)/.exec(body);
      if (!m) throw new Error('Format COUNT target = var_list (nilai).');
      const ids = c.list(m[2]);
      const vals: TR.OldValue[] = m[3].split(/\s*,\s*|\s+(?![^\s]*\s+THRU)/i).length && /THRU/i.test(m[3])
        ? [(() => { const t = /^(\S+)\s+THRU\s+(\S+)$/i.exec(m[3].trim())!; return /^LO/i.test(t[1]) ? { kind: 'lowest' as const, high: Number(t[2]) } : /^HI/i.test(t[2]) ? { kind: 'highest' as const, low: Number(t[1]) } : { kind: 'range' as const, low: Number(t[1]), high: Number(t[2]) }; })()]
        : tokens(m[3]).map((t) => (U(t) === 'SYSMIS' ? { kind: 'sysmis' as const } : U(t) === 'MISSING' ? { kind: 'missing' as const } : { kind: 'value' as const, value: codeVal(t) }));
      return (ds) => T2.countValues(ds, m[1], '', ids, vals);
    }
    case 'RANK': {
      const { head, subs } = subcommands(body);
      const [vs, by] = splitBy(head.replace(/^VARIABLES\s*=\s*/i, ''));
      const order = /\(\s*D\s*\)/i.test(vs) ? 'desc' : 'asc';
      const ids = c.list(vs.replace(/\(\s*[AD]\s*\)/gi, ''));
      const fns: T2.RankFn[] = [];
      let nt = 4;
      for (const s of subs) {
        if (s.name === 'RANK') fns.push('rank'); if (s.name === 'PERCENT') fns.push('percent'); if (s.name === 'RFRACTION') fns.push('rfraction'); if (s.name === 'NORMAL') fns.push('normal'); if (s.name === 'SAVAGE') fns.push('savage'); if (s.name === 'N') fns.push('n');
        if (s.name.startsWith('NTILES')) { fns.push('ntiles'); nt = numArg(s.name, 4); }
      }
      const ties = (U(sub(subs, 'TIES')?.value ?? 'MEAN').slice(0, 3)) as string;
      const t = ties === 'LOW' ? 'low' : ties === 'HIG' ? 'high' : ties === 'CON' ? 'condense' : 'mean';
      const byIds = by ? c.list(by) : [];
      return (ds) => T2.rankCases(ds, ids, { order, ties: t, fns: fns.length ? fns : ['rank'], ntiles: nt, byIds }).ds;
    }
    case 'AGGREGATE': {
      const { subs } = subcommands('x ' + body);
      const brk = c.list(sub(subs, 'BREAK')?.value ?? '');
      const mode = has(sub(subs, 'OUTFILE')?.value, '*') && !sub(subs, 'MODE') ? 'add' : has(sub(subs, 'MODE')?.value, 'ADDVARIABLES') ? 'add' : 'add';
      const aggs: T2.AggSpec[] = subs.filter((s) => !['OUTFILE', 'BREAK', 'MODE', 'PRESORTED', 'DOCUMENT', 'MISSING'].includes(s.name)).map((s) => {
        const m = /^(\S+)\s*=\s*([A-Za-z.]+)\s*\(\s*([^),]*)?\s*(?:,\s*([-\d.]+))?\s*\)?/.exec(s.raw);
        if (!m) throw new Error(`Fungsi agregat "${s.raw}" tidak dikenali.`);
        const fn = m[2].toLowerCase().replace('.', '') as T2.AggFn;
        return { name: m[1], fn: fn === 'n' ? 'n' : fn, src: m[3] ? c.id(m[3].trim()) : undefined, arg: m[4] ? Number(m[4]) : undefined };
      });
      return (ds) => T2.aggregate(ds, brk, aggs, mode);
    }
    case 'RMV': {
      const m = /^\/?\s*(\S+)\s*=\s*(SMEAN|MEAN|MEDIAN|LINT|TREND)\s*\(\s*(\S+?)(?:\s*,\s*(\d+))?\s*\)/i.exec(body);
      if (!m) throw new Error('Format RMV /var_baru=SMEAN(var).');
      const id = c.id(m[3]);
      const meth = ({ SMEAN: 'smean', MEAN: 'mean', MEDIAN: 'median', LINT: 'linear', TREND: 'trend' } as const)[U(m[2]) as 'SMEAN'];
      return (ds) => T2.replaceMissing(ds, id, m[1], meth, m[4] ? Number(m[4]) : 2);
    }
  }
  return null;
}

const ANALYSIS = ['FREQUENCIES', 'DESCRIPTIVES', 'EXAMINE', 'CROSSTABS', 'MEANS', 'T-TEST', 'ONEWAY', 'CORRELATIONS', 'NONPAR CORR', 'PARTIAL CORR', 'REGRESSION', 'LOGISTIC REGRESSION', 'RELIABILITY', 'NPAR TESTS', 'UNIANOVA', 'GLM', 'KM', 'COXREG', 'ROC', 'FACTOR', 'QUICK CLUSTER', 'CURVEFIT', 'SUMMARIZE', 'CODEBOOK', 'PPLOT', 'GRAPH'];
const DATA = ['COMPUTE', 'IF', 'RECODE', 'AUTORECODE', 'SORT CASES', 'SELECT IF', 'FILTER', 'WEIGHT', 'SPLIT FILE', 'VARIABLE LABELS', 'VALUE LABELS', 'ADD VALUE LABELS', 'MISSING VALUES', 'VARIABLE LEVEL', 'FORMATS', 'RENAME VARIABLES', 'DELETE VARIABLES', 'COUNT', 'RANK', 'AGGREGATE', 'RMV'];
const IGNORE = ['EXECUTE', 'DATASET', 'TITLE', 'SUBTITLE', 'OUTPUT', 'SET', 'SHOW', 'NEW FILE', 'GET', 'SAVE', 'CACHE', 'PRESERVE', 'RESTORE', 'USE', 'DISPLAY'];
const ALIASES: Record<string, string> = { FREQ: 'FREQUENCIES', FREQUENCY: 'FREQUENCIES', DESC: 'DESCRIPTIVES', EXAM: 'EXAMINE', CROSS: 'CROSSTABS', CORR: 'CORRELATIONS', 'NPAR TEST': 'NPAR TESTS', 'LOGISTIC REG': 'LOGISTIC REGRESSION', 'NONPAR CORRELATIONS': 'NONPAR CORR', 'PARTIAL CORRELATIONS': 'PARTIAL CORR', 'VAR LABELS': 'VARIABLE LABELS', 'VAL LABELS': 'VALUE LABELS', 'MISSING VALUE': 'MISSING VALUES', 'RENAME VARS': 'RENAME VARIABLES', 'DELETE VARS': 'DELETE VARIABLES', TTEST: 'T-TEST', 'T TEST': 'T-TEST' };

function identify(text: string): { cmd: string; body: string } {
  const t = text.replace(/\.\s*$/, '').trim();
  const all = [...ANALYSIS, ...DATA, ...IGNORE, ...Object.keys(ALIASES)].sort((a, b) => b.length - a.length);
  for (const k of all) {
    const re = new RegExp(`^${k.replace(/[-]/g, '\\-').replace(/ /g, '\\s+')}(?=\\s|/|$|\\()`, 'i');
    const m = re.exec(t);
    if (m) return { cmd: ALIASES[k] ?? k, body: t.slice(m[0].length).trim() };
  }
  return { cmd: U(t.split(/[\s/]/)[0]), body: '' };
}

/** Parsing satu perintah terhadap dataset saat itu (urutan penting: transformasi memengaruhi perintah berikutnya). */
export function parseCommand(text: string, line: number, ds: Dataset): Command {
  const t = text.trim();
  if (/^(\*|COMMENT\b)/i.test(t)) return { kind: 'note', text: t, line };
  const { cmd, body } = identify(t);
  const c = new Ctx(ds);
  try {
    if (IGNORE.includes(cmd)) return { kind: 'note', text: t, line };
    if (ANALYSIS.includes(cmd)) {
      const spec = parseAnalysis(cmd, body, c);
      if (spec) return { kind: 'spec', spec, line, text: t };
    }
    if (DATA.includes(cmd)) {
      const apply = parseData(cmd, body, c);
      if (apply) return { kind: 'data', apply, label: cmd, line, text: t };
    }
    return { kind: 'error', message: `Perintah "${cmd}" belum didukung oleh simulator.`, line, text: t };
  } catch (e) {
    return { kind: 'error', message: (e as Error).message, line, text: t };
  }
}

export interface RunLog { line: number; text: string; status: 'ok' | 'error' | 'skip'; message: string }

/** Jalankan seluruh teks sintaks. `runSpec` dipanggil untuk setiap analisis dengan dataset saat itu. */
export function runSyntax(src: string, ds0: Dataset, runSpec: (spec: AnalysisSpec, ds: Dataset) => Dataset | void): { ds: Dataset; log: RunLog[] } {
  let ds = ds0;
  const log: RunLog[] = [];
  for (const { text, line } of splitCommands(src)) {
    const cmd = parseCommand(text, line, ds);
    if (cmd.kind === 'note') { log.push({ line, text, status: 'skip', message: 'dilewati (komentar/perintah tanpa efek di simulator)' }); continue; }
    if (cmd.kind === 'error') { log.push({ line, text, status: 'error', message: cmd.message }); continue; }
    try {
      if (cmd.kind === 'data') { ds = cmd.apply(ds); log.push({ line, text, status: 'ok', message: `${cmd.label} dijalankan` }); }
      else { const next = runSpec(cmd.spec, ds); if (next) ds = next; log.push({ line, text, status: 'ok', message: `${cmd.spec.proc} → output` }); }
    } catch (e) { log.push({ line, text, status: 'error', message: (e as Error).message }); }
  }
  return { ds, log };
}

export const _unused = { isMissing };
