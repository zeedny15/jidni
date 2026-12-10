import { useEffect, useState } from 'react';
import { Box, Music, Sparkles, Video, Volume2, VolumeX, Zap } from 'lucide-react';
import { elapsedMs, timeLimitMs } from '../../../engine/engine';
import type { GameState } from '../../../engine/types';
import { setPrefs, usePrefs, type MusicTrack } from '../../lib/prefs';
import { sfx, syncMusic } from '../../lib/sound';

/** Jam permainan, format waktu, dan pengaturan suara (dipakai layar permainan & lobby) */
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
        <div className="mt-2 grid grid-cols-2 gap-1.5" role="radiogroup" aria-label="Pilihan musik latar">
          {MUSIC_TRACKS.map((t) => {
            const on = p.musicTrack === t.id;
            return (
              <button
                key={t.id}
                role="radio"
                aria-checked={on}
                data-testid={`musik-${t.id}`}
                onClick={() => {
                  setPrefs({ musicTrack: t.id });
                  syncMusic();
                  sfx.click();
                }}
                className={`press rounded-xl px-2.5 py-2 text-left ring-1 ring-inset transition-colors ${on ? 'bg-brand-500/20 ring-brand-400/70' : 'bg-white/[0.04] ring-white/10 hover:bg-white/[0.08]'}`}
              >
                <span className="block text-[12.5px] font-bold leading-tight">{t.label}</span>
                <span className="block text-[10.5px] text-slate-400">{t.sub}</span>
              </button>
            );
          })}
        </div>
      </Row>
      <Row icon={<Zap size={16} />} label="Animasi cepat" on={p.reducedMotion} onToggle={() => toggle('reducedMotion')} />
    </div>
  );
}

const MUSIC_TRACKS: { id: MusicTrack; label: string; sub: string }[] = [
  { id: 'mars', label: 'Mars Bela Negara', sub: 'Aransemen piano' },
  { id: 'orisinal', label: 'Tema PATHOPOLY', sub: 'Instrumental orisinal' },
];

/** Pengaturan tampilan papan permainan */
export function BoardSettings({ webgl }: { webgl: boolean }) {
  const p = usePrefs();
  const set = (patch: Parameters<typeof setPrefs>[0]) => {
    setPrefs(patch);
    sfx.click();
  };
  const three = webgl && p.graphics !== 'off';
  return (
    <div className="space-y-2.5">
      <Row icon={<Box size={16} />} label="Papan 3D" on={three && p.board === '3d'} onToggle={() => (three ? set({ board: p.board === '3d' ? '2d' : '3d' }) : set({ graphics: 'high', board: '3d' }))} />
      {three && p.board === '3d' && (
        <>
          <Row icon={<Video size={16} />} label="Kamera mengikuti pion" on={p.cinematic} onToggle={() => set({ cinematic: !p.cinematic })} />
          <Row icon={<Sparkles size={16} />} label="Grafis tinggi (bayangan & cahaya)" on={p.graphics === 'high'} onToggle={() => set({ graphics: p.graphics === 'high' ? 'low' : 'high' })} />
        </>
      )}
      {!webgl && <p className="px-1 text-[12px] text-slate-400">Perangkat ini tidak mendukung WebGL, papan ditampilkan 2D.</p>}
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
