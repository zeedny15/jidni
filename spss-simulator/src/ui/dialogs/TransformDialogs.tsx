// Dialog Transform/Data tambahan: Count Values, Rank Cases, Visual Binning, Replace Missing Values,
// Transpose, Aggregate, Define Variable Properties.
import { useMemo, useState } from 'react';
import { useStore } from '../../store';
import { Check, Dlg, Fieldset, Radio, VarSelector, isNum, useDraft } from './Dialog';
import * as T2 from '../../data/transform2';
import { OldValue, updateVariable, validateVarName } from '../../data/transform';
import { Measure, isMissing, valueLabel } from '../../data/types';

const S = () => useStore.getState();
const err = (m: string) => { S().toast(m, 'error'); return false; };
const num = (s: unknown) => { const n = Number(String(s).replace(',', '.').trim()); return String(s).trim() !== '' && Number.isFinite(n) ? n : null; };
const vname = (id: string) => S().dataset.variables.find((v) => v.id === id)?.name ?? '?';
const apply = (fn: () => void, msg: string) => { try { fn(); S().closeDialog(); S().toast(msg, 'success'); } catch (e) { err((e as Error).message); } };

// ======================= Count Values within Cases =======================
export function CountDialog() {
  const id = 'countValues';
  const [d, set, reset] = useDraft(id, () => ({ target: '', label: '', vars: [] as string[], values: [] as string[], kind: 'value', v: '', lo: '', hi: '' }));
  const [sub, setSub] = useState(false);
  const parsed = (s: string): OldValue => { const [k, a, b] = s.split('|'); return k === 'value' ? { kind: 'value', value: num(a) ?? a } : k === 'range' ? { kind: 'range', low: Number(a), high: Number(b) } : k === 'lowest' ? { kind: 'lowest', high: Number(a) } : k === 'highest' ? { kind: 'highest', low: Number(a) } : k === 'sysmis' ? { kind: 'sysmis' } : { kind: 'missing' }; };
  const show = (s: string) => { const [k, a, b] = s.split('|'); return k === 'value' ? a : k === 'range' ? `${a} thru ${b}` : k === 'lowest' ? `Lowest thru ${a}` : k === 'highest' ? `${a} thru Highest` : k === 'sysmis' ? 'SYSMIS' : 'MISSING'; };
  const add = () => {
    const k = d.kind;
    if (k === 'value' && String(d.v).trim() === '') return err('Isi Value.');
    if ((k === 'range' && (num(d.lo) === null || num(d.hi) === null)) || ((k === 'lowest' || k === 'highest') && num(k === 'lowest' ? d.hi : d.lo) === null)) return err('Isi batas range.');
    set({ values: [...d.values, k === 'value' ? `value|${d.v}` : k === 'range' ? `range|${d.lo}|${d.hi}` : k === 'lowest' ? `lowest|${d.hi}` : k === 'highest' ? `highest|${d.lo}` : k] });
    return true;
  };
  const syntax = () => `COUNT ${d.target}=${d.vars.map(vname).join(' ')}(${d.values.map(show).map((x) => x.replace(/Lowest/, 'LOWEST').replace(/Highest/, 'HIGHEST').replace(/ thru /, ' THRU ')).join(' ')}).${d.label ? `\nVARIABLE LABELS ${d.target} '${d.label}'.` : ''}\nEXECUTE.`;
  const valid = () => { const e = validateVarName(String(d.target), S().dataset); if (e) return err(e); if (!d.vars.length) return err('Masukkan Numeric Variables.'); if (!d.values.length) return err('Klik Define Values… dan tambahkan nilai yang dihitung.'); return true; };
  return (
    <>
      <Dlg id={id} title="Count Occurrences of Values within Cases" width={560} onReset={reset} onOk={() => valid() && apply(() => S().commit(T2.countValues(S().dataset, String(d.target), String(d.label), d.vars, d.values.map(parsed))), `Variabel ${d.target} dibuat.`)} onPaste={() => valid() && S().appendSyntax(syntax())}>
        <div className="grid grid-cols-[110px_1fr_90px_1fr] gap-2 items-center mb-2"><span>Target Variable:</span><input className="inp" value={d.target} onChange={(e) => set({ target: e.target.value })} data-tut={`inp:${id}:target`} /><span>Target Label:</span><input className="inp" value={d.label} onChange={(e) => set({ label: e.target.value })} /></div>
        <VarSelector id={id} value={d} onChange={(k, v) => set({ [k]: v })} sourceRows={8} targets={[{ key: 'vars', label: 'Numeric Variables:', multi: true, rows: 6, accept: isNum }]} />
        <button type="button" className="btn mt-2" onClick={() => setSub(true)} data-tut={`btn:${id}:Define Values...`}>Define Values...</button> <span className="text-[11.5px] text-gray-600">{d.values.map(show).join('; ') || 'belum ada nilai'}</span>
      </Dlg>
      {sub && (
        <Dlg id={`${id}.values`} title="Count Values within Cases: Values to Count" sub width={480} onOk={() => setSub(false)} onCancel={() => setSub(false)} helpKey={id}>
          <div className="grid grid-cols-2 gap-3">
            <Fieldset title="Value">
              <Radio name="cv" label={<>Value: <input className="inp w-16" value={d.v} onChange={(e) => set({ v: e.target.value, kind: 'value' })} /></>} checked={d.kind === 'value'} onChange={() => set({ kind: 'value' })} />
              <Radio name="cv" label="System-missing" checked={d.kind === 'sysmis'} onChange={() => set({ kind: 'sysmis' })} />
              <Radio name="cv" label="System- or user-missing" checked={d.kind === 'missing'} onChange={() => set({ kind: 'missing' })} />
              <Radio name="cv" label={<>Range: <input className="inp w-12" value={d.lo} onChange={(e) => set({ lo: e.target.value, kind: 'range' })} /> through <input className="inp w-12" value={d.hi} onChange={(e) => set({ hi: e.target.value, kind: 'range' })} /></>} checked={d.kind === 'range'} onChange={() => set({ kind: 'range' })} />
              <Radio name="cv" label={<>Range, LOWEST through value: <input className="inp w-12" value={d.hi} onChange={(e) => set({ hi: e.target.value, kind: 'lowest' })} /></>} checked={d.kind === 'lowest'} onChange={() => set({ kind: 'lowest' })} />
              <Radio name="cv" label={<>Range, value through HIGHEST: <input className="inp w-12" value={d.lo} onChange={(e) => set({ lo: e.target.value, kind: 'highest' })} /></>} checked={d.kind === 'highest'} onChange={() => set({ kind: 'highest' })} />
            </Fieldset>
            <div><button type="button" className="btn mb-1" onClick={add}>Add</button> <button type="button" className="btn" onClick={() => set({ values: d.values.slice(0, -1) })} disabled={!d.values.length}>Remove</button><div className="listbox h-40 mt-1">{d.values.map((v, i) => <div key={i} className="li">{show(v)}</div>)}</div></div>
          </div>
        </Dlg>
      )}
    </>
  );
}

// ======================= Rank Cases =======================
export function RankDialog() {
  const id = 'rankCases';
  const [d, set, reset] = useDraft(id, () => ({ vars: [] as string[], by: [] as string[], order: 'asc', ties: 'mean', rank: true, percent: false, rfraction: false, ntiles: false, nt: '4', normal: false, savage: false, n: false }));
  const [sub, setSub] = useState<'types' | 'ties' | null>(null);
  const fns = (['rank', 'percent', 'rfraction', 'ntiles', 'normal', 'savage', 'n'] as const).filter((k) => d[k]);
  const syntax = () => `RANK VARIABLES=${d.vars.map(vname).join(' ')} (${d.order === 'asc' ? 'A' : 'D'})${d.by.length ? ` BY ${d.by.map(vname).join(' ')}` : ''}\n  ${fns.map((f) => (f === 'ntiles' ? `/NTILES(${d.nt})` : `/${f.toUpperCase()}`)).join(' ')}\n  /PRINT=YES\n  /TIES=${d.ties.toUpperCase()}.`;
  const valid = () => (!d.vars.length ? err('Masukkan Variable(s).') : !fns.length ? err('Pilih minimal satu Rank Type.') : true);
  return (
    <>
      <Dlg id={id} title="Rank Cases" width={580} onReset={reset} onOk={() => valid() && apply(() => { const r = T2.rankCases(S().dataset, d.vars, { order: d.order as 'asc', ties: d.ties as 'mean', fns, ntiles: Math.max(2, Math.round(num(d.nt) ?? 4)), byIds: d.by }); S().commit(r.ds); }, 'Variabel rank dibuat (awalan R/N/P…).')} onPaste={() => valid() && S().appendSyntax(syntax())}>
        <div className="flex gap-3">
          <div className="flex-1"><VarSelector id={id} value={d} onChange={(k, v) => set({ [k]: v })} sourceRows={9} targets={[{ key: 'vars', label: 'Variable(s):', multi: true, rows: 4, accept: isNum }, { key: 'by', label: 'By:', multi: true, rows: 2 }]} /></div>
          <div className="flex flex-col gap-2 w-[100px]"><button type="button" className="btn" onClick={() => setSub('types')}>Rank Types...</button><button type="button" className="btn" onClick={() => setSub('ties')}>Ties...</button></div>
        </div>
        <Fieldset title="Assign Rank 1 to"><div className="flex gap-4"><Radio name="ro" label="Smallest value" checked={d.order === 'asc'} onChange={() => set({ order: 'asc' })} /><Radio name="ro" label="Largest value" checked={d.order === 'desc'} onChange={() => set({ order: 'desc' })} /></div></Fieldset>
      </Dlg>
      {sub === 'types' && <Dlg id={`${id}.types`} title="Rank Cases: Types" sub width={420} onOk={() => setSub(null)} onCancel={() => setSub(null)} helpKey={id}><div className="grid grid-cols-2 gap-1"><Check label="Rank" checked={d.rank} onChange={(v) => set({ rank: v })} /><Check label="Savage score" checked={d.savage} onChange={(v) => set({ savage: v })} /><Check label="Fractional rank" checked={d.rfraction} onChange={(v) => set({ rfraction: v })} /><Check label="Fractional rank as %" checked={d.percent} onChange={(v) => set({ percent: v })} /><Check label="Sum of case weights" checked={d.n} onChange={(v) => set({ n: v })} /><div className="flex items-center gap-1"><Check label="Ntiles:" checked={d.ntiles} onChange={(v) => set({ ntiles: v })} /><input className="inp w-10" value={d.nt} onChange={(e) => set({ nt: e.target.value })} /></div><Check label="Proportion estimates & Normal scores (Blom)" checked={d.normal} onChange={(v) => set({ normal: v })} /></div></Dlg>}
      {sub === 'ties' && <Dlg id={`${id}.ties`} title="Rank Cases: Ties" sub width={320} onOk={() => setSub(null)} onCancel={() => setSub(null)} helpKey={id}><Fieldset title="Rank Assigned to Ties">{(['mean', 'low', 'high', 'condense'] as const).map((t) => <Radio key={t} name="tie" label={{ mean: 'Mean', low: 'Low', high: 'High', condense: 'Sequential ranks to unique values' }[t]} checked={d.ties === t} onChange={() => set({ ties: t })} />)}</Fieldset></Dlg>}
    </>
  );
}

// ======================= Visual Binning =======================
export function VisualBinDialog() {
  const id = 'visualBin';
  const ds = useStore((s) => s.dataset);
  const [d, set, reset] = useDraft(id, () => ({ src: '', name: '', cuts: '', labels: '', upper: true, method: 'percentiles', n: '3' }));
  const v = ds.variables.find((x) => x.id === d.src);
  const values = useMemo(() => (v ? ds.rows.map((r) => r[v.id]).filter((c): c is number => typeof c === 'number' && !isMissing(v, c)) : []), [ds, v]);
  const stats = values.length ? { min: Math.min(...values), max: Math.max(...values), n: values.length } : null;
  const cuts = String(d.cuts).split(/[;\s]+/).map((x) => num(x)).filter((x): x is number => x !== null).sort((a, b) => a - b);
  const make = () => { const k = Math.max(2, Math.round(num(d.n) ?? 3)); set({ cuts: T2.binCutpoints(values, d.method as 'percentiles', k).map((c) => String(Number(c.toFixed(4)))).join('; ') }); };
  const labels = String(d.labels).split(';').map((s) => s.trim());
  const syntax = () => `RECODE ${v?.name} (MISSING=COPY) ${cuts.map((c, i) => `(${i === 0 ? 'LO' : cuts[i - 1]} THRU ${c}=${i + 1})`).join(' ')} (ELSE=${cuts.length + 1}) INTO ${d.name}.\nVARIABLE LABELS ${d.name} '${v?.label || v?.name} (Binned)'.\nFORMATS ${d.name} (F5.0).\nVALUE LABELS ${d.name} ${Array.from({ length: cuts.length + 1 }, (_, i) => `${i + 1} '${labels[i] || (i === 0 ? `<= ${cuts[0]}` : i === cuts.length ? `${cuts[i - 1]}+` : `${cuts[i - 1]} - ${cuts[i]}`)}'`).join(' ')}.\nVARIABLE LEVEL ${d.name} (ORDINAL).\nEXECUTE.`;
  const valid = () => (!v ? err('Pilih variabel yang akan di-bin.') : !String(d.name).trim() ? err('Isi Binned Variable name.') : !cuts.length ? err('Isi cutpoints (pisahkan dengan ;) atau klik Make Cutpoints.') : true);
  return (
    <Dlg id={id} title="Visual Binning" width={620} onReset={reset} onOk={() => valid() && apply(() => S().commit(T2.visualBin(S().dataset, d.src, String(d.name).trim(), cuts, labels.some(Boolean) ? labels : null, d.upper)), `Variabel ${d.name} (ordinal) dibuat.`)} onPaste={() => valid() && S().appendSyntax(syntax())}>
      <VarSelector id={id} value={d} onChange={(k, val) => set({ [k]: val, ...(k === 'src' && val ? { name: `${ds.variables.find((x) => x.id === val)?.name}_bin` } : {}) })} sourceRows={6} targets={[{ key: 'src', label: 'Variable to Bin:', multi: false, accept: isNum }]} />
      {stats && <div className="text-[12px] my-1">Nonmissing: {stats.n} · Minimum: {stats.min} · Maximum: {stats.max}</div>}
      {v && <svg width="100%" height="60" viewBox="0 0 400 60" className="border bg-white my-1">{(() => { const k = 20, w = (stats!.max - stats!.min) / k || 1; const h = Array.from({ length: k }, (_, i) => values.filter((x) => x >= stats!.min + i * w && (i === k - 1 ? x <= stats!.max : x < stats!.min + (i + 1) * w)).length); const mh = Math.max(...h, 1); return <>{h.map((c, i) => <rect key={i} x={i * 20} y={60 - (c / mh) * 55} width="19" height={(c / mh) * 55} fill="#c9daf0" stroke="#1f5f9e" />)}{cuts.map((c, i) => <line key={'c' + i} x1={((c - stats!.min) / (stats!.max - stats!.min || 1)) * 400} x2={((c - stats!.min) / (stats!.max - stats!.min || 1)) * 400} y1="0" y2="60" stroke="#c0392b" strokeWidth="2" />)}</>; })()}</svg>}
      <div className="grid grid-cols-[150px_1fr] gap-2 items-center">
        <span>Binned Variable:</span><input className="inp" value={d.name} onChange={(e) => set({ name: e.target.value })} data-tut={`inp:${id}:name`} />
        <span>Cutpoints (pisah ;):</span><input className="inp" value={d.cuts} onChange={(e) => set({ cuts: e.target.value })} data-tut={`inp:${id}:cuts`} />
        <span>Labels (pisah ;, opsional):</span><input className="inp" value={d.labels} onChange={(e) => set({ labels: e.target.value })} placeholder="mis. Rendah; Sedang; Tinggi" />
      </div>
      <div className="flex gap-3 mt-2">
        <Fieldset title="Make Cutpoints"><div className="flex items-center gap-2"><select className="inp" value={d.method} onChange={(e) => set({ method: e.target.value })}><option value="percentiles">Equal percentiles</option><option value="equalWidth">Equal width intervals</option><option value="meanSd">Mean ± 1 SD</option></select>Jumlah kelompok: <input className="inp w-10" value={d.n} onChange={(e) => set({ n: e.target.value })} /><button type="button" className="btn" disabled={!v} onClick={make}>Make Cutpoints...</button></div></Fieldset>
        <Fieldset title="Upper Endpoints"><Radio name="ue" label="Included (<=)" checked={d.upper} onChange={() => set({ upper: true })} /><Radio name="ue" label="Excluded (<)" checked={!d.upper} onChange={() => set({ upper: false })} /></Fieldset>
      </div>
    </Dlg>
  );
}

// ======================= Replace Missing Values =======================
export function ReplaceMissingDialog() {
  const id = 'replaceMissing';
  const [d, set, reset] = useDraft(id, () => ({ src: '', name: '', method: 'smean', span: '2' }));
  const lab = { smean: 'Series mean', mean: 'Mean of nearby points', median: 'Median of nearby points', linear: 'Linear interpolation', trend: 'Linear trend at point' };
  const syntax = () => `RMV /${d.name}=${({ smean: 'SMEAN', mean: 'MEAN', median: 'MEDIAN', linear: 'LINT', trend: 'TREND' } as Record<string, string>)[d.method]}(${vname(d.src)}${d.method === 'mean' || d.method === 'median' ? `,${d.span}` : ''}).`;
  const valid = () => (!d.src ? err('Masukkan variabel ke New Variable(s).') : !String(d.name).trim() ? err('Isi Name.') : true);
  return (
    <Dlg id={id} title="Replace Missing Values" width={560} onReset={reset} onOk={() => valid() && apply(() => S().commit(T2.replaceMissing(S().dataset, d.src, String(d.name), d.method as 'smean', Math.max(1, Math.round(num(d.span) ?? 2)))), `Variabel ${d.name} dibuat.`)} onPaste={() => valid() && S().appendSyntax(syntax())}>
      <VarSelector id={id} value={d} onChange={(k, val) => set({ [k]: val, ...(k === 'src' && val ? { name: `${S().dataset.variables.find((x) => x.id === val)?.name}_1` } : {}) })} sourceRows={7} targets={[{ key: 'src', label: 'New Variable(s):', multi: false, accept: isNum, display: (v) => `${d.name || v.name + '_1'}=${({ smean: 'SMEAN', mean: 'MEAN', median: 'MEDIAN', linear: 'LINT', trend: 'TREND' } as Record<string, string>)[d.method]}(${v.name})` }]} />
      <Fieldset title="Name and Method"><div className="grid grid-cols-[60px_1fr] gap-2 items-center"><span>Name:</span><input className="inp" value={d.name} onChange={(e) => set({ name: e.target.value })} /><span>Method:</span><select className="inp" value={d.method} onChange={(e) => set({ method: e.target.value })}>{Object.entries(lab).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>{(d.method === 'mean' || d.method === 'median') && <><span>Span:</span><input className="inp w-12" value={d.span} onChange={(e) => set({ span: e.target.value })} /></>}</div></Fieldset>
      <p className="text-[11.5px] text-gray-600">Imputasi sederhana hanya untuk latihan; pada penelitian, laporkan jumlah data hilang dan pertimbangkan metode yang lebih tepat (mis. multiple imputation).</p>
    </Dlg>
  );
}

// ======================= Transpose =======================
export function TransposeDialog() {
  const id = 'transpose';
  const [d, set, reset] = useDraft(id, () => ({ vars: [] as string[], nameVar: '' }));
  return (
    <Dlg id={id} title="Transpose" width={540} onReset={reset} onOk={() => (!d.vars.length ? err('Masukkan Variable(s).') : apply(() => S().replaceDataset(T2.transpose(S().dataset, d.vars, d.nameVar || null)), 'Data ditranspos (dataset baru). Gunakan Edit → Undo tidak berlaku; buka ulang dataset bila perlu.'))}>
      <VarSelector id={id} value={d} onChange={(k, v) => set({ [k]: v })} sourceRows={9} targets={[{ key: 'vars', label: 'Variable(s):', multi: true, rows: 6, accept: isNum }, { key: 'nameVar', label: 'Name Variable:', multi: false }]} />
      <p className="text-[11.5px] text-gray-600 mt-1">Baris menjadi variabel dan variabel menjadi baris. Variabel string yang tidak dipilih akan hilang.</p>
    </Dlg>
  );
}

// ======================= Aggregate =======================
export function AggregateDialog() {
  const id = 'aggregate';
  const [d, set, reset] = useDraft(id, () => ({ breaks: [] as string[], src: [] as string[], fn: 'mean', mode: 'add', count: false, countName: 'N_BREAK', names: {} as Record<string, string> }));
  const fnLabel: Record<string, string> = { mean: 'MEAN', median: 'MEDIAN', sum: 'SUM', sd: 'SD', min: 'MIN', max: 'MAX', nu: 'NU', first: 'FIRST', last: 'LAST' };
  const nm = (vid: string) => (d.names as Record<string, string>)[vid] || `${vname(vid)}_${d.fn}`;
  const aggs = () => d.src.map((s) => ({ name: nm(s), fn: d.fn as T2.AggFn, src: s }));
  const syntax = () => `AGGREGATE\n  /OUTFILE=* MODE=ADDVARIABLES\n  /BREAK=${d.breaks.map(vname).join(' ')}\n${aggs().map((a) => `  /${a.name}=${fnLabel[a.fn]}(${vname(a.src)})`).join('\n')}${d.count ? `\n  /${d.countName}=N` : ''}.`;
  const valid = () => (!d.breaks.length ? err('Masukkan Break Variable(s).') : !d.src.length && !d.count ? err('Masukkan Summaries of Variable(s) atau centang Number of cases.') : true);
  return (
    <Dlg id={id} title="Aggregate Data" width={600} onReset={reset}
      onOk={() => valid() && apply(() => { const r = T2.aggregate(S().dataset, d.breaks, aggs(), d.mode as 'add', d.count ? String(d.countName) : undefined); if (d.mode === 'add') S().commit(r); else S().replaceDataset(r); }, d.mode === 'add' ? 'Variabel agregat ditambahkan ke dataset aktif.' : 'Dataset agregat dibuat (satu baris per kelompok).')}
      onPaste={() => d.mode === 'add' && valid() && S().appendSyntax(syntax())}>
      <VarSelector id={id} value={d} onChange={(k, v) => set({ [k]: v })} sourceRows={9} targets={[{ key: 'breaks', label: 'Break Variable(s):', multi: true, rows: 2 }, { key: 'src', label: 'Summaries of Variable(s):', multi: true, rows: 4, accept: isNum, display: (v) => `${nm(v.id)} = ${fnLabel[d.fn]}(${v.name})` }]} />
      <div className="flex gap-3 mt-2 flex-wrap items-center">
        <span>Function:</span><select className="inp" value={d.fn} onChange={(e) => set({ fn: e.target.value })} data-tut={`inp:${id}:fn`}>{Object.entries(fnLabel).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        <Check label="Number of cases — Name:" checked={d.count} onChange={(v) => set({ count: v })} /><input className="inp w-24" value={d.countName} onChange={(e) => set({ countName: e.target.value })} />
      </div>
      <Fieldset title="Save"><Radio name="ag" label="Add aggregated variables to active dataset" checked={d.mode === 'add'} onChange={() => set({ mode: 'add' })} /><Radio name="ag" label="Create a new dataset containing only the aggregated variables" checked={d.mode === 'new'} onChange={() => set({ mode: 'new' })} /></Fieldset>
    </Dlg>
  );
}

// ======================= Define Variable Properties =======================
export function DefineVarPropsDialog() {
  const ds = useStore((s) => s.dataset);
  const [step, setStep] = useState<'pick' | 'edit'>('pick');
  const [d, set, reset] = useDraft('defineProps', () => ({ vars: [] as string[], limit: '200' }));
  const [cur, setCur] = useState(0);
  const [edits, setEdits] = useState<Record<string, { label: string; measure: Measure; values: Record<string, string> }>>({});
  if (step === 'pick') {
    return (
      <Dlg id="defineProps" title="Define Variable Properties" width={520} okLabel="Continue" onReset={reset} onOk={() => {
        if (!d.vars.length) return void err('Masukkan Variables to Scan.');
        const init: typeof edits = {};
        for (const vid of d.vars) { const v = ds.variables.find((x) => x.id === vid)!; init[vid] = { label: v.label, measure: v.measure, values: Object.fromEntries(v.values.map((x) => [String(x.value), x.label])) }; }
        setEdits(init); setCur(0); setStep('edit');
      }}>
        <p className="text-[12px] mb-2">Pilih variabel yang akan dipindai. Simulator menampilkan nilai unik dan jumlah kasus sehingga label nilai & level pengukuran dapat diisi sekaligus.</p>
        <VarSelector id="defineProps" value={d} onChange={(k, v) => set({ [k]: v })} sourceRows={9} targets={[{ key: 'vars', label: 'Variables to Scan:', multi: true, rows: 8 }]} />
      </Dlg>
    );
  }
  const vid = d.vars[cur];
  const v = ds.variables.find((x) => x.id === vid)!;
  const e = edits[vid];
  const counts = new Map<string, { c: number | string; n: number }>();
  ds.rows.forEach((r) => { const c = r[vid]; if (c === null || c === '') return; const k = String(c); counts.set(k, { c, n: (counts.get(k)?.n ?? 0) + 1 }); });
  const list = [...counts.values()].sort((a, b) => (typeof a.c === 'number' && typeof b.c === 'number' ? a.c - b.c : String(a.c).localeCompare(String(b.c))));
  const setE = (p: Partial<typeof e>) => setEdits({ ...edits, [vid]: { ...e, ...p } });
  const suggest = (): Measure => (v.type === 'string' ? 'nominal' : list.length <= 6 ? 'nominal' : 'scale');
  return (
    <Dlg id="defineProps" title="Define Variable Properties" width={700} onCancel={() => S().closeDialog()} onOk={() => {
      let out = S().dataset;
      for (const [id2, x] of Object.entries(edits)) out = updateVariable(out, id2, { label: x.label, measure: x.measure, values: Object.entries(x.values).filter(([, l]) => l.trim()).map(([k, l]) => ({ value: num(k) ?? k, label: l.trim() })) });
      S().commit(out); S().closeDialog(); S().toast('Properti variabel diperbarui.', 'success');
    }}>
      <div className="flex gap-3">
        <div className="w-40"><div className="text-[12px]">Scanned Variable List</div><div className="listbox h-72">{d.vars.map((x, i) => <div key={x} className={`li ${i === cur ? 'on' : ''}`} onMouseDown={() => setCur(i)}>{ds.variables.find((y) => y.id === x)?.name}</div>)}</div></div>
        <div className="flex-1 min-w-0">
          <div className="grid grid-cols-[110px_1fr] gap-2 items-center text-[12px]">
            <span>Current Variable:</span><b>{v.name}</b>
            <span>Label:</span><input className="inp" value={e.label} onChange={(ev) => setE({ label: ev.target.value })} />
            <span>Measurement Level:</span><div className="flex gap-2 items-center"><select className="inp" value={e.measure} onChange={(ev) => setE({ measure: ev.target.value as Measure })}><option value="nominal">Nominal</option><option value="ordinal">Ordinal</option><option value="scale">Scale</option></select><button type="button" className="btn btn-sm" onClick={() => setE({ measure: suggest() })}>Suggest</button></div>
          </div>
          <div className="text-[12px] mt-2">Value Label grid ({list.length} nilai unik):</div>
          <div className="overflow-auto max-h-56 border"><table className="w-full text-[12px]"><thead className="bg-[#eef1f4] sticky top-0"><tr><th className="text-left px-1">Value</th><th className="px-1">Count</th><th className="text-left px-1">Label</th></tr></thead><tbody>
            {list.slice(0, 200).map((x) => <tr key={String(x.c)}><td className="px-1">{String(x.c)}</td><td className="px-1 text-right">{x.n}</td><td className="px-1"><input className="inp w-full" value={e.values[String(x.c)] ?? valueLabel(v, x.c) ?? ''} onChange={(ev) => setE({ values: { ...e.values, [String(x.c)]: ev.target.value } })} /></td></tr>)}
          </tbody></table></div>
        </div>
      </div>
    </Dlg>
  );
}

// ======================= Window → DataSet =======================
export function DatasetsDialog() {
  const cur = useStore((s) => s.dataset);
  const others = useStore((s) => s.openDatasets);
  return (
    <Dlg id="datasets" title="DataSet — dataset yang terbuka" width={520} okLabel="Close" onOk={() => S().closeDialog()}>
      <p className="text-[12px] mb-2">Seperti SPSS, beberapa dataset dapat terbuka bersamaan. Dataset aktif adalah yang dipakai analisis berikutnya.</p>
      <div className="listbox" style={{ height: 220 }}>
        <div className="li on">● {cur.name} <span className="text-gray-500">— aktif · {cur.variables.length} variabel, {cur.rows.length} kasus</span></div>
        {others.map((d) => (
          <div key={d.id} className="li flex items-center gap-2">
            <span className="flex-1 truncate">{d.name} <span className="text-gray-500">· {d.variables.length} var, {d.rows.length} kasus</span></span>
            <button type="button" className="btn btn-sm" onClick={() => { S().activateDataset(d.id); S().toast(`DataSet aktif: ${d.name}`, 'success'); }}>Activate</button>
            <button type="button" className="btn btn-sm" onClick={() => S().closeDataset(d.id)}>Close</button>
          </div>
        ))}
        {!others.length && <div className="text-[11.5px] text-gray-500 p-2">Belum ada dataset lain. Buka dataset lain (File → Open / Case Library); dataset sebelumnya tetap tersedia di sini.</div>}
      </div>
    </Dlg>
  );
}

// ======================= Utilities → Data File Comments =======================
export function FileCommentsDialog() {
  const ds = useStore((s) => s.dataset);
  const [txt, setTxt] = useState(ds.source ?? '');
  return (
    <Dlg id="fileComments" title="Data File Comments" width={520} onOk={() => { S().commit({ ...ds, source: txt }); S().closeDialog(); S().toast('Komentar dataset disimpan (ikut tersimpan sebagai dokumen di berkas .sav).', 'success'); }}>
      <div className="text-[12px] mb-1">Comments:</div>
      <textarea className="w-full border p-2 h-40 text-[12px] font-mono" value={txt} onChange={(e) => setTxt(e.target.value)} />
    </Dlg>
  );
}
