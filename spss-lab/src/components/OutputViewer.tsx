import { useEffect, useRef } from 'react';
import { useStore } from '../store';
import { OutputBlock, SpssTable } from '../analysis/output';
import { ChartView } from './Charts';

export function TableView({ t }: { t: SpssTable }) {
  return (
    <div className="inline-block" data-tutor={`out:${t.title}`}>
      <table className="spss-table">
        <caption>{t.title}</caption>
        <thead>{t.header.map((r, i) => <tr key={i}>{r.map((c, j) => <th key={j} colSpan={c.cs} rowSpan={c.rs} style={{ textAlign: c.a === 'l' ? 'left' : 'center' }}>{c.t}</th>)}</tr>)}</thead>
        <tbody>
          {t.body.map((r, i) => (
            <tr key={i}>{r.map((c, j) => c.h
              ? <th key={j} colSpan={c.cs} rowSpan={c.rs}>{c.t}</th>
              : <td key={j} colSpan={c.cs} rowSpan={c.rs} className={c.hl ? 'hl' : ''}>{c.t}</td>)}</tr>
          ))}
        </tbody>
      </table>
      {t.footnotes?.map((f, i) => <div key={i} className="footnote">{f}</div>)}
    </div>
  );
}

function Block({ b, stale }: { b: OutputBlock; stale: boolean }) {
  return (
    <section id={`blk-${b.id}`} className="mb-8">
      <div className="syntax mb-2 border-l-2 border-[#b8c6dc] pl-2">{b.syntax}</div>
      <h2 className="text-[17px] font-bold text-[#1d3f72] mb-1">{b.title}</h2>
      <div className="text-[11px] text-[#555] mb-1">[{b.datasetKey === 'stroke' ? 'DataSet1' : 'DataSet2'}] {b.datasetName} · dijalankan {b.time}</div>
      {stale && <div className="text-[11.5px] bg-[#fff1f0] border border-[#f3b4ae] text-[#8a1c12] px-2 py-1 mb-2 inline-block">⚠ Data sudah berubah sejak analisis ini dijalankan. Jalankan ulang untuk hasil terbaru.</div>}
      <div className="flex flex-col gap-4 items-start">
        {b.items.map((it, i) =>
          it.kind === 'table' ? <TableView key={i} t={it.table} /> :
          it.kind === 'chart' ? <ChartView key={i} c={it.chart} /> :
          <div key={i} className={`text-[12px] p-2 border ${it.kind === 'warning' ? 'bg-[#fff4e5] border-[#f0c18a]' : 'bg-[#f8f8f8] border-[#ddd]'}`}><b>{it.title}</b><div>{it.text}</div></div>)}
      </div>
    </section>
  );
}

export function OutputViewer() {
  const { outputs, selectedOutput, selectOutput, versions, clearOutputs, removeOutput, setView } = useStore();
  const pane = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!selectedOutput) return;
    const el = document.getElementById(`blk-${selectedOutput}`);
    el?.scrollIntoView({ block: 'start' });
  }, [selectedOutput, outputs.length]);
  return (
    <div className="flex h-full">
      <div className="w-[230px] shrink-0 border-r border-[#c9c9c9] bg-[#fafafa] overflow-auto scroll-thin outline-tree p-1 text-[12px]">
        <div className="font-semibold px-1 py-1 flex items-center gap-1">📄 Output</div>
        {outputs.length === 0 && <div className="text-[#777] p-2">Belum ada output. Jalankan analisis dari menu <b>Analyze</b>.</div>}
        {outputs.map((b) => (
          <div key={b.id} className="ml-2">
            <div className={`node flex items-center gap-1 ${selectedOutput === b.id ? 'on' : ''}`} onClick={() => selectOutput(b.id)}>
              <span>📂</span><span className="flex-1 truncate">{b.title}</span>
              <button className="text-[#999] hover:text-[#c00] px-1" title="Hapus output ini" onClick={(e) => { e.stopPropagation(); removeOutput(b.id); }}>✕</button>
            </div>
            <div className="ml-4">
              <div className="node text-[#555]" onClick={() => selectOutput(b.id)}>📝 Log</div>
              {b.items.map((it, i) => <div key={i} className="node truncate" onClick={() => selectOutput(b.id)}>{it.kind === 'table' ? '▦ ' + it.table.title : it.kind === 'chart' ? '📊 ' + it.chart.title.split(' — ')[0] : '📝 ' + it.title}</div>)}
            </div>
          </div>
        ))}
        {outputs.length > 0 && <button className="btn mt-3 ml-2" onClick={() => { if (confirm('Hapus semua output?')) clearOutputs(); }}>Clear All</button>}
      </div>
      <div ref={pane} className="flex-1 overflow-auto scroll-thin out-pane p-5">
        {outputs.length === 0 ? (
          <div className="text-[#555] max-w-lg">
            <h2 className="text-[17px] font-bold text-[#1d3f72]">Output Viewer</h2>
            <p className="mt-2">Semua hasil analisis muncul di sini, dihitung dari dataset yang sedang aktif. Mulai dengan <b>Analyze → Descriptive Statistics → Frequencies</b>, atau ikuti <button className="text-[#1f5aa6] underline" onClick={() => setView('tutorial')}>tutorial klik-demi-klik</button>.</p>
          </div>
        ) : outputs.map((b) => <Block key={b.id} b={b} stale={versions[b.datasetKey as 'stroke' | 'diabetes'] !== b.dataVersion} />)}
      </div>
    </div>
  );
}
