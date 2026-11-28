import { useRef, useState } from 'react';
import { useStore } from '../../store';
import { insertVariable, updateVariable, validateVarName, deleteVariables, moveVariable } from '../../data/transform';
import { makeVariable, Variable, Measure, Align, Role } from '../../data/types';
import { ContextMenu, CtxItem } from '../common/ContextMenu';
import { MeasureIcon } from '../common/VarIcon';

const COLS = ['Name', 'Type', 'Width', 'Decimals', 'Label', 'Values', 'Missing', 'Columns', 'Align', 'Measure', 'Role'] as const;
type Col = (typeof COLS)[number];
const WIDTH: Record<Col, number> = { Name: 120, Type: 92, Width: 58, Decimals: 68, Label: 230, Values: 150, Missing: 100, Columns: 64, Align: 74, Measure: 96, Role: 78 };
const TYPE_LABEL = { numeric: 'Numeric', string: 'String', date: 'Date' } as const;

export function missingText(v: Variable) {
  const m = v.missing;
  if (m.type === 'none') return 'None';
  if (m.type === 'discrete') return m.values.join(', ');
  return `${m.low} - ${m.high}${m.type === 'range+1' && m.values.length ? `, ${m.values[0]}` : ''}`;
}
export function valuesText(v: Variable) {
  if (!v.values.length) return 'None';
  const f = v.values[0];
  return `{${f.value}, ${f.label}}${v.values.length > 1 ? '...' : ''}`;
}

export function VariableGrid() {
  const ds = useStore((s) => s.dataset);
  const sel = useStore((s) => s.ui.selected);
  const { commit, setUI, openDialog, toast } = useStore.getState();
  const [editing, setEditing] = useState<{ row: number; col: Col; text: string } | null>(null);
  const [ctx, setCtx] = useState<{ x: number; y: number; items: CtxItem[] } | null>(null);
  const [selCol, setSelCol] = useState<Col>('Name');
  const wrap = useRef<HTMLDivElement>(null);
  const nRows = Math.max(ds.variables.length + 15, 30);

  const commitEdit = () => {
    if (!editing) return;
    const { row, col, text } = editing;
    setEditing(null);
    const v = ds.variables[row];
    if (col === 'Name') {
      const name = text.trim();
      if (!v) {
        if (!name) return;
        const err = validateVarName(name, ds);
        if (err) { toast(err, 'error'); return; }
        let d = ds;
        while (d.variables.length < row) d = insertVariable(d, d.variables.length);
        const nv = makeVariable(name, { decimals: 2 });
        commit(insertVariable(d, row, nv));
        toast(`Variabel "${name}" dibuat (Numeric, 2 desimal, Scale). Atur Decimals, Label, Values, dan Measure.`, 'success');
        return;
      }
      if (name === v.name) return;
      const err = validateVarName(name, ds, v.id);
      if (err) { toast(err, 'error'); return; }
      commit(updateVariable(ds, v.id, { name }));
      return;
    }
    if (!v) return;
    if (col === 'Label') commit(updateVariable(ds, v.id, { label: text }));
    if (col === 'Width' || col === 'Decimals' || col === 'Columns') {
      const n = parseInt(text, 10);
      if (!Number.isFinite(n) || n < 0 || (col !== 'Decimals' && n < 1) || n > (col === 'Decimals' ? 16 : 255)) { toast(`${col} harus bilangan bulat ${col === 'Decimals' ? '0–16' : '1–255'}.`, 'error'); return; }
      if (col === 'Decimals' && v.type === 'string') { toast('Variabel String tidak memiliki desimal.', 'error'); return; }
      commit(updateVariable(ds, v.id, { [col.toLowerCase()]: n } as Partial<Variable>));
    }
  };

  const setSelect = (row: number, col: Col) => { setSelCol(col); setUI({ selected: { row, col: sel.col } }); };

  const onKey = (e: React.KeyboardEvent) => {
    if (editing) return;
    const ci = COLS.indexOf(selCol);
    if (e.key === 'ArrowDown') { e.preventDefault(); setSelect(Math.min(nRows - 1, sel.row + 1), selCol); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setSelect(Math.max(0, sel.row - 1), selCol); }
    else if (e.key === 'ArrowRight' || e.key === 'Tab') { e.preventDefault(); setSelect(sel.row, COLS[Math.min(COLS.length - 1, ci + 1)]); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); setSelect(sel.row, COLS[Math.max(0, ci - 1)]); }
    else if (e.key === 'Enter' || e.key === 'F2') { e.preventDefault(); begin(sel.row, selCol); }
    else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); useStore.getState().undo(); }
    else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && ['Name', 'Label', 'Width', 'Decimals', 'Columns'].includes(selCol)) { e.preventDefault(); setEditing({ row: sel.row, col: selCol, text: e.key }); }
  };

  const begin = (row: number, col: Col) => {
    const v = ds.variables[row];
    if (!v && col !== 'Name') return;
    if (col === 'Type') return openDialog('varType', { varId: v.id });
    if (col === 'Values') return openDialog('valueLabels', { varId: v.id });
    if (col === 'Missing') return openDialog('missing', { varId: v.id });
    if (['Align', 'Measure', 'Role'].includes(col)) return;
    const text = !v ? '' : col === 'Name' ? v.name : col === 'Label' ? v.label : String(v[col.toLowerCase() as 'width' | 'decimals' | 'columns']);
    setEditing({ row, col, text });
  };

  const rowMenu = (e: React.MouseEvent, row: number) => {
    e.preventDefault();
    const v = ds.variables[row];
    setUI({ selected: { row, col: sel.col } });
    setCtx({ x: e.clientX, y: e.clientY, items: [
      { label: 'Insert Variable', action: () => commit(insertVariable(ds, Math.min(row, ds.variables.length))) },
      { label: 'Clear (hapus variabel)', disabled: !v, action: () => v && confirm(`Hapus variabel ${v.name}?`) && commit(deleteVariables(ds, [v.id])) },
      { sep: true },
      { label: 'Pindah ke atas', disabled: !v || row === 0, action: () => commit(moveVariable(ds, row, row - 1)) },
      { label: 'Pindah ke bawah', disabled: !v || row >= ds.variables.length - 1, action: () => commit(moveVariable(ds, row, row + 1)) },
    ] });
  };

  return (
    <div ref={wrap} className="grid-wrap flex-1" tabIndex={0} onKeyDown={onKey} data-tut="grid:variable" aria-label="Variable View">
      <table className="grid-table" style={{ width: 44 + COLS.reduce((a, c) => a + WIDTH[c], 0) }}>
        <colgroup><col style={{ width: 44 }} />{COLS.map((c) => <col key={c} style={{ width: WIDTH[c] }} />)}</colgroup>
        <thead><tr><th className="corner" />{COLS.map((c) => <th key={c} className={selCol === c ? 'colsel' : ''} data-tut={`vv:${c}`}>{c}</th>)}</tr></thead>
        <tbody>
          {Array.from({ length: nRows }, (_, r) => {
            const v = ds.variables[r];
            return (
              <tr key={r}>
                <th className={sel.row === r ? 'rowsel' : ''} onContextMenu={(e) => rowMenu(e, r)} onClick={() => setSelect(r, selCol)}>{r + 1}</th>
                {COLS.map((c) => {
                  const isSel = sel.row === r && selCol === c;
                  const tut = v ? `vv:${v.name}:${c}` : r === ds.variables.length ? `vv:new:${c}` : undefined;
                  if (editing && editing.row === r && editing.col === c) {
                    return <td key={c} className="sel"><input autoFocus value={editing.text} onChange={(e) => setEditing({ ...editing, text: e.target.value })} onBlur={commitEdit} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); commitEdit(); wrap.current?.focus(); if (e.key === 'Tab') setSelect(r, COLS[Math.min(COLS.length - 1, COLS.indexOf(c) + 1)]); else setSelect(Math.min(nRows - 1, r + 1), c); } if (e.key === 'Escape') { setEditing(null); wrap.current?.focus(); } }} data-tut={tut ? tut + ':input' : undefined} /></td>;
                  }
                  let content: React.ReactNode = '';
                  if (v) {
                    switch (c) {
                      case 'Name': content = v.name; break;
                      case 'Type': content = <Dots onClick={() => openDialog('varType', { varId: v.id })}>{TYPE_LABEL[v.type]}</Dots>; break;
                      case 'Width': content = v.width; break;
                      case 'Decimals': content = v.decimals; break;
                      case 'Label': content = v.label; break;
                      case 'Values': content = <Dots onClick={() => openDialog('valueLabels', { varId: v.id })} tut={`vv:${v.name}:Values:btn`}>{valuesText(v)}</Dots>; break;
                      case 'Missing': content = <Dots onClick={() => openDialog('missing', { varId: v.id })}>{missingText(v)}</Dots>; break;
                      case 'Columns': content = v.columns; break;
                      case 'Align': content = <Sel value={v.align} options={[['left', 'Left'], ['right', 'Right'], ['center', 'Center']]} onChange={(x) => commit(updateVariable(ds, v.id, { align: x as Align }))} />; break;
                      case 'Measure': content = <Sel value={v.measure} icon={<MeasureIcon m={v.measure} t={v.type} />} options={(v.type === 'string' ? [['nominal', 'Nominal'], ['ordinal', 'Ordinal']] : [['scale', 'Scale'], ['ordinal', 'Ordinal'], ['nominal', 'Nominal']]) as [string, string][]} onChange={(x) => commit(updateVariable(ds, v.id, { measure: x as Measure }))} tut={`vv:${v.name}:Measure:sel`} />; break;
                      case 'Role': content = <Sel value={v.role} options={[['input', 'Input'], ['target', 'Target'], ['both', 'Both'], ['none', 'None'], ['partition', 'Partition'], ['split', 'Split']]} onChange={(x) => commit(updateVariable(ds, v.id, { role: x as Role }))} />; break;
                    }
                  }
                  const right = ['Width', 'Decimals', 'Columns'].includes(c);
                  return (
                    <td key={c} className={isSel ? 'sel' : ''} style={{ textAlign: right ? 'right' : 'left', padding: ['Type', 'Values', 'Missing', 'Align', 'Measure', 'Role'].includes(c) ? 0 : undefined }}
                      onMouseDown={() => { setSelect(r, c); wrap.current?.focus(); }} onDoubleClick={() => begin(r, c)} onContextMenu={(e) => rowMenu(e, r)} data-tut={tut}>
                      {content}
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
      {ctx && <ContextMenu {...ctx} onClose={() => setCtx(null)} />}
    </div>
  );
}

function Dots({ children, onClick, tut }: { children: React.ReactNode; onClick: () => void; tut?: string }) {
  return (
    <div className="flex items-center h-full pl-[5px] group">
      <span className="flex-1 overflow-hidden text-ellipsis">{children}</span>
      <button type="button" className="h-[18px] w-[20px] mr-[2px] border border-[#9aa5b1] bg-[#f4f4f4] text-[11px] leading-none opacity-70 group-hover:opacity-100 hover:bg-[#e5f1fb]" onMouseDown={(e) => e.stopPropagation()} onClick={onClick} data-tut={tut} title="Buka dialog">…</button>
    </div>
  );
}
function Sel({ value, options, onChange, icon, tut }: { value: string; options: [string, string][]; onChange: (v: string) => void; icon?: React.ReactNode; tut?: string }) {
  return (
    <div className="flex items-center h-full pl-[4px] gap-1">
      {icon}
      <select className="flex-1 h-[20px] bg-transparent border-none outline-none text-[12.5px] cursor-pointer" value={value} onChange={(e) => onChange(e.target.value)} onMouseDown={(e) => e.stopPropagation()} data-tut={tut}>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </div>
  );
}
