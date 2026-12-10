import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, ClipboardCheck, Copy, Crown, Play, Share2, UserX, Users, Wifi, WifiOff } from 'lucide-react';
import type { RoomView } from '../../shared/protocol';
import { call, leaveRoom } from '../lib/net';
import { go } from '../lib/router';
import { sfx } from '../lib/sound';
import { heroOf, isHeroName } from '../lib/heroes';
import { updateProfile } from '../lib/profile';
import { GameButton, Label, Sheet } from '../ui/Game';
import { HeroImage } from '../ui/HeroAvatar';
import { MatchSettings } from '../ui/MatchSettings';
import { HeroGrid, NameField } from './lobby/Panels';

/** Ruang tunggu room online (landscape) */
export function RoomLobby({ room }: { room: RoomView }) {
  const me = room.members.find((m) => m.id === room.you)!;
  const isHost = room.hostId === room.you;
  const [copied, setCopied] = useState<'code' | 'link' | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [name, setName] = useState(me.name);
  useEffect(() => setName(me.name), [me.name]);
  const link = `${window.location.origin}${window.location.pathname}#/room?kode=${room.code}`;

  const copy = (what: 'code' | 'link') => {
    navigator.clipboard?.writeText(what === 'code' ? room.code : link).catch(() => {});
    sfx.select();
    setCopied(what);
    setTimeout(() => setCopied(null), 1500);
  };
  const share = () => {
    if (navigator.share) navigator.share({ title: 'Main PATHOPOLY', text: `Gabung ke room PATHOPOLY-ku! Kode: ${room.code}`, url: link }).catch(() => {});
    else copy('link');
  };
  const run = async (p: Promise<{ ok: boolean; error?: string }>) => {
    const r = await p;
    if (!r.ok) {
      setErr(r.error ?? 'Gagal');
      sfx.wrong();
      setTimeout(() => setErr(null), 3500);
    }
    return r.ok;
  };
  const pickHero = async (id: string) => {
    const h = heroOf(id);
    // nama bawaan ikut berganti bersama karakter
    const rename = isHeroName(me.name) && me.name !== h.name ? { name: h.name } : {};
    if (await run(call('room:profile', { pawn: h.id, avatar: h.avatar, ...rename }))) {
      updateProfile({ hero: h.id });
      if (rename.name) setName(h.name);
    }
  };
  const saveName = async () => {
    const n = name.trim();
    if (!n || n === me.name) return;
    if (await run(call('room:profile', { name: n }))) updateProfile({ name: n });
  };
  const leave = () => {
    leaveRoom();
    go('/');
  };

  return (
    <div className="absolute inset-0 game-bg">
      <Sheet
        backLabel="Keluar"
        title="Room"
        icon={<Users size={18} />}
        onBack={leave}
        testId="room-lobby"
        right={
          <div className="flex items-center gap-2">
            <div className="clip-hud-sm flex items-center gap-3 bg-navy-950/80 py-1 pl-4 pr-1 ring-1 ring-inset ring-brand-300/40">
              <span className="font-game text-[11px] font-bold uppercase tracking-[0.2em] text-brand-200/80">Kode</span>
              <span className="font-mono text-[28px] font-black tracking-[0.25em] text-white" data-testid="room-code">
                {room.code}
              </span>
              <button onClick={() => copy('code')} className="press grid size-9 place-items-center rounded-lg bg-white/10 hover:bg-white/20" aria-label="Salin kode">
                {copied === 'code' ? <ClipboardCheck size={17} /> : <Copy size={17} />}
              </button>
            </div>
            <GameButton tone="teal" size="sm" className="h-11" onClick={share} icon={copied === 'link' ? <Check size={16} /> : <Share2 size={16} />}>
              {copied === 'link' ? 'Tersalin' : 'Undang'}
            </GameButton>
          </div>
        }
      >
        <div className="flex h-full gap-4 p-4">
          {/* Barisan pemain */}
          <div className="flex min-w-0 flex-1 flex-col gap-3">
            <div className="flex min-h-0 flex-1 gap-2">
              <AnimatePresence initial={false}>
                {room.members.map((m) => {
                  const h = heroOf(m.pawn);
                  const mine = m.id === room.you;
                  return (
                    <motion.div
                      key={m.id}
                      layout
                      initial={{ opacity: 0, y: 30, scale: 0.9 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.85 }}
                      className={`relative flex min-w-0 flex-1 flex-col overflow-hidden rounded-2xl ${mine ? 'ring-2 ring-white/80' : 'ring-1 ring-white/12'}`}
                      style={{ background: `linear-gradient(180deg, ${h.color}55, #07182b 72%)`, boxShadow: mine ? `0 0 30px -8px ${h.color}` : undefined }}
                      data-testid="room-member"
                    >
                      <div className="absolute inset-0 hex-bg opacity-40" />
                      <div className="relative flex items-center gap-1 px-2 pt-2">
                        {m.isHost && (
                          <span className="flex items-center gap-1 rounded-md bg-amber-400 px-1.5 py-0.5 font-game text-[10px] font-black text-navy-950">
                            <Crown size={11} /> HOST
                          </span>
                        )}
                        {mine && <span className="rounded-md bg-white px-1.5 py-0.5 font-game text-[10px] font-black text-navy-950">KAMU</span>}
                        <span className={`ml-auto grid size-6 place-items-center rounded-md bg-navy-950/70 ${m.connected ? 'text-green-300' : 'text-slate-500'}`} title={m.connected ? 'Terhubung' : 'Terputus'}>
                          {m.connected ? <Wifi size={13} /> : <WifiOff size={13} />}
                        </span>
                        {isHost && !mine && (
                          <button onClick={() => run(call('room:kick', { playerId: m.id }))} className="grid size-6 place-items-center rounded-md bg-navy-950/70 text-slate-300 hover:bg-red-500/70 hover:text-white" aria-label={`Keluarkan ${m.name}`}>
                            <UserX size={13} />
                          </button>
                        )}
                      </div>
                      <div className={`relative min-h-0 flex-1 ${m.connected ? '' : 'opacity-50 grayscale'}`}>
                        <AnimatePresence mode="popLayout">
                          <motion.div key={m.pawn} initial={{ y: 24, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0">
                            <HeroImage pawn={m.pawn} full className="h-full w-full drop-shadow-[0_12px_18px_#000b]" />
                          </motion.div>
                        </AnimatePresence>
                      </div>
                      <div className="relative bg-navy-950/85 px-2 py-2 text-center">
                        <div className="truncate font-game text-[15px] font-black">{m.name}</div>
                        <div className="truncate text-[11px] font-semibold" style={{ color: `color-mix(in oklab, ${h.color} 60%, white)` }}>
                          {h.name}
                        </div>
                      </div>
                    </motion.div>
                  );
                })}
              </AnimatePresence>
              {Array.from({ length: room.maxPlayers - room.members.length }).map((_, i) => (
                <div key={`e${i}`} className="flex min-w-0 flex-1 flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-white/15 text-slate-500">
                  <motion.div animate={{ opacity: [0.35, 1, 0.35] }} transition={{ duration: 1.8, repeat: Infinity, delay: i * 0.3 }} className="grid size-14 place-items-center rounded-full bg-white/[0.05] font-game text-2xl font-black">
                    ?
                  </motion.div>
                  <span className="font-game text-[12px] font-bold uppercase tracking-wider">Menunggu</span>
                </div>
              ))}
            </div>
            <div className="hud clip-hud flex items-center gap-3 p-3">
              <div className="w-[220px] shrink-0">
                <Label className="mb-1">Namamu</Label>
                <div className="flex gap-1.5">
                  <NameField value={name} onChange={setName} />
                  {name.trim() && name.trim() !== me.name && (
                    <button onClick={saveName} className="press grid size-12 shrink-0 place-items-center rounded-lg bg-brand-400 text-navy-950" aria-label="Simpan nama" data-testid="save-name">
                      <Check size={20} strokeWidth={3} />
                    </button>
                  )}
                </div>
              </div>
              <div className="min-w-0 flex-1">
                <Label className="mb-1">Hero-mu</Label>
                <HeroGrid
                  value={me.pawn}
                  onPick={pickHero}
                  size={34}
                  taken={room.members.filter((m) => m.id !== me.id).map((m) => ({ id: m.pawn, by: m.name }))}
                />
              </div>
            </div>
          </div>

          {/* Pengaturan & mulai */}
          <div className="flex w-[290px] shrink-0 flex-col gap-3">
            <div className="hud clip-hud space-y-2.5 p-3">
              <div className="flex items-center justify-between">
                <Label>Pengaturan</Label>
                {!isHost && <span className="text-[11px] text-slate-400">diatur host</span>}
              </div>
              <div>
                <div className="mb-1.5 text-[12px] font-bold text-slate-300">Maksimal pemain</div>
                <div className="flex gap-1">
                  {[2, 3, 4, 5, 6].map((n) => (
                    <button
                      key={n}
                      disabled={!isHost || n < room.members.length}
                      onClick={() => (sfx.click(), run(call('room:update', { maxPlayers: n })))}
                      className={`press clip-hud-sm h-9 flex-1 font-game text-base font-black disabled:opacity-35 ${room.maxPlayers === n ? 'bg-brand-400 text-navy-950 disabled:opacity-100' : 'bg-white/[0.06] ring-1 ring-inset ring-white/12'}`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>
              <MatchSettings settings={room.settings} disabled={!isHost} onChange={(settings) => run(call('room:update', { settings }))} />
            </div>
            <AnimatePresence>
              {err && (
                <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="rounded-xl bg-red-500/20 px-3 py-2 text-[13px] text-red-100 ring-1 ring-red-400/40">
                  {err}
                </motion.div>
              )}
            </AnimatePresence>
            <div className="mt-auto">
              {isHost ? (
                <GameButton
                  tone="gold"
                  size="lg"
                  className="shine h-16 w-full text-xl"
                  disabled={room.members.length < 2}
                  onClick={() => (sfx.unlock(), run(call('room:start', {})))}
                  icon={<Play size={20} fill="currentColor" />}
                  testId="start-online"
                >
                  {room.members.length < 2 ? 'TUNGGU PEMAIN' : `MULAI · ${room.members.length}`}
                </GameButton>
              ) : (
                <div className="clip-hud flex h-16 items-center justify-center gap-2 bg-white/[0.06] font-game text-[14px] font-bold text-slate-300 ring-1 ring-inset ring-white/12">
                  <motion.span animate={{ opacity: [0.3, 1, 0.3] }} transition={{ duration: 1.4, repeat: Infinity }} className="size-2 rounded-full bg-brand-300" />
                  Menunggu host memulai…
                </div>
              )}
            </div>
          </div>
        </div>
      </Sheet>
    </div>
  );
}
