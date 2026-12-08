import { ReactNode, useRef, useState } from 'react';
import { useStore } from '../../store';
import { Variable } from '../../data/types';
import { MeasureIcon } from '../DataEditor';

export type Mem = Record<string, any>;

/** State dialog disimpan di store agar SPSS "mengingat" pilihan & tutor dapat membacanya. */
export function useDlg<T extends Mem>(key: string, init: T): [T, (patch: Partial<T>) => void, () => void] {
  const mem = useStore((s) => s.dialogMemory[key]) as T | undefined;
  const remember = useStore((s) => s.remember);
  const st = { ...init, ...(mem ?? {}) } as T;
  const set = (patch: Partial<T>) => remember(key, { ...(useStore.getState().dialogMemory[key] as T ?? init), ...patch });
  const reset = () => remember(key, init);
  return [st, set, reset];
}

export function DialogFrame({ title, children, width = 560, onClose, z = 70, offset = 0 }: { title: string; children: ReactNode; width?: number; onClose: () => void; z?: number; offset?: number }) {
  const [pos, setPos] = useState({ x: Math.max(10, window.innerWidth / 2 - width / 2 + offset), y: 70 + offset });
  const drag = useRef<{ dx: number; dy: number } | null>(null);
  return (
    <div className="fixed inset-0" style={{ zIndex: z }}>
      <div className="absolute inset-0" style={{ background: offset ? 'transparent' : 'rgba(0,0,0,.08)' }} />
      <div className="dlg absolute" style={{ left: pos.x, top: pos.y, width }}>
        <div className="dlg-title flex items-center"
          onMouseDown={(e) => {
            drag.current = { dx: e.clientX - pos.x, dy: e.clientY - pos.y };
            const mv = (ev: MouseEvent) => drag.current && setPos({ x: ev.clientX - drag.current.dx, y: Math.max(0, ev.clientY - drag.current.dy) });
            const up = () => { drag.current = null; window.removeEventListener('mousemove', mv); window.removeEventListener('mouseup', up); };
            window.addEventListener('mousemove', mv); window.addEventListener('mouseup', up);
          }}>
          <span className="mr-2 text-[#2b4f81]">▦</span>
          <span className="flex-1">{title}</span>
          <button className="w-6 h-5 hover:bg-[#e81123] hover:text-white rounded-sm" onClick={onClose} title="Tutup">✕</button>
        </div>
        <div className="p-3">{children}</div>
      </div>
    </div>
  );
}

export function varText(v: Variable) {
  return v.label ? `${v.label} [${v.name}]` : v.name;
}

export interface ListSpec { key: string; label: string; max?: number; rows?: number; accept?: (v: Variable) => boolean; suffix?: (name: string) => string }

/** Pemilih variabel ala SPSS: daftar sumber di kiri, kotak target + tombol panah di kanan. */
export function VarPicker({ d, lists, mem, set, sourceRows = 14, extra }: { d: string; lists: ListSpec[]; mem: Mem; set: (p: Mem) => void; sourceRows?: number; extra?: ReactNode }) {
  const ds = useStore((s) => s.datasets[s.active]);
  const emit = useStore((s) => s.emit);
  const used = new Set(lists.flatMap((l) => (mem[l.key] ?? []) as string[]));
  const source = ds.variables.filter((v) => !used.has(v.name));
  const byName = (n: string) => ds.variables.find((v) => v.name === n);
  const selFrom: string = mem.selFrom ?? 'src';
  const moveTo = (l: ListSpec, name: string) => {
    const v = byName(name);
    if (!v) return;
    if (l.accept && !l.accept(v)) { useStore.getState().notify(`${v.name} tidak cocok untuk kotak "${l.label}" (cek Type/Measure).`, 'error'); return; }
    const cur = (mem[l.key] ?? []) as string[];
    const next = l.max === 1 ? [name] : [...cur, name];
    const patch: Mem = { [l.key]: next, sel: null, selFrom: 'src' };
    if (l.max === 1 && cur[0] && cur[0] !== name) patch.sel = null;
    set(patch);
    emit(`${d}:move:${l.key}`, { vars: [name] });
  };
  const moveBack = (l: ListSpec, name: string) => {
    set({ [l.key]: ((mem[l.key] ?? []) as string[]).filter((x) => x !== name), sel: null, selFrom: 'src' });
  };
  return (
    <div className="flex gap-2">
      <div className="w-[215px] shrink-0">
        <div className="listbox" style={{ height: sourceRows * 19 + 4 }}>
          {source.map((v) => (
            <div key={v.name} data-tutor={`${d}:src:${v.name}`} title={`${varText(v)} — ${v.measure}`}
              className={`li ${mem.sel === v.name && selFrom === 'src' ? 'sel' : ''}`}
              onMouseDown={() => { set({ sel: v.name, selFrom: 'src' }); emit(`${d}:src:${v.name}`); }}
              onDoubleClick={() => { const l = lists.find((x) => x.max !== 1 || !(mem[x.key] ?? []).length) ?? lists[0]; moveTo(l, v.name); }}>
              <MeasureIcon m={v.measure} /> <span className="truncate">{varText(v)}</span>
            </div>
          ))}
        </div>
        {extra}
      </div>
      <div className="flex-1 flex flex-col gap-2 min-w-0">
        {lists.map((l) => {
          const items = (mem[l.key] ?? []) as string[];
          const fromThis = selFrom === l.key && mem.sel && items.includes(mem.sel);
          const canIn = selFrom === 'src' && mem.sel && !used.has(mem.sel);
          return (
            <div key={l.key} className="flex gap-2 items-start">
              <button data-tutor={`${d}:move:${l.key}`} className="arrow-btn mt-[18px] shrink-0" title={fromThis ? 'Keluarkan' : 'Masukkan'}
                disabled={!fromThis && !canIn}
                onClick={() => { if (fromThis) moveBack(l, mem.sel); else if (canIn) moveTo(l, mem.sel); }}>
                {fromThis ? '⬅' : '➜'}
              </button>
              <div className="flex-1 min-w-0">
                <div className="mb-[2px]">{l.label}</div>
                <div className="listbox" style={{ height: (l.rows ?? (l.max === 1 ? 1 : 4)) * 19 + 4 }} data-tutor={`${d}:list:${l.key}`}>
                  {items.map((n) => {
                    const v = byName(n);
                    return (
                      <div key={n} className={`li ${mem.sel === n && selFrom === l.key ? 'sel' : ''}`}
                        onMouseDown={() => set({ sel: n, selFrom: l.key })} onDoubleClick={() => moveBack(l, n)}>
                        {v && <MeasureIcon m={v.measure} />} <span className="truncate">{v ? varText(v) : n}{l.suffix ? l.suffix(n) : ''}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function SideButtons({ d, items }: { d: string; items: { label: string; onClick: () => void; disabled?: boolean }[] }) {
  return (
    <div className="flex flex-col gap-[6px] w-[96px] shrink-0">
      {items.map((b) => <button key={b.label} data-tutor={`${d}:btn:${b.label}`} className="btn" disabled={b.disabled} onClick={b.onClick}>{b.label}…</button>)}
    </div>
  );
}

export function Check({ d, k, label, mem, set, title }: { d: string; k: string; label: string; mem: Mem; set: (p: Mem) => void; title?: string }) {
  const emit = useStore((s) => s.emit);
  return (
    <label data-tutor={`${d}:chk:${k}`} className="flex items-center gap-[6px] py-[2px] cursor-pointer w-fit pr-1" title={title}>
      <input type="checkbox" checked={!!mem[k]} onChange={(e) => { set({ [k]: e.target.checked }); if (e.target.checked) emit(`${d}:chk:${k}`); }} />
      {label}
    </label>
  );
}

export function Bottom({ d, onOk, onReset, onCancel, okDisabled, syntax }: { d: string; onOk: () => void; onReset: () => void; onCancel: () => void; okDisabled?: boolean; syntax?: () => string }) {
  const s = useStore.getState();
  return (
    <div className="flex justify-center gap-2 mt-3 pt-2 border-t border-[#d6d6d6]">
      <button data-tutor={`${d}:btn:OK`} className="btn primary" disabled={okDisabled} onClick={onOk}>OK</button>
      <button className="btn" title="Salin syntax SPSS ke clipboard (di SPSS asli tombol ini membuka Syntax Editor)"
        onClick={() => { const t = syntax?.() ?? ''; navigator.clipboard?.writeText(t).catch(() => {}); s.notify('Syntax disalin ke clipboard:\n' + t, 'ok'); }}>Paste</button>
      <button className="btn" onClick={onReset}>Reset</button>
      <button className="btn" onClick={onCancel}>Cancel</button>
      <button className="btn" onClick={() => { s.closeDialog(); s.setView('tutorial'); }}>Help</button>
    </div>
  );
}

export function SubDialog({ title, children, onContinue, onCancel, width = 380, d }: { title: string; children: ReactNode; onContinue: () => void; onCancel: () => void; width?: number; d: string }) {
  return (
    <DialogFrame title={title} width={width} onClose={onCancel} z={80} offset={40}>
      {children}
      <div className="flex justify-center gap-2 mt-3">
        <button data-tutor={`${d}:btn:Continue`} className="btn primary" onClick={onContinue}>Continue</button>
        <button className="btn" onClick={onCancel}>Cancel</button>
        <button className="btn" onClick={() => useStore.getState().setView('tutorial')}>Help</button>
      </div>
    </DialogFrame>
  );
}

/** Jalankan prosedur dengan aman: tampilkan error ala SPSS bila gagal. */
export function run(d: string, f: () => { title: string; syntax: string; items: any[]; meta: Record<string, unknown> }, proc: any) {
  const s = useStore.getState();
  try {
    const r = f();
    s.addOutput({ proc, title: r.title, syntax: r.syntax, items: r.items, meta: r.meta });
    s.closeDialog();
    s.emit(`${d}:btn:OK`);
  } catch (e) {
    s.notify((e as Error).message, 'error');
  }
}

export const isNum = (v: Variable) => v.type === 'numeric';
