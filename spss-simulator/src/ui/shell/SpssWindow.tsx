import { useEffect } from 'react';
import { useStore } from '../../store';
import { MenuBar } from './MenuBar';
import { Toolbar } from './Toolbar';
import { DataGrid } from '../editor/DataGrid';
import { VariableGrid } from '../editor/VariableGrid';
import { OutputViewer, SyntaxEditor } from '../output/OutputViewer';
import { DialogHost } from '../dialogs/DialogHost';
import { cellDisplay, saveProject, openFile } from '../actions';

function CellInfo() {
  const ds = useStore((s) => s.dataset);
  const sel = useStore((s) => s.ui.selected);
  const labels = useStore((s) => s.ui.valueLabels);
  const dec = useStore((s) => s.settings.decimal);
  const v = ds.variables[sel.col];
  const c = v ? ds.rows[sel.row]?.[v.id] ?? null : null;
  return (
    <div className="flex items-center h-[26px] bg-white border-b border-[#d7dde4] text-[12px]">
      <div className="w-[160px] px-2 border-r border-[#d7dde4] h-full flex items-center font-semibold text-[#1d2b3a]">{sel.row + 1} : {v ? v.name : ''}</div>
      <div className="px-2 flex-1 truncate">{v ? cellDisplay(c, v, labels, dec) : ''}</div>
      <div className="px-3 text-gray-500 border-l h-full flex items-center">Visible: {ds.variables.length} of {ds.variables.length} Variables</div>
    </div>
  );
}

export function SpssWindow() {
  const ds = useStore((s) => s.dataset);
  const win = useStore((s) => s.ui.win);
  const tab = useStore((s) => s.ui.editorTab);
  const dirty = useStore((s) => s.dirty);
  const setUI = useStore((s) => s.setUI);
  const ui = useStore((s) => s.ui);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      const key = e.key.toLowerCase();
      if (key === 's') { e.preventDefault(); saveProject(); }
      if (key === 'o') { e.preventDefault(); openFile(); }
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, []);
  const winTitle = win === 'output' ? 'Output1 [Document1] — IBM SPSS Statistics Viewer (Simulator)' : win === 'syntax' ? 'Syntax1 — IBM SPSS Statistics Syntax Editor (Simulator)' : `${ds.name}${dirty ? ' *' : ''} [DataSet1] — IBM SPSS Statistics Data Editor (Simulator)`;
  const wv = ds.variables.find((v) => v.id === ds.weightVar);
  return (
    <div className="flex flex-col h-full min-h-0 bg-white border border-[#b8c2cd] shadow-sm" data-tut="spss">
      <div className="win-title">
        <span className="app-ico">J</span>
        <b className="text-[#163f6b] tracking-wide">METLIT JIDNI</b>
        <span className="text-gray-600 truncate">— {winTitle}</span>
        {ds.simulated && <span className="chip sim-badge ml-1">DATA SIMULASI</span>}
      </div>
      <MenuBar />
      {ui.toolbar !== false && <Toolbar />}
      {win === 'data' && (
        <>
          {tab === 'data' && <CellInfo />}
          <div className="flex flex-1 min-h-0">{tab === 'data' ? <DataGrid /> : <VariableGrid />}</div>
          <div className="view-tabs">
            <button type="button" className={tab === 'data' ? 'on' : ''} onClick={() => setUI({ editorTab: 'data' })} data-tut="tab:data">Data View</button>
            <button type="button" className={tab === 'variable' ? 'on' : ''} onClick={() => setUI({ editorTab: 'variable' })} data-tut="tab:variable">Variable View</button>
          </div>
        </>
      )}
      {win === 'output' && <OutputViewer />}
      {win === 'syntax' && <SyntaxEditor />}
      {ui.statusBar !== false && <div className="statusbar">
        <div className="flex-1">IBM SPSS Statistics Processor (Simulator) is ready</div>
        <div>Unicode:ON</div>
        {ds.splitVars.length > 0 && <div className="text-[#163f6b] font-semibold">Split by {ds.splitVars.map((id) => ds.variables.find((v) => v.id === id)?.name).join(', ')}</div>}
        {ds.filterVar && <div className="text-[#9b2c2c] font-semibold">Filter On</div>}
        {wv && <div className="text-[#8a5300] font-semibold" data-tut="status:weight">Weight On ({wv.name})</div>}
        <div className="flex gap-1">
          {(['data', 'output', 'syntax'] as const).map((w) => <button key={w} type="button" className={`px-2 ${win === w ? 'font-bold text-[#163f6b] underline' : ''}`} onClick={() => setUI({ win: w })} data-tut={`win:${w}`}>{w === 'data' ? 'Data Editor' : w === 'output' ? 'Output' : 'Syntax'}</button>)}
        </div>
      </div>}
      <DialogHost />
    </div>
  );
}
