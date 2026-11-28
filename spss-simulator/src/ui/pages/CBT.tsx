import { useEffect, useMemo, useState } from 'react';
import { useStore } from '../../store';
import { cbtBank, ospeStations, CBTItem } from '../../content/cbt';
import { PivotView } from '../output/OutputViewer';

function shuffle<T>(a: T[]): T[] { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; }

function Exam({ items, minutes, onDone }: { items: CBTItem[]; minutes: number; onDone: (score: number) => void }) {
  const [idx, setIdx] = useState(0);
  const [ans, setAns] = useState<Record<number, number>>({});
  const [flag, setFlag] = useState<Record<number, boolean>>({});
  const [left, setLeft] = useState(minutes * 60);
  const [finished, setFinished] = useState(false);
  useEffect(() => { if (finished) return; const t = setInterval(() => setLeft((x) => { if (x <= 1) { clearInterval(t); setFinished(true); return 0; } return x - 1; }), 1000); return () => clearInterval(t); }, [finished]);
  const score = items.filter((q, i) => ans[i] === q.answer).length;
  useEffect(() => { if (finished) onDone(score); }, [finished]); // eslint-disable-line react-hooks/exhaustive-deps
  const q = items[idx];
  if (finished) {
    const byCat = new Map<string, [number, number]>();
    items.forEach((it, i) => { const c = byCat.get(it.category) ?? [0, 0]; c[1]++; if (ans[i] === it.answer) c[0]++; byCat.set(it.category, c); });
    return (
      <div>
        <div className="card p-4"><div className="text-[20px] font-bold text-[#163f6b]">Skor: {score}/{items.length} ({Math.round((100 * score) / items.length)}%)</div>
          <div className="text-[12px] text-gray-600">Batas lulus CBT setelah remedial: 65 (info mata kuliah).</div>
          <div className="grid sm:grid-cols-2 gap-1 mt-2 text-[12px]">{[...byCat].map(([c, [a, b]]) => <div key={c}>{c}: <b>{a}/{b}</b></div>)}</div></div>
        <h3 className="font-semibold mt-4 mb-2">Pembahasan</h3>
        <div className="space-y-2">{items.map((it, i) => (
          <div key={i} className={`card p-3 text-[12.5px] ${ans[i] === it.answer ? 'border-[#3f9142]' : 'border-[#e0a39a]'}`}>
            <b>{i + 1}. {it.q}</b> <span className="text-[11px] text-gray-500">({it.source})</span>
            <div className="mt-1">Jawabanmu: {ans[i] !== undefined ? it.options[ans[i]] : '—'} {ans[i] === it.answer ? '✅' : '❌'}</div>
            <div>Kunci: <b>{it.options[it.answer]}</b></div>
            <div className="text-gray-700 mt-1">Pembahasan: {it.explain}</div>
          </div>
        ))}</div>
      </div>
    );
  }
  return (
    <div className="grid md:grid-cols-[1fr_220px] gap-3">
      <div className="card p-4">
        <div className="flex text-[12px] text-gray-500"><span>Soal {idx + 1} dari {items.length} · {q.category}</span><span className="flex-1" /><span className={left < 60 ? 'text-[#c0392b] font-bold' : ''}>⏱ {Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</span></div>
        <div className="text-[14px] font-semibold mt-2">{q.q}</div>
        <div className="grid gap-2 mt-3">{q.options.map((o, k) => <label key={k} className={`border rounded px-3 py-2 text-[13px] cursor-pointer flex gap-2 ${ans[idx] === k ? 'bg-[#eef4fb] border-[#1f5f9e]' : ''}`}><input type="radio" checked={ans[idx] === k} onChange={() => setAns({ ...ans, [idx]: k })} />{String.fromCharCode(65 + k)}. {o}</label>)}</div>
        <div className="flex gap-2 mt-4">
          <button type="button" className="btn" disabled={idx === 0} onClick={() => setIdx(idx - 1)}>◀ Sebelumnya</button>
          <button type="button" className="btn" onClick={() => setFlag({ ...flag, [idx]: !flag[idx] })}>{flag[idx] ? '🚩 Ragu (batal)' : '🚩 Tandai ragu'}</button>
          <span className="flex-1" />
          {idx < items.length - 1 ? <button type="button" className="btn primary" onClick={() => setIdx(idx + 1)}>Berikutnya ▶</button> : <button type="button" className="btn primary" onClick={() => confirm(`Kumpulkan jawaban? (${Object.keys(ans).length}/${items.length} terjawab)`) && setFinished(true)}>Kumpulkan</button>}
        </div>
      </div>
      <div className="card p-3"><div className="text-[12px] font-semibold mb-2">Navigasi soal</div>
        <div className="grid grid-cols-5 gap-1">{items.map((_, i) => <button key={i} type="button" className={`h-8 text-[12px] rounded border ${i === idx ? 'border-[#1f5f9e] border-2' : ''} ${flag[i] ? 'bg-[#fff1d6]' : ans[i] !== undefined ? 'bg-[#dbe8f5]' : 'bg-white'}`} onClick={() => setIdx(i)}>{i + 1}</button>)}</div>
        <button type="button" className="btn primary w-full mt-3" onClick={() => confirm('Kumpulkan sekarang?') && setFinished(true)}>Kumpulkan</button>
      </div>
    </div>
  );
}

function OSPE() {
  const stations = useMemo(() => ospeStations(), []);
  const [i, setI] = useState(0);
  const [ans, setAns] = useState<Record<string, number>>({});
  const [show, setShow] = useState(false);
  const st = stations[i];
  return (
    <div>
      <div className="flex gap-1 flex-wrap">{stations.map((s, k) => <button key={s.id} type="button" className={`btn btn-sm ${k === i ? 'primary' : ''}`} onClick={() => { setI(k); setShow(false); }}>Stasiun {k + 1}</button>)}</div>
      <div className="card p-4 mt-3">
        <div className="font-semibold text-[#163f6b]">{st.title}</div>
        <div className="text-[12.5px] text-gray-600">{st.instruction} <span className="chip sim-badge">SIMULASI</span></div>
        <div className="my-3 overflow-x-auto"><PivotView t={st.table} /></div>
        <div className="space-y-3">{st.questions.map((q, k) => {
          const key = `${st.id}-${k}`;
          return (
            <div key={key}><div className="text-[13px] font-semibold">{k + 1}. {q.q}</div>
              <div className="grid gap-1 mt-1">{q.options.map((o, j) => <label key={j} className={`text-[12.5px] flex gap-2 border rounded px-2 py-1 ${show ? (j === q.answer ? 'bg-[#e6f4e6] border-[#3f9142]' : ans[key] === j ? 'bg-[#fdeeee]' : '') : ''}`}><input type="radio" checked={ans[key] === j} disabled={show} onChange={() => setAns({ ...ans, [key]: j })} />{o}</label>)}</div>
              {show && <div className="text-[12px] mt-1">{ans[key] === q.answer ? '✅' : '❌'} {q.explain}</div>}
            </div>
          );
        })}</div>
        <button type="button" className="btn primary mt-3" onClick={() => setShow(!show)}>{show ? 'Sembunyikan pembahasan' : 'Periksa & lihat pembahasan'}</button>
      </div>
    </div>
  );
}

export default function CBTPage() {
  const bank = useMemo(() => cbtBank(), []);
  const [mode, setMode] = useState<'menu' | 'exam' | 'ospe'>('menu');
  const [items, setItems] = useState<CBTItem[]>([]);
  const [minutes, setMinutes] = useState(20);
  const [n, setN] = useState(20);
  const [cats, setCats] = useState<string[]>([]);
  const setProgress = useStore((s) => s.setProgress);
  const categories = [...new Set(bank.map((b) => b.category))];
  const start = () => { const pool = cats.length ? bank.filter((b) => cats.includes(b.category)) : bank; setItems(shuffle(pool).slice(0, Math.min(n, pool.length))); setMode('exam'); };
  return (
    <div className="page">
      <h1 className="text-[22px] font-bold text-[#163f6b]">📝 CBT & OSPE Simulator</h1>
      {mode === 'menu' && (
        <div className="grid md:grid-cols-2 gap-3 mt-3">
          <div className="card p-4">
            <div className="font-semibold text-[15px]">CBT pilihan ganda</div>
            <p className="text-[12.5px] text-gray-600 mt-1">{bank.length} soal: jenis variabel, pemilihan uji, interpretasi output, p-value, Chi-Square, OR/RR, regresi, validitas & reliabilitas, serta soal CBT Metpen 2025 (redaksi disusun ulang sesuai e-book).</p>
            <div className="grid grid-cols-2 gap-2 mt-2 text-[12.5px]"><label>Jumlah soal <input className="inp w-16" type="number" value={n} min={5} max={bank.length} onChange={(e) => setN(Number(e.target.value))} /></label><label>Waktu (menit) <input className="inp w-16" type="number" value={minutes} min={1} onChange={(e) => setMinutes(Number(e.target.value))} /></label></div>
            <div className="mt-2 text-[12px]"><b>Topik</b> (kosongkan = semua):<div className="flex flex-wrap gap-1 mt-1">{categories.map((c) => <button key={c} type="button" className={`chip border ${cats.includes(c) ? 'bg-[#163f6b] text-white' : 'bg-white text-[#163f6b]'}`} onClick={() => setCats(cats.includes(c) ? cats.filter((x) => x !== c) : [...cats, c])}>{c}</button>)}</div></div>
            <button type="button" className="btn primary mt-3" onClick={start}>Mulai ujian</button>
          </div>
          <div className="card p-4">
            <div className="font-semibold text-[15px]">OSPE — membaca output SPSS</div>
            <p className="text-[12.5px] text-gray-600 mt-1">6 stasiun: tabel output dihitung langsung oleh engine dari dataset simulasi e-book (t-test, Chi-Square/Fisher, regresi, logistik, reliabilitas, normalitas).</p>
            <button type="button" className="btn primary mt-3" onClick={() => setMode('ospe')}>Mulai OSPE</button>
          </div>
        </div>
      )}
      {mode !== 'menu' && <button type="button" className="btn btn-sm my-3" onClick={() => setMode('menu')}>◀ Menu CBT</button>}
      {mode === 'exam' && <Exam items={items} minutes={minutes} onDone={(score) => setProgress((p) => ({ ...p, cbt: [...p.cbt, { at: Date.now(), score, total: items.length, mode: 'CBT' }] }))} />}
      {mode === 'ospe' && <OSPE />}
    </div>
  );
}
