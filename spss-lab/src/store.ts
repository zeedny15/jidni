import { create } from 'zustand';
import { Cell, Dataset, Variable, cloneDataset, makeVar } from './data/types';
import { generate, Shape } from './data/generate';
import { OutputBlock } from './analysis/output';
import { RoleMap, guessRoles } from './content/roles';
import { TUTORIALS, Step } from './content/tutorials';

export type DSKey = 'stroke' | 'diabetes';
export type View =
  | 'dashboard' | 'bank' | 'soal1' | 'soal2' | 'soal3' | 'soal4' | 'data' | 'analyze' | 'output'
  | 'tutorial' | 'essay' | 'guide' | 'library' | 'exam';
export type Mode = 'guided' | 'practice' | 'exam';
export type Status = 'belum' | 'sedang' | 'selesai';
export type DialogName =
  | 'frequencies' | 'descriptives' | 'explore' | 'crosstabs' | 'ttest' | 'paired' | 'mannwhitney' | 'correlations'
  | 'histogram' | 'compute' | 'sort' | 'gotocase' | 'valuelabels' | 'missing' | 'about' | 'varinfo' | 'generate' | 'import';

export interface TutorRun { id: string; step: number; steps: Step[]; done: boolean }

interface State {
  datasets: Record<DSKey, Dataset>;
  originals: Record<DSKey, Dataset>;
  versions: Record<DSKey, number>;
  roles: Record<DSKey, RoleMap>;
  active: DSKey;
  outputs: OutputBlock[];
  selectedOutput: string | null;
  view: View;
  dataTab: 'data' | 'variable';
  valueLabels: boolean;
  dialog: { name: DialogName; props?: Record<string, unknown> } | null;
  dialogMemory: Record<string, unknown>;
  lastDialog: DialogName | null;
  mode: Mode;
  status: Record<string, Status>;
  tutor: TutorRun | null;
  doneTut: Record<string, boolean>;
  toast: { text: string; kind: 'info' | 'error' | 'ok' } | null;
  navOpen: boolean;
  // actions
  setView: (v: View) => void;
  setActive: (k: DSKey) => void;
  setDataTab: (t: 'data' | 'variable') => void;
  toggleValueLabels: () => void;
  openDialog: (name: DialogName, props?: Record<string, unknown>) => void;
  closeDialog: () => void;
  remember: (name: string, s: unknown) => void;
  setMode: (m: Mode) => void;
  setStatus: (id: string, s: Status) => void;
  touchStatus: (id: string) => void;
  addOutput: (b: Omit<OutputBlock, 'id' | 'time' | 'datasetName' | 'datasetKey' | 'dataVersion'>) => void;
  clearOutputs: () => void;
  removeOutput: (id: string) => void;
  selectOutput: (id: string | null) => void;
  setCell: (row: number, col: number, val: Cell) => void;
  setCells: (row: number, col: number, block: Cell[][]) => void;
  setVar: (col: number, patch: Partial<Variable>) => void;
  insertVariable: (at?: number) => void;
  insertCase: (at?: number) => void;
  deleteCases: (rows: number[]) => void;
  deleteVariable: (col: number) => void;
  replaceDataset: (k: DSKey, ds: Dataset, asOriginal?: boolean) => void;
  regenerate: (k: DSKey, seed?: number, n?: number, shape?: Shape) => void;
  resetDataset: (k: DSKey) => void;
  setRoles: (k: DSKey, r: RoleMap) => void;
  notify: (text: string, kind?: 'info' | 'error' | 'ok') => void;
  startTutorial: (id: string) => void;
  stopTutorial: () => void;
  emit: (target: string, payload?: unknown) => void;
  nextStep: () => void;
  prevStep: () => void;
  answerQuiz: (choice: number) => boolean;
  toggleNav: () => void;
}

const LS = 'spss-master-lab-v1';
const saved = (() => { try { return JSON.parse(localStorage.getItem(LS) || '{}'); } catch { return {}; } })();

const initial = (): Record<DSKey, Dataset> => ({ stroke: generate('stroke'), diabetes: generate('diabetes') });
const datasets0: Record<DSKey, Dataset> = saved.datasets ?? initial();
const originals0: Record<DSKey, Dataset> = saved.originals ?? initial();

let outSeq = 0;
const now = () => new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

export const useStore = create<State>((set, get) => {
  const bump = (k: DSKey, ds: Dataset) => set((s) => ({ datasets: { ...s.datasets, [k]: ds }, versions: { ...s.versions, [k]: s.versions[k] + 1 } }));
  const cur = () => cloneDataset(get().datasets[get().active]);
  return {
    datasets: datasets0,
    originals: originals0,
    versions: { stroke: 0, diabetes: 0 },
    roles: saved.roles ?? { stroke: guessRoles(datasets0.stroke, 'stroke'), diabetes: guessRoles(datasets0.diabetes, 'diabetes') },
    active: 'stroke',
    outputs: [],
    selectedOutput: null,
    view: 'dashboard',
    dataTab: 'data',
    valueLabels: false,
    dialog: null,
    dialogMemory: {},
    lastDialog: null,
    mode: saved.mode ?? 'guided',
    status: saved.status ?? {},
    tutor: null,
    doneTut: saved.doneTut ?? {},
    toast: null,
    navOpen: true,

    setView: (view) => { set({ view }); const m = /^soal(\d)$/.exec(view); if (m) get().touchStatus('soal' + m[1]); },
    setActive: (active) => { set({ active }); get().emit('window:' + active); },
    setDataTab: (dataTab) => { set({ dataTab }); get().emit('tab:' + dataTab); },
    toggleValueLabels: () => { set((s) => ({ valueLabels: !s.valueLabels })); get().emit('toolbar:valuelabels'); },
    openDialog: (name, props) => set({ dialog: { name, props }, lastDialog: ['frequencies', 'descriptives', 'explore', 'crosstabs', 'ttest', 'paired', 'mannwhitney', 'correlations', 'histogram'].includes(name) ? name : get().lastDialog }),
    closeDialog: () => set({ dialog: null }),
    remember: (name, st) => set((s) => ({ dialogMemory: { ...s.dialogMemory, [name]: st } })),
    setMode: (mode) => set({ mode }),
    setStatus: (id, st) => set((s) => ({ status: { ...s.status, [id]: st } })),
    touchStatus: (id) => { if (!get().status[id] || get().status[id] === 'belum') get().setStatus(id, 'sedang'); },
    addOutput: (b) => {
      const s = get();
      const id = `o${++outSeq}`;
      const block: OutputBlock = { ...b, id, time: now(), datasetName: s.datasets[s.active].fileName, datasetKey: s.active, dataVersion: s.versions[s.active] };
      set({ outputs: [...s.outputs, block], selectedOutput: id, view: 'output' });
    },
    clearOutputs: () => set({ outputs: [], selectedOutput: null }),
    removeOutput: (id) => set((s) => ({ outputs: s.outputs.filter((o) => o.id !== id) })),
    selectOutput: (selectedOutput) => set({ selectedOutput }),
    setCell: (row, col, val) => {
      const d = cur();
      while (d.rows.length <= row) d.rows.push(d.variables.map(() => null));
      d.rows[row][col] = val;
      bump(get().active, d);
    },
    setCells: (row, col, block) => {
      const d = cur();
      block.forEach((r, i) => r.forEach((v, j) => {
        while (d.variables.length <= col + j) d.variables.push(makeVar({ name: nextVarName(d) }));
        while (d.rows.length <= row + i) d.rows.push(d.variables.map(() => null));
        d.rows.forEach((rr) => { while (rr.length < d.variables.length) rr.push(null); });
        d.rows[row + i][col + j] = v;
      }));
      bump(get().active, d);
    },
    setVar: (col, patch) => {
      const d = cur();
      if (patch.name !== undefined) {
        const ok = /^[A-Za-z@#$][A-Za-z0-9_.@#$]{0,63}$/.test(patch.name) && !d.variables.some((v, i) => i !== col && v.name.toLowerCase() === patch.name!.toLowerCase());
        if (!ok) { get().notify(`Nama variabel "${patch.name}" tidak valid atau sudah dipakai. Harus diawali huruf, tanpa spasi.`, 'error'); return; }
        const old = d.variables[col].name;
        const k = get().active;
        const r = { ...get().roles[k] };
        (Object.keys(r) as (keyof RoleMap)[]).forEach((key) => { if (r[key] === old) r[key] = patch.name; });
        set((s) => ({ roles: { ...s.roles, [k]: r } }));
      }
      Object.assign(d.variables[col], patch);
      bump(get().active, d);
    },
    insertVariable: (at) => {
      const d = cur();
      const i = at ?? d.variables.length;
      d.variables.splice(i, 0, makeVar({ name: nextVarName(d), decimals: 2 }));
      d.rows.forEach((r) => r.splice(i, 0, null));
      bump(get().active, d);
    },
    insertCase: (at) => {
      const d = cur();
      d.rows.splice(at ?? d.rows.length, 0, d.variables.map(() => null));
      bump(get().active, d);
    },
    deleteCases: (rows) => {
      const d = cur();
      const set_ = new Set(rows);
      d.rows = d.rows.filter((_, i) => !set_.has(i));
      bump(get().active, d);
    },
    deleteVariable: (col) => {
      const d = cur();
      d.variables.splice(col, 1);
      d.rows.forEach((r) => r.splice(col, 1));
      bump(get().active, d);
    },
    replaceDataset: (k, ds, asOriginal = true) => {
      const ds2 = { ...ds, key: k };
      set((s) => ({
        datasets: { ...s.datasets, [k]: ds2 },
        originals: asOriginal ? { ...s.originals, [k]: cloneDataset(ds2) } : s.originals,
        versions: { ...s.versions, [k]: s.versions[k] + 1 },
        roles: { ...s.roles, [k]: guessRoles(ds2, k) },
        active: k,
      }));
    },
    regenerate: (k, seed, n, shape) => {
      const sd = seed ?? Math.floor(Math.random() * 1e6);
      get().replaceDataset(k, generate(k, sd, n, shape));
      get().notify(`Data latihan baru dibuat untuk ${k === 'stroke' ? 'stroke_valid' : 'diabetes_cost'} (seed ${sd}). Jalankan ulang analisis — hasilnya akan berbeda.`, 'ok');
      get().emit('data:generated');
    },
    resetDataset: (k) => {
      set((s) => ({ datasets: { ...s.datasets, [k]: cloneDataset(s.originals[k]) }, versions: { ...s.versions, [k]: s.versions[k] + 1 } }));
      get().notify('Dataset dikembalikan ke kondisi saat dimuat.', 'ok');
    },
    setRoles: (k, r) => set((s) => ({ roles: { ...s.roles, [k]: r } })),
    notify: (text, kind = 'info') => { set({ toast: { text, kind } }); setTimeout(() => { if (get().toast?.text === text) set({ toast: null }); }, 5000); },
    startTutorial: (tid) => {
      const t = TUTORIALS.find((x) => x.id === tid);
      if (!t) return;
      const s = get();
      try {
        const steps = t.build({ ds: s.datasets[t.dataset], roles: s.roles[t.dataset] });
        set({ tutor: { id: tid, step: 0, steps, done: false }, dialog: null, dialogMemory: {} });
        get().touchStatus(t.soal);
        if (get().mode === 'exam') set({ mode: 'guided' });
      } catch (e) { get().notify((e as Error).message, 'error'); }
    },
    stopTutorial: () => set({ tutor: null }),
    emit: (target, payload) => {
      const t = get().tutor;
      if (!t || t.done) return;
      const st = t.steps[t.step];
      if (!st || !st.target || st.kind === 'quiz' || st.kind === 'read' || st.autoDone) return;
      const targets = Array.isArray(st.target) ? st.target : [st.target];
      if (!targets.includes(target)) return;
      if (st.check && !st.check(payload)) return;
      get().nextStep();
    },
    nextStep: () => {
      const t = get().tutor;
      if (!t) return;
      const step = t.step + 1;
      if (step >= t.steps.length) {
        const tut = TUTORIALS.find((x) => x.id === t.id)!;
        set({ tutor: { ...t, step: t.steps.length - 1, done: true } });
        const doneTut = { ...get().doneTut, [t.id]: true };
        set({ doneTut });
        if (TUTORIALS.filter((x) => x.soal === tut.soal).every((x) => doneTut[x.id])) get().setStatus(tut.soal, 'selesai');
        return;
      }
      set({ tutor: { ...t, step } });
    },
    prevStep: () => { const t = get().tutor; if (t && t.step > 0) set({ tutor: { ...t, step: t.step - 1, done: false } }); },
    answerQuiz: (choice) => {
      const t = get().tutor;
      if (!t) return false;
      const st = t.steps[t.step];
      return !!st.quiz && st.quiz.correct === choice;
    },
    toggleNav: () => set((s) => ({ navOpen: !s.navOpen })),
  };
});

function nextVarName(d: Dataset): string {
  let i = d.variables.length + 1;
  const names = new Set(d.variables.map((v) => v.name.toLowerCase()));
  while (names.has(`var${String(i).padStart(5, '0')}`)) i++;
  return `VAR${String(i).padStart(5, '0')}`;
}

// simpan ke localStorage (dataset, status, mode, pemetaan)
let saveTimer: ReturnType<typeof setTimeout> | undefined;
useStore.subscribe((s) => {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try { localStorage.setItem(LS, JSON.stringify({ datasets: s.datasets, originals: s.originals, status: s.status, mode: s.mode, roles: s.roles, doneTut: s.doneTut })); } catch { /* kuota penuh */ }
  }, 400);
});

export const activeDs = () => { const s = useStore.getState(); return s.datasets[s.active]; };
