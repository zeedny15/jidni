import { useMemo, useState } from 'react';
import { useStore } from '../../store';
import { CHAPTERS } from '../../content/chapters';
import { Block, Lab, Quiz } from '../../content/types';
import { loadCase } from '../../data/datasets';
import { runAnalysis } from '../../analysis/run';
import { PivotView, InterpPanel } from '../output/OutputViewer';
import { Chart } from '../output/Charts';
import { openCase } from '../actions';
import { startTutorial } from './TutorialCenter';
import { tutorialById } from '../../content/tutorials';

export function Md({ text }: { text: string }) {
  return <>{text.split(/(\*\*[^*]+\*\*)/g).map((p, i) => (p.startsWith('**') ? <b key={i}>{p.slice(2, -2)}</b> : <span key={i}>{p}</span>))}</>;
}

export function Blocks({ blocks }: { blocks: Block[] }) {
  return (
    <div className="prose-id">
      {blocks.map((b, i) => {
        if (b.t === 'p') return <p key={i}><Md text={b.text} /></p>;
        if (b.t === 'list') return b.ordered ? <ol key={i}>{b.items.map((x, k) => <li key={k}><Md text={x} /></li>)}</ol> : <ul key={i}>{b.items.map((x, k) => <li key={k}><Md text={x} /></li>)}</ul>;
        if (b.t === 'table') return <div key={i} className="overflow-x-auto"><table><thead><tr>{b.head.map((h, k) => <th key={k}>{h}</th>)}</tr></thead><tbody>{b.rows.map((r, k) => <tr key={k}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody></table></div>;
        const icon = { analogi: '🧠', catatan: '📌', salah: '⚠️', lapor: '✍️', tips: '💡' }[b.kind];
        return (
          <div key={i} className={`box ${b.kind}`}>
            {b.title && <b>{icon} {b.title}</b>}
            {b.text && <p className="!my-1"><Md text={b.text} /></p>}
            {b.items && <ul>{b.items.map((x, k) => <li key={k}><Md text={x} /></li>)}</ul>}
          </div>
        );
      })}
    </div>
  );
}

function LiveOutput({ lab }: { lab: Lab }) {
  const [show, setShow] = useState(false);
  const f = useStore((s) => s.settings);
  const group = useMemo(() => {
    if (!show) return null;
    let ds = loadCase(lab.datasetId);
    if (lab.needsWeight) ds = { ...ds, weightVar: ds.variables.find((v) => v.name === lab.needsWeight)!.id };
    return runAnalysis(lab.spec(ds), ds, f).group;
  }, [show, lab, f]);
  if (!show) return <button type="button" className="btn primary" onClick={() => setShow(true)}>▶ Jalankan analisis & tampilkan output (dihitung langsung)</button>;
  return (
    <div className="border rounded bg-white p-2 overflow-x-auto">
      <div className="text-[11px] text-gray-500 mb-1">Output dihitung oleh statistical engine dari dataset simulasi {lab.datasetId}{lab.needsWeight ? ` (Weight Cases by ${lab.needsWeight})` : ''}. Sintaks setara:</div>
      <pre className="out-log !pl-2">{group?.syntax}</pre>
      {group?.items.map((it) => (
        <div key={it.id} className="my-2">
          {it.kind === 'table' && <PivotView t={it} />}
          {it.kind === 'chart' && <div><div className="text-[12px] font-semibold">{it.title}</div><Chart spec={it.chart} /></div>}
          {it.kind === 'text' && <div className="text-[12px] bg-[#f4f6f8] border p-2 whitespace-pre-wrap"><b>{it.title}:</b> {it.text}</div>}
        </div>
      ))}
      {group && <details className="mt-2"><summary className="cursor-pointer text-[12.5px] font-semibold text-[#163f6b]">💡 Interpretation Assistant (otomatis dari output ini)</summary><InterpPanel interp={group.interp} /></details>}
    </div>
  );
}

function LabView({ lab }: { lab: Lab }) {
  const t = lab.tutorialId ? tutorialById(lab.tutorialId) : undefined;
  const H = ({ c, title }: { c: string; title: string }) => <div className="flex items-center gap-2 mt-4 mb-1"><span className="w-6 h-6 rounded bg-[#163f6b] text-white text-[12px] font-bold grid place-items-center">{c}</span><b className="text-[13.5px] text-[#163f6b]">{title}</b></div>;
  return (
    <div className="border-l-4 border-[#9cc0e6] pl-3 mt-2">
      <H c="A" title="Contoh kasus" />
      <p className="text-[13px]"><Md text={lab.kasus} /></p>
      {lab.hipotesis && <p className="text-[13px] mt-1"><b>Hipotesis:</b> {lab.hipotesis}</p>}
      <H c="B" title="Persiapan data (Variable View & dataset latihan)" />
      <Blocks blocks={[{ t: 'table', head: lab.prep.head, rows: lab.prep.rows }]} />
      <div className="flex gap-2 flex-wrap mt-1">
        <span className="chip sim-badge">DATA SIMULASI {lab.datasetId}</span>
        <button type="button" className="btn btn-sm" onClick={() => openCase(lab.datasetId)}>Buka dataset di Data Editor</button>
        {lab.needsWeight && <span className="text-[11.5px] text-[#8a5300]">⚠ Data rekapitulasi: aktifkan Weight Cases by {lab.needsWeight}</span>}
      </div>
      <H c="C" title="Tutorial klik SPSS" />
      <ol className="list-decimal pl-5 text-[13px] space-y-[2px]">{lab.steps.map((s, i) => <li key={i}>{s}</li>)}</ol>
      {t && <button type="button" className="btn primary mt-2" onClick={() => startTutorial(t.id)}>🎯 Mulai tutorial interaktif ({t.steps.length} langkah)</button>}
      <H c="E" title="Hasil output SPSS" />
      <LiveOutput lab={lab} />
      <H c="F" title="Cara interpretasi" />
      <ol className="list-decimal pl-5 text-[13px] space-y-[2px]">{lab.interp.map((s, i) => <li key={i}><Md text={s} /></li>)}</ol>
      <H c="G" title="Kalimat laporan" />
      <div className="box lapor text-[13px]">{lab.report}</div>
      <H c="H" title="Kesalahan umum" />
      <div className="box salah text-[13px]"><ul className="list-disc pl-5">{lab.mistakes.map((m, i) => <li key={i}>{m}</li>)}</ul></div>
    </div>
  );
}

export function QuizBox({ quiz, onScore }: { quiz: Quiz[]; onScore?: (score: number) => void }) {
  const [ans, setAns] = useState<Record<number, number>>({});
  const [checked, setChecked] = useState(false);
  const score = quiz.filter((q, i) => ans[i] === q.answer).length;
  return (
    <div className="space-y-3">
      {quiz.map((q, i) => (
        <div key={i} className="card p-3">
          <div className="text-[13px] font-semibold">{i + 1}. {q.q}</div>
          <div className="mt-1 grid gap-1">
            {q.options.map((o, k) => {
              const st = checked ? (k === q.answer ? 'bg-[#e6f4e6] border-[#3f9142]' : ans[i] === k ? 'bg-[#fdeeee] border-[#c0392b]' : '') : ans[i] === k ? 'bg-[#eef4fb] border-[#1f5f9e]' : '';
              return <label key={k} className={`flex gap-2 items-start border rounded px-2 py-1 text-[12.5px] cursor-pointer ${st}`}><input type="radio" name={`q${i}-${q.q.slice(0, 8)}`} checked={ans[i] === k} disabled={checked} onChange={() => setAns({ ...ans, [i]: k })} className="mt-[3px]" />{o}</label>;
            })}
          </div>
          {checked && <div className="text-[12px] mt-1 text-gray-700">{ans[i] === q.answer ? '✅' : '❌'} <b>Pembahasan:</b> {q.explain}</div>}
        </div>
      ))}
      <div className="flex items-center gap-3">
        {!checked ? <button type="button" className="btn primary" disabled={Object.keys(ans).length < quiz.length} onClick={() => { setChecked(true); onScore?.(score); }}>Periksa jawaban</button>
          : <><b className="text-[14px]">Skor: {score}/{quiz.length}</b><button type="button" className="btn" onClick={() => { setAns({}); setChecked(false); }}>Ulangi</button></>}
      </div>
    </div>
  );
}

export default function LearnPage() {
  const n = useStore((s) => s.ui.learnChapter);
  const setUI = useStore((s) => s.setUI);
  const progress = useStore((s) => s.progress.chapters);
  const setProgress = useStore((s) => s.setProgress);
  const ch = CHAPTERS.find((c) => c.n === n) ?? CHAPTERS[0];
  const mark = (patch: { done?: boolean; quiz?: number }) => setProgress((p) => ({ ...p, chapters: { ...p.chapters, [ch.n]: { ...(p.chapters[ch.n] ?? { done: false }), ...patch } } }));
  return (
    <div className="flex min-h-full">
      <aside className="w-[230px] shrink-0 bg-white border-r p-2 hidden md:block sticky top-0 self-start max-h-screen overflow-auto">
        <div className="text-[11px] font-semibold text-gray-500 px-2 py-1">15 BAB METLIT JIDNI</div>
        {CHAPTERS.map((c) => (
          <button key={c.n} type="button" className={`w-full text-left px-2 py-[6px] rounded text-[12.5px] flex gap-2 ${c.n === ch.n ? 'bg-[#eef4fb] text-[#163f6b] font-semibold' : 'hover:bg-gray-50'}`} onClick={() => { setUI({ learnChapter: c.n }); document.querySelector('main > div')?.scrollTo(0, 0); }}>
            <span className={`w-5 text-center ${progress[c.n]?.done ? 'text-[#3f9142]' : 'text-gray-400'}`}>{progress[c.n]?.done ? '✓' : c.n}</span>{c.title}
          </button>
        ))}
      </aside>
      <div className="page flex-1 min-w-0">
        <select className="inp md:hidden mb-3 w-full" value={ch.n} onChange={(e) => setUI({ learnChapter: Number(e.target.value) })}>{CHAPTERS.map((c) => <option key={c.n} value={c.n}>Bab {c.n}. {c.title}</option>)}</select>
        <div className="text-[12px] text-[#1f5f9e] font-semibold tracking-wider">BAB {ch.n}</div>
        <h1 className="text-[24px] font-bold text-[#163f6b]">{ch.title}</h1>
        <div className="text-[13px] text-gray-600">{ch.subtitle}</div>
        <div className="card p-3 mt-3 text-[13px]"><b>Tujuan pembelajaran</b> — setelah mempelajari bab ini, kamu mampu:<ul className="list-disc pl-5 mt-1">{ch.goals.map((g, i) => <li key={i}>{g}</li>)}</ul></div>
        <div className="box catatan text-[13px]"><b>Penjelasan paling sederhana.</b><br /><b>Intinya:</b> {ch.intro.intinya}<br /><b>Gunanya:</b> {ch.intro.gunanya}<br /><b>Arah pembahasan:</b> {ch.intro.arah}</div>
        {ch.sections.map((s) => (
          <section key={s.id} className="mt-6" id={`sec-${s.id}`}>
            <h2 className="text-[17px] font-bold text-[#163f6b] border-b pb-1">{s.id} {s.title}</h2>
            {(s.intinya || s.gunanya) && <p className="text-[12.5px] text-gray-600 mt-1">{s.intinya && <><b>Intinya:</b> {s.intinya} </>}{s.gunanya && <><b>Gunanya:</b> {s.gunanya}</>}</p>}
            <div className="text-[13.5px] mt-2"><Blocks blocks={s.body} /></div>
            {s.lab && <LabView lab={s.lab} />}
          </section>
        ))}
        <section className="mt-8">
          <h2 className="text-[17px] font-bold text-[#163f6b] border-b pb-1">Ringkasan, tabel hafalan, dan kuis</h2>
          <div className="box tips text-[13px]"><b>Ringkasan inti materi</b><ul className="list-disc pl-5">{ch.summary.map((x, i) => <li key={i}>{x}</li>)}</ul></div>
          <Blocks blocks={[{ t: 'table', head: ['Istilah', 'Ringkasan'], rows: ch.memo.map(([a, b]) => [a, b]) }]} />
          <h3 className="font-semibold mt-4 mb-2">Kuis pemahaman</h3>
          <QuizBox key={ch.n} quiz={ch.quiz} onScore={(sc) => mark({ quiz: sc })} />
          <div className="card p-3 mt-4 text-[13px]"><b>Checklist kemampuan</b><ul className="mt-1">{ch.checklist.map((x, i) => <li key={i}>☐ {x}</li>)}</ul>
            <button type="button" className={`btn mt-2 ${progress[ch.n]?.done ? '' : 'primary'}`} onClick={() => mark({ done: !progress[ch.n]?.done })}>{progress[ch.n]?.done ? '✓ Bab ditandai selesai (klik untuk batal)' : 'Tandai bab ini selesai'}</button>
          </div>
          <div className="flex justify-between mt-4">
            <button type="button" className="btn" disabled={ch.n === 1} onClick={() => setUI({ learnChapter: ch.n - 1 })}>◀ Bab {ch.n - 1}</button>
            <button type="button" className="btn" disabled={ch.n === CHAPTERS.length} onClick={() => setUI({ learnChapter: ch.n + 1 })}>Bab {ch.n + 1} ▶</button>
          </div>
        </section>
      </div>
    </div>
  );
}
