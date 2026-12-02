// Perangkat untuk menulis tutorial klik-demi-klik yang terhubung ke simulator.
import { useStore } from '../store';
import { loadCase } from '../data/datasets';
import { emptyDataset } from '../data/types';

type St = ReturnType<typeof useStore.getState>;
export interface TStep {
  title: string;
  text: string;
  /** nilai data-tut elemen yang disorot */
  target?: string | ((s: St) => string | undefined);
  /** langkah selesai otomatis bila true */
  check?: (s: St) => boolean;
  tip?: string;
  mistake?: string;
  /** dijalankan saat langkah dimulai (mis. membuka menu) */
  enter?: (s: St) => void;
}
export interface Tutorial {
  id: string;
  title: string;
  chapter: number;
  level: 'Beginner' | 'Intermediate' | 'Advanced';
  datasetId?: string; // dataset Case Library yang dimuat di awal
  empty?: boolean;
  summary: string;
  steps: TStep[];
}

export const q = (tut: string) => document.querySelector(`[data-tut="${CSS.escape(tut)}"]`) as HTMLElement | null;
export const exists = (tut: string) => !!q(tut);
const varId = (s: St, name: string) => s.dataset.variables.find((v) => v.name.toLowerCase() === name.toLowerCase())?.id;
const draft = (s: St, id: string) => (s.drafts[id] ?? {}) as Record<string, unknown>;

export const menuOpen = (...path: string[]) => (s: St) => (s.ui.openMenu ?? []).join('>').startsWith(path.join('>'));
export const dialogOpen = (id: string) => (s: St) => s.ui.dialog?.id === id;
export const draftHas = (dlg: string, key: string, name: string) => (s: St) => {
  const v = draft(s, dlg)[key];
  const id = varId(s, name);
  return !!id && (Array.isArray(v) ? v.includes(id) : v === id);
};
export const draftIs = (dlg: string, key: string, val: unknown) => (s: St) => {
  const v = draft(s, dlg)[key];
  return Array.isArray(val) ? Array.isArray(v) && val.every((x) => (v as unknown[]).includes(x)) : String(v) === String(val);
};
export const subOpen = (id: string) => () => exists(`dlg:${id}`);
export const subClosed = (id: string) => () => !exists(`dlg:${id}`);
export const lastOutput = (key: string) => (s: St) => { const g = s.output[s.output.length - 1]; return !!g && g.items.some((i) => i.kind === 'table' && i.key === key) && Date.now() - g.time < 30 * 60 * 1000; };

/** Langkah-langkah membuka jalur menu (mis. Analyze → Compare Means → Independent-Samples T Test...). */
export function menuPath(path: string[], dialog: string, why?: string): TStep[] {
  const steps: TStep[] = [];
  steps.push({ title: `Buka menu ${path[0]}`, text: `Klik menu **${path[0]}** pada menu bar di bagian atas jendela.${why ? ' ' + why : ''}`, target: `menu:${path[0]}`, check: (s) => menuOpen(path[0])(s) || dialogOpen(dialog)(s) });
  for (let i = 1; i < path.length; i++) {
    const p = path.slice(0, i + 1);
    const last = i === path.length - 1;
    steps.push({
      title: last ? `Klik ${path[i]}` : `Pilih ${path[i]}`,
      text: last ? `Klik **${path[i]}**. Kotak dialog akan terbuka.` : `Arahkan/klik **${path[i]}** sehingga submenu muncul di sampingnya.`,
      target: `mi:${p.join('>')}`,
      check: last ? dialogOpen(dialog) : (s) => menuOpen(...p)(s) || dialogOpen(dialog)(s),
      enter: (s) => { if (!dialogOpen(dialog)(s) && !menuOpen(...path.slice(0, i))(s)) s.setUI({ openMenu: path.slice(0, i) }); },
    });
  }
  return steps;
}

export function moveVar(dlg: string, key: string, name: string, boxLabel: string, why: string): TStep {
  return {
    title: `Masukkan ${name} ke ${boxLabel}`,
    text: `Klik variabel **${name}** di daftar kiri, lalu klik tombol panah ▶ di samping kotak **${boxLabel}** (atau klik dua kali variabelnya). ${why}`,
    target: (s) => (draftHas(dlg, key, name)(s) ? `tgt:${dlg}:${key}` : q(`src:${dlg}:${name}`)?.classList.contains('on') ? `mv:${dlg}:${key}` : `src:${dlg}:${name}`),
    check: draftHas(dlg, key, name),
    mistake: `Pastikan variabel masuk ke kotak yang benar (${boxLabel}). Bila salah, pilih variabel di kotak itu lalu klik ◀ untuk mengeluarkannya.`,
  };
}

export const clickBtn = (dlg: string, label: string, title: string, text: string, check: TStep['check'], extra: Partial<TStep> = {}): TStep => ({ title, text, target: `btn:${dlg}:${label}`, check, ...extra });
/** Kotak centang; tut di dialog memakai id dialog utama atau sub-dialog, jadi cari keduanya. */
export const tick = (dlg: string, key: string, label: string, text: string, check: TStep['check']): TStep => ({ title: `Centang ${label}`, text, target: () => (exists(`chk:${dlg}:${key}`) ? `chk:${dlg}:${key}` : `chk:${dlg.split('.')[0]}:${key}`), check });
export const pressOk = (dlg: string, outKey: string, text = 'Klik **OK**. SPSS menjalankan analisis dan membuka Output Viewer.'): TStep => ({ title: 'Klik OK', text, target: `btn:${dlg}:OK`, check: lastOutput(outKey) });
export const readOut = (outKey: string, title: string, text: string, extra: Partial<TStep> = {}): TStep => ({ title, text, target: `out:${outKey}`, ...extra });

export function setupTutorial(t: Tutorial) {
  const s = useStore.getState();
  if (t.empty) s.replaceDataset(emptyDataset('Latihan_Tutorial'));
  else if (t.datasetId) s.replaceDataset(loadCase(t.datasetId));
  // reset draft dialog agar langkah dimulai dari kosong
  useStore.setState({ drafts: {} });
  s.setUI({ view: 'simulator', win: 'data', editorTab: 'data', dialog: null, openMenu: null, valueLabels: false });
}
