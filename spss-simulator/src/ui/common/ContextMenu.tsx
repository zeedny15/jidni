import { useEffect, useRef } from 'react';

export type CtxItem = { label?: string; action?: () => void; disabled?: boolean; sep?: boolean };

export function ContextMenu({ x, y, items, onClose }: { x: number; y: number; items: CtxItem[]; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) onClose(); };
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    setTimeout(() => document.addEventListener('mousedown', h), 0);
    document.addEventListener('keydown', k);
    return () => { document.removeEventListener('mousedown', h); document.removeEventListener('keydown', k); };
  }, [onClose]);
  const left = Math.min(x, window.innerWidth - 240), top = Math.min(y, window.innerHeight - items.length * 26 - 10);
  return (
    <div ref={ref} className="menu-pop" style={{ position: 'fixed', left, top }}>
      {items.map((it, i) => it.sep ? <div key={i} className="menu-sep" /> : (
        <button key={i} type="button" className={`menu-item ${it.disabled ? 'disabled' : ''}`} onClick={() => { onClose(); it.action?.(); }}>{it.label}</button>
      ))}
    </div>
  );
}
