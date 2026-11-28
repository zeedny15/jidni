import { ReactNode, useEffect, useRef, useState } from 'react';
import { useStore } from '../../store';
import { Variable } from '../../data/types';
import { MeasureIcon } from '../common/VarIcon';
import { DIALOG_HELP } from '../../content/dialogHelp';

// --------------------------------------------------------------------------------------
// Frame dialog ala Windows/SPSS: judul, dapat digeser, tombol OK/Paste/Reset/Cancel/Help.
// --------------------------------------------------------------------------------------
export function Dlg({ id, title, children, width = 560, onOk, onPaste, onReset, onCancel, okLabel = 'OK', sub = false, okDisabled, footerLeft, helpKey }: {
  id: string; title: string; children: ReactNode; width?: number; onOk?: () => void; onPaste?: () => void; onReset?: () => void; onCancel?: () => void;
  okLabel?: string; sub?: boolean; okDisabled?: boolean; footerLeft?: ReactNode; helpKey?: string;
}) {
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const [help, setHelp] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const close = onCancel ?? (() => useStore.getState().closeDialog());
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const w = el.offsetWidth, h = el.offsetHeight;
    setPos({ x: Math.max(8, (window.innerWidth - w) / 2 + (sub ? 40 : 0)), y: Math.max(8, Math.min(90, (window.innerHeight - h) / 2) + (sub ? 30 : 0)) });
  }, [sub]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  });
  const drag = (e: React.MouseEvent) => {
    if (!pos) return;
    const sx = e.clientX - pos.x, sy = e.clientY - pos.y;
    const mv = (ev: MouseEvent) => setPos({ x: Math.max(0, Math.min(window.innerWidth - 120, ev.clientX - sx)), y: Math.max(0, Math.min(window.innerHeight - 40, ev.clientY - sy)) });
    const up = () => { window.removeEventListener('mousemove', mv); window.removeEventListener('mouseup', up); };
    window.addEventListener('mousemove', mv);
    window.addEventListener('mouseup', up);
  };
  const helpText = DIALOG_HELP[helpKey ?? id];
  const btn = (label: string, fn: (() => void) | undefined, primary = false, disabled = false) => fn && (
    <button type="button" className={`btn ${primary ? 'primary' : ''}`} onClick={fn} disabled={disabled} data-tut={`btn:${id}:${label}`}>{label}</button>
  );
  return (
    <>
      {!sub && <div className="dlg-backdrop" />}
      {sub && <div className="dlg-backdrop" style={{ zIndex: 84, background: 'transparent' }} />}
      <div ref={ref} className="dlg" role="dialog" aria-label={title} style={{ width, left: pos?.x ?? -9999, top: pos?.y ?? 0, zIndex: sub ? 85 : 81 }} data-tut={`dlg:${id}`}>
        <div className="dlg-title" onMouseDown={drag}>
          <span className="app-ico" style={{ width: 16, height: 16, borderRadius: 3, background: '#163f6b', display: 'grid', placeItems: 'center', color: '#fff', fontSize: 9, fontWeight: 700 }}>J</span>
          <span className="text-[12.5px]">{title}</span>
          <button type="button" className="x" onClick={close} aria-label="Tutup">✕</button>
        </div>
        <div className="dlg-body">{children}</div>
        {help && helpText && (
          <div className="mx-3 mb-2 p-2 bg-[#fffbea] border border-[#e5c76b] text-[12px] leading-relaxed max-h-48 overflow-auto" data-tut={`help:${id}`}>
            <b>Bantuan — {title}</b>
            <div className="mt-1 whitespace-pre-line">{helpText}</div>
          </div>
        )}
        <div className="flex items-center justify-center gap-2 px-3 pb-3 pt-1 flex-wrap">
          {footerLeft}
          {sub ? (
            <>
              {btn('Continue', onOk, true, okDisabled)}
              {btn('Cancel', close)}
              {helpText && btn('Help', () => setHelp(!help))}
            </>
          ) : (
            <>
              {btn(okLabel, onOk, true, okDisabled)}
              {btn('Paste', onPaste, false, okDisabled)}
              {btn('Reset', onReset)}
              {btn('Cancel', close)}
              {btn('Help', () => setHelp(!help))}
            </>
          )}
        </div>
      </div>
    </>
  );
}

// --------------------------------------------------------------------------------------
// Draft dialog disimpan di store → SPSS "mengingat" isian dialog & tutorial dapat memeriksa.
// --------------------------------------------------------------------------------------
export function useDraft<T extends Record<string, unknown>>(id: string, init: () => T): [T, (p: Partial<T>) => void, () => void] {
  const draft = useStore((s) => s.drafts[id]) as T | undefined;
  const setDraft = useStore((s) => s.setDraft);
  const ds = useStore((s) => s.dataset);
  const ids = new Set(ds.variables.map((v) => v.id));
  // bersihkan id variabel yang sudah tidak ada (dataset berganti)
  const cur: T = draft ?? init();
  const cleaned = Object.fromEntries(Object.entries(cur).map(([k, v]) => {
    if (Array.isArray(v) && v.every((x) => typeof x === 'string' && x.startsWith('v'))) return [k, v.filter((x) => ids.has(x as string))];
    if (typeof v === 'string' && v.startsWith('v') && /^v[a-z0-9]{8,}$/.test(v) && !ids.has(v)) return [k, ''];
    return [k, v];
  })) as T;
  useEffect(() => { if (!draft) setDraft(id, cur); }); // eslint-disable-line react-hooks/exhaustive-deps
  return [cleaned, (p) => setDraft(id, { ...(useStore.getState().drafts[id] ?? cleaned), ...p }), () => setDraft(id, init())];
}

// --------------------------------------------------------------------------------------
// Pemilih variabel: daftar sumber + tombol panah + kotak target.
// --------------------------------------------------------------------------------------
export interface Target {
  key: string;
  label: string;
  multi: boolean;
  accept?: (v: Variable) => boolean;
  rows?: number;
  display?: (v: Variable) => string;
  extra?: ReactNode; // tombol tambahan di bawah kotak (mis. Define Groups...)
}

export function varText(v: Variable, labels: boolean) {
  return labels && v.label ? `${v.label} [${v.name}]` : v.name;
}

export function VarSelector({ id, targets, value: valueIn, onChange, sourceRows = 14, sourceWidth = 230, filterSource }: {
  id: string; targets: Target[]; value: Record<string, unknown> & object; onChange: (key: string, v: string[] | string) => void; sourceRows?: number; sourceWidth?: number; filterSource?: (v: Variable) => boolean;
}) {
  const ds = useStore((s) => s.dataset);
  const labels = useStore((s) => s.settings.showLabelsInLists);
  const toast = useStore((s) => s.toast);
  const [sel, setSel] = useState<{ box: string; ids: string[] }>({ box: 'src', ids: [] });
  const value = valueIn as Record<string, string[] | string>;
  const used = new Set(targets.flatMap((t) => (Array.isArray(value[t.key]) ? (value[t.key] as string[]) : value[t.key] ? [value[t.key] as string] : [])));
  const source = ds.variables.filter((v) => !used.has(v.id) && (!filterSource || filterSource(v)));
  const byId = (vid: string) => ds.variables.find((v) => v.id === vid);
  const click = (box: string, vid: string, e: React.MouseEvent) => {
    if (e.ctrlKey || e.metaKey) setSel((s) => (s.box === box ? { box, ids: s.ids.includes(vid) ? s.ids.filter((x) => x !== vid) : [...s.ids, vid] } : { box, ids: [vid] }));
    else if (e.shiftKey && sel.box === box && sel.ids.length) {
      const list = box === 'src' ? source.map((v) => v.id) : (value[box] as string[]);
      const a = list.indexOf(sel.ids[0]), b = list.indexOf(vid);
      setSel({ box, ids: list.slice(Math.min(a, b), Math.max(a, b) + 1) });
    } else setSel({ box, ids: [vid] });
  };
  const moveIn = (t: Target, ids = sel.ids) => {
    const vars = ids.map(byId).filter(Boolean) as Variable[];
    const ok = vars.filter((v) => !t.accept || t.accept(v));
    const rejected = vars.filter((v) => t.accept && !t.accept(v));
    if (rejected.length) toast(`Variabel ${rejected.map((v) => v.name).join(', ')} tidak sesuai untuk kotak "${t.label}" (cek Type/Measure di Variable View).`, 'error');
    if (!ok.length) return;
    if (t.multi) onChange(t.key, [...((value[t.key] as string[]) ?? []), ...ok.map((v) => v.id)]);
    else {
      const cur = value[t.key] as string;
      onChange(t.key, ok[0].id);
      if (cur) void 0;
    }
    setSel({ box: 'src', ids: [] });
  };
  const moveOut = (t: Target) => {
    if (t.multi) onChange(t.key, ((value[t.key] as string[]) ?? []).filter((x) => !sel.ids.includes(x)));
    else onChange(t.key, '');
    setSel({ box: 'src', ids: [] });
  };
  const fromSrc = sel.box === 'src' && sel.ids.length > 0;
  const item = (v: Variable, box: string, onDbl: () => void, disp?: string) => (
    <div key={v.id} className={`li ${sel.box === box && sel.ids.includes(v.id) ? 'on' : ''}`} onMouseDown={(e) => click(box, v.id, e)} onDoubleClick={onDbl} data-tut={`${box === 'src' ? 'src' : 'tgtitem'}:${id}:${v.name}`} title={v.label ? `${v.label} [${v.name}]` : v.name}>
      <MeasureIcon m={v.measure} t={v.type} /> <span className="truncate">{disp ?? varText(v, labels)}</span>
    </div>
  );
  return (
    <div className="flex gap-2 items-stretch">
      <div className="listbox shrink-0" style={{ width: sourceWidth, height: sourceRows * 20 + 4 }} data-tut={`srcbox:${id}`} aria-label="Daftar variabel">
        {source.map((v) => item(v, 'src', () => { const t = targets.find((x) => (!x.accept || x.accept(v)) && (x.multi || !value[x.key])); if (t) moveIn(t, [v.id]); }))}
        {!source.length && <div className="text-[11px] text-gray-400 p-2">(semua variabel sudah dipindahkan)</div>}
      </div>
      <div className="flex-1 flex flex-col gap-2 min-w-0">
        {targets.map((t) => {
          const isOut = sel.box === t.key && sel.ids.length > 0;
          const vals = Array.isArray(value[t.key]) ? (value[t.key] as string[]) : value[t.key] ? [value[t.key] as string] : [];
          return (
            <div key={t.key} className="flex gap-2 items-start">
              <button type="button" className="arrow-btn mt-[18px]" disabled={!fromSrc && !isOut} onClick={() => (isOut ? moveOut(t) : moveIn(t))} data-tut={`mv:${id}:${t.key}`} title={isOut ? 'Keluarkan' : 'Masukkan'}>
                {isOut ? '◀' : '▶'}
              </button>
              <div className="flex-1 min-w-0">
                <div className="text-[12px] mb-[2px]">{t.label}</div>
                <div className="listbox" style={{ height: t.multi ? (t.rows ?? 5) * 20 + 4 : 24 }} data-tut={`tgt:${id}:${t.key}`}>
                  {vals.map((vid) => { const v = byId(vid); return v ? item(v, t.key, () => { setSel({ box: t.key, ids: [vid] }); if (t.multi) onChange(t.key, vals.filter((x) => x !== vid)); else onChange(t.key, ''); }, t.display?.(v)) : null; })}
                </div>
                {t.extra}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function Check({ label, checked, onChange, tut, disabled }: { label: ReactNode; checked: boolean; onChange: (v: boolean) => void; tut?: string; disabled?: boolean }) {
  return (
    <label className={`chk ${disabled ? 'opacity-50' : ''}`} data-tut={tut}>
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} /> <span>{label}</span>
    </label>
  );
}
export function Radio({ label, checked, onChange, name, tut }: { label: ReactNode; checked: boolean; onChange: () => void; name: string; tut?: string }) {
  return (
    <label className="chk" data-tut={tut}>
      <input type="radio" name={name} checked={checked} onChange={onChange} /> <span>{label}</span>
    </label>
  );
}
export function Fieldset({ title, children, className = '' }: { title: string; children: ReactNode; className?: string }) {
  return <fieldset className={`fieldset ${className}`}><legend>{title}</legend>{children}</fieldset>;
}
export const isNum = (v: Variable) => v.type === 'numeric';
export const isScale = (v: Variable) => v.type === 'numeric';
