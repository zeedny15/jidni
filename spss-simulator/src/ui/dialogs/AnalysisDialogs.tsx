import { useState } from 'react';
import { useStore } from '../../store';
import { Check, Dlg, Fieldset, Radio, VarSelector, isNum, useDraft, varText } from './Dialog';
import { AnalysisSpec } from '../../analysis/specs';
import { toSyntax } from '../../analysis/syntax';
import { Variable } from '../../data/types';
import { PostHocMethod } from '../../engine/compare';

type D = Record<string, unknown>;
const S = () => useStore.getState();
export function useRunner(_id: string) {
  return {
    ok: (spec: AnalysisSpec | null) => { if (spec) S().run(spec); },
    paste: (spec: AnalysisSpec | null) => { if (spec) S().addSyntax(spec, toSyntax(spec, S().dataset)); },
  };
}
export const err = (m: string) => { S().toast(m, 'error'); return null; };
const vById = (id: string) => S().dataset.variables.find((v) => v.id === id);
export const numOnly = (v: Variable) => isNum(v);
const parseCode = (s: string) => { const t = String(s).trim().replace(',', '.'); const n = Number(t); return t !== '' && Number.isFinite(n) ? n : String(s).trim(); };

/** Sub-dialog sederhana dengan Continue/Cancel yang mengembalikan nilai bila Cancel. */
export function useSub<T extends D>(draft: T, set: (p: Partial<T>) => void) {
  const [sub, setSub] = useState<string | null>(null);
  const [snap, setSnap] = useState<T | null>(null);
  return {
    sub,
    open: (k: string) => { setSnap(draft); setSub(k); },
    cont: () => { setSub(null); setSnap(null); },
    cancel: () => { if (snap) set(snap); setSub(null); setSnap(null); },
  };
}

// ======================= Frequencies =======================
export function FrequenciesDialog() {
  const id = 'frequencies';
  const [d, set, reset] = useDraft(id, () => ({ vars: [] as string[], showTables: true, stats: { mean: false, median: false, mode: false, sum: false, sd: false, variance: false, range: false, min: false, max: false, se: false, skew: false, kurt: false, quartiles: false }, chart: 'none', normalCurve: false }));
  const r = useRunner(id);
  const sub = useSub(d, set);
  const st = d.stats as Record<string, boolean>;
  const spec = (): AnalysisSpec | null => (!d.vars.length ? err('Masukkan minimal satu variabel ke kotak Variable(s).') : { proc: 'frequencies', vars: d.vars, showTables: d.showTables, stats: d.stats, chart: d.chart as 'none', normalCurve: d.normalCurve });
  const stat = (k: string, l: string) => <Check label={l} checked={st[k]} onChange={(v) => set({ stats: { ...d.stats, [k]: v } })} tut={`chk:${id}:${k}`} />;
  return (
    <>
      <Dlg id={id} title="Frequencies" width={600} onOk={() => r.ok(spec())} onPaste={() => r.paste(spec())} onReset={reset}>
        <div className="flex gap-3">
          <div className="flex-1"><VarSelector id={id} targets={[{ key: 'vars', label: 'Variable(s):', multi: true, rows: 10 }]} value={d} onChange={(k, v) => set({ [k]: v })} sourceRows={12} /></div>
          <div className="flex flex-col gap-2 w-[110px]">
            <button type="button" className="btn" onClick={() => sub.open('stats')} data-tut={`btn:${id}:Statistics...`}>Statistics...</button>
            <button type="button" className="btn" onClick={() => sub.open('charts')} data-tut={`btn:${id}:Charts...`}>Charts...</button>
          </div>
        </div>
        <Check label="Display frequency tables" checked={d.showTables} onChange={(v) => set({ showTables: v })} tut={`chk:${id}:showTables`} />
      </Dlg>
      {sub.sub === 'stats' && (
        <Dlg id={`${id}.stats`} title="Frequencies: Statistics" sub width={460} onOk={sub.cont} onCancel={sub.cancel} helpKey={id}>
          <div className="grid grid-cols-2 gap-2">
            <Fieldset title="Percentile Values">{stat('quartiles', 'Quartiles')}</Fieldset>
            <Fieldset title="Central Tendency">{stat('mean', 'Mean')}{stat('median', 'Median')}{stat('mode', 'Mode')}{stat('sum', 'Sum')}</Fieldset>
            <Fieldset title="Dispersion">{stat('sd', 'Std. deviation')}{stat('variance', 'Variance')}{stat('range', 'Range')}{stat('min', 'Minimum')}{stat('max', 'Maximum')}{stat('se', 'S.E. mean')}</Fieldset>
            <Fieldset title="Characterize Posterior Distribution">{stat('skew', 'Skewness')}{stat('kurt', 'Kurtosis')}</Fieldset>
          </div>
        </Dlg>
      )}
      {sub.sub === 'charts' && (
        <Dlg id={`${id}.charts`} title="Frequencies: Charts" sub width={340} onOk={sub.cont} onCancel={sub.cancel} helpKey={id}>
          <Fieldset title="Chart Type">
            {(['none', 'bar', 'pie', 'histogram'] as const).map((c) => <Radio key={c} name="fc" label={{ none: 'None', bar: 'Bar charts', pie: 'Pie charts', histogram: 'Histograms' }[c]} checked={d.chart === c} onChange={() => set({ chart: c })} tut={`rad:${id}:${c}`} />)}
            <div className="pl-6"><Check label="Show normal curve on histogram" checked={d.normalCurve} disabled={d.chart !== 'histogram'} onChange={(v) => set({ normalCurve: v })} /></div>
          </Fieldset>
        </Dlg>
      )}
    </>
  );
}

// ======================= Descriptives =======================
export function DescriptivesDialog() {
  const id = 'descriptives';
  const [d, set, reset] = useDraft(id, () => ({ vars: [] as string[], saveZ: false, stats: { mean: true, sum: false, sd: true, variance: false, range: false, min: true, max: true, se: false, skew: false, kurt: false } }));
  const r = useRunner(id);
  const sub = useSub(d, set);
  const st = d.stats as Record<string, boolean>;
  const spec = (): AnalysisSpec | null => (!d.vars.length ? err('Masukkan variabel numerik ke kotak Variable(s).') : { proc: 'descriptives', vars: d.vars, stats: d.stats, saveZ: d.saveZ });
  const stat = (k: string, l: string) => <Check label={l} checked={st[k]} onChange={(v) => set({ stats: { ...d.stats, [k]: v } })} />;
  return (
    <>
      <Dlg id={id} title="Descriptives" width={580} onOk={() => r.ok(spec())} onPaste={() => r.paste(spec())} onReset={reset}>
        <div className="flex gap-3">
          <div className="flex-1"><VarSelector id={id} targets={[{ key: 'vars', label: 'Variable(s):', multi: true, rows: 10, accept: numOnly }]} value={d} onChange={(k, v) => set({ [k]: v })} sourceRows={12} /></div>
          <div className="w-[100px]"><button type="button" className="btn w-full" onClick={() => sub.open('opt')} data-tut={`btn:${id}:Options...`}>Options...</button></div>
        </div>
        <Check label="Save standardized values as variables" checked={d.saveZ} onChange={(v) => set({ saveZ: v })} />
      </Dlg>
      {sub.sub === 'opt' && (
        <Dlg id={`${id}.opt`} title="Descriptives: Options" sub width={360} onOk={sub.cont} onCancel={sub.cancel} helpKey={id}>
          {stat('mean', 'Mean')}{stat('sum', 'Sum')}
          <Fieldset title="Dispersion">{stat('sd', 'Std. deviation')}{stat('variance', 'Variance')}{stat('range', 'Range')}{stat('min', 'Minimum')}{stat('max', 'Maximum')}{stat('se', 'S.E. mean')}</Fieldset>
          <Fieldset title="Distribution">{stat('kurt', 'Kurtosis')}{stat('skew', 'Skewness')}</Fieldset>
        </Dlg>
      )}
    </>
  );
}

// ======================= Explore =======================
export function ExploreDialog() {
  const id = 'explore';
  const [d, set, reset] = useDraft(id, () => ({ deps: [] as string[], factors: [] as string[], display: 'both', descriptives: true, ci: 95, histogram: false, normality: false, boxplot: 'together', stemleaf: false }));
  const r = useRunner(id);
  const sub = useSub(d, set);
  const spec = (): AnalysisSpec | null => (!d.deps.length ? err('Masukkan variabel numerik ke Dependent List.') : { proc: 'explore', deps: d.deps, factors: d.factors, display: d.display as 'both', descriptives: d.descriptives, ci: d.ci, outliers: false, percentiles: false, boxplot: d.boxplot as 'together', stemleaf: d.stemleaf, histogram: d.histogram, normality: d.normality });
  return (
    <>
      <Dlg id={id} title="Explore" width={620} onOk={() => r.ok(spec())} onPaste={() => r.paste(spec())} onReset={reset}>
        <div className="flex gap-3">
          <div className="flex-1"><VarSelector id={id} targets={[{ key: 'deps', label: 'Dependent List:', multi: true, rows: 6, accept: numOnly }, { key: 'factors', label: 'Factor List:', multi: true, rows: 3 }]} value={d} onChange={(k, v) => set({ [k]: v })} sourceRows={12} /></div>
          <div className="flex flex-col gap-2 w-[100px]">
            <button type="button" className="btn" onClick={() => sub.open('stats')}>Statistics...</button>
            <button type="button" className="btn" onClick={() => sub.open('plots')} data-tut={`btn:${id}:Plots...`}>Plots...</button>
          </div>
        </div>
        <Fieldset title="Display"><div className="flex gap-4">{(['both', 'stats', 'plots'] as const).map((x) => <Radio key={x} name="exd" label={{ both: 'Both', stats: 'Statistics', plots: 'Plots' }[x]} checked={d.display === x} onChange={() => set({ display: x })} />)}</div></Fieldset>
      </Dlg>
      {sub.sub === 'stats' && (
        <Dlg id={`${id}.stats`} title="Explore: Statistics" sub width={360} onOk={sub.cont} onCancel={sub.cancel} helpKey={id}>
          <Check label="Descriptives" checked={d.descriptives} onChange={(v) => set({ descriptives: v })} />
          <div className="pl-6 flex items-center gap-2">Confidence Interval for Mean: <input className="inp w-14" value={d.ci} onChange={(e) => set({ ci: Number(e.target.value) || 95 })} /> %</div>
        </Dlg>
      )}
      {sub.sub === 'plots' && (
        <Dlg id={`${id}.plots`} title="Explore: Plots" sub width={420} onOk={sub.cont} onCancel={sub.cancel} helpKey={id}>
          <div className="grid grid-cols-2 gap-2">
            <Fieldset title="Boxplots"><Radio name="bx" label="Factor levels together" checked={d.boxplot === 'together'} onChange={() => set({ boxplot: 'together' })} /><Radio name="bx" label="None" checked={d.boxplot === 'none'} onChange={() => set({ boxplot: 'none' })} /></Fieldset>
            <Fieldset title="Descriptive"><Check label="Stem-and-leaf" checked={d.stemleaf} onChange={(v) => set({ stemleaf: v })} /><Check label="Histogram" checked={d.histogram} onChange={(v) => set({ histogram: v })} tut={`chk:${id}:histogram`} /></Fieldset>
          </div>
          <div className="mt-2"><Check label="Normality plots with tests" checked={d.normality} onChange={(v) => set({ normality: v })} tut={`chk:${id}:normality`} /></div>
        </Dlg>
      )}
    </>
  );
}

// ======================= Crosstabs =======================
export function CrosstabsDialog() {
  const id = 'crosstabs';
  const [d, set, reset] = useDraft(id, () => ({ rows: [] as string[], cols: [] as string[], layers: [] as string[], gamma: false, somers: false, taub: false, tauc: false, kappa: false, eta: false, cmh: false, chisq: false, phi: false, risk: false, mcnemar: false, observed: true, expected: false, rowPct: false, colPct: false, totalPct: false, residuals: false, bar: false }));
  const r = useRunner(id);
  const sub = useSub(d, set);
  const spec = (): AnalysisSpec | null => (!d.rows.length || !d.cols.length ? err('Isi Row(s) (variabel independen) dan Column(s) (variabel outcome).') : { proc: 'crosstabs', rows: d.rows, cols: d.cols, layers: d.layers, ordinal: d.gamma || d.somers || d.taub || d.tauc, kappa: d.kappa, eta: d.eta, cmh: d.cmh, chisq: d.chisq, phi: d.phi, risk: d.risk, mcnemar: d.mcnemar, observed: d.observed, expected: d.expected, rowPct: d.rowPct, colPct: d.colPct, totalPct: d.totalPct, residuals: d.residuals, bar: d.bar });
  return (
    <>
      <Dlg id={id} title="Crosstabs" width={640} onOk={() => r.ok(spec())} onPaste={() => r.paste(spec())} onReset={reset}>
        <div className="flex gap-3">
          <div className="flex-1"><VarSelector id={id} targets={[{ key: 'rows', label: 'Row(s):', multi: true, rows: 3 }, { key: 'cols', label: 'Column(s):', multi: true, rows: 3 }, { key: 'layers', label: 'Layer 1 of 1:', multi: true, rows: 2 }]} value={d} onChange={(k, v) => set({ [k]: v })} sourceRows={12} /></div>
          <div className="flex flex-col gap-2 w-[100px]">
            <button type="button" className="btn" onClick={() => sub.open('exact')}>Exact...</button>
            <button type="button" className="btn" onClick={() => sub.open('stats')} data-tut={`btn:${id}:Statistics...`}>Statistics...</button>
            <button type="button" className="btn" onClick={() => sub.open('cells')} data-tut={`btn:${id}:Cells...`}>Cells...</button>
          </div>
        </div>
        <Check label="Display clustered bar charts" checked={d.bar} onChange={(v) => set({ bar: v })} />
      </Dlg>
      {sub.sub === 'exact' && (
        <Dlg id={`${id}.exact`} title="Crosstabs: Exact Tests" sub width={380} onOk={sub.cont} onCancel={sub.cancel} helpKey={id}>
          <p className="text-[12px]">Untuk tabel 2×2, Fisher&apos;s Exact Test selalu ditampilkan otomatis pada tabel Chi-Square Tests (Exact Sig. 2-sided &amp; 1-sided). Untuk tabel lebih besar, simulator memakai uji asimptotik; bila banyak sel dengan expected &lt; 5, gabungkan kategori.</p>
        </Dlg>
      )}
      {sub.sub === 'stats' && (
        <Dlg id={`${id}.stats`} title="Crosstabs: Statistics" sub width={480} onOk={sub.cont} onCancel={sub.cancel} helpKey={id}>
          <Check label="Chi-square" checked={d.chisq} onChange={(v) => set({ chisq: v })} tut={`chk:${id}:chisq`} />
          <div className="grid grid-cols-2 gap-2">
            <Fieldset title="Nominal"><Check label="Phi and Cramer's V" checked={d.phi} onChange={(v) => set({ phi: v })} tut={`chk:${id}:phi`} /></Fieldset>
            <Fieldset title="Ordinal"><Check label="Gamma" checked={d.gamma} onChange={(v) => set({ gamma: v })} tut={`chk:${id}:gamma`} /><Check label="Somers' d" checked={d.somers} onChange={(v) => set({ somers: v })} /><Check label="Kendall's tau-b" checked={d.taub} onChange={(v) => set({ taub: v })} /><Check label="Kendall's tau-c" checked={d.tauc} onChange={(v) => set({ tauc: v })} /></Fieldset>
            <Fieldset title="Nominal by Interval"><Check label="Eta" checked={d.eta} onChange={(v) => set({ eta: v })} /></Fieldset>
            <div><Check label="Kappa" checked={d.kappa} onChange={(v) => set({ kappa: v })} tut={`chk:${id}:kappa`} /><Check label="Risk" checked={d.risk} onChange={(v) => set({ risk: v })} tut={`chk:${id}:risk`} /><Check label="McNemar" checked={d.mcnemar} onChange={(v) => set({ mcnemar: v })} /></div>
          </div>
          <Check label="Cochran's and Mantel-Haenszel statistics (memerlukan Layer)" checked={d.cmh} onChange={(v) => set({ cmh: v })} tut={`chk:${id}:cmh`} />
        </Dlg>
      )}
      {sub.sub === 'cells' && (
        <Dlg id={`${id}.cells`} title="Crosstabs: Cell Display" sub width={420} onOk={sub.cont} onCancel={sub.cancel} helpKey={id}>
          <div className="grid grid-cols-2 gap-2">
            <Fieldset title="Counts"><Check label="Observed" checked={d.observed} onChange={(v) => set({ observed: v })} /><Check label="Expected" checked={d.expected} onChange={(v) => set({ expected: v })} tut={`chk:${id}:expected`} /></Fieldset>
            <Fieldset title="Percentages"><Check label="Row" checked={d.rowPct} onChange={(v) => set({ rowPct: v })} tut={`chk:${id}:rowPct`} /><Check label="Column" checked={d.colPct} onChange={(v) => set({ colPct: v })} /><Check label="Total" checked={d.totalPct} onChange={(v) => set({ totalPct: v })} /></Fieldset>
          </div>
          <Fieldset title="Residuals"><Check label="Adjusted standardized" checked={d.residuals} onChange={(v) => set({ residuals: v })} /></Fieldset>
        </Dlg>
      )}
    </>
  );
}

// ======================= Q-Q =======================
export function QQDialog() {
  const id = 'qq';
  const [d, set, reset] = useDraft(id, () => ({ vars: [] as string[] }));
  const r = useRunner(id);
  const spec = (): AnalysisSpec | null => (!d.vars.length ? err('Masukkan variabel numerik.') : { proc: 'qq', vars: d.vars });
  return (
    <Dlg id={id} title="Q-Q Plots" width={520} onOk={() => r.ok(spec())} onPaste={() => r.paste(spec())} onReset={reset}>
      <VarSelector id={id} targets={[{ key: 'vars', label: 'Variables:', multi: true, rows: 8, accept: numOnly }]} value={d} onChange={(k, v) => set({ [k]: v })} />
      <p className="text-[11.5px] mt-2 text-gray-600">Test Distribution: Normal (parameter diestimasi dari data). Proportion estimation formula: Blom&apos;s.</p>
    </Dlg>
  );
}

// ======================= Means & One-sample =======================
export function MeansDialog() {
  const id = 'means';
  const [d, set, reset] = useDraft(id, () => ({ deps: [] as string[], indep: [] as string[], anova: false }));
  const r = useRunner(id);
  const spec = (): AnalysisSpec | null => (!d.deps.length || !d.indep.length ? err('Isi Dependent List dan Independent List.') : { proc: 'means', deps: d.deps, indep: d.indep, anova: d.anova });
  return (
    <Dlg id={id} title="Means" width={580} onOk={() => r.ok(spec())} onPaste={() => r.paste(spec())} onReset={reset}>
      <VarSelector id={id} targets={[{ key: 'deps', label: 'Dependent List:', multi: true, rows: 5, accept: numOnly }, { key: 'indep', label: 'Independent List (Layer 1 of 1):', multi: true, rows: 3 }]} value={d} onChange={(k, v) => set({ [k]: v })} />
      <Check label="Anova table and eta (Options)" checked={d.anova} onChange={(v) => set({ anova: v })} />
    </Dlg>
  );
}

export function TTest1Dialog() {
  const id = 'ttest1';
  const [d, set, reset] = useDraft(id, () => ({ vars: [] as string[], testValue: '0', ci: 95 }));
  const r = useRunner(id);
  const spec = (): AnalysisSpec | null => {
    const tv = Number(String(d.testValue).replace(',', '.'));
    if (!d.vars.length) return err('Masukkan variabel numerik ke Test Variable(s).');
    if (!Number.isFinite(tv)) return err('Test Value harus berupa angka.');
    return { proc: 'ttest1', vars: d.vars, testValue: tv, ci: d.ci };
  };
  return (
    <Dlg id={id} title="One-Sample T Test" width={560} onOk={() => r.ok(spec())} onPaste={() => r.paste(spec())} onReset={reset}>
      <VarSelector id={id} targets={[{ key: 'vars', label: 'Test Variable(s):', multi: true, rows: 8, accept: numOnly }]} value={d} onChange={(k, v) => set({ [k]: v })} />
      <div className="mt-2 flex items-center gap-2">Test Value: <input className="inp w-24" value={d.testValue} onChange={(e) => set({ testValue: e.target.value })} data-tut={`inp:${id}:testValue`} /> <span className="ml-4">Confidence Interval:</span><input className="inp w-14" value={d.ci} onChange={(e) => set({ ci: Number(e.target.value) || 95 })} />%</div>
    </Dlg>
  );
}

// ======================= Independent T =======================
export function TTestIndDialog() {
  const id = 'ttestInd';
  const [d, set, reset] = useDraft(id, () => ({ vars: [] as string[], group: '', g1: '', g2: '', ci: 95 }));
  const r = useRunner(id);
  const sub = useSub(d, set);
  const gv = d.group ? vById(d.group) : null;
  const spec = (): AnalysisSpec | null => {
    if (!d.vars.length) return err('Masukkan variabel numerik ke Test Variable(s).');
    if (!d.group) return err('Masukkan variabel kelompok ke Grouping Variable.');
    if (d.g1 === '' || d.g2 === '') return err('Klik Define Groups… dan isi kode Group 1 dan Group 2 (mis. 1 dan 2).');
    return { proc: 'ttestInd', vars: d.vars, group: d.group, g1: parseCode(d.g1), g2: parseCode(d.g2), ci: d.ci };
  };
  return (
    <>
      <Dlg id={id} title="Independent-Samples T Test" width={600} onOk={() => r.ok(spec())} onPaste={() => r.paste(spec())} onReset={reset}>
        <div className="flex gap-3">
          <div className="flex-1">
            <VarSelector id={id} value={d} onChange={(k, v) => set({ [k]: v, ...(k === 'group' ? { g1: '', g2: '' } : {}) })} sourceRows={12}
              targets={[
                { key: 'vars', label: 'Test Variable(s):', multi: true, rows: 7, accept: numOnly },
                { key: 'group', label: 'Grouping Variable:', multi: false, display: (v) => `${v.name}(${d.g1 === '' ? '?' : d.g1} ${d.g2 === '' ? '?' : d.g2})`, extra: <button type="button" className="btn mt-1" disabled={!d.group} onClick={() => sub.open('define')} data-tut={`btn:${id}:Define Groups...`}>Define Groups...</button> },
              ]} />
          </div>
          <div className="flex flex-col gap-2 w-[100px]"><button type="button" className="btn" onClick={() => sub.open('opt')}>Options...</button></div>
        </div>
      </Dlg>
      {sub.sub === 'define' && gv && <DefineGroups id={id} v={gv} g1={d.g1} g2={d.g2} onChange={(g1, g2) => set({ g1, g2 })} onOk={sub.cont} onCancel={sub.cancel} />}
      {sub.sub === 'opt' && (
        <Dlg id={`${id}.opt`} title="Independent-Samples T Test: Options" sub width={360} onOk={sub.cont} onCancel={sub.cancel} helpKey={id}>
          <div className="flex items-center gap-2">Confidence Interval Percentage: <input className="inp w-14" value={d.ci} onChange={(e) => set({ ci: Number(e.target.value) || 95 })} />%</div>
          <Fieldset title="Missing Values"><Radio name="mv" label="Exclude cases analysis by analysis" checked onChange={() => undefined} /></Fieldset>
        </Dlg>
      )}
    </>
  );
}

function DefineGroups({ id, v, g1, g2, onChange, onOk, onCancel }: { id: string; v: Variable; g1: string; g2: string; onChange: (a: string, b: string) => void; onOk: () => void; onCancel: () => void }) {
  return (
    <Dlg id={`${id}.define`} title="Define Groups" sub width={340} onOk={() => { if (g1 === '' || g2 === '') { S().toast('Isi kode Group 1 dan Group 2.', 'error'); return; } onOk(); }} onCancel={onCancel} helpKey={id}>
      <Radio name="dg" label="Use specified values" checked onChange={() => undefined} />
      <div className="pl-6 grid grid-cols-[70px_1fr] gap-2 items-center mt-1">
        <span>Group 1:</span><input className="inp" value={g1} onChange={(e) => onChange(e.target.value, g2)} data-tut={`inp:${id}:g1`} autoFocus />
        <span>Group 2:</span><input className="inp" value={g2} onChange={(e) => onChange(g1, e.target.value)} data-tut={`inp:${id}:g2`} />
      </div>
      {v.values.length > 0 && <div className="mt-2 text-[11.5px] text-gray-700 bg-white border p-1">Value Labels {v.name}: {v.values.map((x) => `${x.value} = ${x.label}`).join('; ')}</div>}
    </Dlg>
  );
}

// ======================= Paired T & 2 related =======================
function PairSelector({ id, pairs, setPairs }: { id: string; pairs: [string, string][]; setPairs: (p: [string, string][]) => void }) {
  const ds = useStore((s) => s.dataset);
  const labels = useStore((s) => s.settings.showLabelsInLists);
  const [sel, setSel] = useState<string[]>([]);
  const [pairSel, setPairSel] = useState<number | null>(null);
  const valid = pairs.filter(([a, b]) => ds.variables.some((v) => v.id === a) && ds.variables.some((v) => v.id === b));
  const name = (vid: string) => ds.variables.find((v) => v.id === vid)?.name ?? '?';
  return (
    <div className="flex gap-2">
      <div className="listbox" style={{ width: 230, height: 284 }} data-tut={`srcbox:${id}`}>
        {ds.variables.filter(isNum).map((v) => (
          <div key={v.id} className={`li ${sel.includes(v.id) ? 'on' : ''}`} data-tut={`src:${id}:${v.name}`}
            onMouseDown={(e) => setSel((s) => (e.ctrlKey || e.metaKey || e.shiftKey ? (s.includes(v.id) ? s.filter((x) => x !== v.id) : [...s, v.id].slice(-2)) : s.length === 1 && s[0] !== v.id ? [s[0], v.id] : [v.id]))}>
            {varText(v, labels)}
          </div>
        ))}
      </div>
      <button type="button" className="arrow-btn mt-[18px]" disabled={sel.length !== 2 && pairSel === null} data-tut={`mv:${id}:pairs`}
        onClick={() => { if (pairSel !== null) { setPairs(valid.filter((_, i) => i !== pairSel)); setPairSel(null); } else if (sel.length === 2) { setPairs([...valid, [sel[0], sel[1]]]); setSel([]); } }}>{pairSel !== null ? '◀' : '▶'}</button>
      <div className="flex-1">
        <div className="text-[12px] mb-[2px]">Paired Variables:</div>
        <div className="listbox" style={{ height: 264 }} data-tut={`tgt:${id}:pairs`}>
          <div className="grid grid-cols-[40px_1fr_1fr] text-[11.5px] bg-[#eef1f4] border-b px-1"><span>Pair</span><span>Variable1</span><span>Variable2</span></div>
          {valid.map(([a, b], i) => (
            <div key={i} className={`grid grid-cols-[40px_1fr_1fr] px-1 cursor-default ${pairSel === i ? 'bg-[#3d7fc4] text-white' : ''}`} onMouseDown={() => setPairSel(pairSel === i ? null : i)}><span>{i + 1}</span><span>{name(a)}</span><span>{name(b)}</span></div>
          ))}
        </div>
        <div className="text-[11px] text-gray-600 mt-1">Klik variabel pertama lalu variabel kedua, kemudian klik ▶. Urutan: Variable1 = pengukuran pertama.</div>
      </div>
    </div>
  );
}

export function TTestPairedDialog() {
  const id = 'ttestPaired';
  const [d, set, reset] = useDraft(id, () => ({ pairs: [] as [string, string][], ci: 95 }));
  const r = useRunner(id);
  const spec = (): AnalysisSpec | null => (!d.pairs.length ? err('Pilih dua variabel (Ctrl+klik) lalu klik panah untuk membuat Pair 1.') : { proc: 'ttestPaired', pairs: d.pairs, ci: d.ci });
  return (
    <Dlg id={id} title="Paired-Samples T Test" width={640} onOk={() => r.ok(spec())} onPaste={() => r.paste(spec())} onReset={reset}>
      <PairSelector id={id} pairs={d.pairs} setPairs={(p) => set({ pairs: p })} />
    </Dlg>
  );
}

export function Np2RelDialog() {
  const id = 'np2rel';
  const [d, set, reset] = useDraft(id, () => ({ pairs: [] as [string, string][], wilcoxon: true, sign: false, mcnemar: false }));
  const r = useRunner(id);
  const spec = (): AnalysisSpec | null => (!d.pairs.length ? err('Buat minimal satu pasangan di Test Pairs.') : !d.wilcoxon && !d.sign && !d.mcnemar ? err('Pilih minimal satu Test Type.') : { proc: 'np2rel', pairs: d.pairs, wilcoxon: d.wilcoxon, sign: d.sign, mcnemar: d.mcnemar });
  return (
    <Dlg id={id} title="Two-Related-Samples Tests" width={640} onOk={() => r.ok(spec())} onPaste={() => r.paste(spec())} onReset={reset}>
      <PairSelector id={id} pairs={d.pairs} setPairs={(p) => set({ pairs: p })} />
      <Fieldset title="Test Type"><div className="flex gap-6"><Check label="Wilcoxon" checked={d.wilcoxon} onChange={(v) => set({ wilcoxon: v })} tut={`chk:${id}:wilcoxon`} /><Check label="Sign" checked={d.sign} onChange={(v) => set({ sign: v })} /><Check label="McNemar" checked={d.mcnemar} onChange={(v) => set({ mcnemar: v })} /></div></Fieldset>
    </Dlg>
  );
}

// ======================= One-Way ANOVA =======================
export function OnewayDialog() {
  const id = 'oneway';
  const [d, set, reset] = useDraft(id, () => ({ deps: [] as string[], factor: '', descriptive: false, homogeneity: false, welch: false, meansPlot: false, posthoc: [] as string[], alpha: '0.05' }));
  const r = useRunner(id);
  const sub = useSub(d, set);
  const ph = d.posthoc as string[];
  const toggle = (m: string) => set({ posthoc: ph.includes(m) ? ph.filter((x) => x !== m) : [...ph, m] });
  const spec = (): AnalysisSpec | null => {
    if (!d.deps.length) return err('Masukkan variabel numerik ke Dependent List.');
    if (!d.factor) return err('Masukkan variabel kelompok ke Factor.');
    const a = Number(String(d.alpha).replace(',', '.'));
    return { proc: 'oneway', deps: d.deps, factor: d.factor, descriptive: d.descriptive, homogeneity: d.homogeneity, welch: d.welch, posthoc: ph as PostHocMethod[], alpha: a > 0 && a < 1 ? a : 0.05, meansPlot: d.meansPlot };
  };
  return (
    <>
      <Dlg id={id} title="One-Way ANOVA" width={600} onOk={() => r.ok(spec())} onPaste={() => r.paste(spec())} onReset={reset}>
        <div className="flex gap-3">
          <div className="flex-1"><VarSelector id={id} targets={[{ key: 'deps', label: 'Dependent List:', multi: true, rows: 7, accept: numOnly }, { key: 'factor', label: 'Factor:', multi: false }]} value={d} onChange={(k, v) => set({ [k]: v })} sourceRows={12} /></div>
          <div className="flex flex-col gap-2 w-[100px]">
            <button type="button" className="btn" onClick={() => S().toast('Contrasts tidak dibahas dalam materi METLIT; gunakan Post Hoc.', 'info')}>Contrasts...</button>
            <button type="button" className="btn" onClick={() => sub.open('posthoc')} data-tut={`btn:${id}:Post Hoc...`}>Post Hoc...</button>
            <button type="button" className="btn" onClick={() => sub.open('opt')} data-tut={`btn:${id}:Options...`}>Options...</button>
          </div>
        </div>
      </Dlg>
      {sub.sub === 'posthoc' && (
        <Dlg id={`${id}.posthoc`} title="One-Way ANOVA: Post Hoc Multiple Comparisons" sub width={500} onOk={sub.cont} onCancel={sub.cancel} helpKey={id}>
          <Fieldset title="Equal Variances Assumed"><div className="grid grid-cols-2">
            <Check label="LSD" checked={ph.includes('lsd')} onChange={() => toggle('lsd')} /><Check label="Bonferroni" checked={ph.includes('bonferroni')} onChange={() => toggle('bonferroni')} />
            <Check label="Tukey" checked={ph.includes('tukey')} onChange={() => toggle('tukey')} tut={`chk:${id}:tukey`} /><Check label="Scheffe" checked={ph.includes('scheffe')} onChange={() => toggle('scheffe')} />
          </div></Fieldset>
          <Fieldset title="Equal Variances Not Assumed"><Check label="Games-Howell" checked={ph.includes('gameshowell')} onChange={() => toggle('gameshowell')} tut={`chk:${id}:gameshowell`} /></Fieldset>
          <div className="mt-2 flex items-center gap-2">Significance level: <input className="inp w-16" value={d.alpha} onChange={(e) => set({ alpha: e.target.value })} /></div>
        </Dlg>
      )}
      {sub.sub === 'opt' && (
        <Dlg id={`${id}.opt`} title="One-Way ANOVA: Options" sub width={380} onOk={sub.cont} onCancel={sub.cancel} helpKey={id}>
          <Fieldset title="Statistics">
            <Check label="Descriptive" checked={d.descriptive} onChange={(v) => set({ descriptive: v })} tut={`chk:${id}:descriptive`} />
            <Check label="Homogeneity of variance test" checked={d.homogeneity} onChange={(v) => set({ homogeneity: v })} tut={`chk:${id}:homogeneity`} />
            <Check label="Welch test" checked={d.welch} onChange={(v) => set({ welch: v })} />
          </Fieldset>
          <Check label="Means plot" checked={d.meansPlot} onChange={(v) => set({ meansPlot: v })} />
        </Dlg>
      )}
    </>
  );
}

// ======================= Correlations =======================
export function CorrDialog() {
  const id = 'corr';
  const [d, set, reset] = useDraft(id, () => ({ vars: [] as string[], pearson: true, kendall: false, spearman: false, tails: 'two', flag: true }));
  const r = useRunner(id);
  const spec = (): AnalysisSpec | null => (d.vars.length < 2 ? err('Masukkan minimal dua variabel ke kotak Variables.') : !d.pearson && !d.kendall && !d.spearman ? err('Pilih minimal satu Correlation Coefficient.') : { proc: 'corr', vars: d.vars, pearson: d.pearson, kendall: d.kendall, spearman: d.spearman, tails: d.tails as 'two', flag: d.flag });
  return (
    <Dlg id={id} title="Bivariate Correlations" width={580} onOk={() => r.ok(spec())} onPaste={() => r.paste(spec())} onReset={reset}>
      <VarSelector id={id} targets={[{ key: 'vars', label: 'Variables:', multi: true, rows: 8, accept: numOnly }]} value={d} onChange={(k, v) => set({ [k]: v })} sourceRows={9} />
      <Fieldset title="Correlation Coefficients"><div className="flex gap-6"><Check label="Pearson" checked={d.pearson} onChange={(v) => set({ pearson: v })} tut={`chk:${id}:pearson`} /><Check label="Kendall's tau-b" checked={d.kendall} onChange={(v) => set({ kendall: v })} tut={`chk:${id}:kendall`} /><Check label="Spearman" checked={d.spearman} onChange={(v) => set({ spearman: v })} tut={`chk:${id}:spearman`} /></div></Fieldset>
      <Fieldset title="Test of Significance"><div className="flex gap-6"><Radio name="tl" label="Two-tailed" checked={d.tails === 'two'} onChange={() => set({ tails: 'two' })} /><Radio name="tl" label="One-tailed" checked={d.tails === 'one'} onChange={() => set({ tails: 'one' })} /></div></Fieldset>
      <Check label="Flag significant correlations" checked={d.flag} onChange={(v) => set({ flag: v })} />
    </Dlg>
  );
}

export function PartialDialog() {
  const id = 'partial';
  const [d, set, reset] = useDraft(id, () => ({ vars: [] as string[], controls: [] as string[], tails: 'two', zeroOrder: false }));
  const r = useRunner(id);
  const sub = useSub(d, set);
  const spec = (): AnalysisSpec | null => (d.vars.length < 2 ? err('Masukkan minimal dua variabel ke Variables.') : !d.controls.length ? err('Masukkan variabel pengontrol ke Controlling for.') : { proc: 'partial', vars: d.vars, controls: d.controls, tails: d.tails as 'two', zeroOrder: d.zeroOrder });
  return (
    <>
      <Dlg id={id} title="Partial Correlations" width={600} onOk={() => r.ok(spec())} onPaste={() => r.paste(spec())} onReset={reset}>
        <div className="flex gap-3">
          <div className="flex-1"><VarSelector id={id} targets={[{ key: 'vars', label: 'Variables:', multi: true, rows: 5, accept: numOnly }, { key: 'controls', label: 'Controlling for:', multi: true, rows: 3, accept: numOnly }]} value={d} onChange={(k, v) => set({ [k]: v })} sourceRows={11} /></div>
          <div className="w-[100px]"><button type="button" className="btn w-full" onClick={() => sub.open('opt')}>Options...</button></div>
        </div>
        <Fieldset title="Test of Significance"><div className="flex gap-6"><Radio name="pt" label="Two-tailed" checked={d.tails === 'two'} onChange={() => set({ tails: 'two' })} /><Radio name="pt" label="One-tailed" checked={d.tails === 'one'} onChange={() => set({ tails: 'one' })} /></div></Fieldset>
      </Dlg>
      {sub.sub === 'opt' && <Dlg id={`${id}.opt`} title="Partial Correlations: Options" sub width={340} onOk={sub.cont} onCancel={sub.cancel} helpKey={id}><Check label="Zero-order correlations" checked={d.zeroOrder} onChange={(v) => set({ zeroOrder: v })} /></Dlg>}
    </>
  );
}

// ======================= Regression =======================
export function LinRegDialog() {
  const id = 'linreg';
  const [d, set, reset] = useDraft(id, () => ({ dep: '', indeps: [] as string[], method: 'enter', r2change: false, ci: false, ciLevel: 95, descriptives: false, collinearity: false, durbin: false, plotZ: false, plotHist: false, plotPP: false, saveResid: false, savePred: false }));
  const r = useRunner(id);
  const sub = useSub(d, set);
  const spec = (): AnalysisSpec | null => (!d.dep ? err('Masukkan variabel outcome numerik ke Dependent.') : !d.indeps.length ? err('Masukkan prediktor ke Independent(s).') : { proc: 'linreg', dep: d.dep, indeps: d.indeps, method: d.method as 'enter', r2change: d.r2change, ci: d.ci, ciLevel: d.ciLevel, descriptives: d.descriptives, collinearity: d.collinearity, durbin: d.durbin, plotZ: d.plotZ, plotHist: d.plotHist, plotPP: d.plotPP, saveResid: d.saveResid, savePred: d.savePred });
  return (
    <>
      <Dlg id={id} title="Linear Regression" width={640} onOk={() => r.ok(spec())} onPaste={() => r.paste(spec())} onReset={reset}>
        <div className="flex gap-3">
          <div className="flex-1">
            <VarSelector id={id} targets={[{ key: 'dep', label: 'Dependent:', multi: false, accept: numOnly }, { key: 'indeps', label: 'Block 1 of 1 — Independent(s):', multi: true, rows: 6, accept: numOnly }]} value={d} onChange={(k, v) => set({ [k]: v })} sourceRows={12} />
            <div className="mt-2 ml-[38px] flex items-center gap-2">Method: <select className="inp" value={d.method} onChange={(e) => set({ method: e.target.value })} data-tut={`inp:${id}:method`}><option value="enter">Enter</option><option value="stepwise">Stepwise</option><option value="backward">Backward</option><option value="forward">Forward</option></select></div>
          </div>
          <div className="flex flex-col gap-2 w-[100px]">
            <button type="button" className="btn" onClick={() => sub.open('stats')} data-tut={`btn:${id}:Statistics...`}>Statistics...</button>
            <button type="button" className="btn" onClick={() => sub.open('plots')}>Plots...</button>
            <button type="button" className="btn" onClick={() => sub.open('save')}>Save...</button>
          </div>
        </div>
      </Dlg>
      {sub.sub === 'stats' && (
        <Dlg id={`${id}.stats`} title="Linear Regression: Statistics" sub width={480} onOk={sub.cont} onCancel={sub.cancel} helpKey={id}>
          <div className="grid grid-cols-2 gap-2">
            <Fieldset title="Regression Coefficients"><Check label="Estimates" checked onChange={() => undefined} /><Check label="Confidence intervals" checked={d.ci} onChange={(v) => set({ ci: v })} tut={`chk:${id}:ci`} /><div className="pl-6 text-[12px]">Level(%): <input className="inp w-12" value={d.ciLevel} onChange={(e) => set({ ciLevel: Number(e.target.value) || 95 })} /></div></Fieldset>
            <div><Check label="Model fit" checked onChange={() => undefined} /><Check label="R squared change" checked={d.r2change} onChange={(v) => set({ r2change: v })} /><Check label="Descriptives" checked={d.descriptives} onChange={(v) => set({ descriptives: v })} /><Check label="Collinearity diagnostics" checked={d.collinearity} onChange={(v) => set({ collinearity: v })} tut={`chk:${id}:collinearity`} /></div>
          </div>
          <Fieldset title="Residuals"><Check label="Durbin-Watson" checked={d.durbin} onChange={(v) => set({ durbin: v })} /></Fieldset>
        </Dlg>
      )}
      {sub.sub === 'plots' && (
        <Dlg id={`${id}.plots`} title="Linear Regression: Plots" sub width={420} onOk={sub.cont} onCancel={sub.cancel} helpKey={id}>
          <Check label="Scatter: Y = *ZRESID, X = *ZPRED" checked={d.plotZ} onChange={(v) => set({ plotZ: v })} />
          <Fieldset title="Standardized Residual Plots"><Check label="Histogram" checked={d.plotHist} onChange={(v) => set({ plotHist: v })} /><Check label="Normal probability plot" checked={d.plotPP} onChange={(v) => set({ plotPP: v })} /></Fieldset>
        </Dlg>
      )}
      {sub.sub === 'save' && (
        <Dlg id={`${id}.save`} title="Linear Regression: Save" sub width={380} onOk={sub.cont} onCancel={sub.cancel} helpKey={id}>
          <Fieldset title="Predicted Values"><Check label="Unstandardized" checked={d.savePred} onChange={(v) => set({ savePred: v })} /></Fieldset>
          <Fieldset title="Residuals"><Check label="Unstandardized" checked={d.saveResid} onChange={(v) => set({ saveResid: v })} /></Fieldset>
        </Dlg>
      )}
    </>
  );
}

export function LogisticDialog() {
  const id = 'logistic';
  const [d, set, reset] = useDraft(id, () => ({ dep: '', covs: [] as string[], method: 'enter', cats: [] as string[], refs: {} as Record<string, string>, ciExp: false, ciLevel: 95, hosmer: false, cut: '0.5' }));
  const r = useRunner(id);
  const sub = useSub(d, set);
  const cats = (d.cats as string[]).filter((c) => d.covs.includes(c));
  const spec = (): AnalysisSpec | null => {
    if (!d.dep) return err('Masukkan outcome dikotomis (0/1) ke Dependent.');
    if (!d.covs.length) return err('Masukkan prediktor ke Covariates.');
    const cut = Number(String(d.cut).replace(',', '.'));
    return { proc: 'logistic', dep: d.dep, covs: d.covs, method: d.method as 'enter', categorical: cats.map((c) => ({ id: c, ref: ((d.refs as Record<string, string>)[c] ?? 'last') as 'first' })), ciExp: d.ciExp, ciLevel: d.ciLevel, hosmer: d.hosmer, cut: cut > 0 && cut < 1 ? cut : 0.5 };
  };
  const ds = useStore((s) => s.dataset);
  return (
    <>
      <Dlg id={id} title="Logistic Regression" width={640} onOk={() => r.ok(spec())} onPaste={() => r.paste(spec())} onReset={reset}>
        <div className="flex gap-3">
          <div className="flex-1">
            <VarSelector id={id} targets={[{ key: 'dep', label: 'Dependent:', multi: false, accept: numOnly }, { key: 'covs', label: 'Block 1 of 1 — Covariates:', multi: true, rows: 6, accept: numOnly, display: (v) => (cats.includes(v.id) ? `${v.name}(Cat)` : v.name) }]} value={d} onChange={(k, v) => set({ [k]: v })} sourceRows={12} />
            <div className="mt-2 ml-[38px] flex items-center gap-2">Method: <select className="inp" value={d.method} onChange={(e) => set({ method: e.target.value })}><option value="enter">Enter</option><option value="forwardLR">Forward: LR</option><option value="backwardLR">Backward: LR</option></select></div>
          </div>
          <div className="flex flex-col gap-2 w-[100px]">
            <button type="button" className="btn" onClick={() => sub.open('cat')} disabled={!d.covs.length} data-tut={`btn:${id}:Categorical...`}>Categorical...</button>
            <button type="button" className="btn" onClick={() => sub.open('opt')} data-tut={`btn:${id}:Options...`}>Options...</button>
          </div>
        </div>
      </Dlg>
      {sub.sub === 'cat' && (
        <Dlg id={`${id}.cat`} title="Logistic Regression: Define Categorical Variables" sub width={520} onOk={sub.cont} onCancel={sub.cancel} helpKey={id}>
          <div className="grid grid-cols-2 gap-3">
            <div><div className="text-[12px]">Covariates:</div><div className="listbox h-40">{d.covs.filter((c) => !cats.includes(c)).map((c) => <div key={c} className="li" onDoubleClick={() => set({ cats: [...cats, c] })} data-tut={`catsrc:${id}:${ds.variables.find((v) => v.id === c)?.name}`}><button type="button" className="text-[#1f5f9e] mr-1" onClick={() => set({ cats: [...cats, c] })}>▶</button>{ds.variables.find((v) => v.id === c)?.name}</div>)}</div></div>
            <div><div className="text-[12px]">Categorical Covariates:</div><div className="listbox h-40" data-tut={`tgt:${id}:cats`}>{cats.map((c) => <div key={c} className="li"><button type="button" className="text-[#1f5f9e] mr-1" onClick={() => set({ cats: cats.filter((x) => x !== c) })}>◀</button>{ds.variables.find((v) => v.id === c)?.name}(Indicator({(d.refs as Record<string, string>)[c] ?? 'last'}))</div>)}</div></div>
          </div>
          <Fieldset title="Change Contrast — Reference Category">
            {cats.map((c) => (
              <div key={c} className="flex items-center gap-3"><b className="w-24">{ds.variables.find((v) => v.id === c)?.name}</b>
                <Radio name={`ref${c}`} label="Last" checked={((d.refs as Record<string, string>)[c] ?? 'last') === 'last'} onChange={() => set({ refs: { ...(d.refs as Record<string, string>), [c]: 'last' } })} />
                <Radio name={`ref${c}`} label="First" checked={(d.refs as Record<string, string>)[c] === 'first'} onChange={() => set({ refs: { ...(d.refs as Record<string, string>), [c]: 'first' } })} tut={`rad:${id}:first`} />
              </div>
            ))}
            {!cats.length && <div className="text-[11.5px] text-gray-600">Klik ▶ pada covariate kategorik untuk memindahkannya.</div>}
          </Fieldset>
        </Dlg>
      )}
      {sub.sub === 'opt' && (
        <Dlg id={`${id}.opt`} title="Logistic Regression: Options" sub width={440} onOk={sub.cont} onCancel={sub.cancel} helpKey={id}>
          <Fieldset title="Statistics and Plots">
            <Check label="Hosmer-Lemeshow goodness-of-fit" checked={d.hosmer} onChange={(v) => set({ hosmer: v })} tut={`chk:${id}:hosmer`} />
            <div className="flex items-center gap-2"><Check label="CI for exp(B):" checked={d.ciExp} onChange={(v) => set({ ciExp: v })} tut={`chk:${id}:ciExp`} /><input className="inp w-12" value={d.ciLevel} onChange={(e) => set({ ciLevel: Number(e.target.value) || 95 })} />%</div>
          </Fieldset>
          <div className="mt-2 flex items-center gap-2">Classification cutoff: <input className="inp w-16" value={d.cut} onChange={(e) => set({ cut: e.target.value })} /></div>
        </Dlg>
      )}
    </>
  );
}

// ======================= Reliability =======================
export function ReliabilityDialog() {
  const id = 'reliability';
  const [d, set, reset] = useDraft(id, () => ({ items: [] as string[], itemDesc: false, scaleDesc: false, ifDeleted: false, interItem: false, scaleLabel: '' }));
  const r = useRunner(id);
  const sub = useSub(d, set);
  const spec = (): AnalysisSpec | null => (d.items.length < 2 ? err('Masukkan minimal dua item ke kotak Items.') : { proc: 'reliability', items: d.items, model: 'alpha', itemDesc: d.itemDesc, scaleDesc: d.scaleDesc, ifDeleted: d.ifDeleted, interItem: d.interItem, scaleLabel: d.scaleLabel });
  return (
    <>
      <Dlg id={id} title="Reliability Analysis" width={600} onOk={() => r.ok(spec())} onPaste={() => r.paste(spec())} onReset={reset}>
        <div className="flex gap-3">
          <div className="flex-1"><VarSelector id={id} targets={[{ key: 'items', label: 'Items:', multi: true, rows: 9, accept: numOnly }]} value={d} onChange={(k, v) => set({ [k]: v })} sourceRows={10} /></div>
          <div className="w-[100px]"><button type="button" className="btn w-full" onClick={() => sub.open('stats')} data-tut={`btn:${id}:Statistics...`}>Statistics...</button></div>
        </div>
        <div className="mt-2 flex items-center gap-2">Model: <select className="inp"><option>Alpha</option></select><span className="ml-4">Scale label:</span><input className="inp flex-1" value={d.scaleLabel} onChange={(e) => set({ scaleLabel: e.target.value })} /></div>
      </Dlg>
      {sub.sub === 'stats' && (
        <Dlg id={`${id}.stats`} title="Reliability Analysis: Statistics" sub width={440} onOk={sub.cont} onCancel={sub.cancel} helpKey={id}>
          <Fieldset title="Descriptives for">
            <Check label="Item" checked={d.itemDesc} onChange={(v) => set({ itemDesc: v })} tut={`chk:${id}:item`} />
            <Check label="Scale" checked={d.scaleDesc} onChange={(v) => set({ scaleDesc: v })} tut={`chk:${id}:scale`} />
            <Check label="Scale if item deleted" checked={d.ifDeleted} onChange={(v) => set({ ifDeleted: v })} tut={`chk:${id}:ifDeleted`} />
          </Fieldset>
          <Fieldset title="Inter-Item"><Check label="Correlations" checked={d.interItem} onChange={(v) => set({ interItem: v })} /></Fieldset>
        </Dlg>
      )}
    </>
  );
}

// ======================= Nonparametric =======================
export function Np2IndDialog() {
  const id = 'np2ind';
  const [d, set, reset] = useDraft(id, () => ({ vars: [] as string[], group: '', g1: '', g2: '', mw: true }));
  const r = useRunner(id);
  const sub = useSub(d, set);
  const gv = d.group ? vById(d.group) : null;
  const spec = (): AnalysisSpec | null => (!d.vars.length ? err('Masukkan variabel ke Test Variable List.') : !d.group ? err('Masukkan variabel kelompok ke Grouping Variable.') : d.g1 === '' || d.g2 === '' ? err('Klik Define Groups… dan isi kode kedua kelompok.') : !d.mw ? err('Centang Mann-Whitney U pada Test Type.') : { proc: 'np2ind', vars: d.vars, group: d.group, g1: parseCode(d.g1), g2: parseCode(d.g2), mw: true, exact: true });
  return (
    <>
      <Dlg id={id} title="Two-Independent-Samples Tests" width={600} onOk={() => r.ok(spec())} onPaste={() => r.paste(spec())} onReset={reset}>
        <VarSelector id={id} value={d} onChange={(k, v) => set({ [k]: v, ...(k === 'group' ? { g1: '', g2: '' } : {}) })} sourceRows={10}
          targets={[{ key: 'vars', label: 'Test Variable List:', multi: true, rows: 6, accept: numOnly }, { key: 'group', label: 'Grouping Variable:', multi: false, display: (v) => `${v.name}(${d.g1 === '' ? '?' : d.g1} ${d.g2 === '' ? '?' : d.g2})`, extra: <button type="button" className="btn mt-1" disabled={!d.group} onClick={() => sub.open('define')} data-tut={`btn:${id}:Define Groups...`}>Define Groups...</button> }]} />
        <Fieldset title="Test Type"><div className="flex gap-6"><Check label="Mann-Whitney U" checked={d.mw} onChange={(v) => set({ mw: v })} tut={`chk:${id}:mw`} /><Check label="Kolmogorov-Smirnov Z" checked={false} disabled onChange={() => undefined} /></div></Fieldset>
      </Dlg>
      {sub.sub === 'define' && gv && <DefineGroups id={id} v={gv} g1={d.g1} g2={d.g2} onChange={(g1, g2) => set({ g1, g2 })} onOk={sub.cont} onCancel={sub.cancel} />}
    </>
  );
}

export function NpKIndDialog() {
  const id = 'npKind';
  const [d, set, reset] = useDraft(id, () => ({ vars: [] as string[], group: '', min: '', max: '', kw: true, pairwise: false }));
  const r = useRunner(id);
  const sub = useSub(d, set);
  const spec = (): AnalysisSpec | null => {
    if (!d.vars.length) return err('Masukkan variabel ke Test Variable List.');
    if (!d.group) return err('Masukkan variabel kelompok ke Grouping Variable.');
    const mn = Number(d.min), mx = Number(d.max);
    if (d.min === '' || d.max === '' || !Number.isFinite(mn) || !Number.isFinite(mx) || mn >= mx) return err('Klik Define Range… dan isi Minimum dan Maximum kode kelompok (mis. 1 dan 3).');
    return { proc: 'npKind', vars: d.vars, group: d.group, min: mn, max: mx, kw: true, pairwise: d.pairwise };
  };
  return (
    <>
      <Dlg id={id} title="Tests for Several Independent Samples" width={600} onOk={() => r.ok(spec())} onPaste={() => r.paste(spec())} onReset={reset}>
        <VarSelector id={id} value={d} onChange={(k, v) => set({ [k]: v })} sourceRows={10}
          targets={[{ key: 'vars', label: 'Test Variable List:', multi: true, rows: 6, accept: numOnly }, { key: 'group', label: 'Grouping Variable:', multi: false, display: (v) => `${v.name}(${d.min === '' ? '?' : d.min} ${d.max === '' ? '?' : d.max})`, extra: <button type="button" className="btn mt-1" disabled={!d.group} onClick={() => sub.open('range')} data-tut={`btn:${id}:Define Range...`}>Define Range...</button> }]} />
        <Fieldset title="Test Type"><div className="flex gap-6"><Check label="Kruskal-Wallis H" checked={d.kw} onChange={(v) => set({ kw: v })} tut={`chk:${id}:kw`} /><Check label="Perbandingan berpasangan (Mann-Whitney + Bonferroni)" checked={d.pairwise} onChange={(v) => set({ pairwise: v })} /></div></Fieldset>
      </Dlg>
      {sub.sub === 'range' && (
        <Dlg id={`${id}.range`} title="Several Independent Samples: Define Range" sub width={320} onOk={sub.cont} onCancel={sub.cancel} helpKey={id}>
          <div className="grid grid-cols-[80px_1fr] gap-2 items-center"><span>Minimum:</span><input className="inp" value={d.min} onChange={(e) => set({ min: e.target.value })} data-tut={`inp:${id}:min`} autoFocus /><span>Maximum:</span><input className="inp" value={d.max} onChange={(e) => set({ max: e.target.value })} data-tut={`inp:${id}:max`} /></div>
        </Dlg>
      )}
    </>
  );
}

export function NpKRelDialog() {
  const id = 'npKrel';
  const [d, set, reset] = useDraft(id, () => ({ vars: [] as string[], friedman: true, kendallW: false, cochran: false }));
  const r = useRunner(id);
  const specs = (): AnalysisSpec[] | null => {
    if (d.vars.length < 2 || (d.friedman && d.vars.length < 3)) { err(d.friedman ? 'Friedman memerlukan minimal tiga variabel pengukuran berulang.' : 'Masukkan minimal dua variabel.'); return null; }
    const out: AnalysisSpec[] = [];
    if (d.friedman) out.push({ proc: 'npKrel', vars: d.vars, friedman: true });
    if (d.kendallW) out.push({ proc: 'npCochran', vars: d.vars, test: 'kendallW' });
    if (d.cochran) out.push({ proc: 'npCochran', vars: d.vars, test: 'cochran' });
    if (!out.length) { err('Pilih minimal satu Test Type.'); return null; }
    return out;
  };
  return (
    <Dlg id={id} title="Tests for Several Related Samples" width={560} onOk={() => specs()?.forEach((sp) => r.ok(sp))} onPaste={() => specs()?.forEach((sp) => r.paste(sp))} onReset={reset}>
      <VarSelector id={id} targets={[{ key: 'vars', label: 'Test Variables:', multi: true, rows: 8, accept: numOnly }]} value={d} onChange={(k, v) => set({ [k]: v })} />
      <Fieldset title="Test Type"><div className="flex gap-6"><Check label="Friedman" checked={d.friedman} onChange={(v) => set({ friedman: v })} tut={`chk:${id}:friedman`} /><Check label="Kendall's W" checked={d.kendallW} onChange={(v) => set({ kendallW: v })} tut={`chk:${id}:kendallW`} /><Check label="Cochran's Q" checked={d.cochran} onChange={(v) => set({ cochran: v })} tut={`chk:${id}:cochran`} /></div></Fieldset>
    </Dlg>
  );
}

export function NpChisqDialog() {
  const id = 'npChisq';
  const [d, set, reset] = useDraft(id, () => ({ vars: [] as string[], mode: 'equal', values: '' }));
  const r = useRunner(id);
  const spec = (): AnalysisSpec | null => {
    if (!d.vars.length) return err('Masukkan variabel kategorik ke Test Variable List.');
    if (d.mode === 'values') { const vals = String(d.values).split(/[;\s]+/).map((x) => Number(x.replace(',', '.'))).filter((x) => x > 0); if (!vals.length) return err('Isi expected values, dipisah spasi.'); return { proc: 'npChisq', vars: d.vars, expected: vals }; }
    return { proc: 'npChisq', vars: d.vars, expected: 'equal' };
  };
  return (
    <Dlg id={id} title="Chi-square Test" width={560} onOk={() => r.ok(spec())} onPaste={() => r.paste(spec())} onReset={reset}>
      <VarSelector id={id} targets={[{ key: 'vars', label: 'Test Variable List:', multi: true, rows: 7 }]} value={d} onChange={(k, v) => set({ [k]: v })} sourceRows={9} />
      <Fieldset title="Expected Values"><Radio name="ev" label="All categories equal" checked={d.mode === 'equal'} onChange={() => set({ mode: 'equal' })} /><div className="flex items-center gap-2"><Radio name="ev" label="Values:" checked={d.mode === 'values'} onChange={() => set({ mode: 'values' })} /><input className="inp flex-1" placeholder="mis. 1 1 2" value={d.values} onChange={(e) => set({ values: e.target.value, mode: 'values' })} /></div></Fieldset>
    </Dlg>
  );
}

export function NpKSDialog() {
  const id = 'npKS';
  const [d, set, reset] = useDraft(id, () => ({ vars: [] as string[] }));
  const r = useRunner(id);
  const spec = (): AnalysisSpec | null => (!d.vars.length ? err('Masukkan variabel numerik.') : { proc: 'npKS', vars: d.vars });
  return (
    <Dlg id={id} title="One-Sample Kolmogorov-Smirnov Test" width={540} onOk={() => r.ok(spec())} onPaste={() => r.paste(spec())} onReset={reset}>
      <VarSelector id={id} targets={[{ key: 'vars', label: 'Test Variable List:', multi: true, rows: 8, accept: numOnly }]} value={d} onChange={(k, v) => set({ [k]: v })} />
      <Fieldset title="Test Distribution"><Check label="Normal" checked onChange={() => undefined} /></Fieldset>
    </Dlg>
  );
}
