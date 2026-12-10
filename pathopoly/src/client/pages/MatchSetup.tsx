import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Play, Plus, UserRound, X } from 'lucide-react';
import { HEROES, heroOf, isHeroName } from '../lib/heroes';
import { getProfile, updateProfile } from '../lib/profile';
import { newLocalGame } from '../lib/local';
import { go } from '../lib/router';
import { sfx } from '../lib/sound';
import { HeroAvatar, HeroImage } from '../ui/HeroAvatar';
import { GameButton, Label, Sheet } from '../ui/Game';
import { DEFAULT_SETTINGS, MatchSettings } from '../ui/MatchSettings';
import { playIntro } from '../shell/Intro';
import type { Settings } from '../../engine/types';

interface Slot {
  name: string;
  hero: string;
}

/** Persiapan pertandingan satu perangkat — gaya "draft" hero */
export function MatchSetup() {
  const prof = getProfile();
  const [count, setCount] = useState(2);
  const [slots, setSlots] = useState<Slot[]>(() => {
    const others = HEROES.map((h) => h.id).filter((id) => id !== prof.hero);
    // Nama bawaan = nama karakter (dr. Kaka, dr. Zeedni, …); nama ketikan sendiri tetap dipakai
    return Array.from({ length: 6 }, (_, i) => {
      const hero = i === 0 ? prof.hero : others[i - 1];
      return { name: i === 0 && prof.name.trim() && !isHeroName(prof.name) ? prof.name : heroOf(hero).name, hero };
    });
  });
  const [sel, setSel] = useState(0);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const active = slots.slice(0, count);
  const valid = active.every((s) => s.name.trim()) && new Set(active.map((s) => s.hero)).size === count;

  const setSlot = (i: number, patch: Partial<Slot>) => setSlots((ss) => ss.map((s, k) => (k === i ? { ...s, ...patch } : s)));
  const pickHero = (id: string) => {
    // Tukar hero bila sedang dipakai slot lain
    const other = active.findIndex((s, k) => k !== sel && s.hero === id);
    const follow = (s: Slot, hero: string) => ({ hero, name: !s.name.trim() || isHeroName(s.name) ? heroOf(hero).name : s.name });
    setSlots((ss) => ss.map((s, k) => (k === sel ? follow(s, id) : k === other ? follow(s, ss[sel].hero) : s)));
  };
  const add = () => {
    if (count >= 6) return;
    // pastikan slot baru memakai hero yang belum dipakai
    const used = new Set(active.map((s) => s.hero));
    const free = HEROES.find((h) => !used.has(h.id))!.id;
    setSlot(count, { hero: free, name: !slots[count].name.trim() || isHeroName(slots[count].name) ? heroOf(free).name : slots[count].name });
    setCount(count + 1);
    setSel(count);
  };
  const remove = (i: number) => {
    if (count <= 2) return;
    setSlots((ss) => [...ss.slice(0, i), ...ss.slice(i + 1), ss[i]]);
    setCount(count - 1);
    setSel(0);
  };

  const start = () => {
    if (!valid) return;
    sfx.unlock();
    updateProfile({ name: isHeroName(active[0].name) ? '' : active[0].name.trim(), hero: active[0].hero });
    const players = active.map((s, i) => ({ id: `p${i + 1}`, name: s.name.trim().slice(0, 22), avatar: heroOf(s.hero).avatar, pawn: s.hero }));
    playIntro(
      players.map((p) => ({ name: p.name, hero: p.pawn })),
      () => {
        newLocalGame(players, settings);
        go('/lokal');
      },
    );
  };

  return (
    <div className="absolute inset-0 game-bg">
      <Sheet title="Persiapan Pertandingan" icon={<UserRound size={18} />} onBack={() => go('/')} testId="match-setup" right={<span className="font-game text-[13px] font-bold text-slate-300">Satu perangkat · pemain bergantian</span>}>
        <div className="flex h-full gap-4 p-4">
          {/* Slot pemain */}
          <div className="flex min-w-0 flex-1 flex-col gap-3">
            <div className="flex min-h-0 flex-1 gap-2">
              {active.map((s, i) => {
                const h = heroOf(s.hero);
                const on = sel === i;
                return (
                  <motion.button
                    layout
                    key={i}
                    onClick={() => (sfx.select(), setSel(i))}
                    data-testid={`slot-${i}`}
                    className={`group relative flex min-w-0 flex-1 flex-col overflow-hidden rounded-2xl text-left ring-inset transition-[box-shadow] duration-200 ${on ? 'ring-2' : 'ring-1 ring-white/12'}`}
                    style={{ background: `linear-gradient(180deg, ${h.color}55, #07182b 72%)`, ['--tw-ring-color' as string]: on ? '#fff' : undefined, boxShadow: on ? `0 0 30px -8px ${h.color}` : undefined }}
                  >
                    <div className="absolute inset-0 hex-bg opacity-40" />
                    <div className="relative flex items-center justify-between px-2.5 pt-2">
                      <span className="rounded-md bg-navy-950/70 px-1.5 py-0.5 font-game text-[11px] font-black tracking-wider">P{i + 1}</span>
                      {i === 0 && <span className="rounded-md bg-amber-400 px-1.5 py-0.5 font-game text-[10px] font-black text-navy-950">KAMU</span>}
                      {i >= 2 && (
                        <span
                          role="button"
                          aria-label={`Hapus pemain ${i + 1}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            sfx.back();
                            remove(i);
                          }}
                          className="grid size-6 place-items-center rounded-md bg-navy-950/70 text-slate-300 hover:bg-red-500/70 hover:text-white"
                        >
                          <X size={14} />
                        </span>
                      )}
                    </div>
                    <div className="relative min-h-0 flex-1">
                      <AnimatePresence mode="popLayout">
                        <motion.div key={s.hero} initial={{ y: 30, opacity: 0, scale: 0.9 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} className="absolute inset-0">
                          <HeroImage pawn={s.hero} full className="h-full w-full drop-shadow-[0_12px_18px_#000b]" />
                        </motion.div>
                      </AnimatePresence>
                    </div>
                    <div className="relative bg-navy-950/85 px-2 pb-2 pt-1.5">
                      <div className="truncate text-center font-game text-[12px] font-bold" style={{ color: `color-mix(in oklab, ${h.color} 55%, white)` }}>
                        {h.name}
                      </div>
                      <input
                        value={s.name}
                        maxLength={22}
                        onClick={(e) => e.stopPropagation()}
                        onFocus={() => setSel(i)}
                        onChange={(e) => setSlot(i, { name: e.target.value })}
                        className="mt-1 h-8 w-full rounded-md bg-white/10 px-2 text-center font-game text-[14px] font-bold text-white outline-none ring-1 ring-inset ring-white/15 focus:ring-brand-300"
                        placeholder="Nama"
                        aria-label={`Nama pemain ${i + 1}`}
                        data-testid={`slot-name-${i}`}
                      />
                    </div>
                  </motion.button>
                );
              })}
              {count < 6 && (
                <button onClick={() => (sfx.select(), add())} data-testid="add-player" className="press flex w-[92px] shrink-0 flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-white/20 text-slate-400 hover:border-brand-300/60 hover:text-brand-200">
                  <Plus size={30} />
                  <span className="font-game text-[12px] font-bold uppercase">Tambah</span>
                </button>
              )}
            </div>
            <div className="hud clip-hud p-3">
              <Label className="mb-2">Pilih hero untuk P{sel + 1}</Label>
              <div className="flex gap-2">
                {HEROES.map((h) => {
                  const owner = active.findIndex((s) => s.hero === h.id);
                  const on = active[sel]?.hero === h.id;
                  return (
                    <button
                      key={h.id}
                      onClick={() => (sfx.select(), pickHero(h.id))}
                      data-testid={`pick-${h.id}`}
                      className={`press relative flex min-w-0 flex-1 items-center gap-2 rounded-xl p-1.5 pr-2 text-left ring-inset transition ${on ? 'bg-white/12 ring-2' : 'bg-white/[0.04] ring-1 ring-white/10 hover:bg-white/[0.08]'}`}
                      style={on ? { ['--tw-ring-color' as string]: h.color } : undefined}
                    >
                      <HeroAvatar pawn={h.id} size={36} />
                      <span className="min-w-0">
                        <span className="block truncate font-game text-[12.5px] font-extrabold">{h.name}</span>
                        <span className="block truncate text-[10.5px] text-slate-400">{owner >= 0 ? `Dipakai P${owner + 1}` : h.role}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Pengaturan */}
          <div className="flex w-[300px] shrink-0 flex-col gap-3">
            <div className="hud clip-hud p-4">
              <Label className="mb-1.5">Jumlah pemain</Label>
              <div className="flex gap-1.5">
                {[2, 3, 4, 5, 6].map((n) => (
                  <button
                    key={n}
                    onClick={() => {
                      sfx.click();
                      if (n > count) {
                        const used = new Set(slots.slice(0, count).map((s) => s.hero));
                        const free = HEROES.map((h) => h.id).filter((id) => !used.has(id));
                        setSlots((ss) => ss.map((s, k) => (k >= count && k < n ? { ...s, hero: free[k - count] } : s)));
                      }
                      setCount(n);
                      setSel((x) => Math.min(x, n - 1));
                    }}
                    data-testid={`count-${n}`}
                    className={`press clip-hud-sm h-10 flex-1 font-game text-lg font-black ${count === n ? 'bg-brand-400 text-navy-950' : 'bg-white/[0.06] ring-1 ring-inset ring-white/12'}`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>
            <div className="hud clip-hud p-4">
              <MatchSettings settings={settings} onChange={setSettings} />
            </div>
            {!valid && <div className="text-center text-[12px] text-amber-200">Setiap pemain perlu nama dan hero berbeda.</div>}
            <GameButton tone="gold" size="lg" className="shine mt-auto h-16 w-full text-2xl" disabled={!valid} onClick={start} icon={<Play size={22} fill="currentColor" />} testId="start-match" silent>
              MULAI
            </GameButton>
          </div>
        </div>
      </Sheet>
    </div>
  );
}
