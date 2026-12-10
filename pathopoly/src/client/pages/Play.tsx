import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, Check, ClipboardCheck, Copy, Crown, LogIn, Minus, Plus, Play, Plus as PlusIcon, Smartphone, Timer, Users, UserX, Wifi, WifiOff } from 'lucide-react';
import { PageShell } from '../components/Site';
import { ProfilePicker, type Profile } from '../components/ProfilePicker';
import { PawnToken } from '../components/Brand';
import { AVATARS, PAWNS, PLAYER_COLORS } from '../../engine/pieces';
import type { AnswerMode, GameMode, Settings } from '../../engine/types';
import { go } from '../lib/router';
import { getPrefs, setPrefs } from '../lib/prefs';
import { newLocalGame } from '../lib/local';
import { call, getSession, setSession, useNet, useServerHealth, leaveRoom, SERVER_URL, IS_PREVIEW } from '../lib/net';
import type { RoomView } from '../../shared/protocol';
import { sfx } from '../lib/sound';

export function PlayMenu() {
  const health = useServerHealth();
  const session = getSession();
  return (
    <PageShell>
      <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
        <h1 className="font-display text-4xl font-extrabold sm:text-5xl">Pilih mode bermain</h1>
        <p className="mt-3 text-lg text-slate-400">2–6 pemain · sekitar 60 menit (mode singkat ±45 menit)</p>
        {session && (
          <button onClick={() => go(`/room/${session.code}`)} className="mt-6 inline-flex items-center gap-2 rounded-full bg-amber-400/10 px-4 py-2 text-sm font-semibold text-amber-200 ring-1 ring-amber-300/30 hover:bg-amber-400/20">
            ▶ Kembali ke room {session.code}
          </button>
        )}
        <div className="mt-10 grid gap-5 md:grid-cols-2">
          <ModeCard
            icon={<Wifi size={28} />}
            title="Online dengan kode room"
            body="Setiap pemain bermain dari perangkatnya sendiri. Buat room baru atau bergabung menggunakan kode dari temanmu."
            accent="from-brand-500/30"
            badge={IS_PREVIEW ? 'Perlu server' : health === null ? 'Memeriksa server…' : health ? 'Server online' : 'Server belum tersedia'}
            badgeOk={!!health}
          >
            <div className="grid grid-cols-2 gap-2">
              <button className="btn-primary" onClick={() => go('/main/buat')} disabled={health === false}>
                <PlusIcon size={18} /> Buat room
              </button>
              <button className="btn-ghost" onClick={() => go('/main/gabung')} disabled={health === false}>
                <LogIn size={18} /> Gabung
              </button>
            </div>
            {health === false &&
              (IS_PREVIEW ? (
                <p className="mt-3 text-xs text-amber-200/80">
                  Ini versi pratinjau tanpa server. Mode online aktif setelah PATHOPOLY di-deploy ke hosting (lihat panduan deployment). Sementara itu, coba mode satu perangkat.
                </p>
              ) : (
                <p className="mt-3 text-xs text-amber-200/80">
                  Server multiplayer tidak dapat dihubungi di <span className="font-mono">{SERVER_URL}</span>. Mode satu perangkat tetap dapat dimainkan.
                </p>
              ))}
          </ModeCard>
          <ModeCard icon={<Smartphone size={28} />} title="Satu perangkat (pass-and-play)" body="Semua pemain bergantian memakai satu HP/tablet/laptop. Cocok untuk belajar kelompok. Tidak perlu internet." accent="from-amber-400/25">
            <button className="btn-gold w-full" onClick={() => go('/main/lokal')}>
              <Users size={18} /> Atur pemain
            </button>
          </ModeCard>
        </div>
      </div>
    </PageShell>
  );
}

function ModeCard({ icon, title, body, accent, children, badge, badgeOk }: { icon: React.ReactNode; title: string; body: string; accent: string; children: React.ReactNode; badge?: string; badgeOk?: boolean }) {
  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className={`flex flex-col rounded-3xl bg-gradient-to-br ${accent} to-white/[0.02] p-7 ring-1 ring-white/12`}>
      <div className="flex items-start justify-between">
        <div className="grid size-14 place-items-center rounded-2xl bg-white/10 ring-1 ring-white/15">{icon}</div>
        {badge && (
          <span className={`chip ${badgeOk ? 'bg-green-500/15 text-green-300' : 'bg-white/8 text-slate-300'}`}>
            {badgeOk ? <Wifi size={12} /> : <WifiOff size={12} />} {badge}
          </span>
        )}
      </div>
      <h2 className="mt-5 font-display text-2xl font-bold">{title}</h2>
      <p className="mt-2 flex-1 text-slate-300">{body}</p>
      <div className="mt-6">{children}</div>
    </motion.div>
  );
}

/* ---------------- Pengaturan permainan ---------------- */
export function SettingsEditor({ settings, onChange, disabled }: { settings: Settings; onChange: (s: Settings) => void; disabled?: boolean }) {
  const Opt = <T extends string>({ value, current, set, title, desc }: { value: T; current: T; set: (v: T) => void; title: string; desc: string }) => (
    <button
      type="button"
      disabled={disabled}
      onClick={() => set(value)}
      className={`rounded-2xl p-3.5 text-left ring-1 transition ${current === value ? 'bg-brand-500/15 ring-brand-400' : 'bg-white/5 ring-white/10 hover:bg-white/8'} disabled:cursor-default`}
    >
      <div className="flex items-center gap-2 font-semibold">
        <span className={`grid size-4 place-items-center rounded-full ring-2 ${current === value ? 'bg-brand-400 ring-brand-400' : 'ring-white/30'}`}>{current === value && <Check size={10} className="text-navy-950" strokeWidth={4} />}</span>
        {title}
      </div>
      <div className="mt-1 pl-6 text-xs text-slate-400">{desc}</div>
    </button>
  );
  return (
    <div className="space-y-4">
      <div>
        <div className="mb-2 text-sm font-semibold text-slate-300">Mode permainan</div>
        <div className="grid gap-2 sm:grid-cols-2">
          <Opt<GameMode> value="standard" current={settings.mode} set={(mode) => onChange({ ...settings, mode })} title="Standar (±60 menit)" desc="Pemain terakhir yang bertahan menang." />
          <Opt<GameMode> value="short" current={settings.mode} set={(mode) => onChange({ ...settings, mode })} title="Singkat" desc="Saat waktu habis, kekayaan terbesar menang." />
        </div>
        {settings.mode === 'short' && (
          <div className="mt-2 flex items-center gap-3 rounded-2xl bg-white/5 px-3.5 py-2.5 ring-1 ring-white/10">
            <Timer size={16} className="text-brand-300" />
            <span className="text-sm">Batas waktu</span>
            <div className="ml-auto flex items-center gap-2">
              <button type="button" disabled={disabled} className="grid size-8 place-items-center rounded-lg bg-white/10" onClick={() => onChange({ ...settings, shortMinutes: Math.max(15, settings.shortMinutes - 5) })} aria-label="Kurangi waktu">
                <Minus size={14} />
              </button>
              <span className="w-16 text-center font-bold tabular-nums">{settings.shortMinutes} mnt</span>
              <button type="button" disabled={disabled} className="grid size-8 place-items-center rounded-lg bg-white/10" onClick={() => onChange({ ...settings, shortMinutes: Math.min(120, settings.shortMinutes + 5) })} aria-label="Tambah waktu">
                <Plus size={14} />
              </button>
            </div>
          </div>
        )}
      </div>
      <div>
        <div className="mb-2 text-sm font-semibold text-slate-300">Cara menilai jawaban kasus klinis</div>
        <div className="grid gap-2 sm:grid-cols-2">
          <Opt<AnswerMode>
            value="examiner"
            current={settings.answerMode}
            set={(answerMode) => onChange({ ...settings, answerMode })}
            title="Penguji (aturan asli)"
            desc="Ketik/ucapkan jawaban; pemain di sebelah kiri menilai dengan kunci."
          />
          <Opt<AnswerMode> value="choice" current={settings.answerMode} set={(answerMode) => onChange({ ...settings, answerMode })} title="Pilihan ganda" desc="4 pilihan dari kunci kartu lain, dinilai otomatis." />
        </div>
      </div>
    </div>
  );
}

const DEFAULT_SETTINGS: Settings = { mode: 'standard', shortMinutes: 45, answerMode: 'examiner' };

/* ---------------- Setup lokal ---------------- */
export function LocalSetup() {
  const NAMES = ['Rani', 'Bima', 'Sekar', 'Dimas', 'Laras', 'Fajar'];
  const [count, setCount] = useState(2);
  const [players, setPlayers] = useState<Profile[]>(() =>
    Array.from({ length: 6 }, (_, i) => ({ name: i === 0 && getPrefs().lastName ? getPrefs().lastName : NAMES[i], avatar: AVATARS[i], pawn: PAWNS[i].id })),
  );
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [editing, setEditing] = useState<number | null>(null);
  const active = players.slice(0, count);
  const valid = active.every((p) => p.name.trim()) && new Set(active.map((p) => p.pawn)).size === count;

  const start = () => {
    sfx.unlock();
    newLocalGame(
      active.map((p, i) => ({ id: `p${i + 1}`, name: p.name.trim().slice(0, 18), avatar: p.avatar, pawn: p.pawn })),
      settings,
    );
    go('/lokal');
  };

  return (
    <PageShell>
      <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        <button onClick={() => go('/main')} className="mb-6 inline-flex items-center gap-1.5 text-sm text-slate-400 hover:text-white">
          <ArrowLeft size={16} /> Kembali
        </button>
        <h1 className="font-display text-3xl font-extrabold sm:text-4xl">Satu perangkat</h1>
        <p className="mt-2 text-slate-400">Atur jumlah pemain, nama, avatar, dan pion. Perangkat dioper bergantian sesuai giliran.</p>

        <div className="mt-8 rounded-3xl glass p-5 sm:p-7">
          <div className="flex flex-wrap items-center gap-3">
            <div className="font-semibold">Jumlah pemain</div>
            <div className="ml-auto flex gap-1.5">
              {[2, 3, 4, 5, 6].map((n) => (
                <button key={n} onClick={() => setCount(n)} className={`size-11 rounded-xl font-display text-lg font-bold transition ${count === n ? 'bg-brand-500 text-navy-950' : 'bg-white/5 ring-1 ring-white/10 hover:bg-white/10'}`}>
                  {n}
                </button>
              ))}
            </div>
          </div>
          <div className="mt-5 grid gap-2.5 sm:grid-cols-2">
            {active.map((p, i) => (
              <button key={i} onClick={() => setEditing(i)} className="flex items-center gap-3 rounded-2xl bg-white/5 p-3 text-left ring-1 ring-white/10 transition hover:bg-white/10">
                <div className="grid size-11 place-items-center rounded-full text-2xl" style={{ background: PLAYER_COLORS[i] }}>
                  {p.avatar}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs text-slate-400">Pemain {i + 1}</div>
                  <div className="truncate font-semibold">{p.name || <i className="text-red-300">Nama kosong</i>}</div>
                </div>
                <PawnToken pawn={p.pawn} color={PLAYER_COLORS[i]} size={30} />
              </button>
            ))}
          </div>
          {!valid && <p className="mt-3 text-sm text-amber-200">Setiap pemain perlu nama dan pion yang berbeda.</p>}
        </div>

        <div className="mt-5 rounded-3xl glass p-5 sm:p-7">
          <SettingsEditor settings={settings} onChange={setSettings} />
        </div>

        <button className="btn-primary mt-6 w-full py-4 text-lg font-extrabold" disabled={!valid} onClick={start}>
          <Play size={20} fill="currentColor" /> Mulai permainan
        </button>
      </div>

      <AnimatePresence>
        {editing !== null && (
          <motion.div className="fixed inset-0 z-50 flex items-end justify-center bg-navy-950/70 backdrop-blur-sm sm:items-center sm:p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setEditing(null)}>
            <motion.div initial={{ y: 40 }} animate={{ y: 0 }} exit={{ y: 40 }} className="max-h-[92dvh] w-full overflow-y-auto rounded-t-3xl bg-navy-900 p-5 ring-1 ring-white/10 sm:max-w-xl sm:rounded-3xl sm:p-6" onClick={(e) => e.stopPropagation()}>
              <h3 className="mb-4 font-display text-xl font-bold">Pemain {editing + 1}</h3>
              <ProfilePicker
                value={players[editing]}
                color={PLAYER_COLORS[editing]}
                takenPawns={active.filter((_, k) => k !== editing).map((p) => p.pawn)}
                onChange={(v) => setPlayers((ps) => ps.map((x, k) => (k === editing ? v : x)))}
              />
              <button
                className="btn-primary mt-5 w-full"
                onClick={() => {
                  if (editing === 0) setPrefs({ lastName: players[0].name });
                  setEditing(null);
                }}
              >
                Simpan
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </PageShell>
  );
}

/* ---------------- Buat / gabung room online ---------------- */
export function OnlineEntry({ mode }: { mode: 'create' | 'join' }) {
  const prefs = getPrefs();
  const [profile, setProfile] = useState<Profile>({ name: prefs.lastName, avatar: prefs.lastAvatar, pawn: prefs.lastPawn });
  const [code, setCode] = useState(() => new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('kode') ?? '');
  const [maxPlayers, setMaxPlayers] = useState(4);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setError(null);
    if (!profile.name.trim()) return setError('Isi nama pemain terlebih dahulu.');
    if (mode === 'join' && code.trim().length < 5) return setError('Masukkan kode room 5 karakter.');
    setBusy(true);
    sfx.unlock();
    setPrefs({ lastName: profile.name.trim(), lastAvatar: profile.avatar, lastPawn: profile.pawn });
    const res = mode === 'create' ? await call('room:create', { ...profile, maxPlayers, settings }) : await call('room:join', { ...profile, code: code.trim().toUpperCase() });
    setBusy(false);
    if (!res.ok) return setError(res.error);
    setSession({ code: res.code, token: res.token, playerId: res.playerId });
    go(`/room/${res.code}`);
  };

  return (
    <PageShell>
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <button onClick={() => go('/main')} className="mb-6 inline-flex items-center gap-1.5 text-sm text-slate-400 hover:text-white">
          <ArrowLeft size={16} /> Kembali
        </button>
        <h1 className="font-display text-3xl font-extrabold sm:text-4xl">{mode === 'create' ? 'Buat room baru' : 'Gabung ke room'}</h1>
        <p className="mt-2 text-slate-400">{mode === 'create' ? 'Kamu menjadi host. Bagikan kode room kepada teman-temanmu.' : 'Masukkan kode room dari host.'}</p>

        <div className="mt-8 space-y-5">
          {mode === 'join' && (
            <div className="rounded-3xl glass p-5 sm:p-7">
              <label className="block">
                <span className="mb-2 block text-sm font-semibold text-slate-300">Kode room</span>
                <input
                  className="field text-center font-mono text-3xl font-bold uppercase tracking-[0.5em]"
                  value={code}
                  maxLength={5}
                  autoFocus
                  placeholder="•••••"
                  onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                />
              </label>
            </div>
          )}
          <div className="rounded-3xl glass p-5 sm:p-7">
            <ProfilePicker value={profile} onChange={setProfile} />
          </div>
          {mode === 'create' && (
            <div className="space-y-5 rounded-3xl glass p-5 sm:p-7">
              <div className="flex flex-wrap items-center gap-3">
                <div className="font-semibold">Maksimal pemain</div>
                <div className="ml-auto flex gap-1.5">
                  {[2, 3, 4, 5, 6].map((n) => (
                    <button key={n} onClick={() => setMaxPlayers(n)} className={`size-11 rounded-xl font-display text-lg font-bold transition ${maxPlayers === n ? 'bg-brand-500 text-navy-950' : 'bg-white/5 ring-1 ring-white/10 hover:bg-white/10'}`}>
                      {n}
                    </button>
                  ))}
                </div>
              </div>
              <SettingsEditor settings={settings} onChange={setSettings} />
            </div>
          )}
          {error && <div className="rounded-2xl bg-red-500/15 px-4 py-3 text-sm text-red-100 ring-1 ring-red-400/30">{error}</div>}
          <button className="btn-primary w-full py-4 text-lg font-extrabold" disabled={busy} onClick={submit}>
            {busy ? 'Menghubungkan…' : mode === 'create' ? 'Buat room' : 'Gabung'}
          </button>
        </div>
      </div>
    </PageShell>
  );
}

/* ---------------- Lobby room ---------------- */
export function RoomLobby({ room }: { room: RoomView }) {
  const me = room.members.find((m) => m.id === room.you)!;
  const isHost = room.hostId === room.you;
  const [copied, setCopied] = useState<'code' | 'link' | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const link = `${window.location.origin}${window.location.pathname}#/main/gabung?kode=${room.code}`;
  const copy = (what: 'code' | 'link') => {
    navigator.clipboard?.writeText(what === 'code' ? room.code : link);
    setCopied(what);
    setTimeout(() => setCopied(null), 1500);
  };
  const run = async (p: Promise<any>) => {
    const r = await p;
    if (!r.ok) {
      setErr(r.error);
      setTimeout(() => setErr(null), 3500);
    }
  };
  const share = () => {
    if (navigator.share) navigator.share({ title: 'Main PATHOPOLY', text: `Gabung ke room PATHOPOLY-ku! Kode: ${room.code}`, url: link }).catch(() => {});
    else copy('link');
  };

  return (
    <PageShell>
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        <div className="grid gap-6 lg:grid-cols-[1.1fr_1fr]">
          <div className="space-y-5">
            <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-500/30 via-brand-700/15 to-transparent p-6 ring-1 ring-brand-300/25 sm:p-8">
              <div className="text-sm font-semibold uppercase tracking-[0.2em] text-brand-200">Kode room</div>
              <div className="mt-2 flex flex-wrap items-center gap-3">
                <div className="font-mono text-5xl font-extrabold tracking-[0.25em] text-white sm:text-6xl">{room.code}</div>
                <button className="btn-ghost px-3 py-2" onClick={() => copy('code')} aria-label="Salin kode">
                  {copied === 'code' ? <ClipboardCheck size={18} /> : <Copy size={18} />}
                </button>
              </div>
              <div className="mt-5 flex flex-wrap gap-2">
                <button className="btn-primary px-4 py-2.5" onClick={share}>
                  {copied === 'link' ? 'Tautan tersalin!' : 'Bagikan undangan'}
                </button>
              </div>
              <p className="mt-4 text-sm text-slate-300">Teman membuka situs ini → PLAY NOW → Online → Gabung → masukkan kode.</p>
            </div>

            <div className="rounded-3xl glass p-5 sm:p-6">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="font-display text-xl font-bold">
                  Pemain ({room.members.length}/{room.maxPlayers})
                </h2>
                <span className="text-sm text-slate-400">Minimal 2 pemain</span>
              </div>
              <div className="space-y-2">
                {room.members.map((m, i) => (
                  <motion.div key={m.id} layout initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} className="flex items-center gap-3 rounded-2xl bg-white/5 p-3 ring-1 ring-white/10">
                    <div className="grid size-11 place-items-center rounded-full text-2xl" style={{ background: PLAYER_COLORS[i] }}>
                      {m.avatar}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 font-semibold">
                        <span className="truncate">{m.name}</span>
                        {m.isHost && <Crown size={14} className="text-amber-300" />}
                        {m.id === room.you && <span className="chip bg-brand-400/20 px-1.5 py-0 text-[10px] text-brand-200">Kamu</span>}
                      </div>
                      <div className={`text-xs ${m.connected ? 'text-green-300' : 'text-slate-500'}`}>{m.connected ? 'Terhubung' : 'Terputus'}</div>
                    </div>
                    <PawnToken pawn={m.pawn} color={PLAYER_COLORS[i]} size={30} />
                    {isHost && m.id !== room.you && (
                      <button className="grid size-9 place-items-center rounded-xl bg-white/5 text-slate-400 hover:bg-red-500/20 hover:text-red-200" onClick={() => run(call('room:kick', { playerId: m.id }))} aria-label={`Keluarkan ${m.name}`}>
                        <UserX size={16} />
                      </button>
                    )}
                  </motion.div>
                ))}
                {Array.from({ length: room.maxPlayers - room.members.length }).map((_, i) => (
                  <div key={i} className="flex items-center gap-3 rounded-2xl border border-dashed border-white/12 p-3 text-sm text-slate-500">
                    <div className="grid size-11 place-items-center rounded-full bg-white/5">?</div>
                    Menunggu pemain…
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-5">
            <div className="rounded-3xl glass p-5 sm:p-6">
              <h2 className="mb-4 font-display text-xl font-bold">Profilmu</h2>
              <LobbyProfile room={room} me={me} onError={setErr} />
            </div>
            <div className="rounded-3xl glass p-5 sm:p-6">
              <h2 className="mb-4 font-display text-xl font-bold">Pengaturan {!isHost && <span className="text-sm font-normal text-slate-400">(diatur host)</span>}</h2>
              {isHost && (
                <div className="mb-4 flex flex-wrap items-center gap-3">
                  <div className="text-sm font-semibold">Maksimal pemain</div>
                  <div className="ml-auto flex gap-1">
                    {[2, 3, 4, 5, 6].map((n) => (
                      <button key={n} disabled={n < room.members.length} onClick={() => run(call('room:update', { maxPlayers: n }))} className={`size-9 rounded-lg font-bold transition disabled:opacity-30 ${room.maxPlayers === n ? 'bg-brand-500 text-navy-950' : 'bg-white/5 ring-1 ring-white/10'}`}>
                        {n}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <SettingsEditor settings={room.settings} disabled={!isHost} onChange={(settings) => run(call('room:update', { settings }))} />
            </div>
            {err && <div className="rounded-2xl bg-red-500/15 px-4 py-3 text-sm text-red-100 ring-1 ring-red-400/30">{err}</div>}
            {isHost ? (
              <button className="btn-primary w-full py-4 text-lg font-extrabold" disabled={room.members.length < 2} onClick={() => (sfx.unlock(), run(call('room:start', {})))}>
                <Play size={20} fill="currentColor" /> {room.members.length < 2 ? 'Menunggu pemain lain…' : `Mulai dengan ${room.members.length} pemain`}
              </button>
            ) : (
              <div className="rounded-2xl bg-white/5 p-4 text-center text-sm text-slate-300 ring-1 ring-white/10">Menunggu host memulai permainan…</div>
            )}
            <button
              className="btn-ghost w-full"
              onClick={() => {
                leaveRoom();
                go('/main');
              }}
            >
              Keluar dari room
            </button>
          </div>
        </div>
      </div>
    </PageShell>
  );
}

function LobbyProfile({ room, me, onError }: { room: RoomView; me: RoomView['members'][number]; onError: (e: string) => void }) {
  const [p, setP] = useState<Profile>({ name: me.name, avatar: me.avatar, pawn: me.pawn });
  const idx = room.members.findIndex((m) => m.id === me.id);
  useEffect(() => setP({ name: me.name, avatar: me.avatar, pawn: me.pawn }), [me.name, me.avatar, me.pawn]);
  const dirty = p.name !== me.name || p.avatar !== me.avatar || p.pawn !== me.pawn;
  return (
    <>
      <ProfilePicker compact value={p} color={PLAYER_COLORS[idx]} onChange={setP} takenPawns={room.members.filter((m) => m.id !== me.id).map((m) => m.pawn)} />
      {dirty && (
        <button
          className="btn-primary mt-4 w-full"
          onClick={async () => {
            const r = await call('room:profile', p);
            if (!r.ok) onError(r.error);
            else setPrefs({ lastName: p.name, lastAvatar: p.avatar, lastPawn: p.pawn });
          }}
        >
          Simpan profil
        </button>
      )}
    </>
  );
}

export { useNet };
