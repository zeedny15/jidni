import { useStore, View } from './store';
import { MenuBar } from './components/MenuBar';
import { DataEditor } from './components/DataEditor';
import { OutputViewer } from './components/OutputViewer';
import { TutorPanel } from './components/Tutor';
import { pickFile } from './components/fileImport';
import { datasetToCsv, download } from './lib/csv';
import {
  CorrelationsDialog, CrosstabsDialog, DescriptivesDialog, ExploreDialog, FrequenciesDialog, HistogramDialog, MannWhitneyDialog, PairedDialog, TTestDialog,
} from './components/dialogs/AnalysisDialogs';
import {
  AboutDialog, ComputeDialog, GenerateDialog, GoToDialog, ImportDialog, MissingDialog, SortDialog, ValueLabelsDialog, VarInfoDialog,
} from './components/dialogs/DataDialogs';
import { Soal1, Soal2, Soal3, Soal4 } from './pages/SoalPages';
import { AnalyzeHub, BankSoal, Dashboard, EssayPage, ExamPage, GuidePage, LibraryPage, TutorialPage } from './pages/Pages';
import { STATUS_CLS } from './pages/shared';
import { useGrid } from './components/DataEditor';

const NAV: [View, string, string][] = [
  ['dashboard', '1', 'Dashboard'],
  ['bank', '2', 'Daftar Soal PPT'],
  ['soal1', '3', 'Soal 1 — Deskriptif'],
  ['soal2', '4', 'Soal 2 — Bivariat dan OR'],
  ['soal3', '5', 'Soal 3 — Independent T-Test'],
  ['soal4', '6', 'Soal 4 — Korelasi'],
  ['data', '7', 'SPSS Data Editor'],
  ['analyze', '8', 'SPSS Analyze'],
  ['output', '9', 'Output Viewer'],
  ['tutorial', '10', 'Click-by-Click Tutorial'],
  ['essay', '11', 'Essay Answer Generator'],
  ['guide', '12', 'Statistical Decision Guide'],
  ['library', '13', 'Dataset Library'],
  ['exam', '14', 'Practice & Exam Mode'],
];

function Navigator() {
  const { view, setView, status, navOpen } = useStore();
  if (!navOpen) return null;
  return (
    <nav className="w-[208px] shrink-0 bg-[#f6f8fb] border-r border-[#c9d1dc] overflow-auto scroll-thin">
      <div className="px-3 py-2 text-[10.5px] font-bold tracking-wider text-[#5b6b82]">LAB NAVIGATOR</div>
      {NAV.map(([v, n, label]) => {
        const st = /^soal\d$/.test(v) ? status[v] ?? 'belum' : null;
        return (
          <button key={v} data-tutor={`nav:${v}`} onClick={() => setView(v)}
            className={`w-full text-left px-3 py-[6px] flex items-center gap-2 text-[12.5px] border-l-[3px] ${view === v ? 'bg-[#dbe8f8] border-[#1f5aa6] font-semibold text-[#14335f]' : 'border-transparent hover:bg-[#eaf0f8]'}`}>
            <span className="w-5 text-right text-[11px] text-[#7a8ba3]">{n}.</span>
            <span className="flex-1">{label}</span>
            {st && <span className={`w-2 h-2 rounded-full ${st === 'selesai' ? 'bg-[#16a34a]' : st === 'sedang' ? 'bg-[#f59e0b]' : 'bg-[#cbd5e1]'}`} title={st} />}
          </button>
        );
      })}
      <div className="m-3 p-2 text-[11px] rounded sim-badge">Status: <span className="inline-block w-2 h-2 rounded-full bg-[#cbd5e1]" /> belum · <span className="inline-block w-2 h-2 rounded-full bg-[#f59e0b]" /> sedang · <span className="inline-block w-2 h-2 rounded-full bg-[#16a34a]" /> selesai</div>
      <span className={STATUS_CLS.belum + ' hidden'} />
    </nav>
  );
}

function Toolbar() {
  const s = useStore();
  const ds = s.datasets[s.active];
  const B = ({ t, on, onClick, children, tut, disabled }: { t: string; on?: boolean; onClick: () => void; children: React.ReactNode; tut?: string; disabled?: boolean }) => (
    <button className={`tb ${on ? 'on' : ''} disabled:opacity-40`} title={t} onClick={onClick} data-tutor={tut} disabled={disabled}>{children}</button>
  );
  return (
    <div className="toolbar flex items-center px-1 py-[2px] gap-[1px]">
      <B t="Open data (.sav / .csv)" onClick={pickFile}>📂</B>
      <B t="Export dataset aktif ke CSV" onClick={() => download(ds.fileName.replace(/\.\w+$/, '') + '.csv', datasetToCsv(ds))}>💾</B>
      <span className="tb-sep" />
      <B t="Recall recently used dialog" disabled={!s.lastDialog} onClick={() => s.lastDialog && s.openDialog(s.lastDialog)}>↺</B>
      <B t="Go to case" onClick={() => s.openDialog('gotocase')}>⤓</B>
      <B t="Variables" onClick={() => s.openDialog('varinfo')}>ℹ</B>
      <span className="tb-sep" />
      <B t="Insert cases" onClick={() => { s.insertCase(); s.setView('data'); setTimeout(() => useGrid.getState().go(ds.rows.length, 0), 30); }}>⊞</B>
      <B t="Insert variable" onClick={() => { s.insertVariable(); s.setView('data'); }}>⊟</B>
      <B t="Value Labels (tampilkan label, bukan kode)" on={s.valueLabels} tut="toolbar:valuelabels" onClick={s.toggleValueLabels}>🏷</B>
      <span className="tb-sep" />
      <B t="Data Editor" on={s.view === 'data'} onClick={() => s.setView('data')}>▦</B>
      <B t="Output Viewer" on={s.view === 'output'} onClick={() => s.setView('output')}>📊</B>
      <B t="Lab Navigator" on={s.navOpen} onClick={s.toggleNav}>☰</B>
      <span className="tb-sep" />
      <span className="text-[11.5px] text-[#555] px-1">Mode:</span>
      <select className="field !h-[21px] text-[11.5px]" value={s.mode} onChange={(e) => s.setMode(e.target.value as never)} title="Guided: highlight tombol · Practice: coba sendiri · Exam: tanpa petunjuk">
        <option value="guided">Guided</option><option value="practice">Practice</option><option value="exam">Exam</option>
      </select>
      <span className="flex-1" />
      {ds.simulated && <span className="chip sim-badge mr-2">DATA SIMULASI</span>}
    </div>
  );
}

function Taskbar() {
  const s = useStore();
  const item = (key: string, label: string, on: boolean, f: () => void, tut?: string) => (
    <button key={key} data-tutor={tut} onClick={f}
      className={`px-3 h-[24px] text-[11.5px] border border-[#97a6bb] rounded-t-[3px] -mb-px truncate max-w-[260px] ${on ? 'bg-white font-semibold' : 'bg-[#dfe6ef] hover:bg-[#eef3f9]'}`}>{label}</button>
  );
  return (
    <div className="flex items-end gap-1 px-2 pt-1 bg-[#c9d3df] border-t border-[#9fb0c5]">
      {item('stroke', '▦ stroke_valid.sav [DataSet1]', s.view === 'data' && s.active === 'stroke', () => { s.setActive('stroke'); s.setView('data'); }, 'taskbar:stroke')}
      {item('diabetes', '▦ diabetes_cost.sav [DataSet2]', s.view === 'data' && s.active === 'diabetes', () => { s.setActive('diabetes'); s.setView('data'); }, 'taskbar:diabetes')}
      {item('output', `📊 Output1 [Document1] — Viewer${s.outputs.length ? ` (${s.outputs.length})` : ''}`, s.view === 'output', () => s.setView('output'), 'taskbar:output')}
      {item('lab', '🎓 Master Lab', !['data', 'output'].includes(s.view), () => s.setView(s.view === 'data' || s.view === 'output' ? 'dashboard' : s.view))}
    </div>
  );
}

function DialogHost() {
  const d = useStore((s) => s.dialog);
  if (!d) return null;
  const p = d.props ?? {};
  switch (d.name) {
    case 'frequencies': return <FrequenciesDialog />;
    case 'descriptives': return <DescriptivesDialog />;
    case 'explore': return <ExploreDialog />;
    case 'crosstabs': return <CrosstabsDialog />;
    case 'ttest': return <TTestDialog />;
    case 'paired': return <PairedDialog />;
    case 'mannwhitney': return <MannWhitneyDialog />;
    case 'correlations': return <CorrelationsDialog />;
    case 'histogram': return <HistogramDialog />;
    case 'compute': return <ComputeDialog />;
    case 'sort': return <SortDialog />;
    case 'gotocase': return <GoToDialog />;
    case 'valuelabels': return <ValueLabelsDialog col={p.col as number} />;
    case 'missing': return <MissingDialog col={p.col as number} />;
    case 'varinfo': return <VarInfoDialog />;
    case 'generate': return <GenerateDialog />;
    case 'import': return <ImportDialog ds={p.ds as never} guess={p.guess as never} />;
    case 'about': return <AboutDialog />;
    default: return null;
  }
}

function Main() {
  const v = useStore((s) => s.view);
  switch (v) {
    case 'dashboard': return <Dashboard />;
    case 'bank': return <BankSoal />;
    case 'soal1': return <Soal1 />;
    case 'soal2': return <Soal2 />;
    case 'soal3': return <Soal3 />;
    case 'soal4': return <Soal4 />;
    case 'data': return <DataEditor />;
    case 'analyze': return <AnalyzeHub />;
    case 'output': return <OutputViewer />;
    case 'tutorial': return <TutorialPage />;
    case 'essay': return <EssayPage />;
    case 'guide': return <GuidePage />;
    case 'library': return <LibraryPage />;
    case 'exam': return <ExamPage />;
  }
}

export default function App() {
  const s = useStore();
  const ds = s.datasets[s.active];
  const title = s.view === 'data' ? `${ds.fileName} [${s.active === 'stroke' ? 'DataSet1' : 'DataSet2'}] - IBM SPSS Statistics Data Editor`
    : s.view === 'output' ? '*Output1 [Document1] - IBM SPSS Statistics Viewer'
    : `SPSS MASTER LAB — ${NAV.find((n) => n[0] === s.view)?.[2]}`;
  return (
    <div className="h-full flex flex-col p-0 md:p-2">
      <div className="flex-1 min-h-0 flex flex-col bg-[#f0f0f0] border border-[#56657a] shadow-2xl md:rounded-[4px] overflow-hidden">
        <div className="titlebar flex items-center gap-2 px-2 h-[28px] select-none">
          <span className="w-4 h-4 rounded-sm bg-[#c0392b] text-white text-[9px] font-black grid place-items-center">S</span>
          <span className="text-[12px] flex-1 truncate">{title}</span>
          <span className="text-[10.5px] text-[#5b6b82] mr-2 hidden md:inline">SPSS MASTER LAB · simulator latihan (bukan produk IBM)</span>
          <span className="text-[#666] tracking-[10px]">─ ☐ ✕</span>
        </div>
        <MenuBar />
        <Toolbar />
        <div className="flex-1 min-h-0 flex">
          <Navigator />
          <main className="flex-1 min-w-0 min-h-0 bg-white"><Main /></main>
        </div>
        <Taskbar />
        <div className="h-[22px] flex items-center gap-4 px-3 text-[11px] text-[#333] bg-[#f0f0f0] border-t border-[#c8c8c8]">
          <span className="flex-1">IBM SPSS Statistics Processor is ready</span>
          <span>{ds.fileName}: {ds.rows.length} cases × {ds.variables.length} variables</span>
          <span>Unicode:ON</span>
          <span className="font-semibold">{s.mode === 'guided' ? 'Guided Mode' : s.mode === 'practice' ? 'Practice Mode' : 'Exam Mode'}</span>
          {ds.simulated && <span className="text-[#8a5a00] font-semibold">DATA SIMULASI</span>}
        </div>
      </div>
      <DialogHost />
      <TutorPanel />
      {s.toast && (
        <div className={`fixed left-1/2 -translate-x-1/2 bottom-12 z-[120] max-w-[620px] px-4 py-2 rounded shadow-xl text-[12.5px] whitespace-pre-line ${s.toast.kind === 'error' ? 'bg-[#7f1d1d] text-white' : s.toast.kind === 'ok' ? 'bg-[#14532d] text-white' : 'bg-[#1e293b] text-white'}`}
          onClick={() => useStore.setState({ toast: null })}>
          {s.toast.kind === 'error' ? '⚠ ' : ''}{s.toast.text}
        </div>
      )}
    </div>
  );
}
