// Laman "Materi Tutorial SPSS": penjelasan lengkap tiap Simulasi 1–10 + contoh output yang dihitung langsung.
import { useMemo, useState } from 'react';
import { useStore } from '../../store';
import { CASE_LIBRARY, SIM_GROUPS, loadCase } from '../../data/datasets';
import { LessonExample, SIM_LESSONS } from '../../content/simLessons';
import { runAnalysis } from '../../analysis/run';
import { Dataset } from '../../data/types';
import { PivotView, InterpPanel } from '../output/OutputViewer';
import { Chart } from '../output/Charts';
import { startTutorial } from './TutorialCenter';
import { tutorialById } from '../../content/tutorials';

const LS = 'jidni.materi.done';
const readDone = (): string[] => { try { return JSON.parse(localStorage.getItem(LS) || '[]'); } catch { return []; } };
const writeDone = (v: string[]) => { try { localStorage.setItem(LS, JSON.stringify(v)); } catch { /* abaikan */ } };

function prepared(ex: LessonExample): Dataset {
  let ds = loadCase(ex.caseId);
  const id = (n: string) => { const v = ds.variables.find((x) => x.name.toLowerCase() === n.toLowerCase()); if (!v) throw new Error(`Variabel ${n} tidak ada`); return v.id; };
  if (ex.prepare) ds = ex.prepare(ds, id);
  return ds;
}
const specFor = (ex: LessonExample, ds: Dataset) => ex.spec((n) => ds.variables.find((x) => x.name.toLowerCase() === n.toLowerCase())!.id);

function LiveOutput({ ex }: { ex: LessonExample }) {
  const settings = useStore((s) => s.settings);
  const group = useMemo(() => { const ds = prepared(ex); return runAnalysis(specFor(ex, ds), ds, settings).group; }, [ex, settings]);
  return (
    <div className="border rounded bg-white mt-2">
      <div className="px-3 py-1 text-[11px] bg-[#f4f6f8] border-b text-gray-600">Output dihitung langsung oleh engine dari dataset SIMULASI {ex.caseId} — sama dengan bila kamu menjalankannya di simulator.</div>
      <div className="p-3 overflow-x-auto space-y-3">
        {group.items.filter((it) => it.kind !== 'text' || it.level === 'warning').map((it) => (
          <div key={it.id}>
            {it.kind === 'table' && <PivotView t={it} />}
            {it.kind === 'chart' && <div><div className="font-bold text-[13px] mb-1">{it.title}</div><Chart spec={it.chart} /></div>}
            {it.kind === 'text' && <div className="text-[12px] bg-[#fff4f2] border border-[#e8b4ab] px-2 py-1">{it.text}</div>}
          </div>
        ))}
      </div>
      {group.interp.length > 0 && <div className="border-t bg-[#fafbfc]"><div className="px-3 pt-2 font-semibold text-[12.5px] text-[#163f6b]">💡 Cara membaca output ini (Interpretation Assistant)</div><InterpPanel interp={group.interp} /></div>}
    </div>
  );
}

function Example({ ex, n }: { ex: LessonExample; n: number }) {
  const [show, setShow] = useState(false);
  const meta = CASE_LIBRARY.find((c) => c.id === ex.caseId);
  const tut = ex.tutorial ? tutorialById(ex.tutorial) : null;
  const openInSim = (run: boolean) => {
    const s = useStore.getState();
    if (s.dirty && !confirm('Dataset saat ini belum disimpan. Ganti dengan dataset contoh?')) return;
    const ds = prepared(ex);
    s.replaceDataset(ds);
    if (run) { s.run(specFor(ex, ds)); s.setUI({ view: 'simulator', win: 'output' }); }
    else s.setUI({ view: 'simulator', win: 'data', editorTab: 'data' });
    s.toast(run ? 'Analisis dijalankan — lihat Output Viewer.' : `Dataset ${ex.caseId} dibuka${ex.prepare ? ' (sudah disiapkan: Weight/Compute/Recode sesuai langkah)' : ''}. Ikuti langkah klik di Materi.`, 'success');
  };
  return (
    <div className="card p-4 mt-3" data-tut={`materi:ex:${ex.caseId}:${n}`}>
      <div className="flex items-start gap-3">
        <span className="w-9 h-9 shrink-0 rounded bg-[#1f5f9e] text-white font-bold grid place-items-center text-[12px]">{ex.caseId}</span>
        <div className="flex-1">
          <div className="font-semibold text-[14px] text-[#163f6b]">Contoh {n}. {ex.title}</div>
          <div className="text-[11.5px] text-gray-500">Dataset {ex.caseId}: {meta?.title}</div>
        </div>
      </div>
      <div className="grid lg:grid-cols-2 gap-4 mt-3 text-[12.5px] leading-relaxed">
        <div>
          <div className="font-semibold mb-1">🖱️ Langkah klik di SPSS</div>
          <ol className="list-decimal pl-5 space-y-1">{ex.klik.map((k, i) => <li key={i}>{k}</li>)}</ol>
        </div>
        <div>
          <div className="font-semibold mb-1">🔎 Cara membaca output</div>
          <table className="w-full text-[12px] border">
            <thead className="bg-[#eef4fb]"><tr><th className="text-left px-2 py-1">Tabel</th><th className="text-left px-2 py-1">Lihat</th><th className="text-left px-2 py-1">Artinya</th></tr></thead>
            <tbody>{ex.baca.map((b, i) => <tr key={i} className="border-t align-top"><td className="px-2 py-1 font-semibold">{b.tabel}</td><td className="px-2 py-1">{b.lihat}</td><td className="px-2 py-1">{b.arti}</td></tr>)}</tbody>
          </table>
        </div>
      </div>
      <div className="flex gap-2 flex-wrap mt-3">
        {tut && <button type="button" className="font-semibold px-3 py-[5px] rounded bg-[#f59e0b] text-[#1b1b1b] hover:bg-[#fbbf24] border border-[#d98a06]" onClick={() => startTutorial(tut.id)} data-tut={`materi:tut:${tut.id}`}>🎯 Mulai klik-demi-klik ({tut.steps.length} langkah)</button>}
        <button type="button" className="btn primary" onClick={() => setShow(!show)} data-tut={`materi:show:${ex.caseId}`}>{show ? 'Sembunyikan output' : '▶ Lihat output contoh'}</button>
        <button type="button" className="btn" onClick={() => openInSim(false)}>🖥️ Buka dataset & praktik sendiri</button>
        <button type="button" className="btn" onClick={() => openInSim(true)}>⚡ Jalankan di Output Viewer</button>
      </div>
      {show && <LiveOutput ex={ex} />}
    </div>
  );
}

function Quiz({ items }: { items: { q: string; options: string[]; answer: number; why: string }[] }) {
  const [ans, setAns] = useState<Record<number, number>>({});
  const score = Object.entries(ans).filter(([i, a]) => items[Number(i)].answer === a).length;
  return (
    <div className="space-y-3">
      {items.map((it, i) => (
        <div key={i} className="border rounded p-3 bg-white">
          <div className="font-semibold text-[13px]">{i + 1}. {it.q}</div>
          <div className="grid sm:grid-cols-2 gap-1 mt-2">
            {it.options.map((o, j) => {
              const chosen = ans[i] === j, done = ans[i] !== undefined;
              const cls = done && j === it.answer ? 'bg-[#e6f4ea] border-[#3f9142]' : chosen ? 'bg-[#fdecea] border-[#c0392b]' : 'bg-white hover:bg-[#f2f6fa]';
              return <button key={j} type="button" disabled={done} className={`text-left border rounded px-2 py-1 text-[12.5px] ${cls}`} onClick={() => setAns({ ...ans, [i]: j })}>{String.fromCharCode(65 + j)}. {o}</button>;
            })}
          </div>
          {ans[i] !== undefined && <div className={`mt-2 text-[12px] ${ans[i] === it.answer ? 'text-[#2e7d32]' : 'text-[#b03a2e]'}`}>{ans[i] === it.answer ? '✔ Benar.' : `✖ Belum tepat — jawaban: ${String.fromCharCode(65 + it.answer)}.`} {it.why}</div>}
        </div>
      ))}
      <div className="text-[12.5px]">Skor: <b>{score}/{items.length}</b> {Object.keys(ans).length > 0 && <button type="button" className="btn btn-sm ml-2" onClick={() => setAns({})}>Ulangi kuis</button>}</div>
    </div>
  );
}

export default function MateriPage() {
  const key = useStore((s) => s.ui.simKey) ?? SIM_GROUPS[0].key;
  const setUI = useStore((s) => s.setUI);
  const go = useStore((s) => s.go);
  const [done, setDone] = useState<string[]>(readDone);
  const g = SIM_GROUPS.find((x) => x.key === key) ?? SIM_GROUPS[0];
  const L = SIM_LESSONS.find((x) => x.key === g.key)!;
  const idx = SIM_GROUPS.indexOf(g);
  const select = (k: string) => { setUI({ simKey: k }); document.querySelector('main .overflow-auto')?.scrollTo({ top: 0 }); };
  const toggleDone = () => { const v = done.includes(g.key) ? done.filter((x) => x !== g.key) : [...done, g.key]; setDone(v); writeDone(v); };
  return (
    <div className="flex min-h-full">
      <aside className="w-[250px] shrink-0 border-r bg-[#f7f9fb] p-3 hidden md:block sticky top-0 self-start max-h-screen overflow-auto" aria-label="Daftar materi">
        <div className="font-bold text-[#163f6b] text-[14px] mb-1">📖 Materi Tutorial SPSS</div>
        <div className="text-[11px] text-gray-500 mb-2">{done.length}/{SIM_GROUPS.length} materi ditandai selesai</div>
        {SIM_GROUPS.map((x) => (
          <button key={x.key} type="button" onClick={() => select(x.key)} data-tut={`materi:nav:${x.no}`} className={`w-full text-left px-2 py-[6px] rounded text-[12.5px] mb-[2px] flex gap-2 ${x.key === g.key ? 'bg-[#163f6b] text-white' : 'hover:bg-[#e6eef7] text-[#1d2b3a]'}`}>
            <span className={`w-6 h-6 shrink-0 rounded-full grid place-items-center text-[11px] font-bold ${x.key === g.key ? 'bg-white text-[#163f6b]' : done.includes(x.key) ? 'bg-[#3f9142] text-white' : 'bg-[#dbe5f0] text-[#163f6b]'}`}>{done.includes(x.key) ? '✓' : x.no}</span>
            <span className="leading-tight">{x.title}</span>
          </button>
        ))}
      </aside>
      <div className="flex-1 min-w-0 page">
        <select className="inp md:hidden mb-3 w-full" value={g.key} onChange={(e) => select(e.target.value)}>{SIM_GROUPS.map((x) => <option key={x.key} value={x.key}>Simulasi {x.no} — {x.title}</option>)}</select>
        <div className="card overflow-hidden">
          <div className="bg-gradient-to-r from-[#163f6b] to-[#1f5f9e] text-white px-5 py-4">
            <div className="text-[12px] tracking-[2px] text-white/70">TUTORIAL SPSS · SIMULASI {g.no} DARI {SIM_GROUPS.length}</div>
            <h1 className="text-[22px] font-bold mt-1">{g.title}</h1>
            <p className="text-white/90 text-[13px] mt-1">{g.subtitle}</p>
          </div>
          <div className="p-4 text-[13px] leading-relaxed">
            <div className="box catatan"><b>💬 Penjelasan paling sederhana</b><br />{L.ringkas}</div>
            <div className="box mt-2 bg-[#f3f8fd] border-l-4 border-[#1f5f9e] px-3 py-2"><b>🍳 Analogi</b><br />{L.analogi}</div>
            <div className="mt-3"><b>🎯 Setelah materi ini kamu bisa:</b><ul className="list-disc pl-5">{L.tujuan.map((t) => <li key={t}>{t}</li>)}</ul></div>
          </div>
        </div>

        <h2 className="text-[16px] font-bold text-[#163f6b] mt-5">1. Konsep penting</h2>
        <div className="grid sm:grid-cols-2 gap-2 mt-2">
          {L.konsep.map((k) => <div key={k.istilah} className="card p-3 text-[12.5px]"><div className="font-semibold text-[#163f6b]">{k.istilah}</div><div className="mt-1 leading-relaxed">{k.arti}</div></div>)}
        </div>

        {L.pilihUji && (
          <>
            <h2 className="text-[16px] font-bold text-[#163f6b] mt-5">2. {g.key === 'diagnostik' ? 'Tabel 2×2 uji diagnostik' : 'Memilih analisis yang tepat'}</h2>
            <div className="overflow-x-auto mt-2"><table className="pivot"><thead><tr>{L.pilihUji.head.map((h, i) => <th key={i}>{h}</th>)}</tr></thead><tbody>{L.pilihUji.rows.map((r, i) => <tr key={i}>{r.map((c, j) => (j === 0 ? <th key={j}>{c}</th> : <td key={j} className="txt">{c}</td>))}</tr>)}</tbody></table></div>
          </>
        )}

        <h2 className="text-[16px] font-bold text-[#163f6b] mt-5">{L.pilihUji ? 3 : 2}. Praktik dengan dataset SIMULASI</h2>
        <p className="text-[12px] text-gray-600">Cara paling mudah: klik <b>🎯 Mulai klik-demi-klik</b> — simulator terbuka, tombol yang harus diklik disorot dengan penunjuk animasi, dan langkah berikutnya muncul otomatis setelah kamu melakukannya dengan benar. Setelah itu cocokkan output kamu dengan output contoh. Semua angka dihitung langsung dari data — tidak ada hasil yang ditulis manual.</p>
        {L.contoh.map((ex, i) => <Example key={`${g.key}-${i}`} ex={ex} n={i + 1} />)}

        <h2 className="text-[16px] font-bold text-[#163f6b] mt-5">{L.pilihUji ? 4 : 3}. Menulis hasil di laporan</h2>
        <div className="box lapor mt-2 text-[12.5px]">{L.laporan.map((x, i) => <div key={i} className="mb-1">{x}</div>)}<div className="text-[11.5px] text-gray-600 mt-1">Isi titik-titik dengan angka dari output kamu (Interpretation Assistant juga membuatkan kalimatnya). Tulis p sangat kecil sebagai p &lt; 0,001.</div></div>

        <h2 className="text-[16px] font-bold text-[#163f6b] mt-5">{L.pilihUji ? 5 : 4}. Kesalahan yang sering terjadi</h2>
        <div className="box salah mt-2 text-[12.5px]"><ul className="list-disc pl-5">{L.kesalahan.map((k) => <li key={k}>{k}</li>)}</ul></div>

        <h2 className="text-[16px] font-bold text-[#163f6b] mt-5">{L.pilihUji ? 6 : 5}. Kuis cepat</h2>
        <div className="mt-2"><Quiz key={g.key} items={L.kuis} /></div>

        <div className="flex gap-2 flex-wrap items-center mt-6 mb-4 border-t pt-4">
          <button type="button" className="btn" disabled={idx === 0} onClick={() => select(SIM_GROUPS[idx - 1].key)}>← Simulasi {idx}</button>
          <button type="button" className={`btn ${done.includes(g.key) ? '' : 'primary'}`} onClick={toggleDone} data-tut="materi:done">{done.includes(g.key) ? '✓ Sudah selesai (batalkan)' : 'Tandai materi ini selesai'}</button>
          <button type="button" className="btn" onClick={() => go('cases')}>🗂️ Daftar dataset Tutorial SPSS</button>
          <span className="flex-1" />
          <button type="button" className="btn primary" disabled={idx === SIM_GROUPS.length - 1} onClick={() => select(SIM_GROUPS[idx + 1].key)}>Simulasi {idx + 2} →</button>
        </div>
        <p className="text-[11px] text-gray-500 mb-6">Semua dataset adalah DATA SIMULASI untuk latihan dan tidak boleh dikutip sebagai temuan penelitian. Batas-batas (0,05; r 0,30; α 0,70; AUC 0,8) adalah pedoman praktis.</p>
      </div>
    </div>
  );
}
