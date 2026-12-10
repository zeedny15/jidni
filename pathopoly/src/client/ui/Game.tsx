import { motion } from 'motion/react';
import { ArrowLeft } from 'lucide-react';
import type { ReactNode } from 'react';
import { Coin } from '../components/Brand';
import { sfx } from '../lib/sound';

type Tone = 'teal' | 'gold' | 'danger' | 'ghost' | 'blue' | 'green';

const TONES: Record<Tone, string> = {
  teal: 'text-navy-950 bg-[linear-gradient(180deg,#7af3e0,#14b8a6_55%,#0d8f82)] shadow-[inset_0_1px_0_#ffffffaa,inset_0_-3px_0_#0b6f66,0_10px_26px_-10px_#14b8a6]',
  gold: 'text-navy-950 bg-[linear-gradient(180deg,#ffe28a,#f5b83d_55%,#e08a12)] shadow-[inset_0_1px_0_#ffffffaa,inset_0_-3px_0_#a8650a,0_10px_26px_-10px_#f5a524]',
  danger: 'text-white bg-[linear-gradient(180deg,#fb7185,#e11d48_60%,#9f1239)] shadow-[inset_0_1px_0_#ffffff66,inset_0_-3px_0_#881337,0_10px_26px_-10px_#e11d48]',
  blue: 'text-white bg-[linear-gradient(180deg,#7cb4ff,#3b82f6_55%,#1d4ed8)] shadow-[inset_0_1px_0_#ffffff77,inset_0_-3px_0_#1e3a8a,0_10px_26px_-10px_#3b82f6]',
  green: 'text-white bg-[linear-gradient(180deg,#6ee7a0,#22c55e_55%,#15803d)] shadow-[inset_0_1px_0_#ffffff77,inset_0_-3px_0_#14532d,0_10px_26px_-10px_#22c55e]',
  ghost: 'text-slate-100 bg-white/[0.07] ring-1 ring-inset ring-white/15 hover:bg-white/[0.12]',
};

export function GameButton({
  children,
  onClick,
  tone = 'teal',
  disabled,
  className = '',
  icon,
  size = 'md',
  testId,
  silent,
}: {
  children?: ReactNode;
  onClick?: () => void;
  tone?: Tone;
  disabled?: boolean;
  className?: string;
  icon?: ReactNode;
  size?: 'sm' | 'md' | 'lg';
  testId?: string;
  silent?: boolean;
}) {
  const sz = size === 'lg' ? 'h-14 px-7 text-lg gap-2.5' : size === 'sm' ? 'h-9 px-3.5 text-[13px] gap-1.5' : 'h-11 px-5 text-[15px] gap-2';
  return (
    <button
      type="button"
      data-testid={testId}
      disabled={disabled}
      onClick={() => {
        if (!silent) sfx.click();
        onClick?.();
      }}
      className={`press clip-hud-sm inline-flex items-center justify-center font-game font-bold tracking-wide ${sz} ${TONES[tone]} ${className}`}
    >
      {icon}
      {children}
    </button>
  );
}

export function IconButton({ children, onClick, label, className = '', active = false }: { children: ReactNode; onClick?: () => void; label: string; className?: string; active?: boolean }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={() => {
        sfx.click();
        onClick?.();
      }}
      className={`press grid size-10 place-items-center rounded-xl ring-1 ring-inset transition ${active ? 'bg-brand-400/25 text-brand-100 ring-brand-300/50' : 'bg-navy-900/70 text-slate-200 ring-white/12 hover:bg-navy-800'} ${className}`}
    >
      {children}
    </button>
  );
}

export function MedCoin({ value, size = 16, className = '' }: { value: number; size?: number; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 font-game font-bold tabular-nums ${className}`}>
      <Coin size={size} />
      {value.toLocaleString('id-ID')}
    </span>
  );
}

/** Panel layar penuh bergaya game dengan tombol kembali */
export function Sheet({
  title,
  icon,
  onBack,
  right,
  children,
  tabs,
  tab,
  onTab,
  testId,
  backLabel = 'Kembali',
}: {
  title: string;
  icon?: ReactNode;
  backLabel?: string;
  onBack: () => void;
  right?: ReactNode;
  children: ReactNode;
  tabs?: { id: string; label: string; icon?: ReactNode }[];
  tab?: string;
  onTab?: (id: string) => void;
  testId?: string;
}) {
  return (
    <motion.div
      data-testid={testId}
      className="absolute inset-0 z-40 flex flex-col"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.22 }}
    >
      <div className="absolute inset-0 bg-[#030b16]/80 backdrop-blur-md" />
      <div className="absolute inset-0 hex-bg opacity-50" />
      <motion.div className="relative flex min-h-0 flex-1 flex-col" initial={{ y: 18, scale: 0.985 }} animate={{ y: 0, scale: 1 }} exit={{ y: 12 }} transition={{ type: 'spring', stiffness: 320, damping: 30 }}>
        <header className="flex h-16 shrink-0 items-center gap-3 border-b border-brand-300/15 bg-gradient-to-b from-navy-900/90 to-navy-900/40 px-4">
          <button
            onClick={() => {
              sfx.back();
              onBack();
            }}
            className="press flex h-10 items-center gap-1.5 rounded-xl bg-white/[0.07] pl-2.5 pr-3.5 font-game text-sm font-bold ring-1 ring-inset ring-white/15 hover:bg-white/[0.12]"
            aria-label="Kembali"
            data-testid="sheet-back"
          >
            <ArrowLeft size={18} /> {backLabel}
          </button>
          <div className="flex items-center gap-2.5">
            {icon && <span className="grid size-9 place-items-center rounded-lg bg-brand-400/15 text-brand-200 ring-1 ring-brand-300/30">{icon}</span>}
            <h2 className="font-game text-[22px] font-extrabold uppercase italic tracking-wide text-white text-stroke">{title}</h2>
          </div>
          {tabs && (
            <div className="ml-4 flex gap-1 rounded-xl bg-navy-950/60 p-1 ring-1 ring-white/10">
              {tabs.map((t) => (
                <button
                  key={t.id}
                  onClick={() => {
                    sfx.click();
                    onTab?.(t.id);
                  }}
                  className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-game text-[13px] font-bold transition ${tab === t.id ? 'bg-brand-400 text-navy-950 shadow-[0_0_16px_-4px_#2dd4bf]' : 'text-slate-300 hover:bg-white/8'}`}
                >
                  {t.icon}
                  {t.label}
                </button>
              ))}
            </div>
          )}
          <div className="ml-auto flex items-center gap-2">{right}</div>
        </header>
        <div className="relative min-h-0 flex-1 overflow-y-auto scrollbar-thin">{children}</div>
      </motion.div>
    </motion.div>
  );
}

export function Label({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`font-game text-[12px] font-bold uppercase tracking-[0.16em] text-brand-200/80 ${className}`}>{children}</div>;
}

export function Choice<T extends string | number>({ value, current, onPick, children, disabled }: { value: T; current: T; onPick: (v: T) => void; children: ReactNode; disabled?: boolean }) {
  const on = value === current;
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => {
        sfx.click();
        onPick(value);
      }}
      className={`press clip-hud-sm px-3 py-2 text-left font-game text-[13px] font-bold transition ${on ? 'bg-brand-400/25 text-white ring-2 ring-inset ring-brand-300' : 'bg-white/[0.05] text-slate-300 ring-1 ring-inset ring-white/12 hover:bg-white/10'} disabled:cursor-default`}
    >
      {children}
    </button>
  );
}
