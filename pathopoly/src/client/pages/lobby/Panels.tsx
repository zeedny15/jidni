import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import * as Icons from './icons';
import {
  Backpack,
  BarChart3,
  BookOpen,
  Check,
  ClipboardPlus,
  Coffee,
  Coins,
  Crown,
  Dices,
  DoorOpen,
  Eye,
  Flag,
  Globe,
  HelpCircle,
  Info,
  KeyRound,
  Layers,
  Lock,
  Microscope,
  Receipt,
  RotateCcw,
  ScanLine,
  Settings,
  ShieldAlert,
  Siren,
  Skull,
  Sparkles,
  Trophy,
  UserRound,
  Users,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { CASE_VARIANTS, CHANCE_CARDS, CLINICAL_CASES, DISEASES, GROUPS, type GroupId } from '../../../engine/data';
import { squareOfDisease } from '../../../engine/board';
import { CaseFace, ChanceFace, DiseaseCard, FlipCard } from '../../components/Cards';
import { OrganIcon } from '../../components/Icons';
import { Coin } from '../../components/Brand';
import { SoundSettings } from '../../components/game/Clock';
import { HEROES, displayName, heroOf } from '../../lib/heroes';
import { AURAS, BADGES, buyAura, levelOf, resetProfile, titleOf, updateProfile, useLeaderboard, useProfile } from '../../lib/profile';
import { setPrefs, usePrefs } from '../../lib/prefs';
import { go } from '../../lib/router';
import { sfx } from '../../lib/sound';
import { ART_AUTHOR, ART_CREDITS, ART_LICENSE, diseaseArt } from '../../lib/diseaseArt';
import { call, getSession, IS_PREVIEW, SERVER_URL, setSession, useServerHealth } from '../../lib/net';
import { enterFullscreenLandscape } from '../../shell/Stage';
import { HeroAvatar, HeroImage } from '../../ui/HeroAvatar';
import { Choice, GameButton, Label, MedCoin, Sheet } from '../../ui/Game';
import { DEFAULT_SETTINGS, MatchSettings } from '../../ui/MatchSettings';
import type { Settings as GameSettings } from '../../../engine/types';

export type PanelId = 'profil' | 'koleksi' | 'kartu' | 'inventaris' | 'statistik' | 'peringkat' | 'pengaturan' | 'multiplayer' | 'room' | 'cara-bermain' | 'tentang';

const close = () => go('/');

export function LobbyPanels({ panel }: { panel: PanelId }) {
  switch (panel) {
    case 'profil':
      return <ProfilePanel />;
    case 'koleksi':
      return <CollectionPanel initial="hero" />;
    case 'kartu':
      return <CollectionPanel initial="disease" />;
    case 'inventaris':
      return <InventoryPanel />;
    case 'statistik':
      return <StatsPanel />;
    case 'peringkat':
      return <LeaderboardPanel />;
    case 'pengaturan':
      return <SettingsPanel />;
    case 'multiplayer':
      return <MultiplayerPanel />;
    case 'room':
      return <JoinPanel />;
    case 'cara-bermain':
      return <GuidePanel />;
    case 'tentang':
      return <AboutPanel />;
  }
}

/* ======================= PROFIL ======================= */
export function NameField({ value, onChange, autoFocus, placeholder }: { value: string; onChange: (v: string) => void; autoFocus?: boolean; placeholder?: string }) {
  return (
    <input
      className="clip-hud-sm h-12 w-full bg-navy-950/70 px-4 font-game text-[18px] font-bold text-white outline-none ring-1 ring-inset ring-white/15 placeholder:text-slate-500 focus:ring-2 focus:ring-brand-300"
      value={value}
      maxLength={22}
      autoFocus={autoFocus}
      placeholder={placeholder ?? 'mis. dr. Kaka, Sp.BS'}
      onChange={(e) => onChange(e.target.value)}
      data-testid="name-input"
    />
  );
}

export function HeroGrid({ value, onPick, taken = [], cols = 6, size = 64 }: { value: string; onPick: (id: string) => void; taken?: { id: string; by: string }[]; cols?: number; size?: number }) {
  return (
    <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
      {HEROES.map((h) => {
        const t = taken.find((x) => x.id === h.id);
        const on = value === h.id;
        return (
          <button
            key={h.id}
            type="button"
            disabled={!!t}
            onClick={() => {
              sfx.select();
              onPick(h.id);
            }}
            data-testid={`hero-${h.id}`}
            className={`press relative flex flex-col items-center gap-1 rounded-xl px-1 pb-1.5 pt-2 transition ${on ? 'bg-white/12 ring-2 ring-inset' : 'bg-white/[0.04] ring-1 ring-inset ring-white/10 hover:bg-white/[0.08]'} disabled:opacity-100`}
            style={on ? { ['--tw-ring-color' as string]: h.color, boxShadow: `0 0 22px -6px ${h.color}` } : undefined}
          >
            <HeroAvatar pawn={h.id} size={size} dim={!!t} />
            <span className="w-full truncate text-center font-game text-[12px] font-bold">{h.name}</span>
            {t && <span className="absolute inset-x-1 top-1 truncate rounded bg-navy-950/85 px-1 text-[10px] font-bold text-slate-300">{t.by}</span>}
            {on && (
              <span className="absolute right-1 top-1 grid size-5 place-items-center rounded-full text-navy-950" style={{ background: h.color }}>
                <Check size={12} strokeWidth={4} />
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

function ProfilePanel() {
  const p = useProfile();
  const h = heroOf(p.hero);
  const lv = levelOf(p.xp);
  return (
    <Sheet title="Profil" icon={<UserRound size={18} />} onBack={close} testId="panel-profil">
      <div className="grid h-full grid-cols-[0.9fr_1.4fr] gap-5 p-5">
        <div className="relative flex flex-col items-center justify-end overflow-hidden rounded-2xl bg-[radial-gradient(circle_at_50%_70%,var(--c)_0%,transparent_65%)] ring-1 ring-white/10" style={{ ['--c' as string]: `${h.color}55` }}>
          <div className="absolute inset-0 hex-bg opacity-60" />
          <motion.div key={h.id} initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="relative h-[78%]" style={{ aspectRatio: '300/420' }}>
            <HeroImage pawn={h.id} full className="h-full w-full drop-shadow-[0_18px_24px_#000a]" />
          </motion.div>
          <div className="relative w-full bg-gradient-to-t from-navy-950 to-transparent px-4 pb-4 pt-8 text-center">
            <div className="font-game text-2xl font-black italic" style={{ color: `color-mix(in oklab, ${h.color} 55%, white)` }}>
              {h.name}
            </div>
            <div className="text-[12px] font-semibold text-slate-300">{h.role}</div>
            <div className="mt-1 text-[12px] italic text-slate-400">“{h.motto}”</div>
          </div>
        </div>
        <div className="flex min-h-0 flex-col gap-4">
          <div>
            <Label className="mb-1.5">Nama pemain</Label>
            <NameField value={p.name} onChange={(name) => updateProfile({ name })} placeholder={heroOf(p.hero).name} />
          </div>
          <div className="hud clip-hud flex items-center gap-4 p-4">
            <div className="clip-hex grid h-16 w-[72px] shrink-0 place-items-center bg-gradient-to-b from-amber-300 to-amber-600 font-game text-3xl font-black text-navy-950">{lv.level}</div>
            <div className="min-w-0 flex-1">
              <div className="font-game text-lg font-extrabold text-amber-100">{titleOf(lv.level)}</div>
              <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-white/10">
                <div className="h-full rounded-full bg-gradient-to-r from-brand-500 to-med-400" style={{ width: `${Math.max(3, lv.pct * 100)}%` }} />
              </div>
              <div className="mt-1 text-[12px] text-slate-400">
                {lv.into} / {lv.need} XP menuju level {lv.level + 1}
              </div>
            </div>
            <div className="text-right">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">MedCoin</div>
              <MedCoin value={p.medcoin} size={20} className="text-xl text-amber-200" />
            </div>
          </div>
          <div>
            <Label className="mb-1.5">Pilih hero (sekaligus pionmu di papan)</Label>
            <HeroGrid value={p.hero} onPick={(hero) => updateProfile({ hero })} size={58} />
          </div>
          <div className="grid grid-cols-4 gap-2">
            {[
              ['Main', p.games],
              ['Menang', p.wins],
              ['Benar', p.correct],
              ['Lencana', p.badges.length],
            ].map(([k, v]) => (
              <div key={k} className="rounded-xl bg-white/[0.04] py-2 text-center ring-1 ring-inset ring-white/10">
                <div className="font-game text-xl font-black tabular-nums">{v}</div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">{k}</div>
              </div>
            ))}
          </div>
          <p className="text-[11.5px] text-slate-500">Profil, XP, dan MedCoin disimpan di perangkat ini. Hero hanya tampilan — tidak mengubah aturan permainan.</p>
        </div>
      </div>
    </Sheet>
  );
}

/* ======================= KOLEKSI ======================= */
function CollectionPanel({ initial }: { initial: 'hero' | 'disease' | 'case' | 'chance' }) {
  const [tab, setTab] = useState<string>(initial);
  const p = useProfile();
  const [disease, setDisease] = useState<string | null>(null);
  const [caseNo, setCaseNo] = useState<number | null>(null);
  return (
    <Sheet
      title="Koleksi"
      icon={<Users size={18} />}
      onBack={close}
      testId="panel-koleksi"
      tabs={[
        { id: 'hero', label: 'Hero' },
        { id: 'disease', label: '22 Penyakit' },
        { id: 'case', label: '22 Kasus Klinis' },
        { id: 'chance', label: '10 Kesempatan' },
      ]}
      tab={tab}
      onTab={setTab}
    >
      {tab === 'hero' && (
        <div className="grid h-full grid-cols-6 gap-3 p-5">
          {HEROES.map((h, i) => (
            <motion.div key={h.id} initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: i * 0.05 }} className={`relative flex flex-col overflow-hidden rounded-2xl ring-1 ring-inset ${p.hero === h.id ? 'ring-2' : 'ring-white/10'}`} style={{ background: `linear-gradient(180deg, ${h.color}40, #08182a 70%)`, ['--tw-ring-color' as string]: h.color }}>
              <div className="relative flex-1">
                <div className="absolute inset-0 hex-bg opacity-40" />
                <HeroImage pawn={h.id} full className="absolute inset-x-0 bottom-0 mx-auto h-full w-full" />
              </div>
              <div className="bg-navy-950/80 p-2.5 text-center">
                <div className="font-game text-[15px] font-black italic" style={{ color: `color-mix(in oklab, ${h.color} 55%, white)` }}>
                  {h.name}
                </div>
                <div className="truncate text-[10.5px] font-semibold text-slate-300">{h.role}</div>
                <GameButton size="sm" tone={p.hero === h.id ? 'ghost' : 'teal'} className="mt-2 w-full" onClick={() => updateProfile({ hero: h.id })} disabled={p.hero === h.id}>
                  {p.hero === h.id ? 'Dipakai' : 'Pakai'}
                </GameButton>
              </div>
            </motion.div>
          ))}
        </div>
      )}
      {tab === 'disease' && (
        <div className="grid grid-cols-6 gap-2.5 p-5">
          {DISEASES.map((d) => {
            const g = GROUPS[d.group];
            const m = p.mastered[d.id] ?? 0;
            return (
              <button key={d.id} onClick={() => (sfx.click(), setDisease(d.id))} className="press group relative overflow-hidden rounded-xl bg-paper text-navy-900 shadow-lg ring-1 ring-black/10" data-testid={`card-${d.id}`}>
                <div className="flex items-center gap-1 px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-white" style={{ background: g.color }}>
                  <OrganIcon id={g.icon} size={11} /> <span className="truncate">{g.short}</span>
                </div>
                <div className="grid h-[74px] place-items-center p-1.5">
                  <img src={diseaseArt(d.id)} alt="" className="h-full w-full object-contain transition group-hover:scale-110" draggable={false} />
                </div>
                <div className="px-1.5 pb-1.5 text-center">
                  <div className="line-clamp-2 min-h-[2.3em] font-game text-[12px] font-extrabold leading-tight">{d.name}</div>
                  <div className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-bold text-navy-700">
                    <Coin size={11} /> {d.price}
                  </div>
                </div>
                {m > 0 && (
                  <span className="absolute right-1 top-6 grid size-5 place-items-center rounded-full bg-green-500 text-white shadow" title={`Dijawab benar ${m}×`}>
                    <Check size={12} strokeWidth={4} />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
      {tab === 'case' && (
        <div className="grid grid-cols-6 gap-2.5 p-5">
          {CLINICAL_CASES.map((c) => (
            <button key={c.no} onClick={() => (sfx.card(), setCaseNo(c.no))} className="press group relative flex h-[132px] flex-col items-center justify-center gap-1.5 overflow-hidden rounded-xl bg-[linear-gradient(150deg,#2dd4bf,#0f766e_60%,#0b3b3a)] p-2 text-white shadow-lg ring-1 ring-white/20">
              <div className="absolute inset-1.5 rounded-lg border border-white/25" />
              <ClipboardPlus size={22} className="opacity-80" />
              <span className="grid size-11 place-items-center rounded-lg bg-white p-0.5">
                <img src={diseaseArt(c.diseaseId)} alt="" className="h-full w-full object-contain" draggable={false} />
              </span>
              <span className="line-clamp-2 text-center font-game text-[11.5px] font-extrabold leading-tight">
                #{c.no} {c.diseaseName}
              </span>
            </button>
          ))}
        </div>
      )}
      {tab === 'chance' && (
        <div className="grid grid-cols-5 gap-3 p-5">
          {CHANCE_CARDS.map((c) => (
            <div key={c.no} className="origin-top [&_.font-display]:text-[15px] [&_p]:leading-snug">
              <ChanceFace cardNo={c.no} />
            </div>
          ))}
        </div>
      )}

      <CardModal open={!!disease} onClose={() => setDisease(null)}>
        {disease && (
          <div className="w-[440px]">
            <DiseaseCard square={squareOfDisease(disease)} />
          </div>
        )}
      </CardModal>
      <CardModal open={caseNo != null} onClose={() => setCaseNo(null)}>
        {caseNo != null && <CaseViewer cardNo={caseNo} />}
      </CardModal>
    </Sheet>
  );
}

function CaseViewer({ cardNo }: { cardNo: number }) {
  const [flip, setFlip] = useState(false);
  const [reveal, setReveal] = useState(false);
  const [variant, setVariant] = useState(0);
  useEffect(() => {
    const t = setTimeout(() => setFlip(true), 250);
    return () => clearTimeout(t);
  }, []);
  return (
    <div className="w-[560px] space-y-2">
      <FlipCard kind="clinical" flipped={flip}>
        <CaseFace cardNo={cardNo} variant={variant} showAnswer={reveal} />
      </FlipCard>
      <div className="flex items-center gap-1.5" role="tablist" aria-label="Variasi soal">
        <span className="mr-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">Variasi soal</span>
        {Array.from({ length: CASE_VARIANTS }, (_, i) => (
          <button
            key={i}
            role="tab"
            aria-selected={variant === i}
            data-testid={`case-variant-${i + 1}`}
            onClick={() => {
              sfx.card();
              setVariant(i);
              setReveal(false);
            }}
            className={`press grid h-9 flex-1 place-items-center rounded-lg font-game text-[14px] font-extrabold ring-1 transition-colors ${
              variant === i ? 'bg-brand-400 text-navy-900 ring-brand-200' : 'bg-white/5 text-white ring-white/15 hover:bg-white/10'
            }`}
          >
            {i + 1}
          </button>
        ))}
      </div>
      <GameButton tone={reveal ? 'ghost' : 'gold'} className="w-full" icon={<Eye size={16} />} onClick={() => setReveal((r) => !r)}>
        {reveal ? 'Sembunyikan kunci jawaban' : 'Tampilkan kunci jawaban'}
      </GameButton>
    </div>
  );
}

export function CardModal({ open, onClose, children }: { open: boolean; onClose: () => void; children: React.ReactNode }) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[60] flex items-center justify-center bg-[#020812]/85 p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
          <motion.div initial={{ scale: 0.85, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.9, opacity: 0 }} transition={{ type: 'spring', stiffness: 320, damping: 26 }} className="relative max-h-full overflow-y-auto scrollbar-thin" onClick={(e) => e.stopPropagation()}>
            {children}
          </motion.div>
          <button onClick={onClose} className="press absolute right-4 top-4 grid size-10 place-items-center rounded-full bg-navy-900 ring-1 ring-white/20" aria-label="Tutup">
            <X size={20} />
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ======================= INVENTARIS ======================= */
function InventoryPanel() {
  const p = useProfile();
  const [tab, setTab] = useState('cards');
  const mastered = DISEASES.filter((d) => (p.mastered[d.id] ?? 0) > 0).length;
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <Sheet
      title="Inventaris"
      icon={<Backpack size={18} />}
      onBack={close}
      testId="panel-inventaris"
      tabs={[
        { id: 'cards', label: 'Kartu Dikuasai' },
        { id: 'badges', label: 'Lencana' },
        { id: 'aura', label: 'Aura' },
      ]}
      tab={tab}
      onTab={setTab}
      right={<MedCoin value={p.medcoin} size={18} className="text-amber-200" />}
    >
      {tab === 'cards' && (
        <div className="p-5">
          <div className="mb-3 flex items-center gap-3">
            <div className="font-game text-[15px] font-bold">
              {mastered}/22 kartu penyakit dikuasai
            </div>
            <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-white/10">
              <div className="h-full rounded-full bg-gradient-to-r from-brand-500 to-med-400" style={{ width: `${(mastered / 22) * 100}%` }} />
            </div>
            <span className="text-[12px] text-slate-400">Kuasai kartu dengan menjawab benar kasus klinisnya saat bermain.</span>
          </div>
          <div className="grid grid-cols-11 gap-2">
            {DISEASES.map((d) => {
              const m = p.mastered[d.id] ?? 0;
              const g = GROUPS[d.group];
              return (
                <div key={d.id} className={`relative flex flex-col items-center rounded-xl p-1.5 ring-1 ring-inset ${m ? 'bg-paper ring-black/10' : 'bg-white/[0.03] ring-white/10'}`} title={d.name}>
                  <div className="h-1 w-full rounded-full" style={{ background: m ? g.color : '#ffffff22' }} />
                  <img src={diseaseArt(d.id)} alt="" className={`mt-1 h-12 w-12 object-contain ${m ? '' : 'opacity-25 grayscale'}`} draggable={false} />
                  <div className={`mt-0.5 line-clamp-2 text-center font-game text-[9.5px] font-bold leading-tight ${m ? 'text-navy-900' : 'text-slate-500'}`}>{d.name}</div>
                  {m ? <span className="absolute -right-1 -top-1 rounded-full bg-green-500 px-1.5 font-game text-[10px] font-black text-white">×{m}</span> : <Lock size={11} className="absolute right-1 top-2.5 text-slate-500" />}
                </div>
              );
            })}
          </div>
        </div>
      )}
      {tab === 'badges' && (
        <div className="grid grid-cols-4 gap-3 p-5">
          {BADGES.map((b) => {
            const got = p.badges.includes(b.id);
            const Icon = (Icons as unknown as Record<string, React.ComponentType<{ size?: number }>>)[b.icon] ?? Icons.Award;
            return (
              <div key={b.id} className={`clip-hud flex items-center gap-3 p-4 ring-1 ring-inset ${got ? 'bg-[linear-gradient(135deg,#f5b83d33,#0f2a44)] ring-amber-300/40' : 'bg-white/[0.03] ring-white/10'}`}>
                <div className={`clip-hex grid h-14 w-16 shrink-0 place-items-center ${got ? 'bg-gradient-to-b from-amber-300 to-amber-600 text-navy-950' : 'bg-white/10 text-slate-500'}`}>
                  {got ? <Icon size={26} /> : <Lock size={20} />}
                </div>
                <div>
                  <div className={`font-game text-[15px] font-extrabold ${got ? 'text-amber-100' : 'text-slate-400'}`}>{b.name}</div>
                  <div className="text-[12px] text-slate-400">{b.desc}</div>
                </div>
              </div>
            );
          })}
        </div>
      )}
      {tab === 'aura' && (
        <div className="p-5">
          <p className="mb-3 text-[13px] text-slate-400">Aura mengubah warna panggung hologram di lobby. Tukarkan MedCoin hasil pertandingan.</p>
          <div className="grid grid-cols-6 gap-3">
            {AURAS.map((a) => {
              const own = p.auras.includes(a.id);
              const on = p.aura === a.id;
              const col = a.color || heroOf(p.hero).color;
              return (
                <div key={a.id} className={`flex flex-col items-center gap-2 rounded-2xl p-3 ring-1 ring-inset ${on ? 'bg-white/10 ring-white/40' : 'bg-white/[0.04] ring-white/10'}`}>
                  <div className="relative grid size-20 place-items-center">
                    <div className="absolute inset-0 rounded-full blur-md" style={{ background: `${col}66` }} />
                    <div className="relative size-16 rounded-full border-4" style={{ borderColor: col, boxShadow: `0 0 24px ${col}, inset 0 0 18px ${col}` }} />
                    <Sparkles className="absolute" style={{ color: col }} size={22} />
                  </div>
                  <div className="text-center font-game text-[13px] font-extrabold">{a.name}</div>
                  {own ? (
                    <GameButton size="sm" tone={on ? 'ghost' : 'teal'} className="w-full" disabled={on} onClick={() => updateProfile({ aura: a.id })}>
                      {on ? 'Dipakai' : 'Pakai'}
                    </GameButton>
                  ) : (
                    <GameButton
                      size="sm"
                      tone="gold"
                      className="w-full"
                      disabled={p.medcoin < a.price}
                      onClick={() => {
                        if (buyAura(a.id)) {
                          sfx.buy();
                          setMsg(`Aura ${a.name} terbuka!`);
                        }
                      }}
                    >
                      <Coin size={14} /> {a.price}
                    </GameButton>
                  )}
                </div>
              );
            })}
          </div>
          {msg && <div className="mt-3 text-center font-game font-bold text-amber-200">{msg}</div>}
        </div>
      )}
    </Sheet>
  );
}

/* ======================= STATISTIK ======================= */
function StatsPanel() {
  const p = useProfile();
  const total = p.correct + p.wrong;
  const tiles: [string, string | number, React.ReactNode][] = [
    ['Pertandingan', p.games, <Dices size={18} key="a" />],
    ['Kemenangan', p.wins, <Trophy size={18} key="b" />],
    ['Rasio menang', p.games ? `${Math.round((p.wins / p.games) * 100)}%` : '–', <Crown size={18} key="c" />],
    ['Jawaban benar', p.correct, <Check size={18} key="d" />],
    ['Akurasi', total ? `${Math.round((p.correct / total) * 100)}%` : '–', <BarChart3 size={18} key="e" />],
    ['Kekayaan terbaik', p.bestWealth.toLocaleString('id-ID'), <Coins size={18} key="f" />],
  ];
  return (
    <Sheet title="Statistik" icon={<BarChart3 size={18} />} onBack={close} testId="panel-statistik">
      <div className="grid grid-cols-[1.25fr_1fr] gap-5 p-5">
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-2.5">
            {tiles.map(([k, v, icon]) => (
              <div key={k} className="hud clip-hud-sm p-3">
                <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-brand-200/80">
                  {icon}
                  {k}
                </div>
                <div className="mt-1 font-game text-[28px] font-black tabular-nums leading-none">{v}</div>
              </div>
            ))}
          </div>
          <div className="hud clip-hud p-4">
            <Label className="mb-2">Akurasi per sistem organ</Label>
            <div className="space-y-1.5">
              {(Object.keys(GROUPS).map(Number) as GroupId[]).map((g) => {
                const G = GROUPS[g];
                const st = p.groupStats[g] ?? { c: 0, w: 0 };
                const n = st.c + st.w;
                const pct = n ? st.c / n : 0;
                return (
                  <div key={g} className="flex items-center gap-2 text-[12.5px]">
                    <span className="grid size-6 shrink-0 place-items-center rounded-md text-white" style={{ background: G.color }}>
                      <OrganIcon id={G.icon} size={13} />
                    </span>
                    <span className="w-32 truncate font-semibold">{G.name}</span>
                    <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-white/8">
                      <motion.div initial={{ width: 0 }} animate={{ width: `${pct * 100}%` }} className="h-full rounded-full" style={{ background: G.color }} />
                    </div>
                    <span className="w-16 text-right font-game font-bold tabular-nums text-slate-300">{n ? `${st.c}/${n}` : '–'}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
        <div className="hud clip-hud flex min-h-0 flex-col p-4">
          <Label className="mb-2">Pertandingan terakhir</Label>
          {p.history.length === 0 && <div className="grid flex-1 place-items-center text-center text-[13px] text-slate-400">Belum ada pertandingan. Tekan MAIN untuk memulai!</div>}
          <div className="space-y-1.5">
            {p.history.slice(0, 9).map((m) => (
              <div key={m.gameId} className="flex items-center gap-2.5 rounded-lg bg-white/[0.04] px-2.5 py-1.5 text-[12.5px]">
                <span className={`grid size-7 place-items-center rounded-md font-game font-black ${m.win ? 'bg-amber-400 text-navy-950' : 'bg-white/10'}`}>#{m.rank}</span>
                <div className="min-w-0 flex-1">
                  <div className="font-semibold">
                    {m.win ? 'Menang' : `Peringkat ${m.rank}`} · {m.players} pemain
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {new Date(m.at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })} · {m.mode === 'online' ? 'Online' : 'Satu perangkat'} · {m.correct} benar
                  </div>
                </div>
                <div className="text-right font-game text-[11.5px] font-bold">
                  <div className="text-brand-200">+{m.xp} XP</div>
                  <div className="text-amber-200">+{m.medcoin} MC</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </Sheet>
  );
}

/* ======================= PERINGKAT ======================= */
function LeaderboardPanel() {
  const lb = useLeaderboard();
  const [tab, setTab] = useState<'wins' | 'wealth' | 'correct'>('wins');
  const key = { wins: (e: (typeof lb.entries)[number]) => e.wins, wealth: (e: (typeof lb.entries)[number]) => e.bestWealth, correct: (e: (typeof lb.entries)[number]) => e.correct }[tab];
  const rows = [...lb.entries].sort((a, b) => key(b) - key(a) || b.games - a.games).slice(0, 20);
  const unit = { wins: 'menang', wealth: 'koin', correct: 'benar' }[tab];
  return (
    <Sheet
      title="Peringkat"
      icon={<Trophy size={18} />}
      onBack={close}
      testId="panel-peringkat"
      tabs={[
        { id: 'wins', label: 'Kemenangan' },
        { id: 'wealth', label: 'Kekayaan' },
        { id: 'correct', label: 'Jawaban Benar' },
      ]}
      tab={tab}
      onTab={(t) => setTab(t as typeof tab)}
      right={<span className="text-[12px] text-slate-400">Pemain di perangkat ini</span>}
    >
      {rows.length === 0 ? (
        <div className="grid h-full place-items-center text-center">
          <div>
            <Trophy size={48} className="mx-auto text-amber-300/60" />
            <div className="mt-3 font-game text-xl font-extrabold">Belum ada juara</div>
            <p className="mt-1 text-sm text-slate-400">Selesaikan pertandingan untuk mengisi papan peringkat.</p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-[1fr_1.3fr] gap-5 p-5">
          <div className="flex items-end justify-center gap-3 pb-2">
            {[rows[1], rows[0], rows[2]].map((r, i) =>
              r ? (
                <motion.div key={r.name} initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.1 * i }} className="flex w-[118px] flex-col items-center">
                  {i === 1 && <Crown className="mb-1 text-amber-300" size={28} />}
                  <HeroAvatar pawn={r.hero} size={i === 1 ? 72 : 58} />
                  <div className="mt-1.5 max-w-full truncate font-game text-[14px] font-extrabold">{r.name}</div>
                  <div className="font-game text-[13px] font-bold text-amber-200">
                    {key(r).toLocaleString('id-ID')} {unit}
                  </div>
                  <div className="clip-hud-sm mt-1.5 grid w-full place-items-start justify-center pt-2 font-game text-3xl font-black" style={{ height: i === 1 ? 120 : i === 0 ? 86 : 64, background: `linear-gradient(180deg, ${heroOf(r.hero).color}, #0b2036)` }}>
                    {i === 1 ? 1 : i === 0 ? 2 : 3}
                  </div>
                </motion.div>
              ) : (
                <div key={i} className="w-[118px]" />
              ),
            )}
          </div>
          <div className="space-y-1.5">
            {rows.map((r, i) => (
              <div key={r.name} className={`flex items-center gap-3 rounded-xl px-3 py-2 ring-1 ring-inset ${i < 3 ? 'bg-amber-400/10 ring-amber-300/25' : 'bg-white/[0.04] ring-white/8'}`}>
                <span className="w-6 text-center font-game text-lg font-black text-slate-300">{i + 1}</span>
                <HeroAvatar pawn={r.hero} size={32} />
                <span className="min-w-0 flex-1 truncate font-game font-bold">{r.name}</span>
                <span className="text-[11.5px] text-slate-400">{r.games} main</span>
                <span className="w-28 text-right font-game font-extrabold tabular-nums text-amber-200">
                  {key(r).toLocaleString('id-ID')} <span className="text-[11px] font-semibold text-slate-400">{unit}</span>
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </Sheet>
  );
}

/* ======================= PENGATURAN ======================= */
function SettingsPanel() {
  const prefs = usePrefs();
  const [confirm, setConfirm] = useState(false);
  return (
    <Sheet title="Setelan" icon={<Settings size={18} />} onBack={close} testId="panel-pengaturan">
      <div className="grid grid-cols-2 gap-5 p-5">
        <div className="hud clip-hud p-5">
          <Label className="mb-3">Suara</Label>
          <SoundSettings />
        </div>
        <div className="space-y-4">
          <div className="hud clip-hud p-5">
            <Label className="mb-2">Grafis lobby</Label>
            <div className="grid grid-cols-3 gap-1.5">
              <Choice value="high" current={prefs.graphics} onPick={(graphics) => setPrefs({ graphics })}>
                Tinggi
                <span className="block text-[11px] font-semibold text-slate-400">3D + efek cahaya</span>
              </Choice>
              <Choice value="low" current={prefs.graphics} onPick={(graphics) => setPrefs({ graphics })}>
                Hemat
                <span className="block text-[11px] font-semibold text-slate-400">3D ringan</span>
              </Choice>
              <Choice value="off" current={prefs.graphics} onPick={(graphics) => setPrefs({ graphics })}>
                2D
                <span className="block text-[11px] font-semibold text-slate-400">Tanpa 3D</span>
              </Choice>
            </div>
            <p className="mt-2 text-[11.5px] text-slate-500">Pilih Hemat atau 2D bila perangkat terasa panas atau lambat.</p>
          </div>
          <div className="hud clip-hud space-y-2 p-5">
            <Label className="mb-1">Lainnya</Label>
            <GameButton tone="ghost" className="w-full justify-start" icon={<Icons.Maximize size={16} />} onClick={enterFullscreenLandscape}>
              Layar penuh & kunci landscape
            </GameButton>
            <GameButton tone="ghost" className="w-full justify-start" icon={<Icons.GraduationCap size={16} />} onClick={() => setPrefs({ tutorialDone: false })}>
              {prefs.tutorialDone ? 'Tampilkan tutorial lagi di permainan berikutnya' : 'Tutorial akan tampil di permainan berikutnya'}
            </GameButton>
            {confirm ? (
              <div className="flex gap-2">
                <GameButton tone="danger" className="flex-1" onClick={() => (resetProfile(), setConfirm(false))}>
                  Ya, hapus progres
                </GameButton>
                <GameButton tone="ghost" onClick={() => setConfirm(false)}>
                  Batal
                </GameButton>
              </div>
            ) : (
              <GameButton tone="ghost" className="w-full justify-start" icon={<RotateCcw size={16} />} onClick={() => setConfirm(true)}>
                Atur ulang XP, MedCoin & statistik
              </GameButton>
            )}
          </div>
        </div>
      </div>
    </Sheet>
  );
}

/* ======================= MULTIPLAYER ======================= */
function ServerBadge({ health }: { health: boolean | null }) {
  return (
    <span className={`flex items-center gap-1.5 rounded-full px-3 py-1 font-game text-[12px] font-bold ring-1 ring-inset ${health ? 'bg-green-500/15 text-green-300 ring-green-400/30' : 'bg-white/8 text-slate-300 ring-white/15'}`}>
      {health ? <Wifi size={13} /> : <WifiOff size={13} />}
      {IS_PREVIEW ? 'Server multiplayer belum aktif' : health === null ? 'Memeriksa server…' : health ? 'Server online' : 'Server tidak terjangkau'}
    </span>
  );
}

function OfflineNote() {
  return (
    <div className="flex items-start gap-3 rounded-xl bg-amber-400/10 p-3.5 text-[13px] text-amber-100 ring-1 ring-inset ring-amber-300/30">
      <WifiOff size={18} className="mt-0.5 shrink-0" />
      <div>
        {IS_PREVIEW ? (
          <>Versi ini berjalan tanpa server multiplayer, jadi mode online belum aktif. Mode satu perangkat (tombol MAIN) dapat dimainkan sepenuhnya.</>
        ) : (
          <>
            Server multiplayer tidak dapat dihubungi di <span className="font-mono">{SERVER_URL}</span>. Mode satu perangkat tetap dapat dimainkan.
          </>
        )}
      </div>
    </div>
  );
}

function MultiplayerPanel() {
  const p = useProfile();
  const health = useServerHealth();
  const [max, setMax] = useState(4);
  const [settings, setSettings] = useState<GameSettings>(DEFAULT_SETTINGS);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const create = async () => {
    setErr(null);
    setBusy(true);
    sfx.unlock();
    const h = heroOf(p.hero);
    const r = await call('room:create', { name: displayName(p.name, h.id), avatar: h.avatar, pawn: h.id, maxPlayers: max, settings });
    setBusy(false);
    if (!r.ok) return setErr(r.error);
    setSession({ code: r.code, token: r.token, playerId: r.playerId });
    sfx.start();
    go(`/room/${r.code}`);
  };
  return (
    <Sheet title="Multiplayer" icon={<Globe size={18} />} onBack={close} testId="panel-multiplayer" right={<ServerBadge health={health} />}>
      <div className="grid grid-cols-[1fr_1.2fr] gap-5 p-5">
        <div className="hud clip-hud space-y-4 p-5">
          <Label>Kamu sebagai host</Label>
          <div className="flex items-center gap-3">
            <HeroAvatar pawn={p.hero} size={60} />
            <div className="min-w-0 flex-1">
              <NameField value={p.name} onChange={(name) => updateProfile({ name })} placeholder={heroOf(p.hero).name} />
            </div>
          </div>
          <HeroGrid value={p.hero} onPick={(hero) => updateProfile({ hero })} size={44} />
          <div>
            <Label className="mb-1.5">Maksimal pemain</Label>
            <div className="flex gap-1.5">
              {[2, 3, 4, 5, 6].map((n) => (
                <button key={n} onClick={() => (sfx.click(), setMax(n))} className={`press clip-hud-sm h-11 flex-1 font-game text-lg font-black ${max === n ? 'bg-brand-400 text-navy-950' : 'bg-white/[0.06] ring-1 ring-inset ring-white/12'}`}>
                  {n}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="flex flex-col gap-4">
          <div className="hud clip-hud p-5">
            <MatchSettings settings={settings} onChange={setSettings} />
          </div>
          {health === false && <OfflineNote />}
          {err && <div className="rounded-xl bg-red-500/15 px-4 py-2.5 text-sm text-red-100 ring-1 ring-red-400/30">{err}</div>}
          <GameButton tone="gold" size="lg" className="mt-auto w-full" disabled={busy || health === false} onClick={create} icon={<Icons.Plus size={20} />} testId="create-room">
            {busy ? 'Menghubungkan…' : 'BUAT ROOM'}
          </GameButton>
        </div>
      </div>
    </Sheet>
  );
}

function JoinPanel() {
  const p = useProfile();
  const health = useServerHealth();
  const session = getSession();
  const [code, setCode] = useState(() => new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('kode')?.toUpperCase() ?? '');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const join = async () => {
    setErr(null);
    if (code.trim().length < 5) return setErr('Masukkan kode room 5 karakter.');
    setBusy(true);
    sfx.unlock();
    const h = heroOf(p.hero);
    const r = await call('room:join', { name: displayName(p.name, h.id), avatar: h.avatar, pawn: h.id, code: code.trim().toUpperCase() });
    setBusy(false);
    if (!r.ok) return setErr(r.error);
    setSession({ code: r.code, token: r.token, playerId: r.playerId });
    sfx.start();
    go(`/room/${r.code}`);
  };
  return (
    <Sheet title="Gabung Room" icon={<DoorOpen size={18} />} onBack={close} testId="panel-room" right={<ServerBadge health={health} />}>
      <div className="grid grid-cols-[1.2fr_1fr] gap-5 p-5">
        <div className="hud clip-hud flex flex-col items-center justify-center gap-4 p-6">
          <KeyRound size={40} className="text-brand-300" />
          <Label>Kode room dari host</Label>
          <input
            className="clip-hud h-20 w-[360px] bg-navy-950/80 text-center font-mono text-[46px] font-black uppercase tracking-[0.4em] text-white outline-none ring-2 ring-inset ring-brand-300/40 placeholder:text-slate-600 focus:ring-brand-300"
            value={code}
            maxLength={5}
            placeholder="•••••"
            onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
            onKeyDown={(e) => e.key === 'Enter' && join()}
            data-testid="code-input"
          />
          {session && (
            <button onClick={() => go(`/room/${session.code}`)} className="press rounded-full bg-amber-400/15 px-4 py-1.5 font-game text-sm font-bold text-amber-100 ring-1 ring-amber-300/40">
              ▶ Kembali ke room {session.code}
            </button>
          )}
        </div>
        <div className="flex flex-col gap-4">
          <div className="hud clip-hud space-y-3 p-5">
            <Label>Bergabung sebagai</Label>
            <div className="flex items-center gap-3">
              <HeroAvatar pawn={p.hero} size={52} />
              <div className="min-w-0 flex-1">
                <NameField value={p.name} onChange={(name) => updateProfile({ name })} placeholder={heroOf(p.hero).name} />
              </div>
            </div>
            <HeroGrid value={p.hero} onPick={(hero) => updateProfile({ hero })} size={40} />
            <p className="text-[11.5px] text-slate-500">Bila hero sudah dipakai pemain lain, server memilihkan hero lain yang tersedia — kamu dapat menggantinya di lobby room.</p>
          </div>
          {health === false && <OfflineNote />}
          {err && <div className="rounded-xl bg-red-500/15 px-4 py-2.5 text-sm text-red-100 ring-1 ring-red-400/30">{err}</div>}
          <GameButton tone="teal" size="lg" className="mt-auto w-full" disabled={busy || health === false} onClick={join} icon={<Icons.LogIn size={20} />} testId="join-room">
            {busy ? 'Menghubungkan…' : 'GABUNG'}
          </GameButton>
        </div>
      </div>
    </Sheet>
  );
}

/* ======================= PANDUAN ======================= */
const GUIDE: { id: string; title: string; icon: React.ReactNode; body: React.ReactNode }[] = [
  {
    id: 'mulai',
    title: 'Persiapan',
    icon: <Users size={20} />,
    body: (
      <Bullets
        items={[
          ['2–6 pemain', 'Masing-masing mendapat 1.500 koin dan satu pion di petak Mulai.'],
          ['Kartu diacak', '22 kartu kasus klinis dan 10 kartu kesempatan ditumpuk terpisah. Tiap kartu kasus punya 5 variasi soal yang keluar bergiliran secara acak.'],
          ['Urutan main', 'Semua melempar dua dadu — lemparan tertinggi memulai, lalu searah jarum jam.'],
        ]}
      />
    ),
  },
  {
    id: 'giliran',
    title: 'Giliran',
    icon: <Dices size={20} />,
    body: (
      <Bullets
        items={[
          ['Lempar 2 dadu', 'Pion maju sesuai total mata dadu, lalu tindakan ditentukan petak tujuan.'],
          ['Dadu kembar', 'Lempar sekali lagi. Kembar tiga kali berturut-turut → masuk Ruang Isolasi.'],
          ['Akhiri giliran', 'Kelola aset (bangun, gadai, tebus) sebelum mengakhiri giliran.'],
        ]}
      />
    ),
  },
  {
    id: 'petak',
    title: 'Petak Papan',
    icon: <Flag size={20} />,
    body: (
      <div className="grid grid-cols-2 gap-2">
        {(
          [
            [<OrganIcon id="heart" size={18} key="1" />, '#e5484d', 'Penyakit (22)', 'Belum dimiliki: jawab kasusnya. Benar → boleh beli. Salah → tidak bisa beli giliran ini.'],
            [<Coins size={18} key="2" />, '#f5a524', 'Milik lawan', 'Bayar sewa. Boleh jawab kasus: benar → sewa dipotong 50%, salah → sewa penuh.'],
            [<Microscope size={18} key="3" />, '#0369a1', 'Laboratorium (4)', 'Harga 200. Sewa 25 / 50 / 100 / 200 sesuai jumlah lab dimiliki.'],
            [<ScanLine size={18} key="4" />, '#4338ca', 'Fasilitas (2)', 'Harga 150. Sewa 4 × mata dadu, atau 10 × bila memiliki keduanya.'],
            [<ClipboardPlus size={18} key="5" />, '#0f766e', 'Kasus Klinis (3)', 'Benar +50 koin dari bank, salah bayar 25 koin.'],
            [<HelpCircle size={18} key="6" />, '#2563eb', 'Kesempatan (3)', 'Ambil kartu kesempatan, perintah dijalankan otomatis.'],
            [<Receipt size={18} key="7" />, '#b91c1c', 'Biaya (2)', 'Biaya Praktikum 200, Biaya Ujian 100 — dibayar ke bank.'],
            [<Flag size={18} key="8" />, '#0d9488', 'Mulai', 'Melewati atau berhenti di Mulai: +200 koin.'],
            [<Coffee size={18} key="9" />, '#15803d', 'Istirahat Jaga', 'Hanya beristirahat — tidak mendapat dan tidak membayar.'],
            [<Siren size={18} key="10" />, '#991b1b', 'Masuk Isolasi', 'Langsung ke Ruang Isolasi tanpa melewati Mulai.'],
          ] as const
        ).map(([icon, color, t, d]) => (
          <div key={t} className="flex gap-2.5 rounded-xl bg-white/[0.04] p-2.5 ring-1 ring-inset ring-white/8">
            <span className="grid size-9 shrink-0 place-items-center rounded-lg text-white" style={{ background: color }}>
              {icon}
            </span>
            <div>
              <div className="font-game text-[13.5px] font-extrabold">{t}</div>
              <div className="text-[12px] leading-snug text-slate-400">{d}</div>
            </div>
          </div>
        ))}
      </div>
    ),
  },
  {
    id: 'isolasi',
    title: 'Ruang Isolasi',
    icon: <ShieldAlert size={20} />,
    body: (
      <Bullets
        items={[
          ['Masuk bila', 'Mendarat di Masuk Isolasi, mendapat kartu yang memerintahkannya, atau dadu kembar 3× berturut-turut.'],
          ['Keluar dengan', 'Bayar 50 koin · kartu Bebas Isolasi · jawab benar satu kasus klinis · dadu kembar.'],
          ['Batas 3 giliran', 'Gagal pada giliran ketiga → wajib bayar 50 koin lalu bergerak.'],
        ]}
      />
    ),
  },
  {
    id: 'bangun',
    title: 'Modul & Sertifikat',
    icon: <Layers size={20} />,
    body: (
      <div className="space-y-3">
        <Bullets
          items={[
            ['Sewa dasar', '10% harga beli. Kuasai satu kelompok sistem organ → 20%.'],
            ['Modul Pemahaman', 'Boleh dibangun setelah menguasai kelompok. Tiap modul +20% harga beli; 4 modul = 100%. Bangun merata.'],
            ['Sertifikat Kompetensi', 'Tukar 4 modul (gratis) → sewa 150% harga beli.'],
          ]}
        />
        <div className="grid grid-cols-4 gap-1.5">
          {[
            ['Kelompok 1–2', 50],
            ['Kelompok 3–4', 100],
            ['Kelompok 5–6', 150],
            ['Kelompok 7–8', 200],
          ].map(([k, v]) => (
            <div key={k} className="rounded-lg bg-white/[0.05] py-2 text-center ring-1 ring-inset ring-white/10">
              <div className="text-[11px] font-semibold text-slate-400">{k}</div>
              <div className="font-game font-black text-amber-200">{v} / modul</div>
            </div>
          ))}
        </div>
      </div>
    ),
  },
  {
    id: 'gadai',
    title: 'Gadai & Bangkrut',
    icon: <Lock size={20} />,
    body: (
      <Bullets
        items={[
          ['Gadai', 'Petak digadaikan ke bank sebesar 50% harga beli; petak tergadai tidak menghasilkan sewa.'],
          ['Tebus', 'Bayar harga gadai + 10%.'],
          ['Bangkrut', 'Tidak mampu membayar meski seluruh aset digadaikan/dijual. Aset diserahkan ke penagih atau bank.'],
        ]}
        icon={<Skull size={16} />}
      />
    ),
  },
  {
    id: 'menang',
    title: 'Cara Menang',
    icon: <Trophy size={20} />,
    body: (
      <Bullets
        items={[
          ['Mode standar', 'Pemain terakhir yang bertahan menjadi pemenang.'],
          ['Mode singkat', 'Saat waktu habis: kekayaan terbesar menang (koin + harga petak + modul + sertifikat).'],
          ['Jika seri', 'Pemain dengan jawaban benar terbanyak menang.'],
        ]}
      />
    ),
  },
];

function Bullets({ items, icon }: { items: [string, string][]; icon?: React.ReactNode }) {
  return (
    <div className="space-y-2">
      {items.map(([t, d], i) => (
        <motion.div key={t} initial={{ x: 16, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: i * 0.06 }} className="flex items-start gap-3 rounded-xl bg-white/[0.04] p-3 ring-1 ring-inset ring-white/8">
          <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-brand-400/20 font-game text-[13px] font-black text-brand-100">{icon ?? i + 1}</span>
          <div>
            <div className="font-game text-[15px] font-extrabold">{t}</div>
            <div className="text-[13px] leading-snug text-slate-300">{d}</div>
          </div>
        </motion.div>
      ))}
    </div>
  );
}

function GuidePanel() {
  const [i, setI] = useState(0);
  const g = GUIDE[i];
  return (
    <Sheet title="Panduan" icon={<BookOpen size={18} />} onBack={close} testId="panel-panduan">
      <div className="grid h-full grid-cols-[220px_1fr] gap-4 p-5">
        <div className="space-y-1.5">
          {GUIDE.map((x, k) => (
            <button key={x.id} onClick={() => (sfx.click(), setI(k))} className={`press clip-hud-sm flex w-full items-center gap-2.5 px-3 py-2.5 text-left font-game text-[14px] font-bold transition ${k === i ? 'bg-brand-400 text-navy-950' : 'bg-white/[0.05] text-slate-200 ring-1 ring-inset ring-white/10 hover:bg-white/10'}`}>
              {x.icon}
              {x.title}
            </button>
          ))}
        </div>
        <div className="hud clip-hud flex min-h-0 flex-col p-5">
          <AnimatePresence mode="wait">
            <motion.div key={g.id} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12 }} className="flex min-h-0 flex-1 flex-col">
              <div className="mb-3 flex items-center gap-3">
                <span className="grid size-11 place-items-center rounded-xl bg-brand-400/20 text-brand-100">{g.icon}</span>
                <h3 className="font-game text-[24px] font-black italic">{g.title}</h3>
                <span className="ml-auto font-game text-sm font-bold text-slate-400">
                  {i + 1}/{GUIDE.length}
                </span>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto scrollbar-thin pr-1">{g.body}</div>
            </motion.div>
          </AnimatePresence>
          <div className="mt-3 flex justify-between">
            <GameButton tone="ghost" size="sm" disabled={i === 0} onClick={() => setI(i - 1)} icon={<Icons.ChevronLeft size={16} />}>
              Sebelumnya
            </GameButton>
            {i < GUIDE.length - 1 ? (
              <GameButton tone="teal" size="sm" onClick={() => setI(i + 1)}>
                Berikutnya <Icons.ChevronRight size={16} />
              </GameButton>
            ) : (
              <GameButton tone="gold" size="sm" onClick={() => go('/main/lokal')} icon={<Icons.Play size={14} fill="currentColor" />}>
                Main sekarang
              </GameButton>
            )}
          </div>
        </div>
      </div>
    </Sheet>
  );
}

/* ======================= TENTANG ======================= */
function AboutPanel() {
  return (
    <Sheet title="Tentang" icon={<Info size={18} />} onBack={close} testId="panel-tentang">
      <div className="grid grid-cols-[1fr_1.15fr] gap-5 p-5">
        <div className="space-y-3">
          <div className="hud clip-hud p-5">
            <div className="font-game text-[28px] font-black italic">
              PATHO<span className="text-gradient">POLY</span>
            </div>
            <p className="mt-2 text-[13.5px] leading-relaxed text-slate-300">
              Permainan papan edukasi kedokteran untuk 2–6 pemain (±60 menit) yang mengadaptasi konsep Monopoli. Petak properti diganti 22 penyakit dari 8 sistem organ, dan setiap keputusan
              dikaitkan dengan kasus klinis patofisiologi — belajar sambil bersaing.
            </p>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {[
              ['Mahasiswa kedokteran', <Icons.GraduationCap size={20} key="a" />],
              ['Kelompok belajar', <Users size={20} key="b" />],
              ['Institusi pendidikan', <Icons.School size={20} key="c" />],
            ].map(([t, icon]) => (
              <div key={t as string} className="flex flex-col items-center gap-1.5 rounded-xl bg-white/[0.04] p-3 text-center ring-1 ring-inset ring-white/10">
                <span className="text-brand-300">{icon}</span>
                <span className="font-game text-[12.5px] font-bold">{t}</span>
              </div>
            ))}
          </div>
          <div className="hud clip-hud p-4 text-[12.5px] leading-relaxed text-slate-300">
            Dikembangkan oleh tim mahasiswa Fakultas Kedokteran Universitas Pembangunan Nasional “Veteran” Jawa Timur melalui Program Kreativitas Mahasiswa skema Kewirausahaan (PKM-K). Ringkasan
            mekanisme penyakit disusun berdasarkan buku ajar patologi (Kumar, Abbas dan Aster, 2023). PATHOPOLY adalah media belajar pelengkap, bukan pengganti buku ajar atau pedoman klinis.
          </div>
          <div className="hud clip-hud p-4 text-[12.5px] leading-relaxed text-slate-300">
            <Label className="mb-1">Isi satu set</Label>
            Papan 40 petak · 22 kartu penyakit · 22 kartu kasus klinis (masing-masing 5 variasi soal) · 10 kartu kesempatan · 6 pion · 2 dadu · 32 token Modul Pemahaman · 12 token Sertifikat Kompetensi.
          </div>
        </div>
        <div className="hud clip-hud p-4 text-[12px] leading-relaxed text-slate-400" id="kredit-musik">
          <Label className="mb-1">Kredit musik</Label>
          Musik latar: <span className="font-semibold text-slate-200">Mars Bela Negara</span>, cipt. Dharma Oratmangun, diaransemen untuk piano oleh tim PATHOPOLY berdasarkan not angka resmi Kementerian Pertahanan RI. Suara
          piano: “Splendid Grand Piano” (domain publik) dari MuseScore General SoundFont (MIT). Tema instrumental PATHOPOLY disintesis langsung di peramban.
        </div>
        <div className="hud clip-hud p-4" id="kredit-ilustrasi">
          <Label className="mb-1">Kredit ilustrasi</Label>
          <p className="mb-2 text-[12px] text-slate-400">
            Ilustrasi organ dan penyakit:{' '}
            <a className="text-brand-300 underline" href={ART_AUTHOR.url} target="_blank" rel="noreferrer">
              {ART_AUTHOR.name}
            </a>{' '}
            oleh Servier, lisensi{' '}
            <a className="text-brand-300 underline" href={ART_LICENSE.url} target="_blank" rel="noreferrer">
              {ART_LICENSE.name}
            </a>
            . Gambar dipotong, diperkecil, dan dikonversi; ilustrasi nyamuk dipakai sebagai simbol umum vektor DBD. Karakter 3D dibuat khusus untuk PATHOPOLY.
          </p>
          <div className="grid grid-cols-2 gap-1.5">
            {DISEASES.map((d) => (
              <a key={d.id} href={ART_CREDITS[d.id]?.source} target="_blank" rel="noreferrer" className="flex items-center gap-2 rounded-lg bg-white/[0.04] p-1.5 text-[11.5px] ring-1 ring-inset ring-white/8 hover:bg-white/[0.08]">
                <span className="grid size-8 shrink-0 place-items-center rounded-md bg-white p-0.5">
                  <img src={diseaseArt(d.id)} alt="" loading="lazy" className="h-full w-full object-contain" />
                </span>
                <span className="min-w-0">
                  <span className="block truncate font-semibold text-slate-200">{d.name}</span>
                  <span className="block truncate text-[10.5px] text-slate-500">“{ART_CREDITS[d.id]?.title}”</span>
                </span>
              </a>
            ))}
          </div>
        </div>
      </div>
    </Sheet>
  );
}
