import { useEffect, useRef, useState } from 'react';
import { useStore } from '../../store';
import { MENUS, MenuItem } from '../menus';

export const tutKey = (path: string[]) => 'mi:' + path.join('>');

function Popup({ items, path, onPick, style }: { items: MenuItem[]; path: string[]; onPick: (i: MenuItem) => void; style: React.CSSProperties }) {
  const [hover, setHover] = useState<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const setOpenMenu = (p: string[]) => useStore.getState().setUI({ openMenu: p });
  const openPath = useStore((s) => s.ui.openMenu) ?? [];
  return (
    <div className="menu-pop" style={style} role="menu">
      {items.map((it, i) => {
        if (it.sep) return <div key={i} className="menu-sep" />;
        const p = [...path, it.label];
        const dis = it.disabled?.() ?? false;
        const isOpen = openPath.length > path.length && openPath[path.length] === it.label;
        return (
          <div key={it.label} className="relative" onMouseEnter={() => { setHover(i); clearTimeout(timer.current); if (it.sub) timer.current = setTimeout(() => setOpenMenu(p), 120); else if (openPath.length > path.length) setOpenMenu(path); }}>
            <button
              type="button"
              role="menuitem"
              data-tut={tutKey(p)}
              title={it.hint}
              className={`menu-item ${dis ? 'disabled' : ''} ${hover === i || isOpen ? 'active' : ''}`}
              onClick={(e) => { e.stopPropagation(); if (it.sub) setOpenMenu(p); else onPick(it); }}
            >
              {it.checked && <span className="chk">{it.checked() ? '✓' : ''}</span>}
              <span>{it.label}</span>
              {it.shortcut && <span className="sc">{it.shortcut}</span>}
              {it.sub && <span className="arrow">▶</span>}
            </button>
            {it.sub && isOpen && <Popup items={it.sub} path={p} onPick={onPick} style={{ left: '100%', top: -3 }} />}
          </div>
        );
      })}
    </div>
  );
}

export function MenuBar() {
  const openMenu = useStore((s) => s.ui.openMenu);
  const setUI = useStore((s) => s.setUI);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const close = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) useStore.getState().setUI({ openMenu: null }); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') useStore.getState().setUI({ openMenu: null }); };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc); };
  }, []);
  const pick = (it: MenuItem) => {
    const s = useStore.getState();
    s.setUI({ openMenu: null });
    s.log('menu.pick', it.label);
    if (it.dialog) {
      if (s.dataset.variables.length === 0 && !['openCase', 'about', 'samplesize', 'testChooser', 'gotoCase'].includes(it.dialog)) {
        s.toast('Dataset masih kosong. Buat variabel di Variable View atau buka contoh dari File → Open → Sample Dataset.', 'error');
        return;
      }
      s.setUI({ win: 'data' });
      s.openDialog(it.dialog, it.props);
    } else it.action?.();
  };
  return (
    <div className="menubar relative" ref={ref}>
      {MENUS.map((m) => {
        const open = openMenu?.[0] === m.label;
        return (
          <div key={m.label} className="relative">
            <button
              type="button"
              data-tut={'menu:' + m.label}
              className={`h-full px-[10px] text-[13px] border border-transparent hover:bg-spss-light hover:border-[#9cc0e6] ${open ? 'bg-spss-light border-[#9cc0e6]' : ''}`}
              onMouseDown={(e) => { e.preventDefault(); setUI({ openMenu: open ? null : [m.label] }); }}
              onMouseEnter={() => { if (openMenu && !open) setUI({ openMenu: [m.label] }); }}
            >
              <u className="no-underline">{m.label}</u>
            </button>
            {open && <Popup items={m.items} path={[m.label]} onPick={pick} style={{ left: 0, top: '100%' }} />}
          </div>
        );
      })}
    </div>
  );
}
