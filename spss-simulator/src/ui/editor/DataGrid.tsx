import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '../../store';
import { cellDisplay, copySelection, pasteAt } from '../actions';
import { insertCases, insertVariable, parseCellInput, setCell, sortCases, deleteVariables, deleteCases, nextVarName } from '../../data/transform';
import { makeVariable } from '../../data/types';
import { ContextMenu, CtxItem } from '../common/ContextMenu';

const ROW_H = 23;
const EXTRA_COLS = 6;
const colW = (chars: number) => Math.max(56, Math.round(chars * 8.6 + 14));

export function DataGrid() {
  const ds = useStore((s) => s.dataset);
  const labels = useStore((s) => s.ui.valueLabels);
  const gridLines = useStore((s) => s.ui.gridLines);
  const sel = useStore((s) => s.ui.selected);
  const decimal = useStore((s) => s.settings.decimal);
  const { setUI, commit, toast } = useStore.getState();
  const [anchor, setAnchor] = useState<{ row: number; col: number } | null>(null);
  const [editing, setEditing] = useState<{ row: number; col: number; text: string } | null>(null);
  const [ctx, setCtx] = useState<{ x: number; y: number; items: CtxItem[] } | null>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [viewH, setViewH] = useState(600);
  const wrap = useRef<HTMLDivElement>(null);

  const nCols = ds.variables.length + EXTRA_COLS;
  const nRows = Math.max(ds.rows.length + 25, 45);
  const firstRow = Math.max(0, Math.floor(scrollTop / ROW_H) - 6);
  const lastRow = Math.min(nRows, Math.ceil((scrollTop + viewH) / ROW_H) + 6);
  const filterId = ds.filterVar;

  useLayoutEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setViewH(el.clientHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // pastikan sel terpilih terlihat
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const top = (sel.row + 1) * ROW_H;
    if (top < el.scrollTop + ROW_H) el.scrollTop = top - ROW_H;
    else if (top + ROW_H > el.scrollTop + el.clientHeight) el.scrollTop = top + ROW_H - el.clientHeight;
    const cellEl = el.querySelector(`td[data-c="${sel.col}"]`) as HTMLElement | null;
    if (cellEl) {
      const l = cellEl.offsetLeft, r = l + cellEl.offsetWidth;
      if (l < el.scrollLeft + 60) el.scrollLeft = Math.max(0, l - 60);
      else if (r > el.scrollLeft + el.clientWidth) el.scrollLeft = r - el.clientWidth + 4;
    }
  }, [sel.row, sel.col]);

  const range = useMemo(() => {
    if (!anchor) return null;
    return { r0: Math.min(anchor.row, sel.row), r1: Math.max(anchor.row, sel.row), c0: Math.min(anchor.col, sel.col), c1: Math.max(anchor.col, sel.col) };
  }, [anchor, sel]);

  const select = (row: number, col: number, extend = false) => {
    if (extend) { if (!anchor) setAnchor(sel); }
    else setAnchor(null);
    setUI({ selected: { row: Math.max(0, Math.min(nRows - 1, row)), col: Math.max(0, Math.min(nCols - 1, col)) } });
  };

  const commitEdit = (move: 'down' | 'right' | 'none' = 'down') => {
    if (!editing) return;
    const { row, col, text } = editing;
    setEditing(null);
    let d = useStore.getState().dataset;
    let v = d.variables[col];
    if (!v) {
      if (text.trim() === '') return;
      // ketik pada kolom kosong → SPSS membuat variabel baru otomatis
      while (d.variables.length < col) d = insertVariable(d, d.variables.length);
      v = makeVariable(nextVarName(d), { decimals: 2 });
      d = insertVariable(d, col, v);
      toast(`Variabel baru ${v.name} dibuat. Ganti nama & atur propertinya di Variable View.`, 'info');
    }
    try {
      const val = parseCellInput(v, text, decimal === ',');
      const old = d.rows[row]?.[v.id] ?? null;
      if (old !== val || d !== useStore.getState().dataset) commit(setCell(d, row, v.id, val));
    } catch (e) {
      toast((e as Error).message, 'error');
    }
    if (move === 'down') select(row + 1, col);
    if (move === 'right') select(row, col + 1);
    wrap.current?.focus();
  };

  const startEdit = (row: number, col: number, initial?: string) => {
    const v = ds.variables[col];
    const cur = v ? ds.rows[row]?.[v.id] ?? null : null;
    let text = initial ?? '';
    if (initial === undefined && cur !== null && v) text = typeof cur === 'number' ? (decimal === ',' ? String(cur).replace('.', ',') : String(cur)) : String(cur);
    setEditing({ row, col, text });
  };

  const clearRange = () => {
    const r = range ?? { r0: sel.row, r1: sel.row, c0: sel.col, c1: sel.col };
    let d = ds;
    let changed = false;
    for (let i = r.r0; i <= Math.min(r.r1, d.rows.length - 1); i++)
      for (let j = r.c0; j <= r.c1; j++) { const v = d.variables[j]; if (v && d.rows[i][v.id] !== null) { d = setCell(d, i, v.id, null); changed = true; } }
    if (changed) commit(d);
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (editing) return;
    const ctrl = e.ctrlKey || e.metaKey;
    if (ctrl && e.key.toLowerCase() === 'c') { e.preventDefault(); const r = range ?? { r0: sel.row, r1: sel.row, c0: sel.col, c1: sel.col }; copySelection(r.r0, r.c0, r.r1, r.c1); return; }
    if (ctrl && e.key.toLowerCase() === 'z') { e.preventDefault(); useStore.getState().undo(); return; }
    if (ctrl && e.key.toLowerCase() === 'y') { e.preventDefault(); useStore.getState().redo(); return; }
    if (ctrl && e.key.toLowerCase() === 'f') { e.preventDefault(); useStore.getState().openDialog('find'); return; }
    if (ctrl) return;
    const sh = e.shiftKey;
    switch (e.key) {
      case 'ArrowDown': e.preventDefault(); select(sel.row + 1, sel.col, sh); return;
      case 'ArrowUp': e.preventDefault(); select(sel.row - 1, sel.col, sh); return;
      case 'ArrowRight': e.preventDefault(); select(sel.row, sel.col + 1, sh); return;
      case 'ArrowLeft': e.preventDefault(); select(sel.row, sel.col - 1, sh); return;
      case 'Tab': e.preventDefault(); select(sel.row, sel.col + (sh ? -1 : 1)); return;
      case 'Enter': e.preventDefault(); select(sel.row + (sh ? -1 : 1), sel.col); return;
      case 'PageDown': e.preventDefault(); select(sel.row + 20, sel.col); return;
      case 'PageUp': e.preventDefault(); select(sel.row - 20, sel.col); return;
      case 'Home': e.preventDefault(); select(sel.row, 0); return;
      case 'End': e.preventDefault(); select(sel.row, Math.max(0, ds.variables.length - 1)); return;
      case 'F2': e.preventDefault(); startEdit(sel.row, sel.col); return;
      case 'Delete': case 'Backspace': e.preventDefault(); clearRange(); return;
    }
    if (e.key.length === 1) { e.preventDefault(); startEdit(sel.row, sel.col, e.key); }
  };

  const onPaste = (e: React.ClipboardEvent) => {
    if (editing) return;
    e.preventDefault();
    pasteAt(sel.row, sel.col, e.clipboardData.getData('text/plain'));
  };

  const headerMenu = (e: React.MouseEvent, col: number) => {
    e.preventDefault();
    const v = ds.variables[col];
    select(0, col);
    const items: CtxItem[] = v ? [
      { label: 'Sort Ascending', action: () => commit(sortCases(ds, [{ id: v.id, dir: 'asc' }])) },
      { label: 'Sort Descending', action: () => commit(sortCases(ds, [{ id: v.id, dir: 'desc' }])) },
      { sep: true },
      { label: 'Insert Variable', action: () => commit(insertVariable(ds, col)) },
      { label: 'Clear (hapus variabel)', action: () => { if (confirm(`Hapus variabel ${v.name}?`)) commit(deleteVariables(ds, [v.id])); } },
      { sep: true },
      { label: 'Variable Information', action: () => useStore.getState().openDialog('variablesInfo', { varId: v.id }) },
      { label: 'Descriptive Statistics', action: () => useStore.getState().run({ proc: v.measure === 'scale' ? 'descriptives' : 'frequencies', vars: [v.id], ...(v.measure === 'scale' ? { stats: { mean: true, sum: false, sd: true, variance: false, range: false, min: true, max: true, se: false, skew: false, kurt: false }, saveZ: false } : { showTables: true, stats: { mean: false, median: false, mode: false, sum: false, sd: false, variance: false, range: false, min: false, max: false, se: false, skew: false, kurt: false, quartiles: false }, chart: 'none', normalCurve: false }) } as never) },
    ] : [{ label: 'Insert Variable', action: () => { let d = ds; while (d.variables.length <= col) d = insertVariable(d, d.variables.length); commit(d); } }];
    setCtx({ x: e.clientX, y: e.clientY, items });
  };
  const rowMenu = (e: React.MouseEvent, row: number) => {
    e.preventDefault();
    select(row, sel.col);
    setCtx({ x: e.clientX, y: e.clientY, items: [
      { label: 'Insert Cases', action: () => commit(insertCases(ds, Math.min(row, ds.rows.length))) },
      { label: 'Clear (hapus kasus)', action: () => row < ds.rows.length && commit(deleteCases(ds, [row])), disabled: row >= ds.rows.length },
    ] });
  };
  const cellMenu = (e: React.MouseEvent, row: number, col: number) => {
    e.preventDefault();
    if (!range) select(row, col);
    setCtx({ x: e.clientX, y: e.clientY, items: [
      { label: 'Copy', action: () => { const r = range ?? { r0: row, r1: row, c0: col, c1: col }; copySelection(r.r0, r.c0, r.r1, r.c1); } },
      { label: 'Paste', action: () => pasteAt(row, col) },
      { label: 'Clear', action: clearRange },
      { sep: true },
      { label: 'Insert Variable', action: () => commit(insertVariable(ds, Math.min(col, ds.variables.length))) },
      { label: 'Insert Cases', action: () => commit(insertCases(ds, Math.min(row, ds.rows.length))) },
      { label: 'Value Labels ' + (labels ? '(matikan)' : '(tampilkan)'), action: () => setUI({ valueLabels: !labels }) },
    ] });
  };

  const widths = [...ds.variables.map((v) => colW(Math.max(v.columns, 4))), ...Array(EXTRA_COLS).fill(72)];
  const rowsToRender = [];
  for (let r = firstRow; r < lastRow; r++) rowsToRender.push(r);

  return (
    <div ref={wrap} className="grid-wrap flex-1" tabIndex={0} onKeyDown={onKey} onPaste={onPaste} onScroll={(e) => setScrollTop((e.target as HTMLDivElement).scrollTop)} data-tut="grid:data" aria-label="Data View">
      <table className={`grid-table ${gridLines === false ? 'nolines' : ''}`} style={{ width: 50 + widths.reduce((a, b) => a + b, 0) }}>
        <colgroup><col style={{ width: 50 }} />{widths.map((w, i) => <col key={i} style={{ width: w }} />)}</colgroup>
        <thead>
          <tr>
            <th className="corner" />
            {Array.from({ length: nCols }, (_, c) => {
              const v = ds.variables[c];
              return (
                <th key={c} className={sel.col === c ? 'colsel' : ''} onClick={() => select(0, c)} onContextMenu={(e) => headerMenu(e, c)} title={v ? `${v.name}${v.label ? ' — ' + v.label : ''}\nType: ${v.type}; Measure: ${v.measure}${v.values.length ? '\nValues: ' + v.values.map((x) => `${x.value}=${x.label}`).join(', ') : ''}` : 'Kolom kosong — ketik data untuk membuat variabel baru'}
                  data-tut={v ? `col:${v.name}` : undefined} style={{ color: v ? undefined : '#a3acb6' }}>
                  {v ? v.name : 'var'}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {firstRow > 0 && <tr style={{ height: firstRow * ROW_H }}><td colSpan={nCols + 1} style={{ border: 'none' }} /></tr>}
          {rowsToRender.map((r) => {
            const row = ds.rows[r];
            const filtered = !!(filterId && row && row[filterId] === 0);
            return (
              <tr key={r} className={filtered ? 'filtered' : ''}>
                <th className={sel.row === r ? 'rowsel' : ''} onClick={() => select(r, sel.col)} onContextMenu={(e) => rowMenu(e, r)} style={{ color: row ? undefined : '#b0b8c1' }}>{filtered ? '/' : ''}{r + 1}</th>
                {Array.from({ length: nCols }, (_, c) => {
                  const v = ds.variables[c];
                  const isSel = sel.row === r && sel.col === c;
                  const inRange = range && r >= range.r0 && r <= range.r1 && c >= range.c0 && c <= range.c1;
                  if (editing && editing.row === r && editing.col === c) {
                    const useSelect = labels && v && v.values.length > 0;
                    return (
                      <td key={c} className="sel" data-c={c}>
                        {useSelect ? (
                          <select autoFocus value={editing.text} onChange={(e) => setEditing({ ...editing, text: e.target.value })} onBlur={() => commitEdit('none')} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); commitEdit('down'); } if (e.key === 'Escape') { setEditing(null); wrap.current?.focus(); } }}>
                            <option value="">.</option>
                            {v.values.map((x) => <option key={String(x.value)} value={String(x.value)}>{x.label}</option>)}
                          </select>
                        ) : (
                          <input autoFocus value={editing.text} onChange={(e) => setEditing({ ...editing, text: e.target.value })} onBlur={() => commitEdit('none')}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') { e.preventDefault(); commitEdit('down'); }
                              else if (e.key === 'Tab') { e.preventDefault(); commitEdit('right'); }
                              else if (e.key === 'Escape') { setEditing(null); wrap.current?.focus(); }
                              else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && !e.shiftKey) { e.preventDefault(); const t = editing; commitEdit('none'); select(t.row + (e.key === 'ArrowDown' ? 1 : -1), t.col); }
                            }}
                            style={{ textAlign: v?.align === 'left' || v?.type === 'string' ? 'left' : 'right' }} />
                        )}
                      </td>
                    );
                  }
                  const cell = v && row ? row[v.id] ?? null : null;
                  const txt = v && row ? cellDisplay(cell, v, labels, decimal) : '';
                  return (
                    <td key={c} data-c={c} className={`${isSel ? 'sel' : ''} ${inRange && !isSel ? 'range' : ''} ${!v ? 'empty-col' : ''} ${cell === null && v ? 'ghost' : ''}`}
                      style={{ textAlign: v ? (v.align === 'center' ? 'center' : v.align === 'left' || (labels && v.values.some((x) => String(x.value) === String(cell))) ? 'left' : 'right') : undefined }}
                      onMouseDown={(e) => { if (e.button === 0) { select(r, c, e.shiftKey); wrap.current?.focus(); } }}
                      onDoubleClick={() => startEdit(r, c)}
                      onContextMenu={(e) => cellMenu(e, r, c)}>
                      {txt}
                    </td>
                  );
                })}
              </tr>
            );
          })}
          {lastRow < nRows && <tr style={{ height: (nRows - lastRow) * ROW_H }}><td colSpan={nCols + 1} style={{ border: 'none' }} /></tr>}
        </tbody>
      </table>
      {ctx && <ContextMenu {...ctx} onClose={() => setCtx(null)} />}
    </div>
  );
}
