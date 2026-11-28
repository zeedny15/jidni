import { useStore } from '../../store';
import * as A from '../actions';

const I = ({ d, c = 'currentColor' }: { d: string; c?: string }) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>
);
export const ICON = {
  open: 'M3 7h6l2 2h10v10H3zM3 7V5h6l2 2',
  save: 'M5 3h12l4 4v14H5zM8 3v6h8V3M8 21v-7h8v7',
  print: 'M6 9V3h12v6M6 18H4v-7h16v7h-2M7 14h10v7H7z',
  recall: 'M4 5h16v14H4zM4 9h16M8 13h8M8 16h5',
  undo: 'M9 14L4 9l5-5M4 9h11a5 5 0 010 10h-3',
  redo: 'M15 14l5-5-5-5M20 9H9a5 5 0 000 10h3',
  gotoCase: 'M4 6h16M4 12h10M4 18h16M17 9l3 3-3 3',
  gotoVar: 'M6 4v16M12 4v10M18 4v16M9 17l3 3 3-3',
  vars: 'M4 5h16v14H4zM9 5v14M4 10h16M4 15h16',
  find: 'M11 4a7 7 0 100 14 7 7 0 000-14zM21 21l-5-5',
  insCase: 'M4 6h16M4 18h16M12 9v6M9 12h6',
  insVar: 'M6 4v16M18 4v16M12 9v6M9 12h6',
  split: 'M4 4h7v16H4zM13 4h7v16h-7z',
  weight: 'M6 20h12l-2-10H8zM12 10V5M9 5h6',
  select: 'M4 6l2 2 3-4M11 6h9M4 12l2 2 3-4M11 12h9M11 18h9',
  labels: 'M4 7h8l4 5-4 5H4zM7 12h2',
  output: 'M4 4h16v16H4zM8 8h8M8 12h8M8 16h5',
  chart: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  data: 'M3 5h18v14H3zM3 10h18M3 15h18M9 5v14M15 5v14',
  syntax: 'M8 8l-4 4 4 4M16 8l4 4-4 4M14 5l-4 14',
};

export function Toolbar() {
  const s = useStore();
  const lastDialog = s.events.slice().reverse().find((e) => e.type === 'dialog.open')?.data as string | undefined;
  const btn = (key: keyof typeof ICON, title: string, onClick: () => void, opts: { disabled?: boolean; on?: boolean; tut?: string } = {}) => (
    <button type="button" className={`tb-btn ${opts.on ? 'bg-[#cfe2f7] border-[#7aa7d6]' : ''}`} title={title} aria-label={title} onClick={onClick} disabled={opts.disabled} data-tut={opts.tut}>
      <I d={ICON[key]} />
    </button>
  );
  const ds = s.dataset;
  return (
    <div className="toolbar">
      {btn('open', 'Open data / proyek', A.openFile)}
      {btn('save', 'Save proyek (.jidni.json)', A.saveProject)}
      {btn('print', 'Print output', () => { s.setUI({ win: 'output' }); setTimeout(() => window.print(), 300); })}
      {btn('recall', 'Recall recently used dialog', () => lastDialog && s.openDialog(lastDialog), { disabled: !lastDialog })}
      <span className="tb-sep" />
      {btn('undo', 'Undo (Ctrl+Z)', s.undo, { disabled: !s.past.length, tut: 'tb:undo' })}
      {btn('redo', 'Redo (Ctrl+Y)', s.redo, { disabled: !s.future.length })}
      <span className="tb-sep" />
      {btn('gotoCase', 'Go to Case', () => s.openDialog('gotoCase'))}
      {btn('gotoVar', 'Go to Variable', () => s.openDialog('gotoVar'), { disabled: !ds.variables.length })}
      {btn('vars', 'Variables', () => s.openDialog('variablesInfo'), { disabled: !ds.variables.length })}
      {btn('find', 'Find (Ctrl+F)', () => s.openDialog('find'), { disabled: !ds.variables.length })}
      <span className="tb-sep" />
      {btn('insCase', 'Insert Cases', A.insertCaseAtSelection)}
      {btn('insVar', 'Insert Variable', A.insertVariableAtSelection)}
      {btn('split', 'Split File', () => s.openDialog('splitFile'), { disabled: !ds.variables.length, on: ds.splitVars.length > 0 })}
      {btn('weight', 'Weight Cases', () => s.openDialog('weightCases'), { disabled: !ds.variables.length, on: !!ds.weightVar, tut: 'tb:weight' })}
      {btn('select', 'Select Cases', () => s.openDialog('selectCases'), { disabled: !ds.variables.length, on: !!ds.filterVar })}
      {btn('labels', 'Value Labels (tampilkan label kode)', () => s.setUI({ valueLabels: !s.ui.valueLabels }), { on: s.ui.valueLabels, tut: 'tb:labels' })}
      <span className="tb-sep" />
      {btn('data', 'Data Editor', () => s.setUI({ win: 'data' }), { on: s.ui.win === 'data' })}
      {btn('output', 'Output Viewer', () => s.setUI({ win: 'output' }), { on: s.ui.win === 'output', tut: 'tb:output' })}
      {btn('syntax', 'Syntax Editor', () => s.setUI({ win: 'syntax' }), { on: s.ui.win === 'syntax' })}
    </div>
  );
}
