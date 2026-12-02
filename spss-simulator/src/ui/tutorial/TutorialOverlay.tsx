import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useStore } from '../../store';
import { tutorialById } from '../../content/tutorials';
import { q } from '../../content/tutorialKit';

function md(text: string) {
  return text.split(/(\*\*[^*]+\*\*)/g).map((p, i) => (p.startsWith('**') ? <b key={i}>{p.slice(2, -2)}</b> : <span key={i}>{p}</span>));
}

export function TutorialOverlay() {
  const tut = useStore((s) => s.tutorial);
  const setStep = useStore((s) => s.setTutorialStep);
  const stop = useStore((s) => s.stopTutorial);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const [done, setDone] = useState(false);
  const [min, setMin] = useState(false);
  const entered = useRef<string>('');
  const cardRef = useRef<HTMLDivElement>(null);
  const [cardH, setCardH] = useState(300);
  useLayoutEffect(() => { const h = cardRef.current?.offsetHeight; if (h && Math.abs(h - cardH) > 4) setCardH(h); });
  const t = tut ? tutorialById(tut.id) : undefined;
  const step = t && tut ? t.steps[tut.step] : undefined;

  useEffect(() => { setDone(false); }, [tut?.id]);

  useEffect(() => {
    if (!t || !tut || !step) return;
    const key = `${t.id}:${tut.step}`;
    if (entered.current !== key) { entered.current = key; step.enter?.(useStore.getState()); }
    const timer = setInterval(() => {
      const s = useStore.getState();
      const target = typeof step.target === 'function' ? step.target(s) : step.target;
      const el = target ? q(target) : null;
      if (el) {
        const r = el.getBoundingClientRect();
        setRect(r.width > 0 && r.height > 0 ? r : null);
        if (r.top < 0 || r.bottom > window.innerHeight) el.scrollIntoView({ block: 'nearest' });
      } else setRect(null);
      if (step.check && step.check(s)) {
        if (tut.step < t.steps.length - 1) setStep(tut.step + 1);
        else finish();
      }
    }, 250);
    return () => clearInterval(timer);
  }); // eslint-disable-line react-hooks/exhaustive-deps

  const finish = () => {
    if (!t) return;
    useStore.getState().setProgress((p) => ({ ...p, tutorials: { ...p.tutorials, [t.id]: { done: true, at: Date.now() } } }));
    setDone(true);
  };

  if (!t || !tut) return null;
  if (done) {
    return (
      <div className="tut-card" style={{ right: 20, bottom: 40 }} role="dialog" aria-label="Tutorial selesai">
        <div className="p-4">
          <div className="text-[15px] font-bold text-[#163f6b]">🎉 Tutorial selesai!</div>
          <p className="mt-1">{t.title}</p>
          <p className="mt-2 text-[12px] text-gray-600">Progres tersimpan. Coba ulangi tanpa panduan di Practice Lab, atau pelajari teorinya di Learning Materials (Bab {t.chapter}).</p>
          <div className="flex gap-2 mt-3 flex-wrap">
            <button type="button" className="btn primary" onClick={() => { stop(); useStore.getState().go('practice'); }}>Practice Lab</button>
            <button type="button" className="btn" onClick={() => { stop(); useStore.getState().go('learn', { learnChapter: t.chapter }); }}>Materi Bab {t.chapter}</button>
            <button type="button" className="btn" onClick={() => stop()}>Tutup</button>
          </div>
        </div>
      </div>
    );
  }
  if (!step) return null;
  const pct = Math.round((tut.step / t.steps.length) * 100);
  // posisi kartu: di bawah/kanan target, tetap di layar
  const W = 360;
  let left = 20, top = 80;
  if (rect) {
    left = rect.right + 16 + W < window.innerWidth ? rect.right + 16 : Math.max(10, rect.left - W - 16);
    if (left < 10 || (rect.left - W - 16 < 10 && rect.right + 16 + W >= window.innerWidth)) { left = Math.min(window.innerWidth - W - 10, Math.max(10, rect.left)); top = rect.bottom + 14; }
    else top = Math.max(10, Math.min(window.innerHeight - 290, rect.top - 10));
    if (top + 260 > window.innerHeight) top = Math.max(10, rect.top - 270);
  } else { left = window.innerWidth - W - 24; top = 70; }
  // Target besar (mis. seluruh grid): taruh kartu di pojok kanan bawah agar sel tetap bisa diklik
  if (rect && (rect.width > window.innerWidth * 0.45 || rect.height > window.innerHeight * 0.45)) { left = window.innerWidth - W - 24; top = window.innerHeight - 330; }
  // Bila dialog terbuka, letakkan kartu di luar dialog agar tidak menutupi kotak isian
  const dlgs = document.querySelectorAll('.dlg');
  const dr = dlgs.length ? dlgs[dlgs.length - 1].getBoundingClientRect() : null;
  if (dr && dr.width > 0) {
    const cardTop = Math.max(10, Math.min(window.innerHeight - 300, rect ? rect.top - 20 : dr.top));
    if (dr.right + 12 + W < window.innerWidth) { left = dr.right + 12; top = cardTop; }
    else if (dr.left - W - 12 > 0) { left = dr.left - W - 12; top = cardTop; }
    else { left = window.innerWidth - W - 10; top = Math.min(window.innerHeight - 290, dr.bottom + 8); }
  }
  // jaga agar seluruh kartu (termasuk tombol Next) selalu terlihat di layar
  top = Math.max(8, Math.min(top, window.innerHeight - cardH - 8));
  left = Math.max(8, Math.min(left, window.innerWidth - Math.min(W, window.innerWidth - 24) - 8));
  const dialogOpen = !!useStore.getState().ui.dialog;
  return (
    <>
      {rect && <div className={`tut-ring ${dialogOpen || min ? 'nodim' : ''}`} style={{ left: rect.left - 4, top: rect.top - 4, width: rect.width + 8, height: rect.height + 8 }} />}
      {rect && <div className="tut-pointer" style={{ left: rect.left + Math.min(rect.width - 6, 24), top: rect.bottom - 6 }}>👆</div>}
      <div ref={cardRef} className="tut-card" style={min ? { right: 16, bottom: 34, width: 260 } : { left, top }} role="dialog" aria-label="Langkah tutorial">
        <div className="px-3 pt-2 pb-1 flex items-center gap-2 text-[11px] text-gray-500">
          <span className="font-semibold text-[#b45309]">Tutorial · Bab {t.chapter}</span>
          <span className="flex-1 truncate">{t.title}</span>
          <button type="button" title={min ? 'Perbesar' : 'Perkecil'} onClick={() => setMin(!min)}>{min ? '▢' : '—'}</button>
          <button type="button" title="Keluar tutorial" onClick={() => stop()}>✕</button>
        </div>
        <div className="h-1 bg-gray-100 mx-3 rounded"><div className="h-1 bg-[#f59e0b] rounded" style={{ width: `${pct}%` }} /></div>
        {!min && (
          <div className="p-3">
            <div className="text-[11px] text-gray-500">Langkah {tut.step + 1} dari {t.steps.length}</div>
            <div className="font-bold text-[14px] text-[#163f6b] mt-[2px]">{step.title}</div>
            <p className="mt-1 leading-relaxed">{md(step.text)}</p>
            {!rect && step.target && <p className="mt-1 text-[11.5px] text-[#9b2c2c]">Elemen yang harus diklik belum terlihat — ikuti langkah sebelumnya atau klik “Ulangi langkah”.</p>}
            {step.tip && <div className="box tips text-[12px] mt-2">💡 {md(step.tip)}</div>}
            {step.mistake && <div className="box salah text-[12px] mt-2">⚠️ {md(step.mistake)}</div>}
            <div className="flex items-center gap-2 mt-3">
              <button type="button" className="btn btn-sm" disabled={tut.step === 0} onClick={() => setStep(tut.step - 1)}>◀ Previous</button>
              <button type="button" className="btn btn-sm" onClick={() => { entered.current = ''; step.enter?.(useStore.getState()); }}>Ulangi langkah</button>
              <span className="flex-1" />
              {step.check ? <span className="text-[11px] text-gray-500">otomatis lanjut ✓</span> : null}
              <button type="button" className="btn btn-sm primary" onClick={() => (tut.step < t.steps.length - 1 ? setStep(tut.step + 1) : finish())}>{tut.step < t.steps.length - 1 ? 'Next ▶' : 'Selesai ✓'}</button>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
