import { useState } from 'react';
import { useStore, DSKey } from '../../store';
import { Dataset, makeVar, numVal } from '../../data/types';
import { compile, FUNCTIONS } from '../../lib/expr';
import { DialogFrame, varText } from './common';
import { useGrid, MeasureIcon } from '../DataEditor';
import { sanitizeName } from '../../lib/csv';
import { ROLE_INFO, guessRoles } from '../../content/roles';

const close = () => useStore.getState().closeDialog();

export function ValueLabelsDialog({ col }: { col: number }) {
  const s = useStore();
  const v = s.datasets[s.active].variables[col];
  const [vals, setVals] = useState<Record<string, string>>({ ...(v?.values ?? {}) });
  const [code, setCode] = useState('');
  const [label, setLabel] = useState('');
  const [sel, setSel] = useState<string | null>(null);
  if (!v) return null;
  return (
    <DialogFrame title={`Value Labels — ${v.name}`} onClose={close} width={430}>
      <fieldset className="grp"><legend>Value Labels</legend>
        <div className="grid grid-cols-[60px_1fr] gap-2 items-center mb-2">
          <span>Value:</span><input className="field" value={code} onChange={(e) => setCode(e.target.value)} />
          <span>Label:</span><input className="field" value={label} onChange={(e) => setLabel(e.target.value)} />
        </div>
        <div className="flex gap-2">
          <div className="flex flex-col gap-1">
            <button className="btn" disabled={!code || !label} onClick={() => { setVals({ ...vals, [String(Number(code) || code)]: label }); setCode(''); setLabel(''); }}>Add</button>
            <button className="btn" disabled={!sel} onClick={() => { if (!sel) return; const n = { ...vals }; delete n[sel]; n[String(Number(code) || code)] = label; setVals(n); }}>Change</button>
            <button className="btn" disabled={!sel} onClick={() => { if (!sel) return; const n = { ...vals }; delete n[sel]; setVals(n); setSel(null); }}>Remove</button>
          </div>
          <div className="listbox flex-1" style={{ height: 110 }}>
            {Object.entries(vals).map(([k, l]) => (
              <div key={k} className={`li ${sel === k ? 'sel' : ''}`} onClick={() => { setSel(k); setCode(k); setLabel(l); }}>{k} = "{l}"</div>
            ))}
          </div>
        </div>
      </fieldset>
      <p className="text-[11px] text-[#555] mt-2">Contoh: 1 = "Yes", 2 = "No". Kode angka inilah yang tersimpan di Data View; labelnya muncul di output.</p>
      <div className="flex justify-center gap-2 mt-3">
        <button className="btn primary" onClick={() => { s.setVar(col, { values: vals }); close(); }}>OK</button>
        <button className="btn" onClick={close}>Cancel</button>
      </div>
    </DialogFrame>
  );
}

export function MissingDialog({ col }: { col: number }) {
  const s = useStore();
  const v = s.datasets[s.active].variables[col];
  const [mode, setMode] = useState(v?.missing.length ? 'discrete' : 'none');
  const [vals, setVals] = useState<string[]>([0, 1, 2].map((i) => (v?.missing[i] !== undefined ? String(v.missing[i]) : '')));
  if (!v) return null;
  return (
    <DialogFrame title={`Missing Values — ${v.name}`} onClose={close} width={400}>
      <label className="flex gap-2 items-center"><input type="radio" checked={mode === 'none'} onChange={() => setMode('none')} />No missing values</label>
      <label className="flex gap-2 items-center mt-1"><input type="radio" checked={mode === 'discrete'} onChange={() => setMode('discrete')} />Discrete missing values</label>
      <div className="flex gap-2 ml-6 mt-1">{vals.map((x, i) => <input key={i} className="field w-20" disabled={mode !== 'discrete'} value={x} onChange={(e) => { const n = [...vals]; n[i] = e.target.value; setVals(n); }} />)}</div>
      <p className="text-[11px] text-[#555] mt-2">Nilai di sini (mis. 99 = "tidak tahu") akan dikeluarkan dari analisis, sama seperti sel kosong (system-missing ".").</p>
      <div className="flex justify-center gap-2 mt-3">
        <button className="btn primary" onClick={() => { s.setVar(col, { missing: mode === 'discrete' ? vals.filter((x) => x.trim() !== '' && isFinite(Number(x))).map(Number) : [] }); close(); }}>OK</button>
        <button className="btn" onClick={close}>Cancel</button>
      </div>
    </DialogFrame>
  );
}

export function ComputeDialog() {
  const s = useStore();
  const ds = s.datasets[s.active];
  const [target, setTarget] = useState('');
  const [expr, setExpr] = useState('');
  const [err, setErr] = useState('');
  const ok = () => {
    try {
      const name = sanitizeName(target);
      if (!target.trim()) throw new Error('Isi Target Variable.');
      const f = compile(expr, ds.variables.map((v) => v.name));
      const d: Dataset = JSON.parse(JSON.stringify(ds));
      let col = d.variables.findIndex((v) => v.name.toLowerCase() === name.toLowerCase());
      if (col < 0) { d.variables.push(makeVar({ name, decimals: 2, label: expr })); d.rows.forEach((r) => r.push(null)); col = d.variables.length - 1; }
      const idx = new Map(d.variables.map((v, i) => [v.name, i]));
      d.rows.forEach((r) => { r[col] = f((n) => numVal(d.variables[idx.get(n)!], r[idx.get(n)!])); });
      s.replaceDataset(s.active, d, false);
      s.addOutput({ proc: 'log', title: 'Compute Variable', syntax: `COMPUTE ${name}=${expr}.\nEXECUTE.`, items: [{ kind: 'text', title: 'Log', text: `Variabel ${name} dibuat/diubah pada ${d.rows.length} kasus.` }], meta: {} });
      s.setView('data');
      close();
    } catch (e) { setErr((e as Error).message); }
  };
  return (
    <DialogFrame title="Compute Variable" onClose={close} width={640}>
      <div className="grid grid-cols-[180px_1fr] gap-3">
        <div>
          <div>Target Variable:</div>
          <input className="field w-full" value={target} onChange={(e) => setTarget(e.target.value)} placeholder="mis. ln_cost" />
          <div className="listbox mt-2" style={{ height: 220 }}>
            {ds.variables.map((v) => <div key={v.name} className="li" onDoubleClick={() => setExpr(expr + v.name)} title="Klik ganda untuk menyisipkan"><MeasureIcon m={v.measure} />{varText(v)}</div>)}
          </div>
        </div>
        <div>
          <div>Numeric Expression:</div>
          <textarea className="field w-full h-24 font-mono" value={expr} onChange={(e) => setExpr(e.target.value)} placeholder="mis. LN(cost)  atau  (glucose - glucose_fu)" />
          <div className="grid grid-cols-6 gap-1 mt-2">
            {['+', '-', '*', '/', '**', '(', ')', '7', '8', '9', '.', '0'].map((k) => <button key={k} className="btn !min-w-0" onClick={() => setExpr(expr + k)}>{k}</button>)}
          </div>
          <div className="mt-2">Functions: {FUNCTIONS.map((f) => <button key={f} className="text-[#1f5aa6] mr-2 hover:underline" onClick={() => setExpr(expr + f + '(')}>{f}</button>)}</div>
          <p className="text-[11px] text-[#555] mt-2">Contoh di praktikum: transformasi <b>LN(cost)</b> atau <b>LG10(cost)</b> untuk mencoba menormalkan data yang miring sebelum memutuskan memakai uji nonparametrik.</p>
          {err && <div className="text-[#b00020] mt-1">⚠ {err}</div>}
        </div>
      </div>
      <div className="flex justify-center gap-2 mt-3">
        <button className="btn primary" onClick={ok}>OK</button><button className="btn" onClick={() => { setTarget(''); setExpr(''); }}>Reset</button><button className="btn" onClick={close}>Cancel</button>
      </div>
    </DialogFrame>
  );
}

export function SortDialog() {
  const s = useStore();
  const ds = s.datasets[s.active];
  const [v, setV] = useState(ds.variables[0]?.name ?? '');
  const [asc, setAsc] = useState(true);
  const ok = () => {
    const d: Dataset = JSON.parse(JSON.stringify(ds));
    const i = d.variables.findIndex((x) => x.name === v);
    d.rows.sort((a, b) => {
      const x = a[i], y = b[i];
      if (x === null) return 1; if (y === null) return -1;
      return (x < y ? -1 : x > y ? 1 : 0) * (asc ? 1 : -1);
    });
    s.replaceDataset(s.active, d, false);
    s.setView('data');
    close();
  };
  return (
    <DialogFrame title="Sort Cases" onClose={close} width={380}>
      <div>Sort by:</div>
      <select className="field w-full" value={v} onChange={(e) => setV(e.target.value)}>{ds.variables.map((x) => <option key={x.name} value={x.name}>{varText(x)}</option>)}</select>
      <fieldset className="grp mt-2"><legend>Sort Order</legend>
        <label className="flex gap-2"><input type="radio" checked={asc} onChange={() => setAsc(true)} />Ascending</label>
        <label className="flex gap-2"><input type="radio" checked={!asc} onChange={() => setAsc(false)} />Descending</label>
      </fieldset>
      <div className="flex justify-center gap-2 mt-3"><button className="btn primary" onClick={ok}>OK</button><button className="btn" onClick={close}>Cancel</button></div>
    </DialogFrame>
  );
}

export function GoToDialog() {
  const s = useStore();
  const [n, setN] = useState('1');
  return (
    <DialogFrame title="Go To" onClose={close} width={300}>
      <label className="flex gap-2 items-center">Go to case number: <input className="field w-24" value={n} onChange={(e) => setN(e.target.value)} autoFocus /></label>
      <div className="flex justify-center gap-2 mt-3">
        <button className="btn primary" onClick={() => { const r = Math.max(1, Math.round(Number(n) || 1)) - 1; s.setView('data'); s.setDataTab('data'); setTimeout(() => useGrid.getState().go(r, 0), 30); close(); }}>Go</button>
        <button className="btn" onClick={close}>Close</button>
      </div>
    </DialogFrame>
  );
}

export function VarInfoDialog() {
  const s = useStore();
  const ds = s.datasets[s.active];
  const [i, setI] = useState(0);
  const v = ds.variables[i];
  return (
    <DialogFrame title="Variables" onClose={close} width={560}>
      <div className="flex gap-3">
        <div className="listbox w-48" style={{ height: 240 }}>{ds.variables.map((x, k) => <div key={x.name} className={`li ${k === i ? 'sel' : ''}`} onClick={() => setI(k)}><MeasureIcon m={x.measure} />{x.name}</div>)}</div>
        {v && (
          <div className="flex-1 bg-white border border-[#ccc] p-2 font-mono text-[11.5px] whitespace-pre-wrap">
            {`Name: ${v.name}\nLabel: ${v.label || '(none)'}\nType: ${v.type === 'numeric' ? `F${v.width}.${v.decimals}` : `A${v.width}`}\nMissing Values: ${v.missing.join(', ') || 'none'}\nMeasurement Level: ${v.measure}\nValue Labels:\n${Object.entries(v.values).map(([k, l]) => `  ${k}  ${l}`).join('\n') || '  (none)'}`}
          </div>
        )}
      </div>
      <div className="flex justify-center gap-2 mt-3"><button className="btn" onClick={() => { s.setView('data'); s.setDataTab('variable'); close(); }}>Go To (Variable View)</button><button className="btn" onClick={close}>Close</button></div>
    </DialogFrame>
  );
}

export function GenerateDialog() {
  const s = useStore();
  const [k, setK] = useState<DSKey>(s.active);
  const [n, setN] = useState(k === 'stroke' ? 200 : 150);
  const [seed, setSeed] = useState('');
  const [shape, setShape] = useState<'skewed' | 'normal'>('skewed');
  return (
    <DialogFrame title="Generate New Practice Data (DATA SIMULASI)" onClose={close} width={470}>
      <div className="grid grid-cols-[130px_1fr] gap-2 items-center">
        <span>Dataset:</span>
        <select className="field" value={k} onChange={(e) => { const v = e.target.value as DSKey; setK(v); setN(v === 'stroke' ? 200 : 150); }}><option value="stroke">stroke_valid (Soal 1–3)</option><option value="diabetes">diabetes_cost (Soal 4)</option></select>
        <span>Jumlah responden:</span><input type="number" min={30} max={2000} className="field" value={n} onChange={(e) => setN(Math.max(30, Math.min(2000, Number(e.target.value))))} />
        <span>Distribusi Cost/Glucose:</span>
        <select className="field" value={shape} onChange={(e) => setShape(e.target.value as 'skewed' | 'normal')}><option value="skewed">Realistis — miring ke kanan (cenderung nonparametrik)</option><option value="normal">Mendekati normal (cenderung parametrik)</option></select>
        <span>Seed (opsional):</span><input className="field" placeholder="acak" value={seed} onChange={(e) => setSeed(e.target.value)} />
      </div>
      <p className="text-[11px] text-[#555] mt-2">Data dibuat dengan pola hubungan klinis yang dirancang (mis. inaktivitas fisik ↑ risiko obesitas, biaya miring ke kanan & lebih tinggi pada diabetes). Hasil tiap seed berbeda — cocok untuk latihan berulang. Dataset lama akan diganti.</p>
      <div className="flex justify-center gap-2 mt-3">
        <button className="btn primary" onClick={() => { s.regenerate(k, seed ? Number(seed) : undefined, n, shape); s.setView('data'); close(); }}>Generate</button>
        <button className="btn" onClick={close}>Cancel</button>
      </div>
    </DialogFrame>
  );
}

export function ImportDialog({ ds, guess }: { ds: Dataset; guess: DSKey }) {
  const s = useStore();
  const [k, setK] = useState<DSKey>(guess);
  const roles = guessRoles(ds, k);
  const info = ROLE_INFO[k];
  return (
    <DialogFrame title={`Buka ${ds.fileName}`} onClose={close} width={500}>
      <p>{ds.rows.length} kasus, {ds.variables.length} variabel terbaca.</p>
      <div className="mt-2">Gunakan file ini sebagai:</div>
      <label className="flex gap-2 mt-1"><input type="radio" checked={k === 'stroke'} onChange={() => setK('stroke')} />DataSet1 — <b>stroke_valid</b> (Soal 1, 2, 3)</label>
      <label className="flex gap-2"><input type="radio" checked={k === 'diabetes'} onChange={() => setK('diabetes')} />DataSet2 — <b>diabetes_cost</b> (Soal 4)</label>
      <div className="mt-2 bg-white border border-[#ddd] p-2 text-[11.5px]">
        <b>Tebakan pemetaan variabel soal:</b>
        <ul className="mt-1">{info.map((r) => <li key={r.role}>{r.label}: {roles[r.role] ? <b>{roles[r.role]}</b> : <span className="text-[#b00020]">tidak ditemukan — atur di Dataset Library</span>}</li>)}</ul>
      </div>
      <div className="flex justify-center gap-2 mt-3">
        <button className="btn primary" onClick={() => { s.replaceDataset(k, { ...ds, simulated: false }); s.setView('data'); s.notify(`${ds.fileName} dimuat sebagai ${k === 'stroke' ? 'stroke_valid' : 'diabetes_cost'}. Data ini BUKAN simulasi.`, 'ok'); close(); }}>OK</button>
        <button className="btn" onClick={close}>Cancel</button>
      </div>
    </DialogFrame>
  );
}

export function AboutDialog() {
  return (
    <DialogFrame title="About SPSS Master Lab" onClose={close} width={460}>
      <div className="text-[13px] leading-relaxed">
        <div className="text-[18px] font-bold text-[#2b4f81]">SPSS MASTER LAB — Kapita Selekta 2</div>
        <p>Simulator latihan IBM SPSS Statistics untuk Praktikum V (soal 1–60). Bukan produk IBM dan tidak berafiliasi dengan IBM.</p>
        <p className="mt-2">Semua angka output dihitung langsung dari dataset aktif dengan mesin statistik yang diuji terhadap scipy.stats (t, χ², Fisher, OR, Levene, Shapiro-Wilk, Kolmogorov-Smirnov–Lilliefors, Mann-Whitney, Pearson, Spearman).</p>
        <p className="mt-2 sim-badge p-2 rounded">Dataset bawaan adalah <b>DATA SIMULASI</b>. Hasilnya tidak sama dengan file stroke_valid.sav / diabetes_cost asli. Untuk hasil asli, buka file .sav Anda melalui File → Open.</p>
      </div>
      <div className="flex justify-center mt-3"><button className="btn primary" onClick={close}>OK</button></div>
    </DialogFrame>
  );
}
