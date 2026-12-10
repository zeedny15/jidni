import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Copy, Flag, GraduationCap, LogOut, Music, Pause, Play, Settings, Timer, Volume2, VolumeX, Zap } from 'lucide-react';
import { elapsedMs, timeLimitMs } from '../../../engine/engine';
import type { GameState } from '../../../engine/types';
import { LogoMark } from '../Brand';
import { setPrefs, usePrefs } from '../../lib/prefs';
import { sfx, syncMusic } from '../../lib/sound';
import type { GameController } from '../../lib/controller';

export function useClock(state: GameState) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const el = elapsedMs(state, now);
  const lim = timeLimitMs(state);
  return { elapsed: el, remaining: lim != null ? Math.max(0, lim - el) : null };
}

export const mmss = (ms: number) => {
  const t = Math.floor(ms / 1000);
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const s = t % 60;
  return (h ? `${h}:${String(m).padStart(2, '0')}` : String(m)) + ':' + String(s).padStart(2, '0');
};

export function TopBar({ c, onTutorial, onExit, onEndGame }: { c: GameController; onTutorial: () => void; onExit: () => void; onEndGame: () => void }) {
  const s = c.state;
  const { elapsed, remaining } = useClock(s);
  const [menu, setMenu] = useState(false);
  const canPause = c.mode === 'local' || c.isHost;
  const warn = remaining != null && remaining < 5 * 60_000;
  const [copied, setCopied] = useState(false);

  return (
    <header className="relative z-40 flex items-center gap-2 px-3 py-2 sm:px-5" data-tour="topbar">
      <button onClick={onExit} className="flex items-center gap-2 rounded-xl pr-2 hover:bg-white/5" aria-label="Keluar ke beranda">
        <LogoMark size={30} />
        <span className="hidden font-display text-lg font-extrabold sm:block">
          PATHO<span className="text-gradient">POLY</span>
        </span>
      </button>
      {c.room && (
        <button
          onClick={() => {
            navigator.clipboard?.writeText(c.room!.code).then(() => {
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            });
          }}
          className="chip bg-white/8 font-mono text-[12px] tracking-widest text-brand-200 ring-1 ring-white/10 hover:bg-white/12"
          title="Salin kode room"
        >
          {copied ? 'Tersalin!' : c.room.code} <Copy size={12} />
        </button>
      )}
      <div className={`ml-auto chip text-[13px] ring-1 ${warn ? 'animate-pulse bg-red-500/20 text-red-200 ring-red-400/40' : 'bg-white/8 text-slate-200 ring-white/10'}`} data-tour="timer" title={remaining != null ? 'Sisa waktu (mode singkat)' : 'Durasi permainan'}>
        <Timer size={14} />
        <span className="tabular-nums">{remaining != null ? mmss(remaining) : mmss(elapsed)}</span>
        {remaining != null && <span className="hidden text-[11px] opacity-70 sm:inline">tersisa</span>}
      </div>
      {canPause && s.stage !== 'finished' && (
        <button
          className="grid size-9 place-items-center rounded-xl bg-white/8 ring-1 ring-white/10 hover:bg-white/15"
          onClick={() => c.dispatch(c.me ?? s.players.find((p) => !p.bankrupt)!.id, { type: s.paused ? 'RESUME' : 'PAUSE' })}
          aria-label={s.paused ? 'Lanjutkan' : 'Jeda'}
          title={s.paused ? 'Lanjutkan' : 'Jeda'}
        >
          {s.paused ? <Play size={17} /> : <Pause size={17} />}
        </button>
      )}
      <div className="relative">
        <button className="grid size-9 place-items-center rounded-xl bg-white/8 ring-1 ring-white/10 hover:bg-white/15" onClick={() => setMenu((m) => !m)} aria-label="Pengaturan" data-tour="settings">
          <Settings size={17} />
        </button>
        <AnimatePresence>
          {menu && (
            <>
              <div className="fixed inset-0" onClick={() => setMenu(false)} />
              <motion.div initial={{ opacity: 0, y: -6, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6 }} className="absolute right-0 top-11 w-72 rounded-2xl glass p-3 shadow-2xl">
                <SoundSettings />
                <div className="my-2 h-px bg-white/10" />
                <MenuItem icon={<GraduationCap size={16} />} onClick={() => (setMenu(false), onTutorial())}>
                  Tutorial interaktif
                </MenuItem>
                {(c.mode === 'local' || c.isHost) && s.stage !== 'finished' && (
                  <MenuItem icon={<Flag size={16} />} onClick={() => (setMenu(false), onEndGame())}>
                    Akhiri & hitung kekayaan
                  </MenuItem>
                )}
                <MenuItem icon={<LogOut size={16} />} onClick={() => (setMenu(false), onExit())}>
                  {c.mode === 'online' ? 'Keluar dari room' : 'Kembali ke beranda'}
                </MenuItem>
              </motion.div>
            </>
          )}
        </AnimatePresence>
      </div>
    </header>
  );
}

function MenuItem({ children, icon, onClick }: { children: React.ReactNode; icon: React.ReactNode; onClick: () => void }) {
  return (
    <button onClick={onClick} className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm hover:bg-white/8">
      {icon}
      {children}
    </button>
  );
}

export function SoundSettings() {
  const p = usePrefs();
  const toggle = (k: 'sfx' | 'music' | 'reducedMotion') => {
    setPrefs({ [k]: !p[k] });
    syncMusic();
    sfx.unlock();
    if (k === 'sfx' && !p.sfx) sfx.click();
  };
  return (
    <div className="space-y-2.5">
      <Row icon={p.sfx ? <Volume2 size={16} /> : <VolumeX size={16} />} label="Efek suara" on={p.sfx} onToggle={() => toggle('sfx')}>
        <input type="range" min={0} max={1} step={0.05} value={p.sfxVolume} onChange={(e) => (setPrefs({ sfxVolume: +e.target.value }), syncMusic())} className="w-full accent-brand-400" aria-label="Volume efek" />
      </Row>
      <Row icon={<Music size={16} />} label="Musik latar" on={p.music} onToggle={() => toggle('music')}>
        <input type="range" min={0} max={1} step={0.05} value={p.musicVolume} onChange={(e) => (setPrefs({ musicVolume: +e.target.value }), syncMusic())} className="w-full accent-brand-400" aria-label="Volume musik" />
      </Row>
      <Row icon={<Zap size={16} />} label="Animasi cepat" on={p.reducedMotion} onToggle={() => toggle('reducedMotion')} />
    </div>
  );
}

function Row({ icon, label, on, onToggle, children }: { icon: React.ReactNode; label: string; on: boolean; onToggle: () => void; children?: React.ReactNode }) {
  return (
    <div>
      <div className="flex items-center gap-2.5 px-1 text-sm">
        {icon}
        <span className="flex-1">{label}</span>
        <button onClick={onToggle} role="switch" aria-checked={on} aria-label={label} className={`relative h-6 w-11 rounded-full transition ${on ? 'bg-brand-500' : 'bg-white/15'}`}>
          <span className={`absolute top-0.5 size-5 rounded-full bg-white shadow transition-all ${on ? 'left-[22px]' : 'left-0.5'}`} />
        </button>
      </div>
      {on && children && <div className="mt-1.5 px-1">{children}</div>}
    </div>
  );
}
