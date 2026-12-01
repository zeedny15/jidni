import { useEffect, useRef, useState } from 'react';
import { useStore } from '../../store';
import { RunLog } from '../../analysis/syntaxRun';
import { OutputGroup, OutputItem, PivotTable, cellText, tableToHTML, tableToTSV, Interp, transposeTable } from '../../analysis/output';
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
  const patch = useStore((s) => s.patchOutput);
  const insertText = useStore((s) => s.insertOutputText);
  const [menu, setMenu] = useState(false);
  if (it.hidden) return null;
  return (
    <div className={`out-item ${sel ? 'on' : ''}`} onClick={onSel} id={`oi-${it.id}`}>
      {sel && (
        <div className="absolute right-2 top-1 flex gap-1 z-10 print:hidden">
          {it.kind === 'table' && <button type="button" className="btn btn-sm" onClick={(e) => { e.stopPropagation(); copyText(tableToTSV(it, f), tableToHTML(it, f)); }}>Copy</button>}
          {it.kind === 'table' && <button type="button" className="btn btn-sm" onClick={(e) => { e.stopPropagation(); setMenu(!menu); }}>Export ▾</button>}
          {it.kind === 'table' && <button type="button" className="btn btn-sm" title="Pivot → Transpose Rows and Columns" data-tut="out:pivot" onClick={(e) => { e.stopPropagation(); patch(g.id, it.id, transposeTable(it) as unknown as Record<string, unknown>); }}>⇄ Pivot</button>}
          <button type="button" className="btn btn-sm" title="Edit judul" onClick={(e) => { e.stopPropagation(); const t = prompt('Judul item output:', it.title); if (t !== null && t.trim()) patch(g.id, it.id, { title: t.trim() }); }}>✎</button>
          <button type="button" className="btn btn-sm" title="Sisipkan teks/catatan di bawah item ini" onClick={(e) => { e.stopPropagation(); const t = prompt('Isi teks (Insert → New Text):', ''); if (t) insertText(g.id, it.id, 'Text', t); }}>+ Text</button>
          <button type="button" className="btn btn-sm" title="Hide (seperti ikon mata di outline)" onClick={(e) => { e.stopPropagation(); patch(g.id, it.id, { hidden: true }); }}>Hide</button>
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
  const { setUI, setSettings, clearOutput, removeOutput, patchOutput, insertOutputText } = useStore.getState();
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
              <div className={`node pl-1 flex items-center ${sel === og.id && !selItem ? 'on' : ''}`} onClick={() => go(og.id)} onDoubleClick={() => patchOutput(og.id, null, { collapsed: !og.collapsed })}>
                <button type="button" className="w-4 text-[10px] text-gray-500" title={og.collapsed ? 'Expand' : 'Collapse'} onClick={(e) => { e.stopPropagation(); patchOutput(og.id, null, { collapsed: !og.collapsed }); }}>{og.collapsed ? '⊞' : '⊟'}</button>
                <span className="truncate">📁 {og.procedure}{og.title !== og.procedure ? ` — ${og.title}` : ''}</span>
              </div>
              {!og.collapsed && <>
                <div className="node pl-8 text-gray-600" onClick={() => go(og.id)}>📝 Log</div>
                {og.items.map((it) => <div key={it.id} className={`node pl-8 flex items-center gap-1 ${selItem === it.id ? 'on' : ''} ${it.hidden ? 'opacity-50' : ''}`} onClick={() => go(og.id, it.id)}>
                  <span className="truncate flex-1">{it.kind === 'table' ? '▦' : it.kind === 'chart' ? '📊' : '🗒'} {it.title.length > 26 ? it.title.slice(0, 25) + '…' : it.title}</span>
                  <button type="button" className="text-[10px]" title={it.hidden ? 'Show' : 'Hide'} onClick={(e) => { e.stopPropagation(); patchOutput(og.id, it.id, { hidden: !it.hidden }); }}>{it.hidden ? '◌' : '👁'}</button>
                </div>)}
              </>}
            </div>
          ))}
        </div>
        <div ref={doc} className="out-doc flex-1 min-w-0" data-tut="output:doc">
          {!output.length && <div className="p-8 text-gray-500 text-[13px]">Belum ada output. Jalankan analisis lewat menu <b>Analyze</b> — hasilnya muncul di sini seperti IBM SPSS Statistics Viewer.</div>}
          {output.map((og) => (
            <div key={og.id} id={`og-${og.id}`} className="pb-4 border-b border-dashed border-[#e1e5ea]">
              <div className="flex items-center gap-1"><button type="button" className="ml-1 text-gray-500 print:hidden" title={og.collapsed ? 'Expand' : 'Collapse'} onClick={() => patchOutput(og.id, null, { collapsed: !og.collapsed })}>{og.collapsed ? '⊞' : '⊟'}</button><div className="out-title flex-1" onDoubleClick={() => { const t = prompt('Judul prosedur:', og.title); if (t && t.trim()) patchOutput(og.id, null, { title: t.trim() }); }}>{og.title}</div><button type="button" className="btn btn-sm print:hidden" title="Insert → New Text" onClick={() => { const t = prompt('Isi teks (Insert → New Text):', ''); if (t) insertOutputText(og.id, null, 'Text', t); }}>+ Text</button>{og.items.some((i) => i.hidden) && <button type="button" className="btn btn-sm print:hidden" onClick={() => og.items.filter((i) => i.hidden).forEach((i) => patchOutput(og.id, i.id, { hidden: false }))}>Show hidden ({og.items.filter((i) => i.hidden).length})</button>}<button type="button" className="btn btn-sm mr-3 print:hidden" title="Hapus prosedur ini" onClick={() => removeOutput(og.id)}>✕</button></div>
              {og.collapsed ? <div className="text-[11px] text-gray-500 pl-[22px]">({og.items.length} item dilipat — klik ⊞ untuk membuka)</div> : <>
              {og.syntax && <div className="out-log">{og.syntax}</div>}
              <div className="text-[11px] text-gray-500 pl-[22px] pb-1">[DataSet] {og.datasetName} — {new Date(og.time).toLocaleTimeString()}</div>
              {og.items.map((it) => <ItemView key={it.id} g={og} it={it} sel={selItem === it.id} onSel={() => { setSelItem(it.id); setUI({ selectedOutput: og.id }); }} />)}
              </>}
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
  const text = useStore((s) => s.syntaxText);
  const runText = useStore((s) => s.runSyntaxText);
  const ref = useRef<HTMLTextAreaElement>(null);
  const gutter = useRef<HTMLDivElement>(null);
  const [log, setLog] = useState<RunLog[]>([]);
  const lines = text.split('\n').length;
  const setText = (t: string) => useStore.setState({ syntaxText: t });
  const selection = () => {
    const el = ref.current;
    if (!el) return text;
    const { selectionStart: a, selectionEnd: b } = el;
    if (a !== b) return text.slice(a, b);
    // tanpa seleksi: perintah tempat kursor berada (Run Current)
    const before = text.slice(0, a), after = text.slice(a);
    const s0 = Math.max(before.lastIndexOf('.\n') + 2, before.lastIndexOf('\n\n') + 2, 0);
    const e1 = after.search(/\.\s*(\n|$)/);
    return text.slice(s0 === 1 ? 0 : s0, e1 >= 0 ? a + e1 + 1 : text.length);
  };
  const go = (src: string) => setLog(runText(src));
  const errLines = new Set(log.filter((l) => l.status === 'error').map((l) => l.line));
  return (
    <div className="flex flex-col flex-1 min-h-0 bg-white">
      <div className="flex items-center gap-1 px-2 h-8 bg-[#f4f6f8] border-b text-[12px] flex-wrap">
        <b className="text-[#163f6b] mr-2">Syntax Editor</b>
        <button type="button" className="btn btn-sm" onClick={() => go(text)} disabled={!text.trim()} data-tut="syn:runAll" title="Run → All (Ctrl+Shift+Enter)">▶▶ Run All</button>
        <button type="button" className="btn btn-sm" onClick={() => go(selection())} disabled={!text.trim()} data-tut="syn:runSel" title="Run → Selection / Current (Ctrl+R)">▶ Run Selection</button>
        <button type="button" className="btn btn-sm" onClick={() => { setText(''); setLog([]); }} disabled={!text}>Clear</button>
        <span className="text-gray-500 ml-2 hidden md:inline">Ketik sintaks SPSS (diakhiri titik) atau klik Paste di dialog. Sorot sebagian lalu Run Selection.</span>
      </div>
      <div className="flex flex-1 min-h-0">
        <div ref={gutter} className="w-10 shrink-0 bg-[#f7f8fa] border-r text-right pr-1 pt-2 font-mono text-[12.5px] leading-[18px] text-gray-400 overflow-hidden select-none">
          {Array.from({ length: lines }, (_, i) => <div key={i} className={errLines.has(i + 1) ? 'text-red-600 font-bold' : ''}>{i + 1}</div>)}
        </div>
        <textarea ref={ref} spellCheck={false} value={text} onChange={(e) => setText(e.target.value)} data-tut="syn:editor"
          onScroll={(e) => { if (gutter.current) gutter.current.scrollTop = (e.target as HTMLTextAreaElement).scrollTop; }}
          onKeyDown={(e) => {
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'r') { e.preventDefault(); go(selection()); }
            if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === 'Enter') { e.preventDefault(); go(text); }
            if (e.key === 'Tab') { e.preventDefault(); const el = e.currentTarget; const a = el.selectionStart; setText(text.slice(0, a) + '  ' + text.slice(el.selectionEnd)); requestAnimationFrame(() => el.setSelectionRange(a + 2, a + 2)); }
          }}
          placeholder={"* Contoh:\nCOMPUTE imt2 = imt ** 2.\nRECODE imt (LOWEST THRU 18.4=1) (18.5 THRU 24.9=2) (25 THRU HIGHEST=3) INTO imt_kat.\nVALUE LABELS imt_kat 1 'Kurus' 2 'Normal' 3 'Gemuk'.\nFREQUENCIES VARIABLES=imt_kat.\nT-TEST GROUPS=jk(1 2) /VARIABLES=imt."}
          className="flex-1 resize-none outline-none p-2 font-mono text-[12.5px] leading-[18px] text-[#1d3b6b] whitespace-pre overflow-auto" />
      </div>
      {log.length > 0 && (
        <div className="max-h-40 overflow-auto border-t bg-[#fbfbfb] text-[11.5px] font-mono p-2" data-tut="syn:log">
          {log.map((l, i) => <div key={i} className={l.status === 'error' ? 'text-red-700' : l.status === 'ok' ? 'text-green-800' : 'text-gray-500'}>baris {l.line}: {l.status === 'ok' ? '✔' : l.status === 'error' ? '✖' : '·'} {l.text.split('\n')[0].slice(0, 60)} — {l.message}</div>)}
        </div>
      )}
    </div>
  );
}
