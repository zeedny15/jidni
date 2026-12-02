import { useMemo, useState } from 'react';
import { useStore } from '../../store';
import { Check, Dlg, Fieldset, Radio, VarSelector, isNum, useDraft, varText } from './Dialog';
import { Variable, MissingSpec, valueLabel } from '../../data/types';
import * as T from '../../data/transform';
import { FUNCTIONS } from '../../data/expr';
import { CASE_LIBRARY, SIM_GROUPS, loadCase, simLabel } from '../../data/datasets';
import { openCase } from '../actions';
import { importFile, pickFile } from '../../data/io';
import { MeasureIcon } from '../common/VarIcon';
import { toSyntax } from '../../analysis/syntax';
import { missingText } from '../editor/VariableGrid';

const S = () => useStore.getState();
const err = (m: string) => { S().toast(m, 'error'); return false; };
const close = () => S().closeDialog();
const useVar = () => {
  const props = useStore((s) => s.ui.dialog?.props) as { varId?: string } | undefined;
  const ds = useStore((s) => s.dataset);
  return ds.variables.find((v) => v.id === props?.varId);
};
const num = (s: string) => { const n = Number(String(s).replace(',', '.')); return String(s).trim() !== '' && Number.isFinite(n) ? n : null; };

// ======================= Variable View dialogs =======================
export function VarTypeDialog() {
  const v = useVar();
  const [type, setType] = useState(v?.type ?? 'numeric');
  const [width, setWidth] = useState(String(v?.width ?? 8));
  const [dec, setDec] = useState(String(v?.decimals ?? 2));
  if (!v) return null;
  const ok = () => {
    const w = parseInt(width, 10), d = parseInt(dec, 10);
    if (!(w >= 1 && w <= 32767)) return err(type === 'string' ? 'Characters harus 1–32767.' : 'Width harus ≥ 1.');
    if (type === 'numeric' && !(d >= 0 && d <= 16)) return err('Decimal Places 0–16.');
    S().commit(T.updateVariable(S().dataset, v.id, { type, width: w, decimals: type === 'string' ? 0 : d, ...(type === 'string' ? { columns: Math.min(Math.max(8, w), 40) } : {}) }));
    close();
  };
  return (
    <Dlg id="varType" title="Variable Type" width={430} onOk={ok} helpKey="varType">
      <div className="flex gap-4">
        <div className="flex flex-col">
          {(['numeric', 'string', 'date'] as const).map((t) => <Radio key={t} name="vt" label={{ numeric: 'Numeric', string: 'String', date: 'Date' }[t]} checked={type === t} onChange={() => setType(t)} tut={`rad:varType:${t}`} />)}
        </div>
        <div className="flex-1 grid grid-cols-[110px_1fr] gap-2 items-center">
          <span>{type === 'string' ? 'Characters:' : 'Width:'}</span><input className="inp" value={width} onChange={(e) => setWidth(e.target.value)} data-tut="inp:varType:width" />
          {type !== 'string' && <><span>Decimal Places:</span><input className="inp" value={dec} onChange={(e) => setDec(e.target.value)} /></>}
        </div>
      </div>
      <p className="text-[11.5px] text-gray-600 mt-3">{type === 'string' ? 'String dipakai untuk teks yang tidak dihitung (mis. nama). Atur Characters agar muat (mis. 100).' : type === 'date' ? 'Date: simulator menyimpan tanggal sebagai teks/angka sederhana.' : 'Numeric untuk angka, termasuk kode kategori (1 = Laki-laki, 2 = Perempuan).'}</p>
    </Dlg>
  );
}

export function ValueLabelsDialog() {
  const v = useVar();
  const [list, setList] = useState(v?.values ?? []);
  const [val, setVal] = useState('');
  const [lab, setLab] = useState('');
  const [sel, setSel] = useState<number | null>(null);
  if (!v) return null;
  const parse = () => (v.type === 'numeric' ? num(val) : val);
  const add = () => {
    const pv = parse();
    if (pv === null || pv === '') return err(v.type === 'numeric' ? 'Value harus berupa angka (mis. 1).' : 'Isi Value.');
    if (!lab.trim()) return err('Isi Label (mis. Laki-laki).');
    if (list.some((x) => String(x.value) === String(pv))) return err(`Value ${pv} sudah ada. Pilih lalu klik Change untuk mengubahnya.`);
    setList([...list, { value: pv, label: lab.trim() }].sort((a, b) => (typeof a.value === 'number' && typeof b.value === 'number' ? a.value - b.value : String(a.value).localeCompare(String(b.value)))));
    setVal(''); setLab('');
    return true;
  };
  const change = () => { if (sel === null) return; const pv = parse(); if (pv === null || !lab.trim()) return; setList(list.map((x, i) => (i === sel ? { value: pv, label: lab.trim() } : x))); setSel(null); setVal(''); setLab(''); };
  const ok = () => {
    let l = list;
    if (val.trim() && lab.trim()) { const pv = parse(); if (pv !== null && !l.some((x) => String(x.value) === String(pv))) l = [...l, { value: pv, label: lab.trim() }]; }
    S().commit(T.updateVariable(S().dataset, v.id, { values: l }));
    close();
  };
  return (
    <Dlg id="valueLabels" title="Value Labels" width={470} onOk={ok} helpKey="valueLabels">
      <Fieldset title="Value Labels">
        <div className="grid grid-cols-[50px_1fr] gap-2 items-center">
          <span>Value:</span><input className="inp" value={val} onChange={(e) => setVal(e.target.value)} data-tut="inp:valueLabels:value" autoFocus onKeyDown={(e) => e.key === 'Enter' && add()} />
          <span>Label:</span><input className="inp" value={lab} onChange={(e) => setLab(e.target.value)} data-tut="inp:valueLabels:label" onKeyDown={(e) => e.key === 'Enter' && add()} />
        </div>
        <div className="flex gap-2 mt-2">
          <div className="flex flex-col gap-1">
            <button type="button" className="btn" onClick={add} disabled={!val || !lab} data-tut="btn:valueLabels:Add">Add</button>
            <button type="button" className="btn" onClick={change} disabled={sel === null}>Change</button>
            <button type="button" className="btn" onClick={() => { if (sel !== null) { setList(list.filter((_, i) => i !== sel)); setSel(null); } }} disabled={sel === null}>Remove</button>
          </div>
          <div className="listbox flex-1 h-32" data-tut="list:valueLabels">
            {list.map((x, i) => <div key={i} className={`li ${sel === i ? 'on' : ''}`} onMouseDown={() => { setSel(i); setVal(String(x.value)); setLab(x.label); }}>{String(x.value)} = &quot;{x.label}&quot;</div>)}
          </div>
        </div>
      </Fieldset>
      <p className="text-[11.5px] text-gray-600 mt-2">Variabel: <b>{v.name}</b>. Setelah OK, aktifkan View → Value Labels untuk melihat label di Data View.</p>
    </Dlg>
  );
}

export function MissingDialog() {
  const v = useVar();
  const [m, setM] = useState<MissingSpec>(v?.missing ?? { type: 'none', values: [] });
  const [vals, setVals] = useState<string[]>(() => { const a = (v?.missing.values ?? []).map(String); return [...a, '', '', ''].slice(0, 3); });
  const [lo, setLo] = useState(String(v?.missing.low ?? ''));
  const [hi, setHi] = useState(String(v?.missing.high ?? ''));
  if (!v) return null;
  const ok = () => {
    let spec: MissingSpec = { type: 'none', values: [] };
    if (m.type === 'discrete') {
      const parsed = vals.filter((x) => x.trim()).map((x) => (v.type === 'numeric' ? num(x) : x));
      if (parsed.some((x) => x === null) || !parsed.length) return err('Isi 1–3 nilai missing (angka).');
      spec = { type: 'discrete', values: parsed as number[] };
    } else if (m.type === 'range' || m.type === 'range+1') {
      const l = num(lo), h = num(hi);
      if (l === null || h === null || l > h) return err('Isi Low dan High yang valid.');
      const extra = m.type === 'range+1' ? num(vals[0]) : null;
      spec = { type: m.type, values: extra !== null ? [extra] : [], low: l, high: h };
    }
    S().commit(T.updateVariable(S().dataset, v.id, { missing: spec }));
    close();
  };
  return (
    <Dlg id="missing" title="Missing Values" width={420} onOk={ok} helpKey="missing">
      <Radio name="mv" label="No missing values" checked={m.type === 'none'} onChange={() => setM({ ...m, type: 'none' })} />
      <Radio name="mv" label="Discrete missing values" checked={m.type === 'discrete'} onChange={() => setM({ ...m, type: 'discrete' })} />
      <div className="pl-6 flex gap-2">{vals.map((x, i) => <input key={i} className="inp w-20" value={x} disabled={m.type !== 'discrete' && !(m.type === 'range+1' && i === 0)} onChange={(e) => setVals(vals.map((y, j) => (j === i ? e.target.value : y)))} />)}</div>
      {v.type === 'numeric' && (
        <>
          <Radio name="mv" label="Range plus one optional discrete missing value" checked={m.type === 'range' || m.type === 'range+1'} onChange={() => setM({ ...m, type: 'range' })} />
          <div className="pl-6 flex gap-2 items-center">Low: <input className="inp w-20" value={lo} onChange={(e) => setLo(e.target.value)} disabled={m.type !== 'range' && m.type !== 'range+1'} /> High: <input className="inp w-20" value={hi} onChange={(e) => setHi(e.target.value)} disabled={m.type !== 'range' && m.type !== 'range+1'} /></div>
        </>
      )}
      <p className="text-[11.5px] text-gray-600 mt-2">Sel kosong otomatis dianggap missing (system-missing). Isi bagian ini hanya bila data hilang diberi kode, mis. 99. Saat ini: <b>{missingText(v)}</b>.</p>
    </Dlg>
  );
}

// ======================= Data menu =======================
export function SortCasesDialog() {
  const [d, set, reset] = useDraft('sortCases', () => ({ keys: [] as string[], dir: 'asc' }));
  const [dirs, setDirs] = useState<Record<string, 'asc' | 'desc'>>({});
  const ok = () => {
    if (!d.keys.length) return err('Masukkan variabel ke Sort by.');
    S().commit(T.sortCases(S().dataset, d.keys.map((id) => ({ id, dir: dirs[id] ?? (d.dir as 'asc') }))));
    close();
    S().toast('Kasus diurutkan.', 'success');
  };
  return (
    <Dlg id="sortCases" title="Sort Cases" width={520} onOk={ok} onReset={reset}>
      <VarSelector id="sortCases" targets={[{ key: 'keys', label: 'Sort by:', multi: true, rows: 6, display: (v) => `${v.name} (${(dirs[v.id] ?? d.dir) === 'asc' ? 'A' : 'D'})` }]} value={d} onChange={(k, v) => set({ [k]: v })} sourceRows={9} />
      <Fieldset title="Sort Order"><Radio name="so" label="Ascending" checked={d.dir === 'asc'} onChange={() => { set({ dir: 'asc' }); setDirs({}); }} /><Radio name="so" label="Descending" checked={d.dir === 'desc'} onChange={() => { set({ dir: 'desc' }); setDirs({}); }} /></Fieldset>
    </Dlg>
  );
}

export function SelectCasesDialog() {
  const ds = useStore((s) => s.dataset);
  const [d, set] = useDraft('selectCases', () => ({ mode: ds.filterVar ? 'if' : 'all', condition: '', percent: '50', n: '', from: '', first: '1', last: '', output: 'filter' }));
  const ok = () => {
    let mode: T.SelectMode;
    if (d.mode === 'all') mode = { kind: 'all' };
    else if (d.mode === 'if') { if (!String(d.condition).trim()) return err('Klik If… dan tulis kondisi, mis. jk = 2.'); mode = { kind: 'if', condition: d.condition }; }
    else if (d.mode === 'random') mode = d.n ? { kind: 'random', exactly: { n: Number(d.n), from: Number(d.from || ds.rows.length) } } : { kind: 'random', percent: Number(d.percent) };
    else mode = { kind: 'range', first: Number(d.first), last: Number(d.last || ds.rows.length) };
    try {
      const r = T.selectCases(ds, mode, d.output as 'filter');
      S().commit(r.ds);
      close();
      S().toast(mode.kind === 'all' ? 'Semua kasus kembali dianalisis (filter dimatikan).' : `${r.selected} dari ${ds.rows.length} kasus terpilih${d.output === 'delete' ? '; kasus lain dihapus' : ' (filter_$ aktif — baris tidak terpilih dicoret)'}.`, 'success');
    } catch (e) { err((e as Error).message); }
  };
  return (
    <Dlg id="selectCases" title="Select Cases" width={520} onOk={ok} onReset={() => set({ mode: 'all', condition: '' })}>
      <Fieldset title="Select">
        <Radio name="sc" label="All cases" checked={d.mode === 'all'} onChange={() => set({ mode: 'all' })} />
        <Radio name="sc" label="If condition is satisfied" checked={d.mode === 'if'} onChange={() => set({ mode: 'if' })} tut="rad:selectCases:if" />
        <div className="pl-6"><ExprBox value={d.condition} onChange={(x) => set({ condition: x, mode: 'if' })} placeholder="mis. jk = 2  atau  usia >= 20 & imt < 30" tut="inp:selectCases:if" /></div>
        <Radio name="sc" label="Random sample of cases" checked={d.mode === 'random'} onChange={() => set({ mode: 'random' })} />
        <div className="pl-6 flex flex-wrap gap-2 items-center text-[12px]">Approximately <input className="inp w-12" value={d.percent} onChange={(e) => set({ percent: e.target.value, n: '' })} />% of all cases, atau Exactly <input className="inp w-12" value={d.n} onChange={(e) => set({ n: e.target.value })} /> cases from first <input className="inp w-12" value={d.from} onChange={(e) => set({ from: e.target.value })} /></div>
        <Radio name="sc" label="Based on case range" checked={d.mode === 'range'} onChange={() => set({ mode: 'range' })} />
        <div className="pl-6 flex gap-2 items-center text-[12px]">First Case <input className="inp w-14" value={d.first} onChange={(e) => set({ first: e.target.value })} /> Last Case <input className="inp w-14" value={d.last} onChange={(e) => set({ last: e.target.value })} /></div>
      </Fieldset>
      <Fieldset title="Output"><Radio name="so" label="Filter out unselected cases" checked={d.output === 'filter'} onChange={() => set({ output: 'filter' })} /><Radio name="so" label="Delete unselected cases" checked={d.output === 'delete'} onChange={() => set({ output: 'delete' })} /></Fieldset>
      <p className="text-[11.5px] mt-2">Current Status: {ds.filterVar ? 'Filter by filter_$' : 'Do not filter cases'}</p>
    </Dlg>
  );
}

export function SplitFileDialog() {
  const ds = useStore((s) => s.dataset);
  const [d, set] = useDraft('splitFile', () => ({ mode: ds.splitMode ?? 'none', vars: ds.splitVars }));
  const ok = () => {
    if (d.mode !== 'none' && !d.vars.length) return err('Masukkan variabel ke Groups Based on.');
    const sorted = d.mode === 'none' ? ds : T.sortCases(ds, d.vars.map((id) => ({ id, dir: 'asc' as const })));
    S().commit({ ...sorted, splitVars: d.mode === 'none' ? [] : d.vars, splitMode: d.mode === 'none' ? null : (d.mode as 'compare') });
    close();
    S().toast(d.mode === 'none' ? 'Split File dimatikan.' : 'Split File aktif. Output berikutnya dipisah per kelompok.', 'success');
  };
  return (
    <Dlg id="splitFile" title="Split File" width={560} onOk={ok}>
      <div className="flex gap-4">
        <div className="w-[190px] flex flex-col">
          <Radio name="sf" label="Analyze all cases, do not create groups" checked={d.mode === 'none'} onChange={() => set({ mode: 'none' })} />
          <Radio name="sf" label="Compare groups" checked={d.mode === 'compare'} onChange={() => set({ mode: 'compare' })} />
          <Radio name="sf" label="Organize output by groups" checked={d.mode === 'organize'} onChange={() => set({ mode: 'organize' })} />
        </div>
        <div className="flex-1"><VarSelector id="splitFile" targets={[{ key: 'vars', label: 'Groups Based on:', multi: true, rows: 4 }]} value={d} onChange={(k, v) => set({ [k]: v, mode: d.mode === 'none' ? 'organize' : d.mode })} sourceRows={8} sourceWidth={170} /></div>
      </div>
      <p className="text-[11.5px] mt-2">Current Status: {ds.splitVars.length ? `Split by ${ds.splitVars.map((id) => ds.variables.find((v) => v.id === id)?.name).join(', ')}` : 'Analysis by groups is off.'}</p>
    </Dlg>
  );
}

export function WeightCasesDialog() {
  const ds = useStore((s) => s.dataset);
  const [d, set] = useDraft('weightCases', () => ({ on: !!ds.weightVar, w: ds.weightVar ?? '' }));
  const ok = () => {
    if (d.on && !d.w) return err('Masukkan variabel frekuensi ke Frequency Variable.');
    S().commit({ ...ds, weightVar: d.on ? (d.w as string) : null });
    S().log('weight.set', d.on ? ds.variables.find((v) => v.id === d.w)?.name : null);
    close();
    S().toast(d.on ? `Weight On: kasus dibobot dengan ${ds.variables.find((v) => v.id === d.w)?.name}.` : 'Weight Cases dimatikan.', 'success');
  };
  return (
    <Dlg id="weightCases" title="Weight Cases" width={520} onOk={ok}>
      <div className="flex gap-4">
        <div className="w-[170px] flex flex-col"><Radio name="wc" label="Do not weight cases" checked={!d.on} onChange={() => set({ on: false })} tut="rad:weightCases:off" /><Radio name="wc" label="Weight cases by" checked={d.on} onChange={() => set({ on: true })} tut="rad:weightCases:on" /></div>
        <div className="flex-1"><VarSelector id="weightCases" targets={[{ key: 'w', label: 'Frequency Variable:', multi: false, accept: isNum }]} value={d} onChange={(k, v) => set({ [k]: v, on: !!v || d.on })} sourceRows={7} sourceWidth={170} /></div>
      </div>
      <p className="text-[11.5px] mt-2">Current Status: {ds.weightVar ? `Weight cases by ${ds.variables.find((v) => v.id === ds.weightVar)?.name}` : 'Do not weight cases'}</p>
    </Dlg>
  );
}

export function DuplicatesDialog() {
  const [d, set, reset] = useDraft('duplicates', () => ({ keys: [] as string[] }));
  const ok = () => {
    if (!d.keys.length) return err('Masukkan variabel kunci (mis. id) ke Define matching cases by.');
    const r = T.identifyDuplicates(S().dataset, d.keys);
    S().commit(r.ds);
    close();
    S().toast(r.duplicates ? `${r.duplicates} kasus duplikat ditemukan (PrimaryLast = 0).` : 'Tidak ada kasus duplikat.', r.duplicates ? 'info' : 'success');
  };
  return (
    <Dlg id="duplicates" title="Identify Duplicate Cases" width={520} onOk={ok} onReset={reset}>
      <VarSelector id="duplicates" targets={[{ key: 'keys', label: 'Define matching cases by:', multi: true, rows: 6 }]} value={d} onChange={(k, v) => set({ [k]: v })} sourceRows={8} />
      <p className="text-[11.5px] mt-2">Variabel indikator <b>PrimaryLast</b> (1 = primary, 0 = duplicate) akan ditambahkan.</p>
    </Dlg>
  );
}

export function MergeDialog() {
  const props = useStore((s) => s.ui.dialog?.props) as { mode: 'cases' | 'vars' };
  const [src, setSrc] = useState<string>('');
  const [key, setKey] = useState('');
  const [fileDs, setFileDs] = useState<ReturnType<typeof loadCase> | null>(null);
  const ok = async () => {
    const other = fileDs ?? (src ? loadCase(src) : null);
    if (!other) return err('Pilih dataset sumber (Case Library atau file).');
    try {
      const ds = S().dataset;
      S().commit(props.mode === 'cases' ? T.mergeAddCases(ds, other) : T.mergeAddVariables(ds, other, key || undefined));
      close();
      S().toast(props.mode === 'cases' ? `${other.rows.length} kasus ditambahkan.` : 'Variabel ditambahkan.', 'success');
    } catch (e) { err((e as Error).message); }
    return true;
  };
  return (
    <Dlg id="merge" title={props.mode === 'cases' ? 'Add Cases to Dataset' : 'Add Variables to Dataset'} width={520} onOk={() => void ok()}>
      <Fieldset title="Select a dataset">
        <Radio name="ms" label="Tutorial SPSS (dataset simulasi)" checked={!fileDs} onChange={() => setFileDs(null)} />
        <select className="inp w-full ml-6 mb-2" style={{ width: 'calc(100% - 24px)' }} value={src} onChange={(e) => { setSrc(e.target.value); setFileDs(null); }}>
          <option value="">— pilih —</option>
          {SIM_GROUPS.map((g) => <optgroup key={g.key} label={`Simulasi ${g.no} — ${g.title}`}>{g.ids.map((id) => CASE_LIBRARY.find((c) => c.id === id)!).filter(Boolean).map((c) => <option key={c.id} value={c.id}>{c.code}: {c.title}</option>)}</optgroup>)}
        </select>
        <Radio name="ms" label={`An external data file ${fileDs ? `(${fileDs.name})` : ''}`} checked={!!fileDs} onChange={async () => { const f = await pickFile('.csv,.xlsx,.xls,.json'); if (f) try { setFileDs(await importFile(f)); } catch (e) { err((e as Error).message); } }} />
      </Fieldset>
      {props.mode === 'vars' && <div className="mt-2 flex items-center gap-2">Key variable (opsional): <input className="inp flex-1" value={key} onChange={(e) => setKey(e.target.value)} placeholder="mis. id — kosongkan untuk mencocokkan urutan kasus" /></div>}
      <p className="text-[11.5px] mt-2">{props.mode === 'cases' ? 'Variabel dicocokkan berdasarkan nama; variabel yang tidak ada di salah satu dataset berisi missing.' : 'Variabel baru dari dataset sumber ditambahkan ke kanan.'}</p>
    </Dlg>
  );
}

// ======================= Transform =======================
function ExprBox({ value, onChange, placeholder, tut, rows = 2 }: { value: string; onChange: (v: string) => void; placeholder?: string; tut?: string; rows?: number }) {
  return <textarea className="inp w-full font-mono text-[12px]" style={{ height: rows * 22 + 6, paddingTop: 3 }} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} data-tut={tut} spellCheck={false} />;
}

function Calculator({ insert }: { insert: (s: string) => void }) {
  const keys = ['+', '<', '>', '7', '8', '9', '-', '<=', '>=', '4', '5', '6', '*', '=', '~=', '1', '2', '3', '/', '&', '|', '0', '.', '**', '~', '(', ')'];
  return <div className="grid grid-cols-5 gap-[3px] w-[175px]">{keys.map((k) => <button key={k} type="button" className="btn btn-sm min-w-0 px-0" onClick={() => insert(` ${k} `.replace(/^ (\d|\.) $/, '$1'))}>{k}</button>)}</div>;
}

export function ComputeDialog() {
  const ds = useStore((s) => s.dataset);
  const labels = useStore((s) => s.settings.showLabelsInLists);
  const [d, set, reset] = useDraft('compute', () => ({ target: '', expr: '', cond: '', label: '', useIf: false }));
  const [sub, setSub] = useState<null | 'if' | 'label'>(null);
  const ins = (key: 'expr' | 'cond') => (s: string) => set({ [key]: (d[key] as string) + s });
  const ok = () => {
    if (!String(d.target).trim()) return err('Isi Target Variable (nama variabel baru, tanpa spasi).');
    if (!String(d.expr).trim()) return err('Isi Numeric Expression, mis. hb_sesudah - hb_sebelum.');
    try {
      const exists = T.varByName(ds, d.target);
      if (exists && !confirm(`Variabel ${d.target} sudah ada. Ganti nilainya?`)) return false;
      const r = T.computeVariable(ds, { target: d.target.trim(), expression: d.expr, ifCondition: d.useIf ? d.cond : undefined, label: d.label || undefined });
      S().commit(r.ds);
      S().log('transform.compute', { target: d.target, expr: d.expr });
      close();
      S().toast(`${r.created ? 'Variabel baru' : 'Variabel'} ${d.target} dihitung untuk ${r.changed} kasus (kolom paling kanan Data View).`, 'success');
    } catch (e) { err(`Rumus tidak valid: ${(e as Error).message}`); }
    return true;
  };
  return (
    <>
      <Dlg id="compute" title="Compute Variable" width={720} onOk={() => void ok()} onReset={reset}>
        <div className="grid grid-cols-[220px_1fr] gap-3">
          <div>
            <div className="text-[12px]">Target Variable:</div>
            <input className="inp w-full" value={d.target} onChange={(e) => set({ target: e.target.value })} data-tut="inp:compute:target" placeholder="mis. TOTAL" />
            <button type="button" className="btn mt-1" onClick={() => setSub('label')}>Type &amp; Label...</button>
            <div className="listbox mt-2 h-[230px]" data-tut="srcbox:compute">
              {ds.variables.map((v) => <div key={v.id} className="li" onDoubleClick={() => ins('expr')(v.name)} title="Klik dua kali untuk menyisipkan"><MeasureIcon m={v.measure} t={v.type} />{varText(v, labels)}</div>)}
            </div>
          </div>
          <div>
            <div className="text-[12px]">Numeric Expression:</div>
            <ExprBox value={d.expr} onChange={(x) => set({ expr: x })} placeholder="mis. P1 + P2 + P3 + P4 + P5 + P6" tut="inp:compute:expr" rows={3} />
            <div className="flex gap-3 mt-2">
              <Calculator insert={ins('expr')} />
              <div className="flex-1">
                <div className="text-[12px]">Functions:</div>
                <div className="listbox h-[150px]">{FUNCTIONS.map((f) => <div key={f} className="li" onDoubleClick={() => ins('expr')(`${f}(`)} title="Klik dua kali">{f}(…)</div>)}</div>
              </div>
            </div>
            <div className="flex items-center gap-2 mt-2"><button type="button" className="btn" onClick={() => setSub('if')}>If...</button><span className="text-[12px]">{d.useIf && d.cond ? `(hanya bila: ${d.cond})` : '(optional case selection condition)'}</span></div>
          </div>
        </div>
      </Dlg>
      {sub === 'if' && (
        <Dlg id="compute.if" title="Compute Variable: If Cases" sub width={520} onOk={() => setSub(null)} onCancel={() => setSub(null)} helpKey="compute">
          <Radio name="ci" label="Include all cases" checked={!d.useIf} onChange={() => set({ useIf: false })} />
          <Radio name="ci" label="Include if case satisfies condition:" checked={d.useIf} onChange={() => set({ useIf: true })} />
          <ExprBox value={d.cond} onChange={(x) => set({ cond: x, useIf: true })} placeholder="mis. jk = 1" />
          <div className="mt-2"><Calculator insert={ins('cond')} /></div>
        </Dlg>
      )}
      {sub === 'label' && (
        <Dlg id="compute.label" title="Compute Variable: Type and Label" sub width={420} onOk={() => setSub(null)} onCancel={() => setSub(null)} helpKey="compute">
          <div className="flex items-center gap-2">Label: <input className="inp flex-1" value={d.label} onChange={(e) => set({ label: e.target.value })} placeholder="mis. Skor total P1–P6" /></div>
          <p className="text-[11.5px] mt-2">Type: Numeric.</p>
        </Dlg>
      )}
    </>
  );
}

type Rule = T.RecodeRule;
function OldNewValues({ id, rules, setRules, onClose, outputString }: { id: string; rules: Rule[]; setRules: (r: Rule[]) => void; onClose: () => void; outputString?: boolean }) {
  const [oldKind, setOldKind] = useState<'value' | 'sysmis' | 'missing' | 'range' | 'lowest' | 'highest' | 'else'>('value');
  const [ov, setOv] = useState(''); const [lo, setLo] = useState(''); const [hi, setHi] = useState('');
  const [newKind, setNewKind] = useState<'value' | 'sysmis' | 'copy'>('value');
  const [nv, setNv] = useState('');
  const [sel, setSel] = useState<number | null>(null);
  const build = (): Rule | null => {
    let old: T.OldValue;
    if (oldKind === 'value') { if (!ov.trim()) { err('Isi Old Value.'); return null; } old = { kind: 'value', value: num(ov) ?? ov }; }
    else if (oldKind === 'range') { const l = num(lo), h = num(hi); if (l === null || h === null) { err('Isi Range: angka through angka.'); return null; } old = { kind: 'range', low: l, high: h }; }
    else if (oldKind === 'lowest') { const h = num(hi); if (h === null) { err('Isi nilai batas atas.'); return null; } old = { kind: 'lowest', high: h }; }
    else if (oldKind === 'highest') { const l = num(lo); if (l === null) { err('Isi nilai batas bawah.'); return null; } old = { kind: 'highest', low: l }; }
    else old = { kind: oldKind };
    let nw: T.NewValue;
    if (newKind === 'value') { if (!nv.trim()) { err('Isi New Value.'); return null; } nw = { kind: 'value', value: outputString ? nv : num(nv) ?? nv }; }
    else nw = { kind: newKind };
    return { old, new: nw };
  };
  const add = () => { const r = build(); if (r) { const rest = rules.filter((x) => x.old.kind !== 'else'); const els = rules.filter((x) => x.old.kind === 'else'); setRules(r.old.kind === 'else' ? [...rest, r] : [...rest, r, ...els]); setOv(''); setLo(''); setHi(''); setNv(''); } };
  const RO = (k: typeof oldKind, label: string, extra?: React.ReactNode) => <div><Radio name={`ok${id}`} label={label} checked={oldKind === k} onChange={() => setOldKind(k)} tut={`rad:${id}:old:${k}`} />{extra && <div className="pl-6">{extra}</div>}</div>;
  return (
    <Dlg id={`${id}.values`} title="Recode: Old and New Values" sub width={640} onOk={onClose} onCancel={onClose} helpKey={id}>
      <div className="grid grid-cols-2 gap-3">
        <Fieldset title="Old Value">
          {RO('value', 'Value:', <input className="inp w-full" value={ov} onChange={(e) => { setOv(e.target.value); setOldKind('value'); }} data-tut={`inp:${id}:old`} />)}
          {RO('sysmis', 'System-missing')}
          {RO('missing', 'System- or user-missing')}
          {RO('range', 'Range:', <div className="flex items-center gap-1"><input className="inp w-20" value={lo} onChange={(e) => { setLo(e.target.value); setOldKind('range'); }} data-tut={`inp:${id}:lo`} /> through <input className="inp w-20" value={hi} onChange={(e) => { setHi(e.target.value); setOldKind('range'); }} data-tut={`inp:${id}:hi`} /></div>)}
          {RO('lowest', 'Range, LOWEST through value:', <input className="inp w-24" value={oldKind === 'lowest' ? hi : ''} onChange={(e) => { setHi(e.target.value); setOldKind('lowest'); }} data-tut={`inp:${id}:lowest`} />)}
          {RO('highest', 'Range, value through HIGHEST:', <input className="inp w-24" value={oldKind === 'highest' ? lo : ''} onChange={(e) => { setLo(e.target.value); setOldKind('highest'); }} data-tut={`inp:${id}:highest`} />)}
          {RO('else', 'All other values')}
        </Fieldset>
        <div>
          <Fieldset title="New Value">
            <div className="flex items-center gap-2"><Radio name={`nk${id}`} label="Value:" checked={newKind === 'value'} onChange={() => setNewKind('value')} /><input className="inp flex-1" value={nv} onChange={(e) => { setNv(e.target.value); setNewKind('value'); }} data-tut={`inp:${id}:new`} /></div>
            <Radio name={`nk${id}`} label="System-missing" checked={newKind === 'sysmis'} onChange={() => setNewKind('sysmis')} />
            <Radio name={`nk${id}`} label="Copy old value(s)" checked={newKind === 'copy'} onChange={() => setNewKind('copy')} />
          </Fieldset>
          <div className="flex gap-2 mt-2">
            <div className="flex flex-col gap-1"><button type="button" className="btn" onClick={add} data-tut={`btn:${id}:Add`}>Add</button><button type="button" className="btn" disabled={sel === null} onClick={() => { const r = build(); if (r && sel !== null) { setRules(rules.map((x, i) => (i === sel ? r : x))); setSel(null); } }}>Change</button><button type="button" className="btn" disabled={sel === null} onClick={() => { setRules(rules.filter((_, i) => i !== sel)); setSel(null); }}>Remove</button></div>
            <div className="flex-1"><div className="text-[12px]">Old --&gt; New:</div><div className="listbox h-[140px]" data-tut={`list:${id}:rules`}>{rules.map((r, i) => <div key={i} className={`li ${sel === i ? 'on' : ''}`} onMouseDown={() => setSel(i)}>{T.describeOld(r.old)} --&gt; {T.describeNew(r.new)}</div>)}</div></div>
          </div>
        </div>
      </div>
      <p className="text-[11.5px] text-gray-600 mt-2">Contoh Praktikum 1: 80 through 100 → 1 (Baik); 60 through 79 → 2 (Sedang); LOWEST through 59 → 3 (Buruk). Tips: untuk nilai berdesimal gunakan batas 79,99/59,99.</p>
    </Dlg>
  );
}

export function RecodeDiffDialog() {
  const ds = useStore((s) => s.dataset);
  const [d, set, reset] = useDraft('recodeDiff', () => ({ inputs: [] as string[], maps: {} as Record<string, { name: string; label: string }>, name: '', label: '', rules: [] as Rule[], cond: '' }));
  const [sub, setSub] = useState<null | 'values' | 'if'>(null);
  const [cur, setCur] = useState<string | null>(null);
  const maps = d.maps as Record<string, { name: string; label: string }>;
  const ok = () => {
    if (!d.inputs.length) return err('Masukkan variabel ke kotak Numeric Variable → Output Variable.');
    const missing = d.inputs.filter((i) => !maps[i]?.name);
    if (missing.length) return err('Tulis Name variabel baru di Output Variable lalu klik Change untuk setiap variabel input.');
    if (!(d.rules as Rule[]).length) return err('Klik Old and New Values… dan tambahkan aturan recode.');
    try {
      const r = T.recodeDifferent(ds, d.inputs.map((i) => ({ sourceId: i, name: maps[i].name, label: maps[i].label })), d.rules as Rule[], false, d.cond || undefined);
      S().commit(r);
      S().log('transform.recode', { maps: Object.values(maps).map((m) => m.name) });
      close();
      S().toast(`Variabel ${d.inputs.map((i) => maps[i].name).join(', ')} dibuat di kolom paling kanan. Beri Value Labels di Variable View.`, 'success');
    } catch (e) { err((e as Error).message); }
    return true;
  };
  const curVar = cur ? ds.variables.find((v) => v.id === cur) : null;
  return (
    <>
      <Dlg id="recodeDiff" title="Recode into Different Variables" width={680} onOk={() => void ok()} onReset={reset}>
        <div className="grid grid-cols-[1fr_200px] gap-3">
          <div>
            <VarSelector id="recodeDiff" targets={[{ key: 'inputs', label: 'Numeric Variable --> Output Variable:', multi: true, rows: 7, accept: isNum, display: (v) => `${v.name} --> ${maps[v.id]?.name || '?'}` }]} value={d} onChange={(k, v) => { set({ [k]: v }); const arr = v as string[]; if (arr.length) setCur(arr[arr.length - 1]); }} sourceRows={10} sourceWidth={200} />
            <div className="flex gap-2 mt-2 ml-[208px]"><button type="button" className="btn" onClick={() => setSub('if')}>If...</button><button type="button" className="btn" onClick={() => setSub('values')} data-tut="btn:recodeDiff:Old and New Values...">Old and New Values...</button></div>
          </div>
          <Fieldset title="Output Variable">
            <div className="text-[11.5px] mb-1">Untuk: <b>{curVar?.name ?? '(pilih variabel input)'}</b></div>
            <div className="text-[12px]">Name:</div><input className="inp w-full" value={d.name} onChange={(e) => set({ name: e.target.value })} data-tut="inp:recodeDiff:name" />
            <div className="text-[12px] mt-1">Label:</div><input className="inp w-full" value={d.label} onChange={(e) => set({ label: e.target.value })} />
            <button type="button" className="btn mt-2" disabled={!cur || !String(d.name).trim()} data-tut="btn:recodeDiff:Change" onClick={() => {
              const e1 = T.validateVarName(String(d.name).trim(), ds);
              if (e1) return err(e1);
              set({ maps: { ...maps, [cur!]: { name: String(d.name).trim(), label: String(d.label) } }, name: '', label: '' });
              return true;
            }}>Change</button>
            {d.inputs.length > 1 && <select className="inp w-full mt-2" value={cur ?? ''} onChange={(e) => setCur(e.target.value)}>{d.inputs.map((i) => <option key={i} value={i}>{ds.variables.find((v) => v.id === i)?.name}</option>)}</select>}
          </Fieldset>
        </div>
      </Dlg>
      {sub === 'values' && <OldNewValues id="recodeDiff" rules={d.rules as Rule[]} setRules={(r) => set({ rules: r })} onClose={() => setSub(null)} />}
      {sub === 'if' && <Dlg id="recodeDiff.if" title="Recode: If Cases" sub width={480} onOk={() => setSub(null)} onCancel={() => setSub(null)} helpKey="recodeDiff"><ExprBox value={d.cond} onChange={(x) => set({ cond: x })} placeholder="kosongkan untuk semua kasus; mis. jk = 1" /></Dlg>}
    </>
  );
}

export function RecodeSameDialog() {
  const ds = useStore((s) => s.dataset);
  const [d, set, reset] = useDraft('recodeSame', () => ({ vars: [] as string[], rules: [] as Rule[], cond: '' }));
  const [sub, setSub] = useState<null | 'values' | 'if'>(null);
  const ok = () => {
    if (!d.vars.length) return err('Masukkan variabel ke kotak Variables.');
    if (!(d.rules as Rule[]).length) return err('Klik Old and New Values… dan tambahkan aturan.');
    try { S().commit(T.recodeSame(ds, d.vars, d.rules as Rule[], d.cond || undefined)); close(); S().toast('Recode selesai (nilai asli diganti — Undo tersedia).', 'success'); } catch (e) { err((e as Error).message); }
    return true;
  };
  return (
    <>
      <Dlg id="recodeSame" title="Recode into Same Variables" width={560} onOk={() => void ok()} onReset={reset}>
        <VarSelector id="recodeSame" targets={[{ key: 'vars', label: 'Variables:', multi: true, rows: 7 }]} value={d} onChange={(k, v) => set({ [k]: v })} sourceRows={9} />
        <div className="flex gap-2 mt-2 justify-center"><button type="button" className="btn" onClick={() => setSub('if')}>If...</button><button type="button" className="btn" onClick={() => setSub('values')}>Old and New Values...</button></div>
        <p className="text-[11.5px] text-[#9b2c2c] mt-2">Perhatian: nilai variabel asli akan ditimpa. Untuk kategori baru gunakan Recode into Different Variables.</p>
      </Dlg>
      {sub === 'values' && <OldNewValues id="recodeSame" rules={d.rules as Rule[]} setRules={(r) => set({ rules: r })} onClose={() => setSub(null)} />}
      {sub === 'if' && <Dlg id="recodeSame.if" title="Recode: If Cases" sub width={480} onOk={() => setSub(null)} onCancel={() => setSub(null)} helpKey="recodeSame"><ExprBox value={d.cond} onChange={(x) => set({ cond: x })} placeholder="mis. jk = 1" /></Dlg>}
    </>
  );
}

export function AutoRecodeDialog() {
  const ds = useStore((s) => s.dataset);
  const [d, set, reset] = useDraft('autoRecode', () => ({ src: '', name: '', desc: false }));
  const ok = () => {
    if (!d.src) return err('Masukkan variabel ke Variable --> New Name.');
    if (!String(d.name).trim()) return err('Isi New Name lalu klik Add New Name.');
    try { S().commit(T.autoRecode(ds, d.src, String(d.name).trim(), d.desc)); close(); S().toast(`Variabel ${d.name} dibuat dengan kode 1..k dan Value Labels otomatis.`, 'success'); } catch (e) { err((e as Error).message); }
    return true;
  };
  return (
    <Dlg id="autoRecode" title="Automatic Recode" width={540} onOk={() => void ok()} onReset={reset}>
      <VarSelector id="autoRecode" targets={[{ key: 'src', label: 'Variable --> New Name:', multi: false, display: (v) => `${v.name} --> ${d.name || '?'}` }]} value={d} onChange={(k, v) => set({ [k]: v })} sourceRows={8} />
      <div className="flex items-center gap-2 mt-2">New Name: <input className="inp flex-1" value={d.name} onChange={(e) => set({ name: e.target.value })} /></div>
      <Fieldset title="Recode Starting from"><Radio name="ar" label="Lowest value" checked={!d.desc} onChange={() => set({ desc: false })} /><Radio name="ar" label="Highest value" checked={d.desc} onChange={() => set({ desc: true })} /></Fieldset>
    </Dlg>
  );
}

// ======================= Edit/Utilities =======================
export function FindDialog() {
  const ds = useStore((s) => s.dataset);
  const sel = useStore((s) => s.ui.selected);
  const props = useStore((s) => s.ui.dialog?.props) as { replace?: boolean } | undefined;
  const [tab, setTab] = useState<'find' | 'replace'>(props?.replace ? 'replace' : 'find');
  const [q, setQ] = useState('');
  const [rep, setRep] = useState('');
  const [col, setCol] = useState(ds.variables[sel.col]?.id ?? ds.variables[0]?.id);
  const [whole, setWhole] = useState(true);
  const v = ds.variables.find((x) => x.id === col);
  const find = () => {
    if (!v || !q) return;
    const i = T.findNext(ds, v.id, q, S().ui.selected.row, { whole }, (c) => valueLabel(v, c) ?? '');
    if (i < 0) S().toast(`"${q}" tidak ditemukan di ${v.name}.`, 'error');
    else S().setUI({ selected: { row: i, col: ds.variables.indexOf(v) } });
  };
  const replaceAll = () => {
    if (!v || !q) return;
    const repl = v.type === 'numeric' ? num(rep) : rep;
    const r = T.replaceAll(ds, v.id, q, repl, whole);
    S().commit(r.ds);
    S().toast(`${r.count} nilai diganti.`, 'success');
  };
  return (
    <Dlg id="find" title="Find and Replace - Data View" width={460} onCancel={close} okLabel="Find Next" onOk={find}>
      <div className="flex gap-1 mb-2">{(['find', 'replace'] as const).map((t) => <button key={t} type="button" className={`btn btn-sm ${tab === t ? 'primary' : ''}`} onClick={() => setTab(t)}>{t === 'find' ? 'Find' : 'Replace'}</button>)}</div>
      <div className="grid grid-cols-[80px_1fr] gap-2 items-center">
        <span>Column:</span><select className="inp" value={col} onChange={(e) => setCol(e.target.value)}>{ds.variables.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
        <span>Find:</span><input className="inp" value={q} onChange={(e) => setQ(e.target.value)} autoFocus onKeyDown={(e) => e.key === 'Enter' && find()} />
        {tab === 'replace' && <><span>Replace with:</span><input className="inp" value={rep} onChange={(e) => setRep(e.target.value)} /></>}
      </div>
      <Check label="Match whole cell" checked={whole} onChange={setWhole} />
      {tab === 'replace' && <button type="button" className="btn mt-2" onClick={replaceAll}>Replace All</button>}
    </Dlg>
  );
}

export function GotoDialog({ kind }: { kind: 'case' | 'var' }) {
  const ds = useStore((s) => s.dataset);
  const [val, setVal] = useState(kind === 'case' ? '1' : ds.variables[0]?.id ?? '');
  const ok = () => {
    if (kind === 'case') { const n = parseInt(val, 10); if (!(n >= 1)) return err('Nomor kasus tidak valid.'); S().setUI({ win: 'data', editorTab: 'data', selected: { row: n - 1, col: S().ui.selected.col } }); }
    else S().setUI({ win: 'data', editorTab: 'data', selected: { row: S().ui.selected.row, col: Math.max(0, ds.variables.findIndex((v) => v.id === val)) } });
    close();
    return true;
  };
  return (
    <Dlg id={kind === 'case' ? 'gotoCase' : 'gotoVar'} title={kind === 'case' ? 'Go To — Case' : 'Go To — Variable'} width={360} onOk={() => void ok()} okLabel="Go">
      {kind === 'case' ? <div className="flex items-center gap-2">Go to case number: <input className="inp w-24" value={val} onChange={(e) => setVal(e.target.value)} autoFocus /></div>
        : <div className="flex items-center gap-2">Go to variable: <select className="inp flex-1" value={val} onChange={(e) => setVal(e.target.value)}>{ds.variables.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}</select></div>}
    </Dlg>
  );
}

export function VariablesInfoDialog() {
  const ds = useStore((s) => s.dataset);
  const props = useStore((s) => s.ui.dialog?.props) as { varId?: string } | undefined;
  const [id, setId] = useState(props?.varId ?? ds.variables[0]?.id);
  const v = ds.variables.find((x) => x.id === id);
  return (
    <Dlg id="variablesInfo" title="Variables" width={560} onOk={() => { if (v) S().setUI({ win: 'data', editorTab: 'data', selected: { row: 0, col: ds.variables.indexOf(v) } }); close(); }} okLabel="Go To">
      <div className="flex gap-3">
        <div className="listbox w-[200px] h-[240px]">{ds.variables.map((x) => <div key={x.id} className={`li ${x.id === id ? 'on' : ''}`} onMouseDown={() => setId(x.id)}><MeasureIcon m={x.measure} t={x.type} />{x.name}</div>)}</div>
        {v && <div className="flex-1 bg-white border p-2 text-[12px] leading-6">
          <b>Variable Information:</b><br />{v.name}<br />Label: {v.label || '<none>'}<br />Type: {v.type === 'numeric' ? `F${v.width}.${v.decimals}` : `A${v.width}`}<br />Missing Values: {missingText(v)}<br />Measurement Level: {v.measure[0].toUpperCase() + v.measure.slice(1)}<br />Value Labels:<br />{v.values.length ? v.values.map((x) => <div key={String(x.value)} className="pl-3">{String(x.value)} {x.label}</div>) : <span className="pl-3">&lt;none&gt;</span>}
        </div>}
      </div>
    </Dlg>
  );
}

export function OpenCaseDialog() {
  const [sel, setSel] = useState(CASE_LIBRARY[0].id);
  const meta = CASE_LIBRARY.find((c) => c.id === sel)!;
  return (
    <Dlg id="openCase" title="Open Sample Dataset — Tutorial SPSS (DATA SIMULASI)" width={640} onOk={() => { if (S().dirty && !confirm('Dataset saat ini belum disimpan. Ganti dengan dataset contoh?')) return; close(); openCase(sel); }} okLabel="Open">
      <div className="flex gap-3">
        <div className="listbox w-[280px] h-[340px]">{SIM_GROUPS.map((g) => <div key={g.key}><div className="px-1 pt-1 text-[11px] font-bold text-[#163f6b] bg-[#eef4fb] border-b">SIMULASI {g.no} — {g.title.replace('Analisis ', '')}</div>{g.ids.map((id) => CASE_LIBRARY.find((c) => c.id === id)!).filter(Boolean).map((c) => <div key={c.id} className={`li pl-3 ${sel === c.id ? 'on' : ''}`} onMouseDown={() => setSel(c.id)} onDoubleClick={() => { close(); openCase(c.id); }} data-tut={`case:${c.id}`}>{c.code}: {c.title.slice(0, 34)}</div>)}</div>)}</div>
        <div className="flex-1 bg-white border p-3 text-[12.5px]">
          <span className="chip sim-badge">SIMULASI</span> <b className="text-[#163f6b] text-[12px]">{simLabel(meta.id)}</b><br /><span className="text-gray-500 text-[11px]">Dataset {meta.code} · Bab {meta.chapter}{meta.fromPdf ? ' — e-book METLIT JIDNI' : ' — tambahan latihan'}</span>
          <h3 className="font-semibold mt-1">{meta.title}</h3>
          <p className="mt-1">{meta.description}</p>
          <p className="mt-2"><b>Analisis:</b> {meta.analyses.join(', ')}</p>
          {meta.note && <p className="mt-2 text-[#8a5300]">⚠ {meta.note}</p>}
        </div>
      </div>
    </Dlg>
  );
}

export function AboutDialog() {
  return (
    <Dlg id="about" title="About METLIT JIDNI — SPSS Simulator" width={480} onOk={close}>
      <div className="flex gap-3 items-start">
        <div className="w-14 h-14 rounded bg-[#163f6b] text-white grid place-items-center text-2xl font-bold">J</div>
        <div className="text-[12.5px] leading-relaxed">
          <b>METLIT JIDNI — SPSS Interactive Learning Simulator</b><br />Laboratorium praktikum biostatistik untuk mahasiswa kedokteran, berdasarkan e-book <i>Biostatistik &amp; Pengolahan Data dengan IBM SPSS — Blok HIS &amp; CVS</i>.<br /><br />
          Simulator ini meniru alur kerja IBM SPSS Statistics untuk tujuan belajar dan bukan produk IBM. Seluruh perhitungan dilakukan oleh statistical engine di browser dan divalidasi terhadap angka e-book serta SciPy/statsmodels.<br /><br />
          <span className="chip sim-badge">Semua dataset = SIMULASI</span>
        </div>
      </div>
    </Dlg>
  );
}

// ======================= Graphs =======================
export function GraphDialog() {
  const props = useStore((s) => s.ui.dialog?.props) as { type: 'bar' | 'pie' | 'boxplot' | 'histogram' | 'scatter' | 'line' | 'errorbar' | 'clusteredBar' };
  const type = props?.type ?? 'bar';
  const id = `graph.${type}`;
  const [d, set, reset] = useDraft(id, () => ({ x: '', y: '', group: '', normal: true, fitLine: true, summary: 'count' }));
  const title = { bar: 'Define Simple Bar', pie: 'Define Pie', boxplot: 'Define Simple Boxplot', histogram: 'Histogram', scatter: 'Simple Scatterplot', line: 'Define Line', errorbar: 'Define Error Bar', clusteredBar: 'Define Clustered Bar' }[type];
  const targets = type === 'histogram' ? [{ key: 'x', label: 'Variable:', multi: false, accept: isNum }]
    : type === 'scatter' ? [{ key: 'y', label: 'Y Axis:', multi: false, accept: isNum }, { key: 'x', label: 'X Axis:', multi: false, accept: isNum }, { key: 'group', label: 'Set Markers by:', multi: false }]
      : type === 'boxplot' ? [{ key: 'y', label: 'Variable:', multi: false, accept: isNum }, { key: 'x', label: 'Category Axis:', multi: false }]
        : type === 'errorbar' ? [{ key: 'y', label: 'Variable:', multi: false, accept: isNum }, { key: 'x', label: 'Category Axis:', multi: false }, { key: 'group', label: 'Define Clusters by (opsional):', multi: false }]
        : type === 'line' || type === 'clusteredBar' ? [...(d.summary === 'mean' ? [{ key: 'y', label: 'Variable (Mean):', multi: false, accept: isNum }] : []), { key: 'x', label: 'Category Axis:', multi: false }, { key: 'group', label: type === 'line' ? 'Define Lines by (opsional):' : 'Define Clusters by:', multi: false }]
        : type === 'bar' && d.summary === 'mean' ? [{ key: 'y', label: 'Variable (Mean):', multi: false, accept: isNum }, { key: 'x', label: 'Category Axis:', multi: false }]
          : [{ key: 'x', label: type === 'pie' ? 'Define Slices by:' : 'Category Axis:', multi: false }];
  const ok = () => {
    const need = targets.filter((t) => (t.key !== 'group' || type === 'clusteredBar') && t.key !== (type === 'boxplot' ? 'x' : '__'));
    if (need.some((t) => !(d as Record<string, unknown>)[t.key])) return err('Lengkapi variabel grafik.');
    S().run({ proc: 'graph', type, x: d.x || undefined, y: d.y || undefined, group: d.group || undefined, normal: d.normal, fitLine: d.fitLine, summary: d.summary as 'count' });
    return true;
  };
  return (
    <Dlg id="graph" title={title} width={580} onOk={() => void ok()} onReset={reset} onPaste={() => { const sp = { proc: 'graph' as const, type, x: d.x || undefined, y: d.y || undefined, group: d.group || undefined, normal: d.normal, fitLine: d.fitLine, summary: d.summary as 'count' }; S().addSyntax(sp, toSyntax(sp, S().dataset)); }} helpKey="graph">
      {(type === 'bar' || type === 'line' || type === 'clusteredBar') && <Fieldset title={type === 'line' ? 'Lines Represent' : 'Bars Represent'}><div className="flex gap-4"><Radio name="br" label="N of cases" checked={d.summary === 'count'} onChange={() => set({ summary: 'count' })} /><Radio name="br" label="Other statistic (mean)" checked={d.summary === 'mean'} onChange={() => set({ summary: 'mean' })} /></div></Fieldset>}
      <div className="mt-2"><VarSelector id="graph" targets={targets} value={d} onChange={(k, v) => set({ [k]: v })} sourceRows={10} /></div>
      {type === 'histogram' && <Check label="Display normal curve" checked={d.normal} onChange={(v) => set({ normal: v })} />}
      {type === 'scatter' && <Check label="Fit line (garis regresi linear) — Elements → Fit Line at Total" checked={d.fitLine} onChange={(v) => set({ fitLine: v })} />}
    </Dlg>
  );
}

// ======================= Sample size =======================
export function SampleSizeDialog() {
  const [d, set, reset] = useDraft('samplesize', () => ({ method: 'slovin', N: '500', e: '0.05', P: '0.30', d: '0.10', Z: '1.96', sigma: '10', dm: '2.5', sigma2: '15', delta: '10', Za: '1.96', Zb: '0.84', P1: '0.50', P2: '0.30', dropout: '0' }));
  const n = (k: string) => Number(String((d as Record<string, unknown>)[k]).replace(',', '.'));
  const params = (): Record<string, number> | null => {
    const p: Record<string, number> = d.method === 'slovin' ? { N: n('N'), e: n('e') } : d.method === 'proportion' ? { P: n('P'), d: n('d'), Z: n('Z') } : d.method === 'mean' ? { sigma: n('sigma'), d: n('dm'), Z: n('Z') } : d.method === 'twoMeans' ? { sigma: n('sigma2'), delta: n('delta'), Za: n('Za'), Zb: n('Zb') } : { P1: n('P1'), P2: n('P2'), Za: n('Za'), Zb: n('Zb') };
    if (Object.values(p).some((x) => !Number.isFinite(x) || x <= 0)) { err('Semua parameter harus angka positif.'); return null; }
    if (d.method === 'twoProps' && p.P1 === p.P2) { err('P1 dan P2 tidak boleh sama.'); return null; }
    return p;
  };
  const ok = () => { const p = params(); if (!p) return; const f = n('dropout'); S().run({ proc: 'samplesize', method: d.method as 'slovin', params: p, dropout: f > 0 && f < 1 ? f : f >= 1 && f < 100 ? f / 100 : 0 }); };
  const F = (k: string, label: string) => <><span>{label}</span><input className="inp" value={String((d as Record<string, unknown>)[k])} onChange={(e) => set({ [k]: e.target.value })} data-tut={`inp:samplesize:${k}`} /></>;
  return (
    <Dlg id="samplesize" title="Power Analysis — Sample Size (Bab 13)" width={560} onOk={ok} onReset={reset}>
      <div className="flex gap-4">
        <Fieldset title="Tujuan" className="w-[220px]">
          {[['slovin', 'Rumus Slovin'], ['proportion', 'Estimasi proporsi'], ['mean', 'Estimasi rerata'], ['twoMeans', 'Beda dua rerata'], ['twoProps', 'Beda dua proporsi']].map(([k, l]) => <Radio key={k} name="ssm" label={l} checked={d.method === k} onChange={() => set({ method: k })} tut={`rad:samplesize:${k}`} />)}
        </Fieldset>
        <Fieldset title="Parameter" className="flex-1">
          <div className="grid grid-cols-[140px_1fr] gap-2 items-center">
            {d.method === 'slovin' && <>{F('N', 'Populasi (N)')}{F('e', 'Margin of error (e)')}</>}
            {d.method === 'proportion' && <>{F('P', 'Proporsi (P)')}{F('d', 'Presisi (d)')}{F('Z', 'Zα (1,96 = 95%)')}</>}
            {d.method === 'mean' && <>{F('sigma', 'Simpangan baku (σ)')}{F('dm', 'Presisi (d)')}{F('Z', 'Zα (1,96 = 95%)')}</>}
            {d.method === 'twoMeans' && <>{F('sigma2', 'Simpangan baku (σ)')}{F('delta', 'Selisih klinis (Δ)')}{F('Za', 'Zα/2')}{F('Zb', 'Zβ (0,84 = 80%)')}</>}
            {d.method === 'twoProps' && <>{F('P1', 'P1')}{F('P2', 'P2')}{F('Za', 'Zα/2')}{F('Zb', 'Zβ (0,84 = 80%)')}</>}
            {F('dropout', 'Drop-out f (0–0,5)')}
          </div>
        </Fieldset>
      </div>
      <p className="text-[11.5px] text-gray-600 mt-2">Contoh e-book: Slovin N = 500, e = 0,05 → 223; proporsi P = 0,30, d = 0,10 → 81; rerata σ = 10, d = 2,5 → 62; beda rerata σ = 15, Δ = 10 → 36/kelompok; beda proporsi 0,50 vs 0,30 → 93/kelompok.</p>
    </Dlg>
  );
}

// ======================= Statistics Coach =======================
export function TestChooserDialog() {
  const [a, setA] = useState<Record<string, string>>({});
  const goal = a.goal ?? '';
  const res = useMemo(() => recommend(goal, a), [goal, a]);
  const Q = (k: string, q: string, opts: [string, string][]) => (
    <div className="mb-2"><div className="font-semibold text-[12px]">{q}</div><div className="flex flex-wrap gap-x-4">{opts.map(([v, l]) => <Radio key={v} name={k} label={l} checked={a[k] === v} onChange={() => setA(k === 'goal' ? { goal: v } : { ...a, [k]: v })} />)}</div></div>
  );
  return (
    <Dlg id="testChooser" title="Statistics Coach — Memilih Uji Statistik (Bab 14)" width={620} onOk={close} okLabel="Close">
      {Q('goal', 'Apa tujuan analisis?', [['describe', 'Menggambarkan data'], ['compare', 'Membandingkan rerata/median'], ['proportion', 'Membandingkan proporsi'], ['relate', 'Hubungan/korelasi'], ['predict', 'Prediksi/pengaruh (regresi)'], ['instrument', 'Uji kuesioner']])}
      {goal === 'compare' && <>{Q('design', 'Desain kelompok?', [['ind', 'Independen (orang berbeda)'], ['paired', 'Berpasangan (orang sama)']])}{Q('k', 'Jumlah kelompok/pengukuran?', [['2', '2'], ['3', '≥ 3']])}{Q('normal', 'Data normal (Shapiro-Wilk p > 0,05)?', [['y', 'Ya'], ['n', 'Tidak / ordinal']])}</>}
      {goal === 'proportion' && Q('small', 'Tabel 2×2 dengan expected count < 5?', [['n', 'Tidak'], ['y', 'Ya']])}
      {goal === 'relate' && <>{Q('types', 'Jenis kedua variabel?', [['nn', 'Numerik–numerik'], ['oo', 'Ordinal'], ['nd', 'Numerik–dikotomi'], ['dd', 'Dikotomi–dikotomi']])}{a.types === 'nn' && Q('normal', 'Keduanya normal & linear?', [['y', 'Ya'], ['n', 'Tidak']])}{a.types === 'oo' && Q('ties', 'Banyak nilai kembar (kategori sedikit)?', [['y', 'Ya'], ['n', 'Tidak']])}{a.types === 'nn' && Q('ctrl', 'Ada variabel yang ingin dikontrol?', [['n', 'Tidak'], ['y', 'Ya']])}</>}
      {goal === 'predict' && Q('outcome', 'Jenis outcome (Y)?', [['num', 'Numerik'], ['bin', 'Kategorik biner (ya/tidak)']])}
      {goal === 'describe' && Q('type', 'Jenis variabel?', [['num', 'Numerik'], ['cat', 'Kategorik']])}
      {goal === 'instrument' && Q('what', 'Apa yang diuji?', [['valid', 'Validitas butir'], ['rel', 'Reliabilitas']])}
      {res && (
        <div className="mt-3 bg-white border-l-4 border-[#1f5f9e] p-3">
          <div className="text-[12px] text-gray-600">Rekomendasi:</div>
          <div className="text-[15px] font-semibold text-[#163f6b]">{res.test}</div>
          <div className="text-[12px] mt-1">Jalur SPSS: <b>{res.path}</b></div>
          {res.dialog && <button type="button" className="btn primary mt-2" onClick={() => { S().closeDialog(); setTimeout(() => S().openDialog(res.dialog!), 50); }}>Buka dialog ini</button>}
        </div>
      )}
    </Dlg>
  );
}

function recommend(goal: string, a: Record<string, string>): { test: string; path: string; dialog?: string } | null {
  if (goal === 'describe' && a.type) return a.type === 'num' ? { test: 'Descriptives / Explore (mean ± SD atau median (min–maks))', path: 'Analyze → Descriptive Statistics → Explore', dialog: 'explore' } : { test: 'Frequencies (n dan %)', path: 'Analyze → Descriptive Statistics → Frequencies', dialog: 'frequencies' };
  if (goal === 'compare' && a.design && a.k && a.normal) {
    const P = a.normal === 'y';
    if (a.design === 'ind' && a.k === '2') return P ? { test: 'Independent-Samples T Test', path: 'Analyze → Compare Means → Independent-Samples T Test', dialog: 'ttestInd' } : { test: 'Mann-Whitney U', path: 'Analyze → Nonparametric Tests → Legacy Dialogs → 2 Independent Samples', dialog: 'np2ind' };
    if (a.design === 'ind') return P ? { test: 'One-Way ANOVA + Post Hoc', path: 'Analyze → Compare Means → One-Way ANOVA', dialog: 'oneway' } : { test: 'Kruskal-Wallis H (+ Mann-Whitney berpasangan, Bonferroni)', path: 'Analyze → Nonparametric Tests → Legacy Dialogs → K Independent Samples', dialog: 'npKind' };
    if (a.k === '2') return P ? { test: 'Paired-Samples T Test (normalitas selisih)', path: 'Analyze → Compare Means → Paired-Samples T Test', dialog: 'ttestPaired' } : { test: 'Wilcoxon Signed-Rank', path: 'Analyze → Nonparametric Tests → Legacy Dialogs → 2 Related Samples', dialog: 'np2rel' };
    return P ? { test: 'Repeated-measures ANOVA (di luar simulator) — alternatif: Friedman', path: 'Analyze → General Linear Model → Repeated Measures', dialog: 'npKrel' } : { test: 'Friedman (+ Wilcoxon post hoc)', path: 'Analyze → Nonparametric Tests → Legacy Dialogs → K Related Samples', dialog: 'npKrel' };
  }
  if (goal === 'proportion' && a.small) return a.small === 'y' ? { test: "Fisher's Exact Test", path: 'Analyze → Descriptive Statistics → Crosstabs → Statistics: Chi-square', dialog: 'crosstabs' } : { test: 'Pearson Chi-Square (+ Risk untuk OR/RR)', path: 'Analyze → Descriptive Statistics → Crosstabs', dialog: 'crosstabs' };
  if (goal === 'relate' && a.types) {
    if (a.types === 'nn' && a.ctrl === 'y') return { test: 'Partial Correlation', path: 'Analyze → Correlate → Partial', dialog: 'partial' };
    if (a.types === 'nn' && a.normal) return a.normal === 'y' ? { test: 'Pearson Product Moment', path: 'Analyze → Correlate → Bivariate (Pearson)', dialog: 'corr' } : { test: 'Spearman rho', path: 'Analyze → Correlate → Bivariate (Spearman)', dialog: 'corr' };
    if (a.types === 'oo' && a.ties) return a.ties === 'y' ? { test: "Kendall's tau-b", path: 'Analyze → Correlate → Bivariate (Kendall)', dialog: 'corr' } : { test: 'Spearman rho', path: 'Analyze → Correlate → Bivariate (Spearman)', dialog: 'corr' };
    if (a.types === 'nd') return { test: 'Point-biserial (Pearson dengan variabel dikotomi)', path: 'Analyze → Correlate → Bivariate (Pearson)', dialog: 'corr' };
    if (a.types === 'dd') return { test: 'Phi (Crosstabs → Phi and Cramer’s V)', path: 'Analyze → Descriptive Statistics → Crosstabs', dialog: 'crosstabs' };
  }
  if (goal === 'predict' && a.outcome) return a.outcome === 'num' ? { test: 'Regresi linear (sederhana/berganda)', path: 'Analyze → Regression → Linear', dialog: 'linreg' } : { test: 'Regresi logistik biner', path: 'Analyze → Regression → Binary Logistic', dialog: 'logistic' };
  if (goal === 'instrument' && a.what) return a.what === 'valid' ? { test: 'Corrected Item-Total Correlation (atau Pearson item–TOTAL vs r tabel)', path: 'Analyze → Scale → Reliability Analysis → Statistics: Scale if item deleted', dialog: 'reliability' } : { test: "Cronbach's Alpha", path: 'Analyze → Scale → Reliability Analysis', dialog: 'reliability' };
  return null;
}


