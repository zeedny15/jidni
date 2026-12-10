import { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { BookOpen, Brain, Coins, Eye, GraduationCap, Info, Smartphone, Sparkles, Users, Wifi } from 'lucide-react';
import { Board } from '../components/Board';
import { CardBack, CaseFace, ChanceFace, DiseaseCard } from '../components/Cards';
import { OrganIcon } from '../components/Icons';
import { diseaseArt } from '../lib/diseaseArt';
import { PageShell, PlayButton } from '../components/Site';
import { Wordmark } from '../components/Brand';
import { DicePair } from '../components/Dice';
import { createGame } from '../../engine/engine';
import { DISEASES, GROUPS } from '../../engine/data';
import { go } from '../lib/router';
import { loadLocal } from '../lib/local';

function previewState() {
  let seed = 3;
  const rng = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const s = createGame(
    'preview',
    [
      { id: 'a', name: 'Rani', avatar: '👩‍⚕️', pawn: 'stetoskop' },
      { id: 'b', name: 'Bima', avatar: '🧑‍🔬', pawn: 'kapsul' },
      { id: 'c', name: 'Sekar', avatar: '🦊', pawn: 'mikroskop' },
      { id: 'd', name: 'Dimas', avatar: '👨‍⚕️', pawn: 'jantung' },
    ],
    {},
    { now: 0, rng },
  );
  const own = (id: string, sqs: number[]) => sqs.forEach((i) => (s.properties[i].owner = id));
  own('a', [1, 3, 15]);
  own('b', [6, 8, 9, 28]);
  own('c', [21, 23, 24, 37]);
  own('d', [31, 34, 12]);
  s.properties[1].modules = 2;
  s.properties[3].modules = 2;
  s.properties[6].modules = 1;
  s.properties[8].modules = 1;
  s.properties[9].modules = 1;
  s.properties[24].certificate = true;
  s.properties[21].modules = 4;
  s.properties[23].modules = 4;
  s.properties[31].mortgaged = true;
  s.players[0].position = 7;
  s.players[1].position = 16;
  s.players[2].position = 26;
  s.players[3].position = 33;
  s.current = 0;
  s.stage = 'preRoll';
  return s;
}

const fade = { initial: { opacity: 0, y: 24 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, margin: '-60px' }, transition: { duration: 0.6 } };

export function Home() {
  const preview = useMemo(previewState, []);
  const [reveal, setReveal] = useState(false);
  const saved = useMemo(() => loadLocal(), []);

  return (
    <PageShell>
      {/* HERO */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 grid-bg [mask-image:radial-gradient(ellipse_at_center,black,transparent_75%)]" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-10 px-4 pb-16 pt-10 sm:px-6 lg:grid-cols-[1.05fr_1fr] lg:pb-24 lg:pt-16">
          <motion.div initial={{ opacity: 0, x: -30 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.7 }}>
            <div className="inline-flex items-center gap-2 rounded-full bg-brand-400/10 px-3.5 py-1.5 text-sm font-semibold text-brand-200 ring-1 ring-brand-300/25">
              <Sparkles size={15} /> Permainan papan edukasi kedokteran
            </div>
            <h1 className="mt-5 font-display text-[2.6rem] font-extrabold leading-[0.98] tracking-tight sm:text-6xl xl:text-7xl">
              Kuasai penyakitnya.
              <br />
              <span className="text-gradient">Pahami mekanismenya.</span>
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-slate-300">
              PATHOPOLY mengadaptasi konsep Monopoli untuk belajar patofisiologi. Berkeliling papan, kuasai <b className="text-white">22 penyakit</b> dari{' '}
              <b className="text-white">8 sistem organ</b>, dan jawab kasus klinis untuk membeli penyakit atau memotong sewa lawan.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <PlayButton className="px-7 py-4 text-lg" />
              <button className="btn-ghost px-6 py-4" onClick={() => go('/cara-bermain')}>
                <BookOpen size={19} /> HOW TO PLAY
              </button>
              <button className="btn-ghost px-6 py-4" onClick={() => go('/tentang')}>
                <Info size={19} /> ABOUT PATHOPOLY
              </button>
            </div>
            {saved && saved.stage !== 'finished' && (
              <button onClick={() => go('/lokal')} className="mt-4 inline-flex items-center gap-2 rounded-full bg-amber-400/10 px-4 py-2 text-sm font-semibold text-amber-200 ring-1 ring-amber-300/30 hover:bg-amber-400/20">
                ▶ Lanjutkan permainan tersimpan ({saved.players.map((p) => p.name).join(', ')})
              </button>
            )}
            <div className="mt-10 grid max-w-xl grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                ['2–6', 'pemain'],
                ['22', 'penyakit'],
                ['22', 'kasus klinis'],
                ['±60', 'menit'],
              ].map(([n, l]) => (
                <div key={l} className="rounded-2xl bg-white/[0.04] px-4 py-3 ring-1 ring-white/8">
                  <div className="font-display text-2xl font-extrabold text-white">{n}</div>
                  <div className="text-sm text-slate-400">{l}</div>
                </div>
              ))}
            </div>
          </motion.div>

          <motion.div initial={{ opacity: 0, y: 40, rotateX: 30 }} animate={{ opacity: 1, y: 0, rotateX: 0 }} transition={{ duration: 0.9, delay: 0.15 }} className="perspective relative mx-auto w-full max-w-[600px]">
            <div className="relative [transform:rotateX(22deg)_rotateZ(-8deg)] preserve-3d">
              <Board
                state={preview}
                activePlayerId="a"
                center={
                  <div className="flex h-full flex-col items-center justify-center gap-4">
                    <Wordmark size="lg" dark />
                    <DicePair dice={[4, 3]} rolling={false} size={44} />
                  </div>
                }
              />
            </div>
            <motion.div className="absolute -left-10 -top-[6%] hidden w-28 rotate-[-14deg] sm:block xl:-left-16" animate={{ y: [0, -12, 0] }} transition={{ duration: 5, repeat: Infinity }}>
              <div className="h-40">
                <CardBack kind="clinical" />
              </div>
            </motion.div>
            <motion.div className="absolute -bottom-[8%] -right-6 hidden w-28 rotate-[12deg] sm:block xl:-right-10" animate={{ y: [0, -10, 0] }} transition={{ duration: 6, repeat: Infinity, delay: 1 }}>
              <div className="h-40">
                <CardBack kind="chance" />
              </div>
            </motion.div>
            <div className="absolute -bottom-6 left-1/2 h-16 w-3/4 -translate-x-1/2 rounded-full bg-brand-400/20 blur-3xl" />
          </motion.div>
        </div>
      </section>

      {/* FITUR */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <motion.div {...fade} className="max-w-2xl">
          <h2 className="font-display text-3xl font-extrabold sm:text-4xl">Belajar sambil bersaing</h2>
          <p className="mt-3 text-slate-400">Setiap keputusan bermain dikaitkan dengan soal kasus klinis tentang patofisiologi — pemain belajar sambil berebut sistem organ.</p>
        </motion.div>
        <div className="mt-10 grid gap-4 md:grid-cols-3">
          {[
            { icon: <Brain />, title: 'Kasus klinis di setiap keputusan', body: 'Jawab vignette klinis dengan benar untuk membeli penyakit atau memotong sewa 50%. Penguji membacakan kunci jawaban agar semua pemain ikut belajar.' },
            { icon: <Coins />, title: 'Strategi ekonomi yang matang', body: 'Kuasai satu kelompok sistem organ, bangun Modul Pemahaman, tukarkan menjadi Sertifikat Kompetensi, kelola gadai, dan hindari kebangkrutan.' },
            { icon: <Users />, title: 'Main bersama 2–6 pemain', body: 'Main online dengan kode room dari perangkat berbeda, atau bergantian di satu perangkat (pass-and-play) saat belajar kelompok.' },
          ].map((f, i) => (
            <motion.div key={f.title} {...fade} transition={{ duration: 0.6, delay: i * 0.1 }} className="rounded-3xl bg-gradient-to-b from-white/[0.07] to-white/[0.02] p-6 ring-1 ring-white/10">
              <div className="grid size-12 place-items-center rounded-2xl bg-brand-400/15 text-brand-300 ring-1 ring-brand-300/25">{f.icon}</div>
              <h3 className="mt-5 font-display text-xl font-bold">{f.title}</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-slate-400">{f.body}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* SISTEM ORGAN */}
      <section className="border-y border-white/5 bg-navy-900/40 py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <motion.div {...fade} className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-3xl font-extrabold sm:text-4xl">8 sistem organ, 22 penyakit</h2>
              <p className="mt-3 max-w-2xl text-slate-400">Setiap kelompok diberi warna seperti kelompok properti. Kuasai seluruh penyakit dalam satu kelompok untuk menggandakan sewa dan membangun Modul Pemahaman.</p>
            </div>
            <button className="btn-ghost" onClick={() => go('/kartu')}>
              <Eye size={18} /> Lihat semua kartu
            </button>
          </motion.div>
          <div className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {Object.values(GROUPS).map((g, i) => (
              <motion.div key={g.id} {...fade} transition={{ duration: 0.5, delay: i * 0.05 }} className="group relative overflow-hidden rounded-2xl bg-navy-850 p-4 ring-1 ring-white/8">
                <div className="absolute -right-4 -top-4 opacity-10 transition group-hover:scale-110 group-hover:opacity-20" style={{ color: g.color }}>
                  <OrganIcon id={g.icon} size={110} />
                </div>
                <div className="flex items-center gap-3">
                  <div className="grid size-11 place-items-center rounded-xl text-white shadow-lg" style={{ background: g.color }}>
                    <OrganIcon id={g.icon} size={22} />
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-slate-400">Kelompok {g.id}</div>
                    <div className="font-display font-bold leading-tight">{g.name}</div>
                  </div>
                </div>
                <ul className="relative mt-3 space-y-1.5 text-sm text-slate-300">
                  {DISEASES.filter((d) => d.group === g.id).map((d) => (
                    <li key={d.id} className="flex items-center gap-2.5">
                      <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-white/95 p-0.5 shadow-sm">
                        <img src={diseaseArt(d.id)} alt="" loading="lazy" className="h-full w-full object-contain" draggable={false} />
                      </span>
                      <span className="min-w-0 flex-1">{d.name.replace(' (PPOK)', '')}</span>
                      <span className="tabular-nums text-slate-500">{d.price}</span>
                    </li>
                  ))}
                </ul>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* PRATINJAU KARTU */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <motion.div {...fade} className="max-w-2xl">
          <h2 className="font-display text-3xl font-extrabold sm:text-4xl">Kartu yang membuatmu berpikir</h2>
          <p className="mt-3 text-slate-400">Kartu penyakit memuat ringkasan patofisiologi dan tabel sewa. Kartu kasus klinis berisi vignette, pertanyaan mekanisme, dan kunci jawaban.</p>
        </motion.div>
        <div className="mt-10 grid items-start gap-6 lg:grid-cols-3">
          <motion.div {...fade} className="rotate-[-1.5deg]">
            <DiseaseCard square={1} />
          </motion.div>
          <motion.div {...fade} transition={{ duration: 0.6, delay: 0.1 }}>
            <CaseFace cardNo={1} showAnswer={reveal} />
            <button className="btn-ghost mt-3 w-full" onClick={() => setReveal((r) => !r)}>
              <GraduationCap size={18} /> {reveal ? 'Sembunyikan' : 'Tampilkan'} kunci jawaban
            </button>
          </motion.div>
          <motion.div {...fade} transition={{ duration: 0.6, delay: 0.2 }} className="space-y-4 rotate-[1.5deg]">
            <ChanceFace cardNo={2} />
            <ChanceFace cardNo={10} />
          </motion.div>
        </div>
      </section>

      {/* MODE */}
      <section className="mx-auto max-w-7xl px-4 pb-20 sm:px-6">
        <div className="grid gap-4 md:grid-cols-2">
          <motion.div {...fade} className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-500/25 via-brand-700/10 to-transparent p-7 ring-1 ring-brand-300/25">
            <Wifi className="text-brand-300" size={30} />
            <h3 className="mt-4 font-display text-2xl font-bold">Multiplayer online</h3>
            <p className="mt-2 text-slate-300">Buat room, bagikan kode 5 huruf, dan bermain dari HP, tablet, atau laptop masing-masing. Semua tindakan tersinkron real-time dan divalidasi server.</p>
          </motion.div>
          <motion.div {...fade} transition={{ duration: 0.6, delay: 0.1 }} className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-amber-400/20 via-amber-600/5 to-transparent p-7 ring-1 ring-amber-300/20">
            <Smartphone className="text-amber-300" size={30} />
            <h3 className="mt-4 font-display text-2xl font-bold">Satu perangkat</h3>
            <p className="mt-2 text-slate-300">Tanpa akun dan tanpa koneksi: oper perangkat secara bergantian. Permainan tersimpan otomatis sehingga dapat dilanjutkan kapan saja.</p>
          </motion.div>
        </div>
        <motion.div {...fade} className="mt-12 flex flex-col items-center text-center">
          <h2 className="font-display text-3xl font-extrabold sm:text-4xl">Siap jaga di papan?</h2>
          <p className="mt-2 text-slate-400">Tanpa instalasi. Tanpa login. Langsung main di browser.</p>
          <PlayButton className="mt-6 px-8 py-4 text-lg" />
        </motion.div>
      </section>
    </PageShell>
  );
}
