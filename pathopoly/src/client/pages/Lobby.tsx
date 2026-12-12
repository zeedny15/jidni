import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Backpack,
  BarChart3,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  DoorOpen,
  Globe,
  Info,
  Layers,
  Maximize,
  Minimize,
  Play,
  Settings,
  Trophy,
  UserRound,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { LogoMark } from '../components/Brand';
import { HEROES, displayName, heroOf } from '../lib/heroes';
import { AURAS, levelOf, titleOf, updateProfile, useProfile } from '../lib/profile';
import { setPrefs, usePrefs } from '../lib/prefs';
import { DANCE_BEATS, DANCE_BPM, sfx, startDanceBeat, stopDanceBeat, syncMusic } from '../lib/sound';
import { go } from '../lib/router';
import { getWebGL } from '../lib/gfx';
import { useStage, enterFullscreenLandscape } from '../shell/Stage';
import { HeroAvatar, HeroImage } from '../ui/HeroAvatar';
import { MedCoin } from '../ui/Game';
import { DISEASES } from '../../engine/data';
import { getSession } from '../lib/net';
import { loadLocal } from '../lib/local';
import { LobbyPanels, type PanelId } from './lobby/Panels';
import type { LobbyScene } from '../three/lobbyScene';

/* ---------------- Adegan 3D ---------------- */
function HeroStage({ hero, aura, onTap, paused }: { hero: string; aura: string; onTap: (dancing: boolean) => void; paused: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const scene = useRef<LobbyScene | null>(null);
  const prefs = usePrefs();
  const st = useStage();
  const [failed, setFailed] = useState(false);
  const use3d = getWebGL() !== false && prefs.graphics !== 'off' && !failed;
  const tapRef = useRef(onTap);
  tapRef.current = onTap;

  useEffect(() => {
    if (!use3d || !ref.current) return;
    let alive = true;
    import('../three/lobbyScene')
      .then(({ createLobbyScene }) => {
        if (!alive || !ref.current) return;
        scene.current = createLobbyScene(ref.current, { hero, quality: prefs.graphics === 'low' ? 'low' : 'high', pixelScale: st.s, aura: aura || undefined, onHeroTap: (d) => tapRef.current(d) });
      })
      .catch(() => setFailed(true));
    return () => {
      alive = false;
      scene.current?.dispose();
      scene.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [use3d]);
  useEffect(() => scene.current?.setHero(hero), [hero]);
  useEffect(() => scene.current?.setPixelScale(st.s), [st.s]);
  useEffect(() => scene.current?.setQuality(prefs.graphics === 'low' ? 'low' : 'high'), [prefs.graphics]);
  useEffect(() => scene.current?.setAura(aura || heroOf(hero).color), [aura, hero]);
  // Panel menu menutupi adegan: hentikan render agar animasi panel mulus
  useEffect(() => scene.current?.setPaused(paused), [paused]);

  /* Dansa versi 2D (tanpa WebGL): goyang mengikuti irama yang sama */
  const [dance2d, setDance2d] = useState(false);
  useEffect(() => {
    if (!dance2d) return;
    const t = setTimeout(() => setDance2d(false), (DANCE_BEATS * 60 * 1000) / DANCE_BPM);
    return () => {
      clearTimeout(t);
      stopDanceBeat();
    };
  }, [dance2d]);
  useEffect(() => setDance2d(false), [hero, paused]);
  const tap2d = () => {
    const next = !dance2d;
    if (next) startDanceBeat(DANCE_BEATS);
    setDance2d(next);
    onTap(next);
  };

  if (!use3d) {
    const c = aura || heroOf(hero).color;
    return (
      <div className="absolute inset-0 overflow-hidden game-bg">
        <div className="absolute inset-0 hex-bg" />
        <div className="absolute bottom-[14%] left-1/2 h-[16%] w-[34%] -translate-x-1/2 rounded-[50%] blur-sm" style={{ background: `radial-gradient(ellipse, ${c}88, transparent 70%)` }} />
        <AnimatePresence initial={false}>
          <motion.button key={hero} onClick={tap2d} data-testid="hero-2d" initial={{ scale: 0.7, opacity: 0, y: 20 }} animate={{ scale: 1, opacity: 1, y: [0, -8, 0] }} exit={{ scale: 0.8, opacity: 0 }} transition={{ y: { repeat: Infinity, duration: 3, ease: 'easeInOut' } }} className="absolute bottom-[16%] left-1/2 h-[68%] -translate-x-1/2" style={{ aspectRatio: '300 / 420' }}>
            <motion.div
              className="h-full w-full origin-bottom"
              animate={dance2d ? { y: [0, -16, 0], rotate: [-7, 7, -7], scaleY: [1, 0.95, 1.02, 1] } : { y: 0, rotate: 0, scaleY: 1 }}
              transition={
                dance2d
                  ? {
                      y: { repeat: Infinity, duration: 60 / DANCE_BPM, ease: 'easeOut' },
                      scaleY: { repeat: Infinity, duration: 60 / DANCE_BPM },
                      rotate: { repeat: Infinity, duration: 120 / DANCE_BPM, ease: 'easeInOut' },
                    }
                  : { duration: 0.35 }
              }
            >
              <HeroImage pawn={hero} full className="h-full w-full drop-shadow-[0_20px_30px_#000c]" />
            </motion.div>
          </motion.button>
        </AnimatePresence>
      </div>
    );
  }
  return <canvas ref={ref} className="absolute inset-0 block h-full w-full" data-testid="lobby-3d" />;
}

/** Nama hero bergeser searah tombol yang ditekan; nama lama & baru beranimasi bersamaan */
const NAME_SWAP = {
  enter: (d: number) => ({ opacity: 0, x: d * 46 }),
  center: { opacity: 1, x: 0 },
  exit: (d: number) => ({ opacity: 0, x: d * -46, transition: { duration: 0.16, ease: 'easeIn' as const } }),
};

/* ---------------- Tombol rel ---------------- */
function RailButton({ icon, label, onClick, testId, badge }: { icon: React.ReactNode; label: string; onClick: () => void; testId?: string; badge?: boolean }) {
  return (
    <motion.button
      whileHover={{ x: 3 }}
      whileTap={{ scale: 0.9 }}
      transition={{ type: 'spring', stiffness: 520, damping: 24, mass: 0.6 }}
      onPointerEnter={(e) => e.pointerType === 'mouse' && sfx.hover()}
      onClick={() => {
        sfx.whoosh();
        onClick();
      }}
      data-testid={testId}
      className="group relative flex w-[78px] flex-col items-center gap-1"
    >
      <span className="hud clip-hud-sm relative grid size-[58px] place-items-center text-brand-100 transition group-hover:text-white group-hover:shadow-[0_0_24px_-4px_#2dd4bf]">
        <span className="absolute inset-x-2 top-0 h-px bg-gradient-to-r from-transparent via-brand-300/70 to-transparent" />
        {icon}
        {badge && <span className="absolute right-1.5 top-1.5 size-2.5 rounded-full bg-amber-400 shadow-[0_0_8px_#fbbf24]" />}
      </span>
      <span className="font-game text-[11.5px] font-bold uppercase tracking-wider text-slate-200 text-stroke">{label}</span>
    </motion.button>
  );
}

function SideButton({ icon, label, sub, onClick, testId, tone = 'navy' }: { icon: React.ReactNode; label: string; sub?: string; onClick: () => void; testId?: string; tone?: 'navy' | 'violet' }) {
  return (
    <motion.button
      whileHover={{ y: -2 }}
      whileTap={{ scale: 0.94 }}
      transition={{ type: 'spring', stiffness: 520, damping: 26, mass: 0.6 }}
      onPointerEnter={(e) => e.pointerType === 'mouse' && sfx.hover()}
      onClick={() => {
        sfx.whoosh();
        onClick();
      }}
      data-testid={testId}
      title={sub}
      className={`clip-hud-sm relative flex h-[74px] flex-col items-center justify-center gap-1 overflow-hidden px-2 text-center ring-1 ring-inset transition-[filter,box-shadow] duration-200 hover:brightness-125 ${
        tone === 'violet' ? 'bg-[linear-gradient(135deg,#3b2a7a,#1e1b4b)] ring-violet-300/30' : 'bg-[linear-gradient(135deg,#123352,#0a1c31)] ring-brand-300/25'
      }`}
    >
      <span className={`grid size-9 shrink-0 place-items-center rounded-lg ${tone === 'violet' ? 'bg-violet-400/20 text-violet-100' : 'bg-brand-400/15 text-brand-200'}`}>{icon}</span>
      <span className="block max-w-full truncate font-game text-[13px] font-extrabold uppercase leading-tight tracking-wide text-white">{label}</span>
    </motion.button>
  );
}

/* ---------------- Lobby ---------------- */
export function Lobby({ panel }: { panel: PanelId | null }) {
  const profile = useProfile();
  const prefs = usePrefs();
  const hero = heroOf(profile.hero);
  const lv = levelOf(profile.xp);
  const [bubble, setBubble] = useState<{ key: number; text: string; title: string; dance?: boolean } | null>(null);
  const switchDir = useRef<1 | -1>(1);
  const [fs, setFs] = useState(!!document.fullscreenElement);
  const session = getSession();
  const saved = useState(() => {
    const g = loadLocal();
    return g && g.stage !== 'finished' ? g : null;
  })[0];
  const auraColor = AURAS.find((a) => a.id === profile.aura)?.color ?? '';
  const needName = false;

  useEffect(() => {
    const on = () => setFs(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', on);
    return () => document.removeEventListener('fullscreenchange', on);
  }, []);
  useEffect(() => {
    if (!bubble) return;
    const t = setTimeout(() => setBubble(null), 5200);
    return () => clearTimeout(t);
  }, [bubble]);

  const switchHero = (dir: 1 | -1) => {
    switchDir.current = dir;
    const i = HEROES.findIndex((h) => h.id === hero.id);
    const next = HEROES[(i + dir + HEROES.length) % HEROES.length];
    sfx.select();
    updateProfile({ hero: next.id });
    setBubble(null);
  };
  /** Klik karakter: mulai dansa; klik lagi: berhenti lalu karakter membagikan fakta penyakit */
  const tapHero = (dancing: boolean) => {
    if (dancing) {
      setBubble({ key: Date.now(), dance: true, title: 'Waktunya joget! 🎶', text: 'Ketuk karakter lagi untuk berhenti.' });
      return;
    }
    sfx.select();
    const d = DISEASES[Math.floor(Math.random() * DISEASES.length)];
    setBubble({ key: Date.now(), title: d.name, text: d.summary });
  };
  const open = (p: PanelId) => go(`/${p}`);

  return (
    <div className="absolute inset-0 overflow-hidden bg-[#04101d]">
      <HeroStage hero={hero.id} aura={auraColor} onTap={tapHero} paused={!!panel} />
      <div className="pointer-events-none absolute inset-0 vignette" />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-[#020812cc] to-transparent" />

      {/* Gelembung fakta */}
      <AnimatePresence>
        {bubble && (
          <motion.div
            key={bubble.key}
            initial={{ opacity: 0, scale: 0.8, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9 }}
            className="pointer-events-none absolute right-1/2 top-[11%] z-10 mr-[86px] w-[min(290px,calc(50%-190px))] origin-bottom-right rounded-2xl rounded-br-sm bg-white/95 p-3.5 text-navy-900 shadow-2xl"
          >
            <div className="font-game text-[11px] font-extrabold uppercase tracking-wider" style={{ color: hero.color }}>
              {hero.name} · {bubble.dance ? 'Mode joget' : 'Tahukah kamu?'}
            </div>
            <div className="mt-0.5 font-game text-[15px] font-extrabold">{bubble.title}</div>
            <p className="mt-1 line-clamp-4 text-[12.5px] leading-snug text-navy-800">{bubble.text}</p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Bar atas */}
      <header className="absolute inset-x-0 top-0 z-20 flex h-[60px] items-center gap-3 px-5">
        <LogoMark size={36} className="drop-shadow-[0_6px_18px_rgba(45,212,191,.5)]" />
        <div className="leading-none">
          <div className="font-game text-[22px] font-black italic tracking-tight text-glow">
            PATHO<span className="text-gradient">POLY</span>
          </div>
          <div className="mt-0.5 text-[10px] font-semibold uppercase tracking-[0.3em] text-brand-200/70">Learn Pathophysiology Through Play</div>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <div className="hud clip-hud-sm flex h-10 items-center gap-2 pl-3 pr-4" title="MedCoin — hadiah dari pertandingan">
            <MedCoin value={profile.medcoin} size={20} className="text-[16px] text-amber-200" />
          </div>
          <button
            className="press hud clip-hud-sm grid size-10 place-items-center text-slate-200"
            aria-label={prefs.music || prefs.sfx ? 'Matikan suara' : 'Nyalakan suara'}
            onClick={() => {
              const on = !(prefs.music || prefs.sfx);
              setPrefs({ music: on, sfx: on });
              syncMusic();
            }}
          >
            {prefs.music || prefs.sfx ? <Volume2 size={18} /> : <VolumeX size={18} />}
          </button>
          <button
            className="press hud clip-hud-sm grid size-10 place-items-center text-slate-200"
            aria-label="Layar penuh"
            onClick={() => (document.fullscreenElement ? document.exitFullscreen().catch(() => {}) : enterFullscreenLandscape())}
          >
            {fs ? <Minimize size={18} /> : <Maximize size={18} />}
          </button>
        </div>
      </header>

      {/* Rel kiri */}
      <nav className="absolute left-4 top-1/2 z-20 flex -translate-y-[54%] flex-col gap-2.5" aria-label="Menu pemain">
        <RailButton icon={<UserRound size={26} />} label="Profil" onClick={() => open('profil')} testId="nav-profil" badge={needName} />
        <RailButton icon={<Users size={26} />} label="Koleksi" onClick={() => open('koleksi')} testId="nav-koleksi" />
        <RailButton icon={<Backpack size={26} />} label="Inventaris" onClick={() => open('inventaris')} testId="nav-inventaris" />
        <RailButton icon={<BarChart3 size={26} />} label="Statistik" onClick={() => open('statistik')} testId="nav-statistik" />
      </nav>

      {/* Rel kanan */}
      <nav className="absolute right-5 top-[64px] bottom-[88px] z-20 flex w-[252px] flex-col justify-center gap-2.5" aria-label="Menu permainan">
        {(saved || session) && (
          <motion.button
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            onClick={() => (sfx.whoosh(), go(session ? `/room/${session.code}` : '/lokal'))}
            className="press clip-hud-sm flex h-11 items-center gap-2 bg-amber-400/15 px-3 font-game text-[13px] font-bold text-amber-100 ring-1 ring-inset ring-amber-300/40"
            data-testid="resume"
          >
            <Play size={15} fill="currentColor" /> Lanjutkan {session ? `room ${session.code}` : 'permainan tersimpan'}
          </motion.button>
        )}
        <motion.button
          initial={{ opacity: 0, x: 30 }}
          animate={{ opacity: 1, x: 0 }}
          whileHover={{ scale: 1.03 }}
          whileTap={{ scale: 0.95 }}
          transition={{ type: 'spring', stiffness: 420, damping: 24, mass: 0.7 }}
          onPointerEnter={(e) => e.pointerType === 'mouse' && sfx.hover()}
          onClick={() => {
            sfx.start();
            go('/main/lokal');
          }}
          data-testid="play"
          className="shine clip-play relative flex h-[118px] items-center gap-3 bg-[linear-gradient(135deg,#ffe28a,#f5b83d_45%,#e0700f)] px-5 text-navy-950 shadow-[0_18px_40px_-14px_#f59e0b]"
        >
          <span className="absolute inset-[3px] clip-play border-2 border-white/40" />
          <span className="relative grid size-14 shrink-0 place-items-center rounded-full bg-navy-950 text-amber-300 shadow-[inset_0_0_0_3px_#fde68a]">
            <Play size={28} fill="currentColor" className="ml-1" />
          </span>
          <span className="relative text-left leading-none">
            <span className="block font-game text-[44px] font-black italic tracking-tight">MAIN</span>
            <span className="mt-1 block font-game text-[12px] font-bold uppercase tracking-wider text-navy-900/75">Satu perangkat · 2–6 pemain</span>
          </span>
        </motion.button>
        <div className="grid grid-cols-2 gap-2">
          <SideButton icon={<Globe size={20} />} label="Multiplayer" sub="Buat room online" onClick={() => open('multiplayer')} testId="nav-multiplayer" tone="violet" />
          <SideButton icon={<DoorOpen size={20} />} label="Room" sub="Gabung pakai kode" onClick={() => open('room')} testId="nav-room" tone="violet" />
          <SideButton icon={<Trophy size={20} />} label="Peringkat" sub="Papan juara" onClick={() => open('peringkat')} testId="nav-peringkat" />
          <SideButton icon={<Settings size={20} />} label="Setelan" sub="Suara & grafis" onClick={() => open('pengaturan')} testId="nav-pengaturan" />
        </div>
      </nav>

      {/* Pemilih hero */}
      <div className="absolute bottom-[92px] left-1/2 z-20 flex -translate-x-1/2 items-center gap-3">
        <button className="press hud clip-hud-sm grid size-10 place-items-center text-brand-100" aria-label="Hero sebelumnya" onClick={() => switchHero(-1)} data-testid="hero-prev">
          <ChevronLeft size={22} />
        </button>
        <div className="relative w-[300px] max-w-[42vw]">
        <AnimatePresence mode="popLayout" initial={false} custom={switchDir.current}>
          <motion.div
            key={hero.id}
            custom={switchDir.current}
            variants={NAME_SWAP}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ type: 'spring', stiffness: 420, damping: 34, mass: 0.7 }}
            className="w-full whitespace-nowrap text-center"
          >
            <div className="font-game text-[26px] font-black italic leading-none tracking-tight text-white text-stroke" style={{ textShadow: `0 0 22px ${hero.color}, 0 2px 0 #000a` }}>
              {hero.name}
            </div>
            <div className="mt-1 font-game text-[11.5px] font-bold uppercase tracking-[0.22em]" style={{ color: `color-mix(in oklab, ${hero.color} 60%, white)` }}>
              {hero.role}
            </div>
          </motion.div>
        </AnimatePresence>
        </div>
        <button className="press hud clip-hud-sm grid size-10 place-items-center text-brand-100" aria-label="Hero berikutnya" onClick={() => switchHero(1)} data-testid="hero-next">
          <ChevronRight size={22} />
        </button>
      </div>

      {/* Bar bawah */}
      <footer className="absolute inset-x-0 bottom-0 z-20 h-[80px] bg-gradient-to-t from-[#020812f2] via-[#020812c0] to-transparent">
        <div className="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-brand-300/40 to-transparent" />
        <div className="flex h-full items-center gap-3 px-5 pt-3">
          <button onClick={() => (sfx.whoosh(), open('profil'))} className="press flex items-center gap-3 text-left" data-testid="player-card">
            <div className="relative">
              <HeroAvatar pawn={hero.id} size={54} />
              <span className="clip-hex absolute -bottom-1.5 -right-2 grid h-6 w-7 place-items-center bg-gradient-to-b from-amber-300 to-amber-600 font-game text-[12px] font-black text-navy-950">{lv.level}</span>
            </div>
            <div className="min-w-0">
              <div className="flex items-baseline gap-2">
                <span className="max-w-[180px] truncate font-game text-[17px] font-extrabold text-white">{displayName(profile.name, profile.hero)}</span>
                <span className="font-game text-[11px] font-bold uppercase tracking-wider text-amber-200/90">{titleOf(lv.level)}</span>
              </div>
              <div className="mt-1 flex items-center gap-2">
                <div className="h-2 w-[150px] overflow-hidden rounded-full bg-white/10 ring-1 ring-white/10">
                  <div className="h-full rounded-full bg-gradient-to-r from-brand-500 to-med-400" style={{ width: `${Math.max(4, lv.pct * 100)}%` }} />
                </div>
                <span className="font-game text-[11px] font-semibold tabular-nums text-slate-400">
                  {lv.into}/{lv.need} XP
                </span>
              </div>
            </div>
          </button>
          <div className="mx-2 h-9 w-px bg-white/10" />
          <div title="MedCoin">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">MedCoin</div>
            <MedCoin value={profile.medcoin} size={18} className="text-[17px] text-amber-200" />
          </div>
          <div className="ml-auto flex items-center gap-2">
            {(
              [
                ['cara-bermain', 'Panduan', <BookOpen size={16} key="a" />],
                ['kartu', 'Kartu', <Layers size={16} key="b" />],
                ['tentang', 'Tentang', <Info size={16} key="c" />],
              ] as const
            ).map(([p, label, icon]) => (
              <button key={p} onClick={() => (sfx.whoosh(), open(p))} data-testid={`nav-${p}`} className="press clip-hud-sm flex h-9 items-center gap-1.5 bg-white/[0.06] px-3 font-game text-[12.5px] font-bold text-slate-200 ring-1 ring-inset ring-white/12 hover:bg-white/[0.12]">
                {icon}
                {label}
              </button>
            ))}
          </div>
        </div>
      </footer>

      <AnimatePresence>{panel && <LobbyPanels key={panel === 'kartu' ? 'koleksi' : panel} panel={panel} />}</AnimatePresence>
    </div>
  );
}
