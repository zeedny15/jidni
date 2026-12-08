import { useEffect, useState } from 'react';
import { useStore } from '../store';
import { TUTORIALS, Snapshot } from '../content/tutorials';

export function md(s: string) {
  return s.split(/(\*\*[^*]+\*\*)/g).map((p, i) => (p.startsWith('**') ? <b key={i}>{p.slice(2, -2)}</b> : <span key={i}>{p}</span>));
}

export function TutorPanel() {
  const s = useStore();
  const t = s.tutor;
  const [chosen, setChosen] = useState<number | null>(null);
  const [hint, setHint] = useState<Record<number, boolean>>({});
  const [min, setMin] = useState(false);
  const step = t?.steps[t.step];

  // auto-selesai berdasarkan state
  useEffect(() => {
    if (!t || t.done || !step?.autoDone) return;
    const snap: Snapshot = { active: s.active, view: s.view, dialog: s.dialog, dialogMemory: s.dialogMemory, dataTab: s.dataTab, valueLabels: s.valueLabels };
    if (step.autoDone(snap)) { const id = setTimeout(() => useStore.getState().nextStep(), 250); return () => clearTimeout(id); }
  }, [t?.step, t?.done, s.active, s.view, s.dialog, s.dialogMemory, s.dataTab]);

  useEffect(() => { setChosen(null); }, [t?.step, t?.id]);

  // gulir ke tabel output yang perlu dibaca
  useEffect(() => {
    const tg = step?.target;
    if (typeof tg === 'string' && tg.startsWith('out:')) {
      setTimeout(() => { const els = document.querySelectorAll(`[data-tutor="${CSS.escape(tg)}"]`); els[els.length - 1]?.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, 150);
    }
  }, [t?.step, s.outputs.length]);

  if (!t || !step) return null;
  const tut = TUTORIALS.find((x) => x.id === t.id)!;
  const guided = s.mode === 'guided';
  const targets = step.target ? (Array.isArray(step.target) ? step.target : [step.target]) : [];
  const css = guided && !t.done ? targets.map((x) => `[data-tutor="${CSS.escape(x)}"]{animation:tutorpulse 1.1s infinite;position:relative;z-index:6;border-radius:2px;background-color:#fff3e0}`).join('\n') : '';

  if (s.mode === 'practice') {
    return (
      <>
        <div className="fixed right-3 bottom-9 w-[360px] max-h-[70vh] overflow-auto scroll-thin bg-white border-2 border-[#2b8a3e] rounded shadow-xl z-[90] text-[12px]">
          <div className="bg-[#2b8a3e] text-white px-3 py-2 flex items-center gap-2"><b className="flex-1">PRACTICE — {tut.title}</b><button onClick={() => setMin(!min)}>{min ? '▢' : '—'}</button><button onClick={s.stopTutorial}>✕</button></div>
          {!min && (
            <div className="p-3">
              <p className="mb-2"><b>Target:</b> {tut.summary}</p>
              <ol className="flex flex-col gap-1">
                {t.steps.map((st, i) => (
                  <li key={i} className={`flex gap-2 ${i < t.step || t.done ? 'text-[#2b8a3e]' : i === t.step ? 'font-semibold' : 'text-[#777]'}`}>
                    <span>{i < t.step || t.done ? '✔' : i === t.step ? '▶' : '○'}</span>
                    <span className="flex-1">
                      {i <= t.step && (hint[i] || i < t.step || st.kind === 'read' || st.kind === 'quiz') ? md(st.click) : `Langkah ${i + 1}`}
                      {i === t.step && !hint[i] && st.kind !== 'read' && st.kind !== 'quiz' && <button className="ml-2 text-[#1f5aa6] underline font-normal" onClick={() => setHint({ ...hint, [i]: true })}>petunjuk</button>}
                      {i === t.step && st.kind === 'read' && <div className="font-normal text-[#333] whitespace-pre-line mt-1">{st.read} <button className="text-[#1f5aa6] underline" onClick={s.nextStep}>lanjut</button></div>}
                      {i === t.step && st.kind === 'quiz' && st.quiz && <Quiz q={st.quiz} chosen={chosen} setChosen={setChosen} />}
                    </span>
                  </li>
                ))}
              </ol>
              {t.done && <Done soal={tut.soal} />}
            </div>
          )}
        </div>
      </>
    );
  }

  return (
    <>
      <style>{css}</style>
      <div className="fixed right-3 bottom-9 w-[380px] bg-white border-2 border-[#ff7a00] rounded shadow-2xl z-[90] text-[12.5px]">
        <div className="bg-[#ff7a00] text-white px-3 py-2 flex items-center gap-2">
          <span className="text-[11px] bg-white/25 rounded px-1">GUIDED</span>
          <b className="flex-1 truncate" title={tut.title}>{tut.title}</b>
          <button title="Perkecil" onClick={() => setMin(!min)}>{min ? '▢' : '—'}</button>
          <button title="Keluar tutorial" onClick={s.stopTutorial}>✕</button>
        </div>
        {!min && (
          <div className="p-3">
            <div className="flex items-center gap-2 mb-2">
              <div className="flex-1 h-[6px] bg-[#eee] rounded"><div className="h-full bg-[#ff7a00] rounded" style={{ width: `${((t.step + (t.done ? 1 : 0)) / t.steps.length) * 100}%` }} /></div>
              <span className="text-[11px] text-[#666]">{t.step + 1}/{t.steps.length}</span>
            </div>
            {t.done ? <Done soal={tut.soal} /> : (
              <>
                <div className="mb-2"><div className="text-[10.5px] font-bold text-[#b45309] tracking-wide">{step.kind === 'read' ? '👀 LIHAT' : step.kind === 'quiz' ? '❓ PIKIRKAN' : '🖱 APA YANG DIKLIK'}</div><div className="text-[13px]">{md(step.click)}</div></div>
                {step.why && <div className="mb-2"><div className="text-[10.5px] font-bold text-[#1d4ed8] tracking-wide">💡 MENGAPA</div><div>{step.why}</div></div>}
                {step.read && <div className="mb-2 bg-[#f0f7ff] border border-[#cfe0f6] rounded p-2"><div className="text-[10.5px] font-bold text-[#047857] tracking-wide">📖 CARA MEMBACA HASIL</div><div className="whitespace-pre-line">{md(step.read)}</div></div>}
                {step.kind === 'quiz' && step.quiz && <Quiz q={step.quiz} chosen={chosen} setChosen={setChosen} />}
                <div className="flex gap-2 mt-2">
                  <button className="btn !min-w-0" disabled={t.step === 0} onClick={s.prevStep}>◀ Kembali</button>
                  <span className="flex-1" />
                  {step.kind === 'read'
                    ? <button className="btn primary" onClick={s.nextStep}>Lanjut ▶</button>
                    : step.kind === 'quiz' ? null
                    : <button className="btn !min-w-0 text-[#777]" title="Lewati langkah ini (jika sudah dilakukan dengan cara lain)" onClick={s.nextStep}>Lewati</button>}
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </>
  );
}

function Quiz({ q, chosen, setChosen }: { q: NonNullable<import('../content/tutorials').Step['quiz']>; chosen: number | null; setChosen: (n: number) => void }) {
  const s = useStore();
  return (
    <div className="mt-1">
      <div className="font-semibold mb-1">{q.q}</div>
      <div className="flex flex-col gap-1">
        {q.options.map((o, i) => (
          <button key={i} className={`text-left px-2 py-1 border rounded ${chosen === i ? (i === q.correct ? 'bg-[#e6f6ea] border-[#2b8a3e]' : 'bg-[#fdecec] border-[#c0392b]') : 'border-[#ccd3dc] hover:bg-[#f3f6fa]'}`}
            onClick={() => setChosen(i)}>{String.fromCharCode(65 + i)}. {o}</button>
        ))}
      </div>
      {chosen !== null && (
        <div className={`mt-2 p-2 rounded ${chosen === q.correct ? 'bg-[#e6f6ea]' : 'bg-[#fdecec]'}`}>
          {chosen === q.correct ? '✅ Benar! ' : '❌ Belum tepat. '}{q.explain}
          {chosen === q.correct && <div className="mt-1"><button className="btn primary" onClick={s.nextStep}>Lanjut ▶</button></div>}
        </div>
      )}
    </div>
  );
}

function Done({ soal }: { soal: string }) {
  const s = useStore();
  return (
    <div>
      <div className="text-[15px] font-bold text-[#2b8a3e]">🎉 Tutorial selesai!</div>
      <p className="mt-1">Angka di output sudah bisa dipakai mengisi tabel. Lanjutkan ke:</p>
      <div className="flex flex-wrap gap-2 mt-2">
        <button className="btn" onClick={() => { s.setView(soal as never); s.stopTutorial(); }}>Halaman soal</button>
        <button className="btn" onClick={() => { s.setView('essay'); s.stopTutorial(); }}>Essay Answer Generator</button>
        <button className="btn" onClick={() => { s.setView('tutorial'); s.stopTutorial(); }}>Tutorial lain</button>
      </div>
    </div>
  );
}
