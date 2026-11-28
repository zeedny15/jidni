import { useState } from 'react';
import { useStore } from '../../store';
import { CASE_LIBRARY, loadCase } from '../../data/datasets';
import { openCase } from '../actions';
import { startTutorial } from './TutorialCenter';
import { tutorialById } from '../../content/tutorials';

export default function CasesPage() {
  const [preview, setPreview] = useState<string | null>(null);
  const dirty = useStore((s) => s.dirty);
  const open = (id: string) => { if (dirty && !confirm('Dataset saat ini belum disimpan. Ganti dengan dataset ini?')) return; openCase(id); };
  return (
    <div className="page">
      <h1 className="text-[22px] font-bold text-[#163f6b]">🗂️ Case Library — Kasus Kedokteran</h1>
      <p className="text-[13px] text-gray-600 mt-1">Dataset diambil dari e-book METLIT JIDNI. <span className="chip sim-badge">Semua data = SIMULASI</span> — bukan hasil penelitian nyata dan tidak boleh dikutip sebagai temuan klinis.</p>
      <div className="grid md:grid-cols-2 gap-3 mt-4">
        {CASE_LIBRARY.map((c) => {
          const ds = preview === c.id ? loadCase(c.id) : null;
          return (
            <div key={c.id} className="card p-3">
              <div className="flex items-center gap-2"><span className="w-9 h-9 rounded bg-[#163f6b] text-white font-bold grid place-items-center text-[12px]">{c.code}</span>
                <div className="flex-1"><div className="font-semibold text-[13.5px]">{c.title}</div><div className="text-[11px] text-gray-500">Bab {c.chapter} · {c.fromPdf ? 'dari e-book' : 'dataset latihan tambahan'} · SIMULASI</div></div></div>
              <p className="text-[12.5px] mt-2">{c.description}</p>
              <div className="flex flex-wrap gap-1 mt-2">{c.analyses.map((a) => <span key={a} className="chip bg-[#eef4fb] text-[#163f6b]">{a}</span>)}</div>
              {c.note && <p className="text-[11.5px] text-[#8a5300] mt-1">⚠ {c.note}</p>}
              <div className="flex gap-2 mt-3 flex-wrap">
                <button type="button" className="btn primary" onClick={() => open(c.id)} data-tut={`caseopen:${c.id}`}>Buka di Data Editor</button>
                <button type="button" className="btn" onClick={() => setPreview(preview === c.id ? null : c.id)}>{preview === c.id ? 'Tutup pratinjau' : 'Pratinjau data'}</button>
                {c.tutorialIds?.filter((t) => tutorialById(t)).slice(0, 2).map((t) => <button key={t} type="button" className="btn" onClick={() => startTutorial(t)}>🎯 {tutorialById(t)!.title.split(':')[0].slice(0, 26)}</button>)}
              </div>
              {ds && (
                <div className="mt-2 max-h-56 overflow-auto border">
                  <table className="pivot w-full"><thead><tr><th>#</th>{ds.variables.map((v) => <th key={v.id}>{v.name}</th>)}</tr></thead>
                    <tbody>{ds.rows.map((r, i) => <tr key={i}><th>{i + 1}</th>{ds.variables.map((v) => <td key={v.id}>{r[v.id] === null ? '.' : String(r[v.id]).replace('.', ',')}</td>)}</tr>)}</tbody></table>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
