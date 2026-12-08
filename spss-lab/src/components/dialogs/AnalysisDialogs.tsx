import { useStore } from '../../store';
import { Bottom, Check, DialogFrame, Mem, SideButtons, SubDialog, VarPicker, isNum, run, useDlg } from './common';
import {
  runCorrelations, runCrosstabs, runDescriptives, runExplore, runFrequencies, runHistogram, runMannWhitney, runPaired, runTTest,
} from '../../analysis/procedures';

const close = () => useStore.getState().closeDialog();
const ds = () => { const s = useStore.getState(); return s.datasets[s.active]; };
const openSub = (mem: Mem, set: (p: Mem) => void, name: string) => set({ sub: name, _snap: { ...mem, sub: null, _snap: undefined } });
const cancelSub = (mem: Mem, set: (p: Mem) => void) => set({ ...(mem._snap ?? {}), sub: null });
const contSub = (d: string, set: (p: Mem) => void) => { set({ sub: null }); useStore.getState().emit(`${d}:btn:Continue`); };
const need = (cond: boolean, msg: string) => { if (!cond) throw new Error(msg); };

// ============================================================== FREQUENCIES
const FREQ0 = { vars: [] as string[], table: true, mean: false, median: false, mode: false, sd: false, variance: false, min: false, max: false, range: false, quartiles: false, se: false, chart: 'none', sub: null as string | null };
export function FrequenciesDialog() {
  const [m, set, reset] = useDlg('freq', FREQ0);
  const go = () => run('freq', () => {
    need(m.vars.length > 0, 'Masukkan minimal satu variabel ke kotak Variable(s).');
    return runFrequencies(ds(), m.vars, { table: m.table, stats: { mean: m.mean, median: m.median, mode: m.mode, sd: m.sd, variance: m.variance, min: m.min, max: m.max, range: m.range, quartiles: m.quartiles, se: m.se }, chart: m.chart as 'none' | 'histogram' });
  }, 'frequencies');
  return (
    <DialogFrame title="Frequencies" onClose={close} width={600}>
      <div className="flex gap-3">
        <div className="flex-1"><VarPicker d="freq" mem={m} set={set} lists={[{ key: 'vars', label: 'Variable(s):', rows: 12, accept: isNum }]} /></div>
        <SideButtons d="freq" items={[{ label: 'Statistics', onClick: () => openSub(m, set, 'statistics') }, { label: 'Charts', onClick: () => openSub(m, set, 'charts') }, { label: 'Format', onClick: () => useStore.getState().notify('Format: urutan kategori mengikuti nilai kode (ascending), sama seperti default SPSS.') }]} />
      </div>
      <Check d="freq" k="table" label="Display frequency tables" mem={m} set={set} title="Tabel Frequency / Percent / Valid Percent / Cumulative Percent" />
      <Bottom d="freq" onOk={go} onReset={reset} onCancel={close} syntax={() => `FREQUENCIES VARIABLES=${m.vars.join(' ')}`} />
      {m.sub === 'statistics' && (
        <SubDialog d="freq" title="Frequencies: Statistics" width={470} onContinue={() => contSub('freq', set)} onCancel={() => cancelSub(m, set)}>
          <div className="grid grid-cols-2 gap-2">
            <fieldset className="grp"><legend>Percentile Values</legend><Check d="freq" k="quartiles" label="Quartiles" mem={m} set={set} /></fieldset>
            <fieldset className="grp"><legend>Central Tendency</legend>
              <Check d="freq" k="mean" label="Mean" mem={m} set={set} /><Check d="freq" k="median" label="Median" mem={m} set={set} /><Check d="freq" k="mode" label="Mode" mem={m} set={set} />
            </fieldset>
            <fieldset className="grp"><legend>Dispersion</legend>
              <Check d="freq" k="sd" label="Std. deviation" mem={m} set={set} /><Check d="freq" k="variance" label="Variance" mem={m} set={set} />
              <Check d="freq" k="range" label="Range" mem={m} set={set} /><Check d="freq" k="min" label="Minimum" mem={m} set={set} />
              <Check d="freq" k="max" label="Maximum" mem={m} set={set} /><Check d="freq" k="se" label="S.E. mean" mem={m} set={set} />
            </fieldset>
            <div className="text-[11px] text-[#555] p-1">Untuk variabel kategorik cukup tabel frekuensi (n dan %). Mean/SD hanya bermakna untuk variabel numerik (Scale).</div>
          </div>
        </SubDialog>
      )}
      {m.sub === 'charts' && (
        <SubDialog d="freq" title="Frequencies: Charts" onContinue={() => contSub('freq', set)} onCancel={() => cancelSub(m, set)}>
          <fieldset className="grp"><legend>Chart Type</legend>
            {[['none', 'None'], ['histogram', 'Histograms (with normal curve)']].map(([k, l]) => (
              <label key={k} className="flex gap-2 items-center py-[2px]"><input type="radio" checked={m.chart === k} onChange={() => set({ chart: k })} />{l}</label>
            ))}
          </fieldset>
        </SubDialog>
      )}
    </DialogFrame>
  );
}

// ============================================================== DESCRIPTIVES
const DESC0 = { vars: [] as string[], mean: true, sd: true, min: true, max: true, variance: false, range: false, se: false, skew: false, sub: null as string | null };
export function DescriptivesDialog() {
  const [m, set, reset] = useDlg('desc', DESC0);
  const go = () => run('desc', () => { need(m.vars.length > 0, 'Masukkan minimal satu variabel.'); return runDescriptives(ds(), m.vars, m); }, 'descriptives');
  return (
    <DialogFrame title="Descriptives" onClose={close} width={580}>
      <div className="flex gap-3">
        <div className="flex-1"><VarPicker d="desc" mem={m} set={set} lists={[{ key: 'vars', label: 'Variable(s):', rows: 12, accept: isNum }]} /></div>
        <SideButtons d="desc" items={[{ label: 'Options', onClick: () => openSub(m, set, 'options') }]} />
      </div>
      <Bottom d="desc" onOk={go} onReset={reset} onCancel={close} syntax={() => `DESCRIPTIVES VARIABLES=${m.vars.join(' ')}`} />
      {m.sub === 'options' && (
        <SubDialog d="desc" title="Descriptives: Options" onContinue={() => contSub('desc', set)} onCancel={() => cancelSub(m, set)}>
          <Check d="desc" k="mean" label="Mean" mem={m} set={set} />
          <fieldset className="grp"><legend>Dispersion</legend>
            <Check d="desc" k="sd" label="Std. deviation" mem={m} set={set} /><Check d="desc" k="variance" label="Variance" mem={m} set={set} /><Check d="desc" k="range" label="Range" mem={m} set={set} />
            <Check d="desc" k="min" label="Minimum" mem={m} set={set} /><Check d="desc" k="max" label="Maximum" mem={m} set={set} /><Check d="desc" k="se" label="S.E. mean" mem={m} set={set} />
          </fieldset>
          <fieldset className="grp"><legend>Distribution</legend><Check d="desc" k="skew" label="Skewness" mem={m} set={set} /></fieldset>
        </SubDialog>
      )}
    </DialogFrame>
  );
}

// ============================================================== EXPLORE
const EXP0 = { deps: [] as string[], factor: [] as string[], display: 'both', normality: false, histogram: false, boxplot: true, stats: true, sub: null as string | null };
export function ExploreDialog() {
  const [m, set, reset] = useDlg('exp', EXP0);
  const emit = useStore((s) => s.emit);
  const go = () => run('exp', () => {
    need(m.deps.length > 0, 'Masukkan minimal satu variabel ke Dependent List.');
    const plots = m.display !== 'stats';
    return runExplore(ds(), m.deps, m.factor[0] ?? null, { stats: m.display !== 'plots', normality: plots && m.normality, histogram: plots && m.histogram, boxplot: plots && m.boxplot });
  }, 'explore');
  return (
    <DialogFrame title="Explore" onClose={close} width={620}>
      <div className="flex gap-3">
        <div className="flex-1">
          <VarPicker d="exp" mem={m} set={set} sourceRows={13} lists={[
            { key: 'deps', label: 'Dependent List:', rows: 5, accept: isNum },
            { key: 'factor', label: 'Factor List:', rows: 3 },
          ]} />
        </div>
        <SideButtons d="exp" items={[
          { label: 'Statistics', onClick: () => useStore.getState().notify('Statistics: Descriptives (dengan Confidence Interval for Mean 95%) sudah aktif secara default.') },
          { label: 'Plots', onClick: () => openSub(m, set, 'plots'), disabled: m.display === 'stats' },
          { label: 'Options', onClick: () => useStore.getState().notify('Options: Missing Values = Exclude cases listwise (default SPSS).') },
        ]} />
      </div>
      <fieldset className="grp mt-2 w-fit"><legend>Display</legend>
        <div className="flex gap-4">
          {[['both', 'Both'], ['stats', 'Statistics'], ['plots', 'Plots']].map(([k, l]) => (
            <label key={k} data-tutor={`exp:radio:${k}`} className="flex gap-1 items-center"><input type="radio" checked={m.display === k} onChange={() => { set({ display: k }); emit(`exp:radio:${k}`); }} />{l}</label>
          ))}
        </div>
      </fieldset>
      <Bottom d="exp" onOk={go} onReset={reset} onCancel={close} syntax={() => `EXAMINE VARIABLES=${m.deps.join(' ')}${m.factor[0] ? ' BY ' + m.factor[0] : ''}`} />
      {m.sub === 'plots' && (
        <SubDialog d="exp" title="Explore: Plots" width={420} onContinue={() => contSub('exp', set)} onCancel={() => cancelSub(m, set)}>
          <div className="grid grid-cols-2 gap-2">
            <fieldset className="grp"><legend>Boxplots</legend><Check d="exp" k="boxplot" label="Factor levels together" mem={m} set={set} /></fieldset>
            <fieldset className="grp"><legend>Descriptive</legend><Check d="exp" k="histogram" label="Histogram" mem={m} set={set} /></fieldset>
          </div>
          <div className="mt-2"><Check d="exp" k="normality" label="Normality plots with tests" mem={m} set={set} title="Kolmogorov-Smirnov (Lilliefors) & Shapiro-Wilk + Normal Q-Q Plot" /></div>
          <div className="text-[11px] text-[#555] mt-2">Spread vs Level with Levene Test: None</div>
        </SubDialog>
      )}
    </DialogFrame>
  );
}

// ============================================================== CROSSTABS
const XT0 = { rows: [] as string[], cols: [] as string[], chisq: false, risk: false, observed: true, expected: false, row: false, column: false, total: false, sub: null as string | null };
export function CrosstabsDialog() {
  const [m, set, reset] = useDlg('xt', XT0);
  const go = () => run('xt', () => {
    need(m.rows.length > 0 && m.cols.length > 0, 'Isi minimal satu variabel di Row(s) DAN satu di Column(s).');
    return runCrosstabs(ds(), m.rows, m.cols, { chisq: m.chisq, risk: m.risk, cells: { observed: m.observed, expected: m.expected, row: m.row, column: m.column, total: m.total } });
  }, 'crosstabs');
  return (
    <DialogFrame title="Crosstabs" onClose={close} width={640}>
      <div className="flex gap-3">
        <div className="flex-1">
          <VarPicker d="xt" mem={m} set={set} sourceRows={13} lists={[
            { key: 'rows', label: 'Row(s):', rows: 4 },
            { key: 'cols', label: 'Column(s):', rows: 4 },
          ]} />
        </div>
        <SideButtons d="xt" items={[
          { label: 'Exact', onClick: () => useStore.getState().notify("Exact: untuk tabel 2×2 Fisher's Exact Test SUDAH otomatis muncul di tabel Chi-Square Tests bila Chi-square dicentang.") },
          { label: 'Statistics', onClick: () => openSub(m, set, 'statistics') },
          { label: 'Cells', onClick: () => openSub(m, set, 'cells') },
          { label: 'Format', onClick: () => useStore.getState().notify('Format: Row Order = Ascending (default). Urutan kode menentukan arah OR!') },
        ]} />
      </div>
      <div className="flex gap-4 mt-2 text-[#777]"><label className="flex gap-1"><input type="checkbox" disabled />Display clustered bar charts</label><label className="flex gap-1"><input type="checkbox" disabled />Suppress tables</label></div>
      <Bottom d="xt" onOk={go} onReset={reset} onCancel={close} syntax={() => `CROSSTABS /TABLES=${m.rows.join(' ')} BY ${m.cols.join(' ')}`} />
      {m.sub === 'statistics' && (
        <SubDialog d="xt" title="Crosstabs: Statistics" width={460} onContinue={() => contSub('xt', set)} onCancel={() => cancelSub(m, set)}>
          <div className="flex gap-6">
            <Check d="xt" k="chisq" label="Chi-square" mem={m} set={set} title="Pearson Chi-Square, Continuity Correction, Likelihood Ratio, Fisher's Exact Test" />
            <label className="flex gap-1 text-[#888]"><input type="checkbox" disabled />Correlations</label>
          </div>
          <div className="grid grid-cols-2 gap-2 mt-1">
            <fieldset className="grp text-[#888]"><legend>Nominal</legend>{['Contingency coefficient', 'Phi and Cramer\'s V', 'Lambda'].map((x) => <label key={x} className="flex gap-1"><input type="checkbox" disabled />{x}</label>)}</fieldset>
            <fieldset className="grp text-[#888]"><legend>Ordinal</legend>{['Gamma', "Somers' d", "Kendall's tau-b"].map((x) => <label key={x} className="flex gap-1"><input type="checkbox" disabled />{x}</label>)}</fieldset>
          </div>
          <div className="flex gap-6 mt-1"><label className="flex gap-1 text-[#888]"><input type="checkbox" disabled />Kappa</label><Check d="xt" k="risk" label="Risk" mem={m} set={set} title="Odds Ratio & Relative Risk dengan 95% Confidence Interval (tabel 2×2)" /></div>
        </SubDialog>
      )}
      {m.sub === 'cells' && (
        <SubDialog d="xt" title="Crosstabs: Cell Display" width={420} onContinue={() => contSub('xt', set)} onCancel={() => cancelSub(m, set)}>
          <div className="grid grid-cols-2 gap-2">
            <fieldset className="grp"><legend>Counts</legend><Check d="xt" k="observed" label="Observed" mem={m} set={set} /><Check d="xt" k="expected" label="Expected" mem={m} set={set} /></fieldset>
            <fieldset className="grp"><legend>Percentages</legend><Check d="xt" k="row" label="Row" mem={m} set={set} /><Check d="xt" k="column" label="Column" mem={m} set={set} /><Check d="xt" k="total" label="Total" mem={m} set={set} /></fieldset>
          </div>
          <fieldset className="grp mt-2 text-[#888]"><legend>Residuals</legend><label className="flex gap-1"><input type="checkbox" disabled />Unstandardized</label></fieldset>
        </SubDialog>
      )}
    </DialogFrame>
  );
}

// ============================================================== GROUP DEFINITION (t-test & M-W)
function DefineGroups({ d, m, set }: { d: string; m: Mem; set: (p: Mem) => void }) {
  const emit = useStore((s) => s.emit);
  const gv = ds().variables.find((v) => v.name === m.group?.[0]);
  return (
    <SubDialog d={d} title="Define Groups" width={320} onContinue={() => contSub(d, set)} onCancel={() => cancelSub(m, set)}>
      <div className="flex flex-col gap-2">
        {(['g1', 'g2'] as const).map((k, i) => (
          <label key={k} className="flex items-center gap-2">Group {i + 1}:
            <input data-tutor={`${d}:field:${k}`} className="field w-20" value={m[k] ?? ''} onChange={(e) => { set({ [k]: e.target.value }); emit(`${d}:field:${k}`, e.target.value); }} />
          </label>
        ))}
        {gv && Object.keys(gv.values).length > 0 && (
          <div className="text-[11px] text-[#555] bg-white border border-[#ddd] p-1">Kode pada {gv.name}: {Object.entries(gv.values).map(([k, l]) => `${k} = ${l}`).join(', ')}</div>
        )}
      </div>
    </SubDialog>
  );
}
const grpSuffix = (m: Mem) => () => `(${m.g1 || '?'} ${m.g2 || '?'})`;
const groupsOk = (m: Mem) => m.g1 !== '' && m.g2 !== '' && m.g1 !== undefined && m.g2 !== undefined && isFinite(Number(m.g1)) && isFinite(Number(m.g2)) && Number(m.g1) !== Number(m.g2);

// ============================================================== INDEPENDENT T
const TT0 = { test: [] as string[], group: [] as string[], g1: '', g2: '', sub: null as string | null };
export function TTestDialog() {
  const [m, set, reset] = useDlg('tt', TT0);
  const go = () => run('tt', () => {
    need(m.test.length > 0 && m.group.length > 0, 'Isi Test Variable(s) dan Grouping Variable.');
    need(groupsOk(m), 'Klik "Define Groups" dan isi kode Group 1 & Group 2.');
    return runTTest(ds(), m.test, m.group[0], Number(m.g1), Number(m.g2));
  }, 'ttest');
  return (
    <DialogFrame title="Independent-Samples T Test" onClose={close} width={600}>
      <div className="flex gap-3">
        <div className="flex-1">
          <VarPicker d="tt" mem={m} set={set} lists={[{ key: 'test', label: 'Test Variable(s):', rows: 7, accept: isNum }, { key: 'group', label: 'Grouping Variable:', max: 1, suffix: grpSuffix(m) }]} />
          <div className="flex justify-end mt-1"><button data-tutor="tt:btn:Define Groups" className="btn" disabled={!m.group.length} onClick={() => openSub(m, set, 'groups')}>Define Groups…</button></div>
        </div>
        <SideButtons d="tt" items={[{ label: 'Options', onClick: () => useStore.getState().notify('Options: Confidence Interval Percentage = 95%; Missing = Exclude cases analysis by analysis.') }, { label: 'Bootstrap', disabled: true, onClick: () => {} }]} />
      </div>
      <Bottom d="tt" onOk={go} onReset={reset} onCancel={close} okDisabled={!m.test.length || !m.group.length || !groupsOk(m)} syntax={() => `T-TEST GROUPS=${m.group[0] ?? ''}(${m.g1} ${m.g2}) /VARIABLES=${m.test.join(' ')}`} />
      {m.sub === 'groups' && <DefineGroups d="tt" m={m} set={set} />}
    </DialogFrame>
  );
}

// ============================================================== PAIRED T
const PT0 = { a: [] as string[], b: [] as string[], sub: null as string | null };
export function PairedDialog() {
  const [m, set, reset] = useDlg('pt', PT0);
  const go = () => run('pt', () => {
    need(m.a.length > 0 && m.a.length === m.b.length, 'Isi Variable1 dan Variable2 (jumlahnya sama) untuk membentuk pasangan.');
    return runPaired(ds(), m.a.map((x: string, i: number) => [x, m.b[i]] as [string, string]));
  }, 'paired');
  return (
    <DialogFrame title="Paired-Samples T Test" onClose={close} width={600}>
      <div className="text-[11.5px] bg-[#fff8dc] border border-[#f0d77b] p-2 mb-2">Uji ini untuk data <b>berpasangan</b>: dua pengukuran pada subjek yang SAMA (mis. glukosa awal vs 3 bulan). <b>Bukan</b> untuk Soal 3 (kelompok berbeda/independen).</div>
      <VarPicker d="pt" mem={m} set={set} lists={[{ key: 'a', label: 'Variable1 (mis. glucose):', rows: 3, accept: isNum }, { key: 'b', label: 'Variable2 (mis. glucose_fu):', rows: 3, accept: isNum }]} />
      <Bottom d="pt" onOk={go} onReset={reset} onCancel={close} syntax={() => `T-TEST PAIRS=${m.a.join(' ')} WITH ${m.b.join(' ')} (PAIRED)`} />
    </DialogFrame>
  );
}

// ============================================================== MANN-WHITNEY
const MW0 = { test: [] as string[], group: [] as string[], g1: '', g2: '', mannwhitney: true, sub: null as string | null };
export function MannWhitneyDialog() {
  const [m, set, reset] = useDlg('mw', MW0);
  const go = () => run('mw', () => {
    need(m.test.length > 0 && m.group.length > 0, 'Isi Test Variable List dan Grouping Variable.');
    need(groupsOk(m), 'Klik "Define Groups" dan isi kode kedua kelompok.');
    need(m.mannwhitney, 'Centang Mann-Whitney U pada Test Type.');
    return runMannWhitney(ds(), m.test, m.group[0], Number(m.g1), Number(m.g2));
  }, 'mannwhitney');
  return (
    <DialogFrame title="Two-Independent-Samples Tests" onClose={close} width={600}>
      <div className="flex gap-3">
        <div className="flex-1">
          <VarPicker d="mw" mem={m} set={set} lists={[{ key: 'test', label: 'Test Variable List:', rows: 7, accept: isNum }, { key: 'group', label: 'Grouping Variable:', max: 1, suffix: grpSuffix(m) }]} />
          <div className="flex justify-end mt-1"><button data-tutor="mw:btn:Define Groups" className="btn" disabled={!m.group.length} onClick={() => openSub(m, set, 'groups')}>Define Groups…</button></div>
        </div>
        <SideButtons d="mw" items={[{ label: 'Exact', disabled: true, onClick: () => {} }, { label: 'Options', onClick: () => useStore.getState().notify('Options: Missing = Exclude cases test-by-test.') }]} />
      </div>
      <fieldset className="grp mt-2"><legend>Test Type</legend>
        <div className="grid grid-cols-2">
          <Check d="mw" k="mannwhitney" label="Mann-Whitney U" mem={m} set={set} />
          <label className="flex gap-1 text-[#888]"><input type="checkbox" disabled />Kolmogorov-Smirnov Z</label>
          <label className="flex gap-1 text-[#888]"><input type="checkbox" disabled />Moses extreme reactions</label>
          <label className="flex gap-1 text-[#888]"><input type="checkbox" disabled />Wald-Wolfowitz runs</label>
        </div>
      </fieldset>
      <Bottom d="mw" onOk={go} onReset={reset} onCancel={close} okDisabled={!m.test.length || !m.group.length || !groupsOk(m)} syntax={() => `NPAR TESTS /M-W= ${m.test.join(' ')} BY ${m.group[0] ?? ''}(${m.g1} ${m.g2})`} />
      {m.sub === 'groups' && <DefineGroups d="mw" m={m} set={set} />}
    </DialogFrame>
  );
}

// ============================================================== CORRELATIONS
const COR0 = { vars: [] as string[], pearson: true, spearman: false, kendall: false, tails: 'two', flag: true, sub: null as string | null };
export function CorrelationsDialog() {
  const [m, set, reset] = useDlg('cor', COR0);
  const emit = useStore((s) => s.emit);
  const go = () => run('cor', () => {
    need(m.vars.length >= 2, 'Masukkan minimal DUA variabel ke kotak Variables.');
    need(m.pearson || m.spearman, 'Pilih minimal satu Correlation Coefficient (Pearson atau Spearman).');
    return runCorrelations(ds(), m.vars, { pearson: m.pearson, spearman: m.spearman, twoTailed: m.tails !== 'one', flag: m.flag });
  }, 'correlations');
  return (
    <DialogFrame title="Bivariate Correlations" onClose={close} width={580}>
      <div className="flex gap-3">
        <div className="flex-1"><VarPicker d="cor" mem={m} set={set} sourceRows={10} lists={[{ key: 'vars', label: 'Variables:', rows: 9, accept: isNum }]} /></div>
        <SideButtons d="cor" items={[{ label: 'Options', onClick: () => useStore.getState().notify('Options: Missing Values = Exclude cases pairwise (default).') }, { label: 'Bootstrap', disabled: true, onClick: () => {} }]} />
      </div>
      <fieldset className="grp mt-2"><legend>Correlation Coefficients</legend>
        <div className="flex gap-6">
          <Check d="cor" k="pearson" label="Pearson" mem={m} set={set} title="Untuk dua variabel numerik yang berdistribusi normal" />
          <label className="flex gap-1 text-[#888]"><input type="checkbox" disabled />Kendall's tau-b</label>
          <Check d="cor" k="spearman" label="Spearman" mem={m} set={set} title="Untuk data tidak normal / ordinal (berbasis ranking)" />
        </div>
      </fieldset>
      <fieldset className="grp mt-2"><legend>Test of Significance</legend>
        <div className="flex gap-6">
          <label data-tutor="cor:radio:two" className="flex gap-1"><input type="radio" checked={m.tails !== 'one'} onChange={() => { set({ tails: 'two' }); emit('cor:radio:two'); }} />Two-tailed</label>
          <label className="flex gap-1"><input type="radio" checked={m.tails === 'one'} onChange={() => set({ tails: 'one' })} />One-tailed</label>
        </div>
      </fieldset>
      <div className="mt-1"><Check d="cor" k="flag" label="Flag significant correlations" mem={m} set={set} /></div>
      <Bottom d="cor" onOk={go} onReset={reset} onCancel={close} syntax={() => `CORRELATIONS /VARIABLES=${m.vars.join(' ')}`} />
    </DialogFrame>
  );
}

// ============================================================== HISTOGRAM
const H0 = { v: [] as string[], normal: true };
export function HistogramDialog() {
  const [m, set, reset] = useDlg('hist', H0);
  const go = () => run('hist', () => { need(m.v.length === 1, 'Masukkan satu variabel.'); return runHistogram(ds(), m.v[0], m.normal); }, 'histogram');
  return (
    <DialogFrame title="Histogram" onClose={close} width={540}>
      <VarPicker d="hist" mem={m} set={set} sourceRows={10} lists={[{ key: 'v', label: 'Variable:', max: 1, accept: isNum }]} />
      <Check d="hist" k="normal" label="Display normal curve" mem={m} set={set} />
      <Bottom d="hist" onOk={go} onReset={reset} onCancel={close} syntax={() => `GRAPH /HISTOGRAM(NORMAL)=${m.v[0] ?? ''}`} />
    </DialogFrame>
  );
}
