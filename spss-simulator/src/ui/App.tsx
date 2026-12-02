import { lazy, Suspense, useEffect } from 'react';
import { useStore, View } from '../store';
import { SpssWindow } from './shell/SpssWindow';
import { TutorialOverlay } from './tutorial/TutorialOverlay';
import { HomePage } from './pages/Home';

const TutorialCenter = lazy(() => import('./pages/TutorialCenter'));
const LearnPage = lazy(() => import('./pages/Learn'));
const PracticePage = lazy(() => import('./pages/Practice'));
const CasesPage = lazy(() => import('./pages/Cases'));
const MateriPage = lazy(() => import('./pages/Materi'));
const CBTPage = lazy(() => import('./pages/CBT'));
const ProgressPage = lazy(() => import('./pages/Progress'));
const SettingsPage = lazy(() => import('./pages/Settings'));

type NavItem = { label: string; icon: string; view: View; patch?: Record<string, unknown>; open?: string; tut: string };
const NAV: (NavItem | 'sep')[] = [
  { label: 'Home', icon: '🏠', view: 'home', tut: 'nav:home' },
  { label: 'Tutorial SPSS', icon: '🎓', view: 'cases', tut: 'nav:cases' },
  { label: 'Materi Tutorial SPSS', icon: '📖', view: 'materi', tut: 'nav:materi' },
  'sep',
  { label: 'SPSS Simulator', icon: '🖥️', view: 'simulator', tut: 'nav:simulator' },
  { label: 'Data Editor', icon: '▦', view: 'simulator', patch: { win: 'data', editorTab: 'data' }, tut: 'nav:data' },
  { label: 'Variable View', icon: '☰', view: 'simulator', patch: { win: 'data', editorTab: 'variable' }, tut: 'nav:variable' },
  { label: 'Output Viewer', icon: '📄', view: 'simulator', patch: { win: 'output' }, tut: 'nav:output' },
  { label: 'Analyze', icon: '📈', view: 'simulator', patch: { win: 'data' }, open: 'Analyze', tut: 'nav:analyze' },
  'sep',
  { label: 'Tutorial Center', icon: '🎯', view: 'tutorials', tut: 'nav:tutorials' },
  { label: 'Learning Materials', icon: '📚', view: 'learn', tut: 'nav:learn' },
  { label: 'Practice Lab', icon: '🧪', view: 'practice', tut: 'nav:practice' },
  { label: 'CBT Simulator', icon: '📝', view: 'cbt', tut: 'nav:cbt' },
  { label: 'Progress & Scores', icon: '🏅', view: 'progress', tut: 'nav:progress' },
  { label: 'Settings', icon: '⚙️', view: 'settings', tut: 'nav:settings' },
];

function Sidebar() {
  const ui = useStore((s) => s.ui);
  const go = useStore((s) => s.go);
  const tutorial = useStore((s) => s.tutorial);
  const active = (n: NavItem) => n.view === ui.view && (!n.patch || Object.entries(n.patch).every(([k, v]) => (ui as unknown as Record<string, unknown>)[k] === v)) && !n.open;
  return (
    <nav className={`shrink-0 bg-[#163f6b] text-white flex flex-col transition-all ${ui.sidebarOpen ? 'w-[200px]' : 'w-[46px]'} print:hidden`} aria-label="Navigasi utama">
      <div className="h-[46px] flex items-center gap-2 px-3 border-b border-white/10">
        <button type="button" className="text-lg leading-none" onClick={() => useStore.getState().setUI({ sidebarOpen: !ui.sidebarOpen })} aria-label="Lipat sidebar">☰</button>
        {ui.sidebarOpen && <div className="leading-tight"><div className="font-bold tracking-wider text-[14px]">METLIT JIDNI</div><div className="text-[10px] text-white/70">SPSS Learning Simulator</div></div>}
      </div>
      <div className="flex-1 overflow-y-auto py-1">
        {NAV.map((n, i) => n === 'sep' ? <div key={i} className="h-px bg-white/10 my-1 mx-2" /> : (
          <button key={n.label} type="button" data-tut={n.tut} title={n.label}
            className={`w-full flex items-center gap-2 px-3 py-[7px] text-[12.5px] text-left hover:bg-white/10 ${active(n) ? 'bg-white/15 border-l-[3px] border-[#7fb3ea] pl-[9px]' : ''}`}
            onClick={() => { go(n.view, n.patch as never); if (n.open) setTimeout(() => useStore.getState().setUI({ openMenu: [n.open!] }), 30); }}>
            <span className="w-5 text-center">{n.icon}</span>{ui.sidebarOpen && <span className="truncate">{n.label}</span>}
          </button>
        ))}
      </div>
      {ui.sidebarOpen && (
        <div className="p-2 border-t border-white/10">
          <button type="button" className="w-full text-[12px] bg-[#f59e0b] text-[#1b1b1b] font-semibold rounded py-[6px] hover:bg-[#fbbf24]" data-tut="nav:switch"
            onClick={() => (ui.view === 'simulator' ? go('tutorials') : go('simulator'))}>
            {ui.view === 'simulator' ? '🎯 Ke Tutorial' : '🖥️ Ke Simulator'}
          </button>
          {tutorial && <div className="text-[10.5px] text-white/70 mt-1 text-center">Tutorial sedang berjalan</div>}
          <div className="text-[10px] text-white/50 mt-2 text-center">Semua dataset = SIMULASI</div>
        </div>
      )}
    </nav>
  );
}

function Toasts() {
  const toasts = useStore((s) => s.toasts);
  const dismiss = useStore((s) => s.dismissToast);
  return (
    <div className="fixed bottom-8 right-4 z-[200] flex flex-col gap-2 max-w-[420px] print:hidden" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`px-3 py-2 rounded shadow-lg text-[12.5px] border-l-4 bg-white ${t.kind === 'error' ? 'border-[#c0392b]' : t.kind === 'success' ? 'border-[#3f9142]' : 'border-[#1f5f9e]'}`} role="status">
          <div className="flex gap-2"><span>{t.kind === 'error' ? '⚠️' : t.kind === 'success' ? '✅' : 'ℹ️'}</span><span className="flex-1">{t.text}</span><button type="button" className="text-gray-400" onClick={() => dismiss(t.id)}>✕</button></div>
        </div>
      ))}
    </div>
  );
}

export function App() {
  const view = useStore((s) => s.ui.view);
  const fontScale = useStore((s) => s.settings.fontScale);
  useEffect(() => { document.documentElement.style.setProperty('--fs', String(fontScale)); }, [fontScale]);
  return (
    <div className="flex h-full min-h-0">
      <Sidebar />
      <main className="flex-1 min-w-0 flex flex-col min-h-0">
        {view === 'simulator' ? (
          <div className="flex-1 min-h-0 p-[6px]"><SpssWindow /></div>
        ) : (
          <div className="flex-1 overflow-auto">
            <Suspense fallback={<div className="p-8 text-gray-500">Memuat…</div>}>
              {view === 'home' && <HomePage />}
              {view === 'tutorials' && <TutorialCenter />}
              {view === 'learn' && <LearnPage />}
              {view === 'practice' && <PracticePage />}
              {view === 'cases' && <CasesPage />}
              {view === 'materi' && <MateriPage />}
              {view === 'cbt' && <CBTPage />}
              {view === 'progress' && <ProgressPage />}
              {view === 'settings' && <SettingsPage />}
            </Suspense>
          </div>
        )}
      </main>
      <TutorialOverlay />
      <Toasts />
    </div>
  );
}
