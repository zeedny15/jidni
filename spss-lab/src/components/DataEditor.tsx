import { useEffect, useMemo, useRef, useState } from 'react';
import { create } from 'zustand';
import { useStore } from '../store';
import { Cell, Measure, Variable, valueLabel } from '../data/types';
import { parseDelimited } from '../lib/csv';

export const useGrid = create<{ r: number; c: number; r2: number; c2: number; nonce: number; go: (r: number, c?: number) => void }>((set, get) => ({
  r: 0, c: 0, r2: 0, c2: 0, nonce: 0,
  go: (r, c) => set({ r, c: c ?? get().c, r2: r, c2: c ?? get().c, nonce: get().nonce + 1 }),
}));

export const MeasureIcon = ({ m }: { m: Measure }) => (
  <span title={m} className="inline-block w-[14px] text-center text-[11px] leading-none">
    {m === 'scale' ? <span style={{ color: '#c58b00' }}>📏</span> : m === 'ordinal' ? <span style={{ color: '#2a7a2a' }}>📶</span> : <span style={{ color: '#2a56a8' }}>🔵</span>}
  </span>
);

export function DataEditor() {
  const tab = useStore((s) => s.dataTab);
  const setTab = useStore((s) => s.setDataTab);
  const ds = useStore((s) => s.datasets[s.active]);
  return (
    <div className="flex flex-col h-full bg-white">
      {ds.simulated && (
        <div className="sim-badge px-3 py-1 text-[11.5px] border-x-0 border-t-0">
          ⚠ {ds.note} Seed: {ds.seed}. Untuk memakai data asli, buka File → Open → Data… lalu pilih stroke_valid.sav / diabetes_cost.sav dari komputer Anda.
        </div>
      )}
      <div className="flex-1 min-h-0">{tab === 'data' ? <DataView /> : <VariableView />}</div>
      <div className="tabs-bottom flex bg-[#f0f0f0] border-t border-[#b9b9b9]">
        <button data-tutor="tab:data" className={tab === 'data' ? 'on' : ''} onClick={() => setTab('data')} title="Data View: setiap BARIS = satu kasus/pasien, setiap KOLOM = satu variabel.">Data View</button>
        <button data-tutor="tab:variable" className={tab === 'variable' ? 'on' : ''} onClick={() => setTab('variable')} title="Variable View: definisi tiap variabel (nama, label, kode nilai, skala ukur).">Variable View</button>
      </div>
    </div>
  );
}

// =========================================================== DATA VIEW
function DataView() {
  const ds = useStore((s) => s.datasets[s.active]);
  const showLabels = useStore((s) => s.valueLabels);
  const { setCell, setCells, insertCase, insertVariable, deleteCases, deleteVariable, notify } = useStore.getState();
  const g = useGrid();
  const [edit, setEdit] = useState<string | null>(null);
  const [menu, setMenu] = useState<{ x: number; y: number; kind: 'row' | 'col'; i: number } | null>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const extraCols = Math.max(0, 14 - ds.variables.length);
  const nRows = Math.max(ds.rows.length + 5, 30);
  const [limit, setLimit] = useState(300);
  const shown = Math.min(nRows, limit);

  const sel = useMemo(() => ({ r0: Math.min(g.r, g.r2), r1: Math.max(g.r, g.r2), c0: Math.min(g.c, g.c2), c1: Math.max(g.c, g.c2) }), [g.r, g.r2, g.c, g.c2]);

  useEffect(() => {
    const el = wrap.current?.querySelector(`[data-cell="${g.r}-${g.c}"]`) as HTMLElement | null;
    if (g.r >= limit) setLimit(g.r + 100);
    el?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [g.nonce, g.r, g.c]);

  const display = (v: Variable | undefined, c: Cell) => {
    if (!v) return '';
    if (c === null || c === undefined) return v.type === 'numeric' ? '.' : '';
    if (showLabels && v.values[String(c)] !== undefined) return v.values[String(c)];
    if (typeof c === 'number') return c.toFixed(v.decimals);
    return c;
  };

  const commit = (r: number, c: number, raw: string) => {
    const v = ds.variables[c];
    if (!v) { notify('Buat variabel dulu (klik kanan header → Insert Variable, atau ketik nama di Variable View).', 'error'); return; }
    if (v.type === 'string') { setCell(r, c, raw); return; }
    const t = raw.trim();
    if (t === '' || t === '.') { setCell(r, c, null); return; }
    const lab = Object.entries(v.values).find(([, l]) => l.toLowerCase() === t.toLowerCase());
    if (lab) { setCell(r, c, Number(lab[0])); return; }
    const n = Number(t.replace(',', '.'));
    if (!isFinite(n)) { notify(`"${raw}" bukan angka. Variabel ${v.name} bertipe Numeric.`, 'error'); return; }
    setCell(r, c, n);
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (edit !== null) return;
    const maxC = ds.variables.length - 1 + extraCols;
    const mv = (dr: number, dc: number) => {
      e.preventDefault();
      const r = Math.max(0, Math.min(nRows - 1, g.r + dr)), c = Math.max(0, Math.min(maxC, g.c + dc));
      if (e.shiftKey) useGrid.setState({ r2: r, c2: c, nonce: g.nonce + 1 });
      else useGrid.getState().go(r, c);
    };
    if (e.key === 'ArrowDown' || e.key === 'Enter') mv(1, 0);
    else if (e.key === 'ArrowUp') mv(-1, 0);
    else if (e.key === 'ArrowLeft') mv(0, -1);
    else if (e.key === 'ArrowRight' || e.key === 'Tab') mv(0, 1);
    else if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      const block: Cell[][] = [];
      for (let r = sel.r0; r <= sel.r1 && r < ds.rows.length; r++) { const row: Cell[] = []; for (let c = sel.c0; c <= Math.min(sel.c1, ds.variables.length - 1); c++) row.push(null); block.push(row); }
      if (block.length && block[0].length) setCells(sel.r0, sel.c0, block);
    } else if (e.key === 'F2') { e.preventDefault(); setEdit(String(ds.rows[g.r]?.[g.c] ?? '')); }
    else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey) { setEdit(''); }
  };

  const onCopy = (e: React.ClipboardEvent) => {
    if (edit !== null) return;
    e.preventDefault();
    const lines: string[] = [];
    for (let r = sel.r0; r <= sel.r1; r++) {
      const cells: string[] = [];
      for (let c = sel.c0; c <= sel.c1; c++) { const v = ds.variables[c]; const x = ds.rows[r]?.[c]; cells.push(x === null || x === undefined ? '' : showLabels && v?.values[String(x)] ? v.values[String(x)] : String(x)); }
      lines.push(cells.join('\t'));
    }
    e.clipboardData.setData('text/plain', lines.join('\n'));
    notify(`${(sel.r1 - sel.r0 + 1) * (sel.c1 - sel.c0 + 1)} sel disalin.`, 'ok');
  };
  const onPaste = (e: React.ClipboardEvent) => {
    if (edit !== null) return;
    e.preventDefault();
    const rows = parseDelimited(e.clipboardData.getData('text/plain').replace(/\r/g, ''));
    const block: Cell[][] = rows.map((r) => r.map((x, j) => {
      const v = ds.variables[g.c + j];
      const t = x.trim();
      if (t === '' || t === '.') return null;
      if (v?.type === 'string') return x;
      const lab = v && Object.entries(v.values).find(([, l]) => l.toLowerCase() === t.toLowerCase());
      if (lab) return Number(lab[0]);
      const n = Number(t.replace(',', '.'));
      return isFinite(n) ? n : null;
    }));
    setCells(g.r, g.c, block);
    notify(`${rows.length} baris ditempel mulai kasus ${g.r + 1}.`, 'ok');
  };

  const colW = (v?: Variable) => Math.max(64, (v?.columns ?? 8) * 8 + 16);
  const nCols = ds.variables.length + extraCols;

  return (
    <div className="h-full flex flex-col" onClick={() => setMenu(null)}>
      <div className="flex items-center gap-2 px-2 py-[2px] border-b border-[#ddd] bg-[#fafafa] text-[11.5px]">
        <span className="font-semibold w-16">{g.r + 1} : {ds.variables[g.c]?.name ?? ''}</span>
        <span className="flex-1 field leading-[19px] truncate">{ds.rows[g.r] ? display(ds.variables[g.c], ds.rows[g.r][g.c] ?? null) : ''}</span>
        <span className="text-[#555]">Visible: {ds.variables.length} of {ds.variables.length} Variables</span>
      </div>
      <div ref={wrap} className="flex-1 overflow-auto scroll-thin outline-none" tabIndex={0} onKeyDown={onKey} onCopy={onCopy} onPaste={onPaste} data-tutor="grid">
        <table className="sgrid" style={{ width: 48 + Array.from({ length: nCols }, (_, c) => colW(ds.variables[c])).reduce((a, b) => a + b, 0) }}>
          <colgroup><col style={{ width: 48 }} />{Array.from({ length: nCols }, (_, c) => <col key={c} style={{ width: colW(ds.variables[c]) }} />)}</colgroup>
          <thead>
            <tr>
              <th className="corner" />
              {Array.from({ length: nCols }, (_, c) => {
                const v = ds.variables[c];
                return (
                  <th key={c} className={c >= sel.c0 && c <= sel.c1 ? 'hlcol' : ''} title={v ? `${v.label || v.name}\nMeasure: ${v.measure}` : 'Kolom kosong — ketik nilai untuk membuat variabel baru'}
                    onClick={() => useGrid.setState({ c, c2: c, r: 0, r2: nRows - 1 })}
                    onContextMenu={(e) => { e.preventDefault(); setMenu({ x: e.clientX, y: e.clientY, kind: 'col', i: c }); }}>
                    {v ? <span className="inline-flex items-center gap-1"><MeasureIcon m={v.measure} />{v.name}</span> : <span className="text-[#aaa]">var</span>}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: shown }, (_, r) => {
              const row = ds.rows[r];
              return (
                <tr key={r}>
                  <th className={r >= sel.r0 && r <= sel.r1 ? 'hlrow' : ''} onClick={() => useGrid.setState({ r, r2: r, c: 0, c2: nCols - 1 })}
                    onContextMenu={(e) => { e.preventDefault(); setMenu({ x: e.clientX, y: e.clientY, kind: 'row', i: r }); }}>{r + 1}</th>
                  {Array.from({ length: nCols }, (_, c) => {
                    const v = ds.variables[c];
                    const isAct = g.r === r && g.c === c;
                    const inSel = r >= sel.r0 && r <= sel.r1 && c >= sel.c0 && c <= sel.c1;
                    const val = row?.[c];
                    return (
                      <td key={c} data-cell={`${r}-${c}`} className={`${isAct ? 'active' : inSel ? 'insel' : ''} ${row && val === null ? 'missing' : ''}`}
                        style={{ textAlign: v?.align ?? 'right' }}
                        onMouseDown={(e) => { if (edit !== null && !isAct) setEdit(null); if (e.shiftKey) useGrid.setState({ r2: r, c2: c }); else useGrid.getState().go(r, c); }}
                        onMouseEnter={(e) => { if (e.buttons === 1) useGrid.setState({ r2: r, c2: c }); }}
                        onDoubleClick={() => setEdit(val === null || val === undefined ? '' : String(val))}>
                        {isAct && edit !== null ? (
                          showLabels && v && Object.keys(v.values).length ? (
                            <select autoFocus defaultValue={String(val ?? '')} onChange={(e) => { commit(r, c, e.target.value); setEdit(null); }} onBlur={() => setEdit(null)}>
                              <option value="">.</option>
                              {Object.entries(v.values).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                            </select>
                          ) : (
                            <input autoFocus defaultValue={edit}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); commit(r, c, (e.target as HTMLInputElement).value); setEdit(null); useGrid.getState().go(e.key === 'Enter' ? r + 1 : r, e.key === 'Tab' ? c + 1 : c); wrap.current?.focus(); }
                                if (e.key === 'Escape') { setEdit(null); wrap.current?.focus(); }
                              }}
                              onBlur={(e) => { if (e.target.value !== edit) commit(r, c, e.target.value); setEdit(null); }} />
                          )
                        ) : row ? display(v, val ?? null) : ''}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
        {shown < nRows && (
          <button className="btn m-2" onClick={() => setLimit(limit + 500)}>Tampilkan {Math.min(500, nRows - shown)} baris berikutnya ({shown}/{nRows})</button>
        )}
      </div>
      {menu && (
        <div className="menu-pop fixed" style={{ left: menu.x, top: menu.y }}>
          {menu.kind === 'row' ? (
            <>
              <div className="menu-item" onMouseDown={() => { insertCase(menu.i); setMenu(null); }}>Insert Cases (di atas baris {menu.i + 1})</div>
              <div className="menu-item" onMouseDown={() => { const rows = []; for (let r = sel.r0; r <= sel.r1; r++) if (r < ds.rows.length) rows.push(r); deleteCases(rows.length && menu.i >= sel.r0 && menu.i <= sel.r1 ? rows : [menu.i]); setMenu(null); }}>Clear (hapus kasus terpilih)</div>
            </>
          ) : (
            <>
              <div className="menu-item" onMouseDown={() => { insertVariable(Math.min(menu.i, ds.variables.length)); setMenu(null); }}>Insert Variable</div>
              {ds.variables[menu.i] && <div className="menu-item" onMouseDown={() => { if (confirm(`Hapus variabel ${ds.variables[menu.i].name}?`)) deleteVariable(menu.i); setMenu(null); }}>Clear (hapus variabel)</div>}
              {ds.variables[menu.i] && <div className="menu-item" onMouseDown={() => { useStore.getState().openDialog('valuelabels', { col: menu.i }); setMenu(null); }}>Value Labels…</div>}
            </>
          )}
        </div>
      )}
    </div>
  );
}

// =========================================================== VARIABLE VIEW
const COL_HELP: Record<string, string> = {
  Name: 'Nama pendek variabel (tanpa spasi, diawali huruf). Dipakai di syntax SPSS.',
  Type: 'Jenis data: Numeric (angka) atau String (teks). Analisis statistik butuh Numeric.',
  Width: 'Jumlah karakter maksimum yang disimpan.',
  Decimals: 'Jumlah angka di belakang koma yang ditampilkan.',
  Label: 'Nama lengkap variabel yang muncul di output (mis. "Physical activity").',
  Values: 'Value labels: arti setiap kode (mis. 1 = Yes, 2 = No). Wajib untuk variabel kategorik.',
  Missing: 'Kode yang dianggap data hilang (mis. 99 = tidak tahu). Nilai ini dikeluarkan dari analisis.',
  Columns: 'Lebar kolom di Data View (tampilan saja).',
  Align: 'Perataan teks di Data View.',
  Measure: 'Skala ukur: Nominal (kategori tanpa urutan), Ordinal (kategori berurutan), Scale (numerik interval/rasio). Menentukan uji statistik!',
  Role: 'Peran variabel pada beberapa prosedur otomatis (Input/Target). Tidak memengaruhi analisis klasik di praktikum ini.',
};

function VariableView() {
  const ds = useStore((s) => s.datasets[s.active]);
  const { setVar, openDialog, insertVariable } = useStore.getState();
  const [editing, setEditing] = useState<string | null>(null);
  const cols = Object.keys(COL_HELP);
  const txt = (i: number, key: 'name' | 'label', v: Variable) =>
    editing === `${i}-${key}` ? (
      <input autoFocus defaultValue={v[key]} onBlur={(e) => { if (e.target.value !== v[key]) setVar(i, { [key]: e.target.value }); setEditing(null); }}
        onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); if (e.key === 'Escape') setEditing(null); }} />
    ) : <span className="block w-full" onDoubleClick={() => setEditing(`${i}-${key}`)} onClick={() => setEditing(`${i}-${key}`)}>{v[key]}</span>;
  const num = (i: number, key: 'width' | 'decimals' | 'columns', v: Variable) => (
    <input type="number" min={0} max={key === 'decimals' ? 16 : 255} value={v[key]} onChange={(e) => setVar(i, { [key]: Math.max(0, Number(e.target.value)) })} />
  );
  return (
    <div className="h-full overflow-auto scroll-thin">
      <table className="sgrid" style={{ width: 1180 }}>
        <colgroup>
          <col style={{ width: 40 }} />
          {[110, 86, 56, 64, 230, 170, 110, 64, 70, 92, 80].map((w, i) => <col key={i} style={{ width: w }} />)}
        </colgroup>
        <thead>
          <tr><th className="corner" />{cols.map((c) => <th key={c} title={COL_HELP[c]} className="cursor-help">{c} <span className="text-[#7a8ba3]">ⓘ</span></th>)}</tr>
        </thead>
        <tbody>
          {ds.variables.map((v, i) => (
            <tr key={i}>
              <th>{i + 1}</th>
              <td>{txt(i, 'name', v)}</td>
              <td><select value={v.type} onChange={(e) => setVar(i, { type: e.target.value as Variable['type'], align: e.target.value === 'string' ? 'left' : 'right' })}><option value="numeric">Numeric</option><option value="string">String</option></select></td>
              <td>{num(i, 'width', v)}</td>
              <td>{num(i, 'decimals', v)}</td>
              <td>{txt(i, 'label', v)}</td>
              <td className="cursor-pointer" title="Klik untuk mengatur value labels" onClick={() => openDialog('valuelabels', { col: i })}>
                <span className="flex justify-between"><span className="truncate">{Object.keys(v.values).length ? Object.entries(v.values).map(([k, l]) => `{${k}, ${l}}`).join(' ') : 'None'}</span><span className="text-[#888]">…</span></span>
              </td>
              <td className="cursor-pointer" onClick={() => openDialog('missing', { col: i })}>
                <span className="flex justify-between"><span>{v.missing.length ? v.missing.join(', ') : 'None'}</span><span className="text-[#888]">…</span></span>
              </td>
              <td>{num(i, 'columns', v)}</td>
              <td><select value={v.align} onChange={(e) => setVar(i, { align: e.target.value as Variable['align'] })}><option value="left">Left</option><option value="right">Right</option><option value="center">Center</option></select></td>
              <td>
                <span className="flex items-center gap-1"><MeasureIcon m={v.measure} />
                  <select value={v.measure} onChange={(e) => setVar(i, { measure: e.target.value as Measure })}><option value="scale">Scale</option><option value="ordinal">Ordinal</option><option value="nominal">Nominal</option></select></span>
              </td>
              <td><select value={v.role} onChange={(e) => setVar(i, { role: e.target.value as Variable['role'] })}>{['input', 'target', 'both', 'none', 'partition', 'split'].map((r) => <option key={r} value={r}>{r[0].toUpperCase() + r.slice(1)}</option>)}</select></td>
            </tr>
          ))}
          <tr><th>{ds.variables.length + 1}</th><td colSpan={11}><button className="text-[#1f5aa6] hover:underline" onClick={() => insertVariable()}>+ Tambah variabel baru</button></td></tr>
        </tbody>
      </table>
      <div className="p-3 text-[12px] text-[#444] max-w-3xl">
        <b>Tips:</b> Arahkan kursor ke judul kolom (ⓘ) untuk penjelasannya. Klik sel <i>Values</i> untuk melihat/menambah kode kategori. Variabel dengan Values (1 = Yes, 2 = No) adalah
        variabel <b>kategorik</b>; variabel ber-Measure <b>Scale</b> adalah <b>numerik</b>.
      </div>
    </div>
  );
}

export { valueLabel };
