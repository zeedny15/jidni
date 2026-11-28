import { useEffect, useRef, useState } from 'react';
import { useStore } from '../../store';
import { OutputGroup, OutputItem, PivotTable, cellText, tableToHTML, tableToTSV, Interp } from '../../analysis/output';
import { Chart } from './Charts';
import { copyText, exportOutputHTML } from '../actions';
import { download } from '../../data/io';

export function PivotView({ t }: { t: PivotTable }) {
  const f = useStore((s) => s.settings);
  const render = (c: PivotTable['body'][number][number], tag: 'th' | 'td', k: number) => {
    const txt = cellText(c, f);
    const cls = [c.hl ? 'hl' : '', c.t !== undefined && tag === 'td' && !c.stub ? 'txt' : ''].join(' ');
    if (c.stub || tag === 'th') return <th key={k} colSpan={c.colSpan} rowSpan={c.rowSpan} className={cls}>{txt}{c.sup && <sup>{c.sup}</sup>}</th>;
    return <td key={k} colSpan={c.colSpan} rowSpan={c.rowSpan} className={cls}>{txt}{c.sup && <sup>{c.sup}</sup>}</td>;
  };
  return (
    <div className="inline-block max-w-full overflow-x-auto" data-tut={t.key ? `out:${t.key}` : undefined}>
      <table className="pivot">
        <caption>{t.title}</caption>
        <thead>{t.header.map((r, i) => <tr key={i}>{r.map((c, j) => render(c, 'th', j))}</tr>)}</thead>
        <tbody>{t.body.map((r, i) => <tr key={i}>{r.map((c, j) => render(c, 'td', j))}</tr>)}</tbody>
      </table>
      {t.footnotes.map((x, i) => <div key={i} className="pivot-foot">{x}</div>)}
    </div>
  );
}

function ItemView({ g, it, sel, onSel }: { g: OutputGroup; it: OutputItem; sel: boolean; onSel: () => void }) {
  const f = useStore((s) => s.settings);
  const remove = useStore((s) => s.removeOutput);
  const [menu, setMenu] = useState(false);
  return (
    <div className={`out-item ${sel ? 'on' : ''}`} onClick={onSel} id={`oi-${it.id}`}>
      {sel && (
        <div className="absolute right-2 top-1 flex gap-1 z-10 print:hidden">
          {it.kind === 'table' && <button type="button" className="btn btn-sm" onClick={(e) => { e.stopPropagation(); copyText(tableToTSV(it, f), tableToHTML(it, f)); }}>Copy</button>}
          {it.kind === 'table' && <button type="button" className="btn btn-sm" onClick={(e) => { e.stopPropagation(); setMenu(!menu); }}>Export ▾</button>}
          <button type="button" className="btn btn-sm" onClick={(e) => { e.stopPropagation(); remove(g.id, it.id); }}>Delete</button>
          {menu && it.kind === 'table' && (
            <div className="menu-pop" style={{ right: 0, top: 26 }} onClick={(e) => e.stopPropagation()}>
              <button type="button" className="menu-item" onClick={() => { download(`${it.title.replace(/[^\w-]+/g, '_')}.csv`, tableToTSV(it, f).replace(/\t/g, ';'), 'text/csv;charset=utf-8'); setMenu(false); }}>CSV (.csv)</button>
              <button type="button" className="menu-item" onClick={() => { download(`${it.title.replace(/[^\w-]+/g, '_')}.html`, `<meta charset="utf-8">${tableToHTML(it, f)}`, 'text/html'); setMenu(false); }}>HTML / Word (.html)</button>
            </div>
          )}
        </div>
      )}
      {it.kind === 'table' && <PivotView t={it} />}
      {it.kind === 'chart' && <div><div className="font-bold text-[13px] font-[Arial] mb-1 text-center" style={{ maxWidth: 540 }}>{it.title}</div><Chart spec={it.chart} /></div>}
      {it.kind === 'text' && (
        <div className={`inline-block text-[12px] px-3 py-2 border ${it.level === 'warning' ? 'bg-[#fff4f2] border-[#e8b4ab]' : it.level === 'notes' ? 'bg-[#f4f6f8] border-[#d6dce2]' : 'bg-[#f3f8fd] border-[#c7dbef]'}`} style={{ maxWidth: 760 }}>
          <div className="font-bold mb-1">{it.title}</div><div className="whitespace-pre-wrap">{it.text}</div>
        </div>
      )}
    </div>
  );
}

export function InterpPanel({ interp }: { interp: Interp[] }) {
  const [open, setOpen] = useState(0);
  if (!interp.length) return <div className="p-3 text-[12px] text-gray-500">Jalankan analisis untuk melihat penjelasan otomatis.</div>;
  return (
    <div className="p-2 space-y-2" data-tut="interp">
      {interp.map((x, i) => (
        <div key={i} className="card overflow-hidden">
          <button type="button" className="w-full text-left px-3 py-2 bg-[#eef4fb] font-semibold text-[12.5px] text-[#163f6b] flex" onClick={() => setOpen(open === i ? -1 : i)}><span className="flex-1">{x.title}</span><span>{open === i ? '▾' : '▸'}</span></button>
          {open === i && (
            <div className="p-3 text-[12.5px] leading-relaxed">
              <ol className="space-y-2">
                {x.steps.map((s, k) => (
                  <li key={k} className="border-l-2 border-[#9cc0e6] pl-2">
                    <div><b>{k + 1}. {s.label}:</b> <span className="font-mono bg-[#fff3c4] px-1">{s.value}</span></div>
                    <div className="text-[11.5px] text-gray-600">📍 {s.where}</div>
                    <div>{s.meaning}</div>
                  </li>
                ))}
              </ol>
              {x.decision && <div className="mt-2"><b>Keputusan H0:</b> {x.decision}</div>}
              <div className="mt-1"><b>Kesimpulan:</b> {x.conclusion}</div>
              {x.report && <div className="box lapor mt-2"><b>Contoh kalimat laporan ilmiah</b><br />{x.report}<div className="mt-1"><button type="button" className="btn btn-sm" onClick={() => copyText(x.report!.replace(/[“”]/g, ''))}>Salin kalimat</button></div></div>}
              {x.cautions.length > 0 && <div className="box salah mt-2"><b>Perhatikan</b><ul className="list-disc pl-5">{x.cautions.map((c, k) => <li key={k}>{c}</li>)}</ul></div>}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

export function OutputViewer() {
  const output = useStore((s) => s.output);
  const sel = useStore((s) => s.ui.selectedOutput);
  const showInterp = useStore((s) => s.settings.showInterp);
  const { setUI, setSettings, clearOutput, removeOutput } = useStore.getState();
  const [selItem, setSelItem] = useState<string | null>(null);
  const doc = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!sel) return;
    const el = document.getElementById(`og-${sel}`);
    if (el && doc.current) doc.current.scrollTop = el.offsetTop - 8;
  }, [sel, output.length]);
  const g = output.find((x) => x.id === sel) ?? output[output.length - 1];
  const go = (gid: string, iid?: string) => { setUI({ selectedOutput: gid }); setSelItem(iid ?? null); setTimeout(() => { const el = document.getElementById(iid ? `oi-${iid}` : `og-${gid}`); if (el && doc.current) doc.current.scrollTop = el.offsetTop - 8; }, 0); };
  return (
    <div className="flex flex-col flex-1 min-h-0">
      <div className="flex items-center gap-2 px-2 h-8 bg-[#f4f6f8] border-b border-[#d7dde4] text-[12px] print:hidden">
        <b className="text-[#163f6b]">Output Viewer</b>
        <span className="text-gray-500">{output.length} prosedur</span>
        <span className="flex-1" />
        <button type="button" className="btn btn-sm" onClick={() => exportOutputHTML()} disabled={!output.length}>Export semua (HTML)</button>
        <button type="button" className="btn btn-sm" onClick={() => window.print()} disabled={!output.length}>Print</button>
        <button type="button" className="btn btn-sm" onClick={() => confirm('Hapus seluruh output?') && clearOutput()} disabled={!output.length}>Clear</button>
        <button type="button" className={`btn btn-sm ${showInterp ? 'primary' : ''}`} onClick={() => setSettings({ showInterp: !showInterp })} data-tut="btn:interp">💡 Interpretation Assistant</button>
      </div>
      <div className="flex flex-1 min-h-0">
        <div className="out-tree w-[210px] shrink-0 print:hidden hidden lg:block" aria-label="Outline output">
          <div className="node font-semibold">📄 Output</div>
          {output.map((og) => (
            <div key={og.id}>
              <div className={`node pl-4 ${sel === og.id && !selItem ? 'on' : ''}`} onClick={() => go(og.id)}>📁 {og.procedure}{og.title !== og.procedure ? ` — ${og.title}` : ''}</div>
              <div className="node pl-8 text-gray-600" onClick={() => go(og.id)}>📝 Log</div>
              {og.items.map((it) => <div key={it.id} className={`node pl-8 ${selItem === it.id ? 'on' : ''}`} onClick={() => go(og.id, it.id)}>{it.kind === 'table' ? '▦' : it.kind === 'chart' ? '📊' : '🗒'} {it.title.length > 28 ? it.title.slice(0, 27) + '…' : it.title}</div>)}
            </div>
          ))}
        </div>
        <div ref={doc} className="out-doc flex-1 min-w-0" data-tut="output:doc">
          {!output.length && <div className="p-8 text-gray-500 text-[13px]">Belum ada output. Jalankan analisis lewat menu <b>Analyze</b> — hasilnya muncul di sini seperti IBM SPSS Statistics Viewer.</div>}
          {output.map((og) => (
            <div key={og.id} id={`og-${og.id}`} className="pb-4 border-b border-dashed border-[#e1e5ea]">
              <div className="flex items-center"><div className="out-title flex-1">{og.title}</div><button type="button" className="btn btn-sm mr-3 print:hidden" title="Hapus prosedur ini" onClick={() => removeOutput(og.id)}>✕</button></div>
              {og.syntax && <div className="out-log">{og.syntax}</div>}
              <div className="text-[11px] text-gray-500 pl-[22px] pb-1">[DataSet] {og.datasetName} — {new Date(og.time).toLocaleTimeString()}</div>
              {og.items.map((it) => <ItemView key={it.id} g={og} it={it} sel={selItem === it.id} onSel={() => { setSelItem(it.id); setUI({ selectedOutput: og.id }); }} />)}
            </div>
          ))}
        </div>
        {showInterp && g && (
          <div className="w-[340px] shrink-0 border-l border-[#c7ced6] bg-[#fafbfc] overflow-auto print:hidden hidden xl:block" aria-label="Interpretation Assistant">
            <div className="px-3 py-2 border-b bg-white font-semibold text-[#163f6b] text-[13px]">💡 Interpretation Assistant <div className="text-[11px] font-normal text-gray-500">{g.title} — disusun dari output aktual</div></div>
            <InterpPanel interp={g.interp} />
          </div>
        )}
      </div>
      {showInterp && g && (
        <div className="xl:hidden border-t max-h-[38%] overflow-auto bg-[#fafbfc] print:hidden"><InterpPanel interp={g.interp} /></div>
      )}
    </div>
  );
}

export function SyntaxEditor() {
  const syntax = useStore((s) => s.syntax);
  const run = useStore((s) => s.run);
  const [extra, setExtra] = useState('');
  return (
    <div className="flex flex-col flex-1 min-h-0 bg-white">
      <div className="flex items-center gap-2 px-2 h-8 bg-[#f4f6f8] border-b text-[12px]">
        <b className="text-[#163f6b]">Syntax Editor</b>
        <span className="text-gray-500">Tombol Paste pada dialog menulis sintaks di sini. Klik ▶ Run untuk menjalankan.</span>
        <span className="flex-1" />
        <button type="button" className="btn btn-sm" disabled={!syntax.length} onClick={() => syntax.forEach((s) => run(s.spec))}>▶ Run All</button>
        <button type="button" className="btn btn-sm" disabled={!syntax.length} onClick={() => useStore.setState({ syntax: [] })}>Clear</button>
      </div>
      <div className="flex-1 overflow-auto p-3 font-mono text-[12.5px]">
        {!syntax.length && <div className="text-gray-500 font-sans">Belum ada sintaks. Buka dialog analisis lalu klik <b>Paste</b>.</div>}
        {syntax.map((s, i) => (
          <div key={s.id} className="flex gap-2 group mb-2">
            <div className="text-gray-400 w-6 text-right select-none">{i + 1}</div>
            <pre className="flex-1 text-[#1d3b6b] whitespace-pre-wrap">{s.text}</pre>
            <div className="opacity-60 group-hover:opacity-100 flex flex-col gap-1"><button type="button" className="btn btn-sm" onClick={() => run(s.spec)}>▶ Run</button><button type="button" className="btn btn-sm" onClick={() => useStore.setState({ syntax: syntax.filter((x) => x.id !== s.id) })}>✕</button></div>
          </div>
        ))}
        <textarea className="w-full border mt-3 p-2 h-24 text-[12px]" placeholder="Catatan sintaks / komentar (tidak dieksekusi)…" value={extra} onChange={(e) => setExtra(e.target.value)} />
      </div>
    </div>
  );
}
