// State global aplikasi (zustand): dataset + undo/redo, output, dialog, tutorial, progres, pengaturan.
import { create } from 'zustand';
import { Dataset, emptyDataset } from './data/types';
import { loadCase } from './data/datasets';
import { AnalysisSpec } from './analysis/specs';
import { DEFAULT_FORMAT, FormatSettings, OutputGroup } from './analysis/output';
import { runAnalysis } from './analysis/run';
import { runSyntax, RunLog } from './analysis/syntaxRun';

export type View = 'home' | 'simulator' | 'tutorials' | 'learn' | 'practice' | 'cases' | 'materi' | 'cbt' | 'progress' | 'settings';
export type SimWindow = 'data' | 'output' | 'syntax';

export interface Settings extends FormatSettings {
  showLabelsInLists: boolean;
  fontScale: number;
  showInterp: boolean;
  autoOpenOutput: boolean;
}

export interface Progress {
  chapters: Record<string, { done: boolean; quiz?: number }>;
  tutorials: Record<string, { done: boolean; at: number }>;
  practice: Record<string, { score: number; max: number; at: number }>;
  cbt: { at: number; score: number; total: number; mode: string }[];
}

export interface Toast { id: number; kind: 'info' | 'error' | 'success'; text: string }

export interface SyntaxEntry { id: string; text: string; spec: AnalysisSpec }

interface UI {
  view: View;
  win: SimWindow;
  editorTab: 'data' | 'variable';
  valueLabels: boolean;
  openMenu: string[] | null;
  dialog: { id: string; props?: Record<string, unknown> } | null;
  selected: { row: number; col: number };
  sidebarOpen: boolean;
  selectedOutput: string | null;
  learnChapter: number;
  gridLines?: boolean;
  /** kelompok simulasi yang dibuka di laman Materi Tutorial SPSS */
  simKey?: string;
  statusBar?: boolean;
  toolbar?: boolean;
}

interface State {
  dataset: Dataset;
  /** dataset lain yang sedang terbuka (Window → DataSet) */
  openDatasets: Dataset[];
  activateDataset: (id: string) => void;
  closeDataset: (id: string) => void;
  past: Dataset[];
  future: Dataset[];
  dirty: boolean;
  output: OutputGroup[];
  syntax: SyntaxEntry[];
  /** isi Syntax Editor (teks bebas, dapat diedit & dijalankan) */
  syntaxText: string;
  drafts: Record<string, Record<string, unknown>>;
  ui: UI;
  settings: Settings;
  progress: Progress;
  tutorial: { id: string; step: number } | null;
  toasts: Toast[];
  /** event log untuk penilaian latihan (analisis yang dijalankan, dll.) */
  events: { type: string; at: number; data?: unknown }[];

  commit: (ds: Dataset, label?: string) => void;
  replaceDataset: (ds: Dataset) => void;
  undo: () => void;
  redo: () => void;
  setUI: (patch: Partial<UI>) => void;
  go: (view: View, patch?: Partial<UI>) => void;
  openDialog: (id: string, props?: Record<string, unknown>) => void;
  closeDialog: () => void;
  setDraft: (id: string, draft: Record<string, unknown>) => void;
  run: (spec: AnalysisSpec) => OutputGroup | null;
  addSyntax: (spec: AnalysisSpec, text: string) => void;
  appendSyntax: (text: string) => void;
  runSyntaxText: (text: string) => RunLog[];
  removeOutput: (groupId: string, itemId?: string) => void;
  patchOutput: (groupId: string, itemId: string | null, patch: Record<string, unknown>) => void;
  insertOutputText: (groupId: string, afterItemId: string | null, title: string, text: string) => void;
  clearOutput: () => void;
  toast: (text: string, kind?: Toast['kind']) => void;
  dismissToast: (id: number) => void;
  setSettings: (p: Partial<Settings>) => void;
  setProgress: (fn: (p: Progress) => Progress) => void;
  startTutorial: (id: string) => void;
  setTutorialStep: (step: number) => void;
  stopTutorial: () => void;
  log: (type: string, data?: unknown) => void;
}

const LS = 'metlit-jidni-spss-v1';
interface Persisted { settings: Settings; progress: Progress; dataset?: Dataset; output?: OutputGroup[]; syntax?: SyntaxEntry[]; syntaxText?: string }
function loadPersisted(): Partial<Persisted> {
  try { return JSON.parse(localStorage.getItem(LS) || '{}'); } catch { return {}; }
}
const persisted = typeof localStorage !== 'undefined' ? loadPersisted() : {};

const DEFAULT_SETTINGS: Settings = { ...DEFAULT_FORMAT, showLabelsInLists: true, fontScale: 1, showInterp: true, autoOpenOutput: true };
const EMPTY_PROGRESS: Progress = { chapters: {}, tutorials: {}, practice: {}, cbt: [] };

let toastId = 1;

export const useStore = create<State>((set, get) => ({
  dataset: persisted.dataset ?? loadCase('A'),
  openDatasets: [],
  past: [],
  future: [],
  dirty: false,
  output: persisted.output ?? [],
  syntax: persisted.syntax ?? [],
  syntaxText: persisted.syntaxText ?? (persisted.syntax ?? []).map((x) => x.text).join('\n\n'),
  drafts: {},
  ui: { view: 'home', win: 'data', editorTab: 'data', valueLabels: false, openMenu: null, dialog: null, selected: { row: 0, col: 0 }, sidebarOpen: typeof window === 'undefined' || window.innerWidth >= 1360, selectedOutput: null, learnChapter: 1 },
  settings: { ...DEFAULT_SETTINGS, ...(persisted.settings ?? {}) },
  progress: { ...EMPTY_PROGRESS, ...(persisted.progress ?? {}) },
  tutorial: null,
  toasts: [],
  events: [],

  commit: (ds) => set((s) => ({ dataset: ds, past: [...s.past.slice(-99), s.dataset], future: [], dirty: true })),
  replaceDataset: (ds) => set((s) => ({ dataset: ds, openDatasets: s.dataset.id !== ds.id && (s.dataset.variables.length || s.dataset.rows.length) ? [s.dataset, ...s.openDatasets.filter((d) => d.id !== s.dataset.id && d.id !== ds.id)].slice(0, 8) : s.openDatasets.filter((d) => d.id !== ds.id), past: [], future: [], dirty: false, ui: { ...s.ui, selected: { row: 0, col: 0 } } })),
  activateDataset: (id) => { const d = get().openDatasets.find((x) => x.id === id); if (d) get().replaceDataset(d); },
  closeDataset: (id) => set((s) => ({ openDatasets: s.openDatasets.filter((d) => d.id !== id) })),
  undo: () => set((s) => (s.past.length ? { dataset: s.past[s.past.length - 1], past: s.past.slice(0, -1), future: [s.dataset, ...s.future] } : s)),
  redo: () => set((s) => (s.future.length ? { dataset: s.future[0], future: s.future.slice(1), past: [...s.past, s.dataset] } : s)),
  setUI: (patch) => set((s) => ({ ui: { ...s.ui, ...patch } })),
  go: (view, patch = {}) => set((s) => ({ ui: { ...s.ui, view, openMenu: null, ...patch } })),
  openDialog: (id, props) => { set((s) => ({ ui: { ...s.ui, dialog: { id, props }, openMenu: null } })); get().log('dialog.open', id); },
  closeDialog: () => set((s) => ({ ui: { ...s.ui, dialog: null } })),
  setDraft: (id, draft) => set((s) => ({ drafts: { ...s.drafts, [id]: draft } })),
  run: (spec) => {
    const st = get();
    try {
      const { group, mutate } = runAnalysis(spec, st.dataset, st.settings);
      if (mutate) st.commit(mutate(get().dataset));
      set((s) => ({ output: [...s.output, group], ui: { ...s.ui, win: s.settings.autoOpenOutput ? 'output' : s.ui.win, selectedOutput: group.id, dialog: null } }));
      get().log('analysis.run', { proc: spec.proc, spec, groupId: group.id });
      return group;
    } catch (e) {
      get().toast(`Analisis gagal: ${(e as Error).message}`, 'error');
      return null;
    }
  },
  addSyntax: (spec, text) => { set((s) => ({ syntax: [...s.syntax, { id: `s${Date.now()}`, text, spec }], syntaxText: (s.syntaxText.trimEnd() ? s.syntaxText.trimEnd() + '\n\n' : '') + text + '\n', ui: { ...s.ui, win: 'syntax', dialog: null } })); get().log('syntax.paste', spec.proc); },
  appendSyntax: (text) => set((s) => ({ syntaxText: (s.syntaxText.trimEnd() ? s.syntaxText.trimEnd() + '\n\n' : '') + text + '\n', ui: { ...s.ui, win: 'syntax', dialog: null } })),
  runSyntaxText: (text) => {
    const st = get();
    const groups: OutputGroup[] = [];
    const { ds, log } = runSyntax(text, st.dataset, (spec, d) => {
      const { group, mutate } = runAnalysis(spec, d, st.settings);
      groups.push(group);
      get().log('analysis.run', { proc: spec.proc, spec, groupId: group.id, via: 'syntax' });
      return mutate ? mutate(d) : undefined;
    });
    if (ds !== st.dataset) st.commit(ds);
    const errs = log.filter((l) => l.status === 'error');
    const logGroup: OutputGroup = { id: `g${Date.now()}`, procedure: 'Log', title: 'Log — Syntax Run', time: Date.now(), datasetName: ds.name, items: [{ kind: 'text', id: `x${Date.now()}`, title: 'Log', text: log.map((l) => `[baris ${l.line}] ${l.status === 'ok' ? '✔' : l.status === 'error' ? '✖' : '·'} ${l.text.split('\n')[0].slice(0, 70)}${l.text.length > 70 ? '…' : ''}\n      ${l.message}`).join('\n'), level: errs.length ? 'warning' : 'notes' }], interp: [] };
    set((s) => ({ output: [...s.output, logGroup, ...groups], ui: { ...s.ui, win: groups.length ? 'output' : s.ui.win, selectedOutput: groups[0]?.id ?? logGroup.id } }));
    get().toast(errs.length ? `${errs.length} perintah gagal — lihat Log di Output Viewer.` : `${log.filter((l) => l.status === 'ok').length} perintah dijalankan.`, errs.length ? 'error' : 'success');
    return log;
  },
  removeOutput: (gid, iid) => set((s) => ({ output: iid ? s.output.map((g) => (g.id === gid ? { ...g, items: g.items.filter((i) => i.id !== iid) } : g)) : s.output.filter((g) => g.id !== gid) })),
  clearOutput: () => set({ output: [] }),
  patchOutput: (gid, iid, patch) => set((s) => ({ output: s.output.map((g) => (g.id !== gid ? g : iid ? { ...g, items: g.items.map((i) => (i.id === iid ? ({ ...i, ...patch } as typeof i) : i)) } : { ...g, ...patch })) })),
  insertOutputText: (gid, after, title, text) => set((s) => ({ output: s.output.map((g) => { if (g.id !== gid) return g; const items = [...g.items]; const at = after ? items.findIndex((i) => i.id === after) + 1 : items.length; items.splice(at, 0, { kind: 'text', id: `x${Date.now()}`, title, text, level: 'info' }); return { ...g, items }; }) })),
  toast: (text, kind = 'info') => {
    const id = toastId++;
    set((s) => ({ toasts: [...s.toasts, { id, kind, text }] }));
    setTimeout(() => get().dismissToast(id), kind === 'error' ? 7000 : 4000);
  },
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
  setSettings: (p) => set((s) => ({ settings: { ...s.settings, ...p } })),
  setProgress: (fn) => set((s) => ({ progress: fn(s.progress) })),
  startTutorial: (id) => { set((s) => ({ tutorial: { id, step: 0 }, ui: { ...s.ui, view: 'simulator', win: 'data', dialog: null, openMenu: null } })); get().log('tutorial.start', id); },
  setTutorialStep: (step) => set((s) => (s.tutorial ? { tutorial: { ...s.tutorial, step } } : s)),
  stopTutorial: () => set({ tutorial: null }),
  log: (type, data) => set((s) => ({ events: [...s.events.slice(-499), { type, at: Date.now(), data }] })),
}));

// Autosave ringan ke localStorage (dataset, output, progres, pengaturan).
let saveTimer: ReturnType<typeof setTimeout> | null = null;
useStore.subscribe((s) => {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try {
      const data: Persisted = { settings: s.settings, progress: s.progress, dataset: s.dataset, output: s.output.slice(-40), syntax: s.syntax.slice(-40), syntaxText: s.syntaxText.slice(-50000) };
      localStorage.setItem(LS, JSON.stringify(data));
    } catch { /* penyimpanan penuh atau diblokir — abaikan */ }
  }, 600);
});

export const newDataset = () => useStore.getState().replaceDataset(emptyDataset('Untitled1'));
