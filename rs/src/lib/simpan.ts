import { create } from 'zustand';
/** Progres belajar di perangkat ini saja. Bila penyimpanan diblokir, situs tetap jalan tanpa menyimpan. */
export interface Progres { tab: Record<string, string[]>; kuis: Record<string, { benar: number; dari: number }>; fisiologi: number[] }
const KUNCI = 'jidni-rs-progres-v1', KOSONG: Progres = { tab: {}, kuis: {}, fisiologi: [] };
function baca(): { d: Progres; bisa: boolean } {
  try { const s = localStorage.getItem(KUNCI); if (!s) return { d: KOSONG, bisa: true }; const x = JSON.parse(s) as Partial<Progres>; return { d: { tab: typeof x.tab === 'object' && x.tab ? x.tab : {}, kuis: typeof x.kuis === 'object' && x.kuis ? x.kuis : {}, fisiologi: Array.isArray(x.fisiologi) ? x.fisiologi : [] }, bisa: true }; }
  catch { return { d: KOSONG, bisa: false }; }
}
const a = baca();
interface Toko extends Progres { bisa: boolean; bukaTab: (id: string, tab: string) => void; nilai: (id: string, benar: number, dari: number) => void; adegan: (n: number) => void; hapus: () => void }
export const useProgres = create<Toko>((set, get) => {
  const tulis = (p: Partial<Progres>) => { set(p); const { tab, kuis, fisiologi } = get(); try { localStorage.setItem(KUNCI, JSON.stringify({ tab, kuis, fisiologi })); set({ bisa: true }); } catch { set({ bisa: false }); } };
  return {
    ...a.d, bisa: a.bisa,
    bukaTab: (id, tab) => { const l = get().tab[id] ?? []; if (!l.includes(tab)) tulis({ tab: { ...get().tab, [id]: [...l, tab] } }); },
    nilai: (id, benar, dari) => { const l = get().kuis[id]; if (!l || benar >= l.benar) tulis({ kuis: { ...get().kuis, [id]: { benar, dari } } }); },
    adegan: (n) => { if (!get().fisiologi.includes(n)) tulis({ fisiologi: [...get().fisiologi, n] }); },
    hapus: () => tulis({ tab: {}, kuis: {}, fisiologi: [] }),
  };
});
