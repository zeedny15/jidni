import { ReactNode, useMemo, useState } from 'react';
import { useStore, Status } from '../store';
import { allBlanks, Blank } from '../analysis/answers';
import { parts, partReady, Part } from '../content/progress';
import { TUTORIALS } from '../content/tutorials';
import { md } from '../components/Tutor';

export function Page({ children, title, sub }: { children: ReactNode; title: string; sub?: ReactNode }) {
  return (
    <div className="page h-full overflow-auto scroll-thin">
      <div className="max-w-[1080px] mx-auto p-5 doc">
        <h1 className="text-[22px] font-extrabold text-[#1d3f72]">{title}</h1>
        {sub && <div className="text-[13px] text-[#4b5563] mt-1">{sub}</div>}
        <div className="mt-4 flex flex-col gap-4">{children}</div>
      </div>
    </div>
  );
}

export function Card({ children, title, className = '' }: { children: ReactNode; title?: ReactNode; className?: string }) {
  return <section className={`card p-4 ${className}`}>{title && <h2>{title}</h2>}{children}</section>;
}

export const STATUS_LABEL: Record<Status, string> = { belum: 'Belum dikerjakan', sedang: 'Sedang dipelajari', selesai: 'Selesai' };
export const STATUS_CLS: Record<Status, string> = { belum: 'bg-[#eef1f5] text-[#4b5563]', sedang: 'bg-[#fff4d6] text-[#8a5a00]', selesai: 'bg-[#dcfce7] text-[#166534]' };

export function StatusPicker({ id }: { id: string }) {
  const st = useStore((s) => s.status[id] ?? 'belum');
  const set = useStore((s) => s.setStatus);
  return (
    <select className={`chip !text-[12px] !py-[3px] border border-[#d0d7e2] ${STATUS_CLS[st]}`} value={st} onChange={(e) => set(id, e.target.value as Status)} title="Status belajar soal ini">
      {(Object.keys(STATUS_LABEL) as Status[]).map((k) => <option key={k} value={k}>{STATUS_LABEL[k]}</option>)}
    </select>
  );
}

export function SimNotice() {
  const ds = useStore((s) => s.datasets);
  const sims = (['stroke', 'diabetes'] as const).filter((k) => ds[k].simulated);
  if (!sims.length) return <div className="card p-3 text-[12.5px] bg-[#ecfdf5] border-[#a7f3d0]">✅ Data yang dimuat berasal dari file Anda (bukan simulasi): {ds.stroke.fileName}, {ds.diabetes.fileName}.</div>;
  return (
    <div className="sim-badge rounded-md p-3 text-[12.5px]">
      ⚠ <b>DATA SIMULASI</b> sedang dipakai untuk: {sims.map((k) => ds[k].fileName).join(' & ')}. Angka yang keluar <b>bukan</b> hasil database asli IBM SPSS — gunakan untuk berlatih proses.
      Untuk mendapatkan jawaban dari data asli, buka file .sav asli lewat <b>File → Open → Data…</b> (atau Dataset Library).
    </div>
  );
}

export function useBlanks() {
  const s = useStore();
  return useMemo(() => allBlanks(s.datasets.stroke, s.roles.stroke, s.datasets.diabetes, s.roles.diabetes), [s.datasets, s.roles]);
}
export function useParts(): Part[] {
  const s = useStore();
  return useMemo(() => parts(s.outputs, s.versions, s.roles.stroke, s.roles.diabetes), [s.outputs, s.versions, s.roles]);
}

/** Satu "lubang" jawaban PPT: tampilkan angka bila analisisnya sudah dijalankan. */
export function BlankCell({ no, blanks, ready, reveal }: { no: number; blanks: Blank[]; ready: boolean; reveal: boolean }) {
  const b = blanks.find((x) => x.no === no);
  const show = (ready || reveal) && b;
  return (
    <span className="inline-flex items-center gap-1">
      <span className="chip bg-[#1d3f72] text-white !px-[6px]">{no}</span>
      {show ? <span className="font-semibold">{b!.answer}</span> : <span className="text-[#9aa3ae] italic">({ready ? '' : 'jalankan analisis'})</span>}
      {show && b!.note && <span className="text-[11px] text-[#6b7280]" title={b!.note}>ⓘ</span>}
    </span>
  );
}

export function TutorialButtons({ id }: { id: string }) {
  const s = useStore();
  const t = TUTORIALS.find((x) => x.id === id)!;
  const done = s.doneTut[id];
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button className="btn primary" onClick={() => { s.setMode('guided'); s.startTutorial(id); s.setView('data'); s.setActive(t.dataset); }}>▶ Guided</button>
      <button className="btn" onClick={() => { s.setMode('practice'); s.startTutorial(id); s.setView('data'); s.setActive(t.dataset); }}>✍ Practice</button>
      {done && <span className="chip bg-[#dcfce7] text-[#166534]">✔ pernah diselesaikan</span>}
    </div>
  );
}

export function Requirements({ p }: { p: Part }) {
  return (
    <ul className="!list-none !pl-0 text-[12.5px]">
      {p.reqs.map((r, i) => <li key={i} className={r.met ? 'text-[#166534]' : 'text-[#9a3412]'}>{r.met ? '✔' : '○'} {r.label}</li>)}
    </ul>
  );
}

export function StepList({ id }: { id: string }) {
  const s = useStore();
  const t = TUTORIALS.find((x) => x.id === id)!;
  const [open, setOpen] = useState(false);
  let steps: ReturnType<typeof t.build> = [];
  let err = '';
  try { steps = t.build({ ds: s.datasets[t.dataset], roles: s.roles[t.dataset] }); } catch (e) { err = (e as Error).message; }
  return (
    <div>
      <button className="text-[#1f5aa6] underline text-[12.5px]" onClick={() => setOpen(!open)}>{open ? '▾ Sembunyikan' : '▸ Lihat'} langkah klik-demi-klik ({steps.length} langkah)</button>
      {err && <div className="text-[#b00020] text-[12px]">{err}</div>}
      {open && (
        <ol className="mt-2 flex flex-col gap-2">
          {steps.map((st, i) => (
            <li key={i}>
              <div>{st.kind === 'quiz' ? <><b>❓ {st.quiz?.q}</b><div className="text-[12px] text-[#555]">Jawaban dibuka saat Guided/Practice.</div></> : md(st.click)}</div>
              {st.why && <div className="text-[12px] text-[#1d4ed8]">💡 Mengapa: {st.why}</div>}
              {st.read && st.kind === 'read' && i < 3 && <div className="text-[12px] text-[#047857] whitespace-pre-line">📖 {st.read}</div>}
              {st.read && st.kind === 'read' && i >= 3 && <div className="text-[12px] text-[#047857]">📖 Cara membaca: dijelaskan saat Anda sampai di langkah ini (angka mengikuti output Anda).</div>}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

export { partReady };
