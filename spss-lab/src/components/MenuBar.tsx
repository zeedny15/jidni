import { useEffect, useRef, useState } from 'react';
import { useStore, DialogName } from '../store';
import { datasetToCsv, download } from '../lib/csv';
import { pickFile } from './fileImport';

export interface MenuNode {
  label: string;
  action?: () => void;
  children?: MenuNode[];
  disabled?: boolean;
  sep?: boolean;
  checked?: boolean;
  hint?: string;
  shortcut?: string;
}

const NA = 'Tidak dibutuhkan untuk Praktikum V — dinonaktifkan di simulator.';
const off = (label: string): MenuNode => ({ label, disabled: true, hint: NA });
const sep: MenuNode = { label: '-', sep: true };

export function useMenus(): MenuNode[] {
  const s = useStore();
  const dlg = (name: DialogName) => () => { s.openDialog(name); };
  const ds = s.datasets[s.active];
  return [
    {
      label: 'File', children: [
        { label: 'Open', children: [{ label: 'Data... (.sav / .csv)', action: () => pickFile() }] },
        { label: 'Open Sample (DATA SIMULASI)', children: [
          { label: 'stroke_valid.sav', action: () => { s.setActive('stroke'); s.setView('data'); } },
          { label: 'diabetes_cost.sav', action: () => { s.setActive('diabetes'); s.setView('data'); } },
        ] },
        { label: 'Import Data', children: [{ label: 'CSV Data...', action: () => pickFile() }] },
        sep,
        { label: 'Export', children: [
          { label: 'CSV (nilai/kode)...', action: () => download(ds.fileName.replace(/\.\w+$/, '') + '.csv', datasetToCsv(ds)) },
          { label: 'CSV (value labels)...', action: () => download(ds.fileName.replace(/\.\w+$/, '') + '_labels.csv', datasetToCsv(ds, true)) },
        ] },
        { label: 'Generate New Practice Data...', action: dlg('generate') },
        { label: 'Reset Dataset', action: () => { if (confirm(`Kembalikan ${ds.fileName} ke kondisi saat dimuat? Semua editan hilang.`)) s.resetDataset(s.active); } },
        sep,
        off('Save'), off('Print...'), off('Exit'),
      ],
    },
    {
      label: 'Edit', children: [
        off('Undo'),
        { label: 'Copy', shortcut: 'Ctrl+C', hint: 'Pilih sel di Data View lalu tekan Ctrl+C', action: () => s.notify('Pilih sel di Data View lalu tekan Ctrl+C. Hasil salinan bisa ditempel ke Excel.') },
        { label: 'Paste', shortcut: 'Ctrl+V', action: () => s.notify('Klik sel tujuan di Data View lalu tekan Ctrl+V (data dari Excel/CSV, dipisah tab).') },
        sep,
        { label: 'Insert Variable', action: () => { s.insertVariable(); s.setView('data'); } },
        { label: 'Insert Cases', action: () => { s.insertCase(); s.setView('data'); } },
        sep,
        { label: 'Go to Case...', action: dlg('gotocase') },
      ],
    },
    {
      label: 'View', children: [
        { label: 'Value Labels', checked: s.valueLabels, action: () => s.toggleValueLabels() },
        { label: 'Variables (Variable View)', action: () => { s.setView('data'); s.setDataTab('variable'); } },
        { label: 'Data (Data View)', action: () => { s.setView('data'); s.setDataTab('data'); } },
        sep,
        { label: 'Lab Navigator', checked: s.navOpen, action: () => s.toggleNav() },
      ],
    },
    {
      label: 'Data', children: [
        off('Define Variable Properties...'),
        { label: 'Sort Cases...', action: dlg('sort') },
        { label: 'Go to Case...', action: dlg('gotocase') },
        sep, off('Select Cases...'), off('Weight Cases...'), off('Split File...'),
      ],
    },
    {
      label: 'Transform', children: [
        { label: 'Compute Variable...', action: dlg('compute') },
        off('Recode into Different Variables...'), off('Automatic Recode...'), off('Visual Binning...'),
      ],
    },
    {
      label: 'Analyze', children: [
        off('Reports'),
        { label: 'Descriptive Statistics', children: [
          { label: 'Frequencies...', action: dlg('frequencies') },
          { label: 'Descriptives...', action: dlg('descriptives') },
          { label: 'Explore...', action: dlg('explore') },
          { label: 'Crosstabs...', action: dlg('crosstabs') },
          off('Ratio...'), off('P-P Plots...'), off('Q-Q Plots...'),
        ] },
        off('Tables'),
        { label: 'Compare Means', children: [
          off('Means...'), off('One-Sample T Test...'),
          { label: 'Independent-Samples T Test...', action: dlg('ttest') },
          { label: 'Paired-Samples T Test...', action: dlg('paired') },
          off('One-Way ANOVA...'),
        ] },
        off('General Linear Model'), off('Mixed Models'),
        { label: 'Correlate', children: [{ label: 'Bivariate...', action: dlg('correlations') }, off('Partial...'), off('Distances...')] },
        off('Regression'), off('Classify'), off('Dimension Reduction'),
        { label: 'Nonparametric Tests', children: [
          off('One Sample...'), off('Independent Samples...'), off('Related Samples...'),
          { label: 'Legacy Dialogs', children: [
            off('Chi-square...'), off('Binomial...'), off('Runs...'), off('1-Sample K-S...'),
            { label: '2 Independent Samples...', action: dlg('mannwhitney') },
            off('K Independent Samples...'), off('2 Related Samples...'),
          ] },
        ] },
        off('Survival'), off('Multiple Response'),
      ],
    },
    {
      label: 'Graphs', children: [
        off('Chart Builder...'),
        { label: 'Legacy Dialogs', children: [off('Bar...'), off('Boxplot...'), { label: 'Histogram...', action: dlg('histogram') }] },
      ],
    },
    {
      label: 'Utilities', children: [
        { label: 'Variables...', action: dlg('varinfo') },
        off('Data File Comments...'),
      ],
    },
    {
      label: 'Window', children: [
        { label: `stroke_valid.sav [DataSet1] — Data Editor`, checked: s.active === 'stroke', action: () => { s.setActive('stroke'); s.setView('data'); } },
        { label: `diabetes_cost.sav [DataSet2] — Data Editor`, checked: s.active === 'diabetes', action: () => { s.setActive('diabetes'); s.setView('data'); } },
        { label: 'Output1 [Document1] — Viewer', action: () => s.setView('output') },
        sep,
        { label: 'SPSS Master Lab — Dashboard', action: () => s.setView('dashboard') },
      ],
    },
    {
      label: 'Help', children: [
        { label: 'Click-by-Click Tutorial', action: () => s.setView('tutorial') },
        { label: 'Statistical Decision Guide', action: () => s.setView('guide') },
        { label: 'Essay Answer Generator', action: () => s.setView('essay') },
        sep,
        { label: 'About SPSS Master Lab', action: dlg('about') },
      ],
    },
  ];
}

export function MenuBar() {
  const menus = useMenus();
  const emit = useStore((s) => s.emit);
  const [open, setOpen] = useState<number | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(null); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);
  return (
    <div ref={ref} className="menubar flex select-none relative">
      {menus.map((m, i) => (
        <div key={m.label} className="relative">
          <button
            data-tutor={`menu:${m.label}`}
            className={`px-[9px] py-[3px] ${open === i ? 'bg-[#cce4f7] outline outline-1 outline-[#99c9ef]' : 'hover:bg-[#e5f1fb]'}`}
            onMouseDown={() => { setOpen(open === i ? null : i); if (open !== i) emit(`menu:${m.label}`); }}
            onMouseEnter={() => { if (open !== null && open !== i) { setOpen(i); emit(`menu:${m.label}`); } }}
          >
            <u>{m.label[0]}</u>{m.label.slice(1)}
          </button>
          {open === i && m.children && <Popup items={m.children} path={m.label} close={() => setOpen(null)} />}
        </div>
      ))}
    </div>
  );
}

function Popup({ items, path, close, side }: { items: MenuNode[]; path: string; close: () => void; side?: boolean }) {
  const [sub, setSub] = useState<number | null>(null);
  const emit = useStore((s) => s.emit);
  return (
    <div className={`menu-pop absolute ${side ? 'left-full top-[-3px]' : 'left-0 top-full'}`}>
      {items.map((it, k) => {
        if (it.sep) return <div key={k} className="menu-sep" />;
        const full = `${path}/${it.label}`;
        return (
          <div
            key={k}
            data-tutor={`menu:${full}`}
            title={it.hint}
            className={`menu-item ${it.disabled ? 'disabled' : ''} ${sub === k ? 'open' : ''}`}
            onMouseEnter={() => { if (it.children && !it.disabled) { setSub(k); emit(`menu:${full}`); } else setSub(null); }}
            onMouseDown={(e) => {
              e.stopPropagation();
              if (it.disabled) return;
              if (it.children) { setSub(k); emit(`menu:${full}`); return; }
              emit(`menu:${full}`);
              close();
              it.action?.();
            }}
          >
            {it.checked !== undefined && <span className="absolute left-2">{it.checked ? '✓' : ''}</span>}
            <span className="flex-1">{it.label}</span>
            {it.shortcut && <span className="text-[#666] ml-6">{it.shortcut}</span>}
            {it.children && <span className="absolute right-2">▸</span>}
            {sub === k && it.children && <Popup items={it.children} path={full} close={close} side />}
          </div>
        );
      })}
    </div>
  );
}
