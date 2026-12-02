// Perintah menu & toolbar (berfungsi — bukan dekorasi).
import { useStore } from '../store';
import { emptyDataset, valueLabel, Cell } from '../data/types';
import { download, importFile, pickFile, toCSV, toXLSXBlob, parseClipboardTable } from '../data/io';
import { deleteCases, deleteVariables, insertCases, insertVariable, setCell, parseCellInput, ensureRows } from '../data/transform';
import { loadCase, simLabel } from '../data/datasets';
import { writeSav } from '../data/sav';
import { tableToHTML, cellText, OutputGroup } from '../analysis/output';

const st = () => useStore.getState();

export function newData() {
  if (st().dirty && !confirm('Dataset saat ini belum disimpan. Buat dataset baru?')) return;
  st().replaceDataset(emptyDataset(`Untitled${Math.floor(Math.random() * 90) + 2}`));
  st().setUI({ view: 'simulator', win: 'data', editorTab: 'variable' });
  st().toast('Dataset baru dibuat. Mulailah dari Variable View: ketik nama variabel di kolom Name.', 'success');
}

export async function openFile() {
  const f = await pickFile('.csv,.txt,.tsv,.xlsx,.xls,.ods,.json,.jidni,.sav');
  if (!f) return;
  try {
    if (/\.(json|jidni)$/i.test(f.name)) {
      const proj = JSON.parse(await f.text());
      if (!proj.dataset) throw new Error('Berkas bukan proyek METLIT JIDNI.');
      st().replaceDataset(proj.dataset);
      if (Array.isArray(proj.output)) useStore.setState({ output: proj.output });
      if (Array.isArray(proj.syntax)) useStore.setState({ syntax: proj.syntax });
      st().toast(`Proyek "${proj.dataset.name}" dibuka.`, 'success');
    } else {
      const ds = await importFile(f);
      st().replaceDataset(ds);
      st().toast(`Data "${f.name}" diimpor: ${ds.variables.length} variabel, ${ds.rows.length} kasus. Periksa Type & Measure di Variable View.`, 'success');
    }
    st().setUI({ view: 'simulator', win: 'data' });
  } catch (e) {
    st().toast((e as Error).message, 'error');
  }
}

export function openCase(id: string) {
  const ds = loadCase(id);
  st().replaceDataset(ds);
  st().setUI({ view: 'simulator', win: 'data', editorTab: 'data' });
  st().log('case.open', id);
  st().toast(`${ds.name} dibuka — ${simLabel(id)} (DATA SIMULASI).`, 'success');
}

const safeName = (s: string) => s.replace(/[^A-Za-z0-9_-]+/g, '_').slice(0, 60) || 'dataset';

export function saveProject() {
  const { dataset, output, syntax } = st();
  download(`${safeName(dataset.name)}.jidni.json`, JSON.stringify({ app: 'METLIT JIDNI SPSS Simulator', version: 1, savedAt: new Date().toISOString(), dataset, output, syntax }), 'application/json');
  useStore.setState({ dirty: false });
  st().toast('Proyek disimpan (.jidni.json). Buka kembali lewat File → Open.', 'success');
}

export function exportCSV() {
  const { dataset, settings } = st();
  download(`${safeName(dataset.name)}.csv`, toCSV(dataset, settings.decimal === ',' ? ';' : ',', settings.decimal === ','), 'text/csv;charset=utf-8');
}
export async function openSyntax() {
  const f = await pickFile('.sps,.txt');
  if (!f) return;
  useStore.setState({ syntaxText: await f.text() });
  st().setUI({ view: 'simulator', win: 'syntax' });
  st().toast(`Sintaks ${f.name} dibuka. Klik Run All untuk menjalankan.`, 'success');
}
export function saveSyntax() {
  download('Syntax1.sps', st().syntaxText || '* (kosong).\n', 'text/plain;charset=utf-8');
}
export function exportSAV() {
  const { dataset } = st();
  download(`${safeName(dataset.name)}.sav`, new Blob([writeSav(dataset)], { type: 'application/x-spss-sav' }));
  useStore.setState({ dirty: false });
  st().toast('Data disimpan sebagai .sav (dapat dibuka di IBM SPSS Statistics).', 'success');
}
export function exportXLSX() {
  const { dataset } = st();
  download(`${safeName(dataset.name)}.xlsx`, toXLSXBlob(dataset));
}

export function exportOutputHTML(groups?: OutputGroup[]) {
  const { output, settings } = st();
  const gs = groups ?? output;
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const body = gs.map((g) => `<h2 style="font:18px Arial">${esc(g.title)}</h2><pre style="color:#1d3b6b;font:11px monospace">${esc(g.syntax ?? '')}</pre>${g.items.filter((it) => !it.hidden).map((it) => it.kind === 'table' ? tableToHTML(it, settings) : it.kind === 'text' ? `<p style="font:12px Arial;white-space:pre-wrap"><b>${esc(it.title)}</b><br>${esc(it.text)}</p>` : `<p style="font:12px Arial;color:#666">[Grafik: ${esc(it.title)}]</p>`).join('')}${g.interp.map((i) => `<div style="font:12px Arial;background:#fff8e6;border-left:4px solid #d99a00;padding:6px 10px;margin:6px 0"><b>${esc(i.title)}</b><br>${esc(i.conclusion)}<br><i>${esc(i.report ?? '')}</i></div>`).join('')}`).join('<hr>');
  download('Output_METLIT_JIDNI.html', `<!doctype html><meta charset="utf-8"><title>Output METLIT JIDNI</title><body style="margin:20px">${body}<p style="font:11px Arial;color:#777">Dibuat dengan METLIT JIDNI SPSS Simulator — DATA SIMULASI untuk latihan.</p></body>`, 'text/html;charset=utf-8');
}

export async function copyText(text: string, html?: string) {
  try {
    if (html && 'ClipboardItem' in window) {
      await navigator.clipboard.write([new ClipboardItem({ 'text/plain': new Blob([text], { type: 'text/plain' }), 'text/html': new Blob([html], { type: 'text/html' }) })]);
    } else await navigator.clipboard.writeText(text);
    st().toast('Disalin ke clipboard. Tempel (Ctrl+V) di Word/Excel.', 'success');
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text; document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); st().toast('Disalin ke clipboard.', 'success'); } catch { st().toast('Clipboard diblokir browser.', 'error'); }
    ta.remove();
  }
}

// ----------------- Edit -----------------
export function insertVariableAtSelection() {
  const { dataset, ui, commit, setUI } = st();
  const at = Math.min(ui.selected.col, dataset.variables.length);
  commit(insertVariable(dataset, at));
  setUI({ selected: { row: ui.selected.row, col: at } });
}
export function insertCaseAtSelection() {
  const { dataset, ui, commit } = st();
  commit(insertCases(dataset, Math.min(ui.selected.row, dataset.rows.length)));
}
export function deleteSelectedVariable() {
  const { dataset, ui, commit } = st();
  const v = dataset.variables[ui.selected.col];
  if (!v) return;
  if (!confirm(`Hapus variabel "${v.name}" beserta seluruh datanya?`)) return;
  commit(deleteVariables(dataset, [v.id]));
}
export function deleteSelectedCase() {
  const { dataset, ui, commit } = st();
  if (ui.selected.row >= dataset.rows.length) return;
  commit(deleteCases(dataset, [ui.selected.row]));
}

export function cellDisplay(c: Cell, v: { type: string; decimals: number; values: { value: number | string; label: string }[] }, labels: boolean, decimal: ',' | '.'): string {
  if (c === null || c === undefined) return v.type === 'numeric' ? '.' : '';
  if (labels) { const l = valueLabel(v as never, c); if (l) return l; }
  if (typeof c === 'number') { const s = c.toFixed(v.decimals); return decimal === ',' ? s.replace('.', ',') : s; }
  return String(c);
}

export async function copySelection(r0: number, c0: number, r1: number, c1: number) {
  const { dataset, settings, ui } = st();
  const lines: string[] = [];
  for (let r = Math.min(r0, r1); r <= Math.max(r0, r1); r++) {
    const cells: string[] = [];
    for (let c = Math.min(c0, c1); c <= Math.max(c0, c1); c++) {
      const v = dataset.variables[c];
      if (!v) continue;
      const cell = dataset.rows[r]?.[v.id] ?? null;
      cells.push(cell === null ? '' : cellDisplay(cell, v, ui.valueLabels, settings.decimal));
    }
    lines.push(cells.join('\t'));
  }
  await copyText(lines.join('\n'));
}

export async function pasteAt(row: number, col: number, textIn?: string) {
  const { dataset, settings, commit } = st();
  let text = textIn;
  if (text === undefined) {
    try { text = await navigator.clipboard.readText(); } catch { st().toast('Browser menolak akses clipboard. Gunakan Ctrl+V langsung pada grid.', 'error'); return; }
  }
  const m = parseClipboardTable(text);
  let d = ensureRows(dataset, row + m.length);
  let errors = 0;
  // tambahkan variabel bila tempelan melebar ke kanan
  while (d.variables.length < col + Math.max(...m.map((r) => r.length))) d = insertVariable(d, d.variables.length);
  m.forEach((line, i) => line.forEach((txt, j) => {
    const v = d.variables[col + j];
    try { d = setCell(d, row + i, v.id, parseCellInput(v, txt, settings.decimal === ',')); } catch { errors++; }
  }));
  commit(d);
  st().toast(`${m.length} baris ditempel${errors ? `; ${errors} sel bukan angka dilewati (variabel Numeric)` : ''}.`, errors ? 'error' : 'success');
}
