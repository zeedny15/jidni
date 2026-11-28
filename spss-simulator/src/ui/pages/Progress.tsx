import { useStore } from '../../store';
import { TUTORIALS } from '../../content/tutorials';
import { CHAPTERS } from '../../content/chapters';
import { PRACTICES } from '../../content/practice';

export default function ProgressPage() {
  const p = useStore((s) => s.progress);
  const go = useStore((s) => s.go);
  const tDone = TUTORIALS.filter((t) => p.tutorials[t.id]?.done).length;
  const cDone = CHAPTERS.filter((c) => p.chapters[c.n]?.done).length;
  const pr = PRACTICES.filter((x) => p.practice[x.id]);
  const avg = pr.length ? Math.round(pr.reduce((a, x) => a + (100 * p.practice[x.id].score) / p.practice[x.id].max, 0) / pr.length) : 0;
  const bar = (v: number, max: number) => <div className="h-2 bg-gray-100 rounded mt-1"><div className="h-2 rounded bg-[#1f5f9e]" style={{ width: `${max ? (100 * v) / max : 0}%` }} /></div>;
  return (
    <div className="page">
      <h1 className="text-[22px] font-bold text-[#163f6b]">🏅 Progress & Scores</h1>
      <p className="text-[12.5px] text-gray-600">Progres tersimpan otomatis di browser ini (localStorage).</p>
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 mt-3">
        <div className="card p-3"><div className="text-[12px] text-gray-500">Bab dipelajari</div><b className="text-[22px]">{cDone}/{CHAPTERS.length}</b>{bar(cDone, CHAPTERS.length)}</div>
        <div className="card p-3"><div className="text-[12px] text-gray-500">Tutorial selesai</div><b className="text-[22px]">{tDone}/{TUTORIALS.length}</b>{bar(tDone, TUTORIALS.length)}</div>
        <div className="card p-3"><div className="text-[12px] text-gray-500">Praktikum dinilai</div><b className="text-[22px]">{pr.length}/{PRACTICES.length}</b>{bar(pr.length, PRACTICES.length)}</div>
        <div className="card p-3"><div className="text-[12px] text-gray-500">Rata-rata nilai praktikum</div><b className="text-[22px]">{avg}%</b>{bar(avg, 100)}</div>
      </div>
      <div className="grid md:grid-cols-2 gap-3 mt-4">
        <div className="card p-3"><b>Bab & kuis</b>
          <table className="pivot w-full mt-2"><thead><tr><th>Bab</th><th>Status</th><th>Kuis</th></tr></thead><tbody>{CHAPTERS.map((c) => <tr key={c.n}><th>{c.n}. {c.title}</th><td>{p.chapters[c.n]?.done ? '✓ selesai' : '—'}</td><td>{p.chapters[c.n]?.quiz !== undefined ? `${p.chapters[c.n].quiz}/${c.quiz.length}` : '—'}</td></tr>)}</tbody></table>
          <button type="button" className="btn mt-2" onClick={() => go('learn')}>Buka Learning Materials</button>
        </div>
        <div>
          <div className="card p-3"><b>Praktikum</b>
            <table className="pivot w-full mt-2"><thead><tr><th>Praktikum</th><th>Nilai</th></tr></thead><tbody>{PRACTICES.map((x) => <tr key={x.id}><th>{x.title}</th><td>{p.practice[x.id] ? `${p.practice[x.id].score}/${p.practice[x.id].max}` : '—'}</td></tr>)}</tbody></table>
          </div>
          <div className="card p-3 mt-3"><b>Riwayat CBT</b>
            {p.cbt.length ? <table className="pivot w-full mt-2"><thead><tr><th>Waktu</th><th>Skor</th></tr></thead><tbody>{p.cbt.slice(-10).reverse().map((c, i) => <tr key={i}><th>{new Date(c.at).toLocaleString()}</th><td>{c.score}/{c.total} ({Math.round((100 * c.score) / c.total)}%)</td></tr>)}</tbody></table> : <div className="text-[12px] text-gray-500 mt-1">Belum ada ujian.</div>}
          </div>
          <div className="card p-3 mt-3"><b>Tutorial</b><ul className="text-[12.5px] mt-1">{TUTORIALS.map((t) => <li key={t.id}>{p.tutorials[t.id]?.done ? '✅' : '⬜'} {t.title}</li>)}</ul></div>
        </div>
      </div>
    </div>
  );
}
