import { useState } from 'react';
import { useStore } from '../../store';
import { PRACTICES, Practice, PTask, Result } from '../../content/practice';
import { loadCase } from '../../data/datasets';
import { emptyDataset } from '../../data/types';
import { Md } from './Learn';

function parseNum(s: string) { const n = Number(s.trim().replace(/\s/g, '').replace(',', '.')); return s.trim() !== '' && Number.isFinite(n) ? n : null; }

function TaskRow({ t, res, setRes, input, setInput }: { t: PTask; res?: Result; setRes: (r: Result) => void; input: string; setInput: (s: string) => void }) {
  const check = () => {
    const s = useStore.getState();
    if (t.kind === 'check') return setRes(t.check!(s));
    if (t.kind === 'mcq') { const k = Number(input); const ok = k === t.answer; return setRes({ ok, feedback: ok ? `Benar. ${t.explain ?? ''}` : `Belum tepat. ${t.explain ?? ''}` }); }
    const val = parseNum(input);
    const exp = t.value!();
    if (val === null) return setRes({ ok: false, feedback: 'Isi jawaban berupa angka (koma atau titik desimal).' });
    const ok = Math.abs(val - exp) <= (t.tol ?? 0.001) + 1e-9;
    setRes({ ok, feedback: ok ? `Benar (${exp.toFixed(3).replace('.', ',')}). ${t.explain ?? ''}` : `Belum tepat. Baca kembali tabel output terkait. ${t.explain ?? ''}` });
  };
  return (
    <div className={`border rounded p-3 ${res ? (res.ok ? 'border-[#3f9142] bg-[#f3faf3]' : 'border-[#e0a39a] bg-[#fff7f5]') : ''}`}>
      <div className="flex gap-2 items-start">
        <span className="chip bg-[#eef4fb] text-[#163f6b]">{t.points} poin</span>
        <div className="flex-1 text-[13px] font-semibold">{t.label}</div>
        <button type="button" className="btn btn-sm primary" onClick={check} disabled={t.kind !== 'check' && input === ''}>Periksa</button>
      </div>
      {t.kind === 'mcq' && <div className="grid gap-1 mt-2">{t.options!.map((o, k) => <label key={k} className="flex gap-2 text-[12.5px]"><input type="radio" name={t.id} checked={input === String(k)} onChange={() => setInput(String(k))} />{o}</label>)}</div>}
      {t.kind === 'num' && <input className="inp mt-2 w-40" placeholder="jawaban angka" value={input} onChange={(e) => setInput(e.target.value)} />}
      {res && <div className="text-[12.5px] mt-2">{res.ok ? '✅' : '❌'} {res.feedback}</div>}
    </div>
  );
}

function PracticeView({ p, onBack }: { p: Practice; onBack: () => void }) {
  const [res, setRes] = useState<Record<string, Result>>({});
  const [inputs, setInputs] = useState<Record<string, string>>({});
  const setProgress = useStore((s) => s.setProgress);
  const max = p.tasks.reduce((a, t) => a + t.points, 0);
  const score = p.tasks.reduce((a, t) => a + (res[t.id]?.ok ? t.points : 0), 0);
  const start = () => {
    const s = useStore.getState();
    if (s.dirty && !confirm('Dataset saat ini akan diganti dengan dataset soal. Lanjutkan?')) return;
    s.replaceDataset(p.empty ? emptyDataset(`Praktikum_${p.id}`) : loadCase(p.datasetId!));
    useStore.setState({ drafts: {} });
    s.go('simulator', { win: 'data', editorTab: p.empty ? 'variable' : 'data' });
    s.toast('Kerjakan soal di simulator, lalu kembali ke Practice Lab (sidebar) dan klik Periksa.', 'info');
  };
  const save = () => { setProgress((pr) => ({ ...pr, practice: { ...pr.practice, [p.id]: { score, max, at: Date.now() } } })); useStore.getState().toast(`Nilai disimpan: ${score}/${max}.`, 'success'); };
  return (
    <div className="page">
      <button type="button" className="btn btn-sm" onClick={onBack}>◀ Daftar praktikum</button>
      <div className="flex items-center gap-2 mt-3"><span className="chip bg-[#eef4fb] text-[#163f6b]">{p.level}</span><span className="text-[12px] text-gray-500">Bab {p.chapter}</span>{p.datasetId && <span className="chip sim-badge">DATA SIMULASI {p.datasetId}</span>}</div>
      <h1 className="text-[21px] font-bold text-[#163f6b] mt-1">{p.title}</h1>
      <div className="card p-3 mt-2 text-[13px] leading-relaxed"><b>Soal kasus.</b> <Md text={p.story} /></div>
      <div className="flex gap-2 mt-3 flex-wrap">
        <button type="button" className="btn primary" onClick={start}>1. Muat {p.empty ? 'dataset kosong' : 'dataset soal'} & buka simulator</button>
        <span className="text-[12px] text-gray-600 self-center">2. Kerjakan di simulator → 3. Kembali ke sini & klik Periksa pada tiap tugas.</span>
      </div>
      <div className="space-y-2 mt-4">{p.tasks.map((t) => <TaskRow key={t.id} t={t} res={res[t.id]} setRes={(r) => setRes({ ...res, [t.id]: r })} input={inputs[t.id] ?? ''} setInput={(s) => setInputs({ ...inputs, [t.id]: s })} />)}</div>
      <div className="card p-3 mt-4 flex items-center gap-3">
        <div className="text-[16px] font-bold text-[#163f6b]">Nilai: {score}/{max} ({Math.round((100 * score) / max)}%)</div>
        <div className="flex-1 h-2 bg-gray-100 rounded"><div className="h-2 rounded bg-[#3f9142]" style={{ width: `${(100 * score) / max}%` }} /></div>
        <button type="button" className="btn primary" onClick={save}>Simpan nilai</button>
      </div>
    </div>
  );
}

export default function PracticePage() {
  const [sel, setSel] = useState<string | null>(null);
  const progress = useStore((s) => s.progress.practice);
  const p = PRACTICES.find((x) => x.id === sel);
  if (p) return <PracticeView p={p} onBack={() => setSel(null)} />;
  return (
    <div className="page">
      <h1 className="text-[22px] font-bold text-[#163f6b]">🧪 Practice Lab</h1>
      <p className="text-[13px] text-gray-600 mt-1">Kerjakan kasus: tentukan variabel, siapkan dataset, pilih uji, atur dialog, jalankan analisis, baca output, lalu jawab interpretasi. Sistem memeriksa state simulator dan menghitung kunci jawaban langsung dari engine.</p>
      {(['Beginner', 'Intermediate', 'Advanced'] as const).map((lv) => (
        <div key={lv} className="mt-4">
          <h2 className="font-semibold text-[#1f5f9e]">{lv}</h2>
          <div className="grid md:grid-cols-2 gap-3 mt-2">
            {PRACTICES.filter((x) => x.level === lv).map((x) => {
              const pr = progress[x.id];
              return (
                <button key={x.id} type="button" className="card p-3 text-left hover:border-[#1f5f9e]" onClick={() => setSel(x.id)}>
                  <div className="flex items-center gap-2"><span className="text-[11px] text-gray-500">Bab {x.chapter}</span>{pr && <span className="chip bg-[#e6f4e6] text-[#2d6b2f]">{pr.score}/{pr.max}</span>}</div>
                  <div className="font-semibold text-[13.5px]">{x.title}</div>
                  <div className="text-[12px] text-gray-600 mt-1">{x.tasks.length} tugas · {x.tasks.reduce((a, t) => a + t.points, 0)} poin</div>
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
