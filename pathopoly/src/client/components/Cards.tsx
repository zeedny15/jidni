import { motion } from 'motion/react';
import { Award, BookOpenCheck, ClipboardPlus, HelpCircle, Layers, Lock } from 'lucide-react';
import { BOARD } from '../../engine/board';
import { CASE_VARIANTS, CHANCE_CARDS, CLINICAL_CASES, DISEASES, GROUPS, RULES, caseText } from '../../engine/data';
import { mortgageValue, redeemCost, rentTable } from '../../engine/engine';
import type { GameState } from '../../engine/types';
import { OrganIcon, SquareIcon } from './Icons';
import { Coin, Money } from './Brand';
import { diseaseArt } from '../lib/diseaseArt';

/* ---------------- Kartu Penyakit (akta) ---------------- */
export function DiseaseCard({ square, state, compact = false }: { square: number; state?: GameState | null; compact?: boolean }) {
  const sq = BOARD[square];
  const d = DISEASES.find((x) => x.id === sq.diseaseId)!;
  const g = GROUPS[d.group];
  const t = rentTable(square);
  const prop = state?.properties[square];
  const owner = prop?.owner ? state!.players.find((p) => p.id === prop.owner) : null;
  const rows: [string, number][] = [
    ['Sewa dasar (10%)', t.base],
    ['Kuasai kelompok (20%)', t.set],
    ['1 Modul Pemahaman', t.modules[0]],
    ['2 Modul Pemahaman', t.modules[1]],
    ['3 Modul Pemahaman', t.modules[2]],
    ['4 Modul Pemahaman', t.modules[3]],
    ['Sertifikat Kompetensi', t.certificate],
  ];
  const level = prop ? (prop.certificate ? 6 : prop.modules > 0 ? 1 + prop.modules : null) : null;
  const art = diseaseArt(d.id);
  return (
    <div className="w-full overflow-hidden rounded-2xl bg-paper text-navy-900 shadow-xl ring-1 ring-black/10">
      <div className="relative px-4 pb-3 pt-3.5 text-white" style={{ background: `linear-gradient(135deg, ${g.color}, color-mix(in oklab, ${g.color} 65%, black))` }}>
        {art ? (
          <div className="absolute right-3 top-3 grid size-[76px] place-items-center rounded-2xl bg-white p-1.5 shadow-[0_8px_20px_-6px_#0008] ring-1 ring-black/10">
            <img src={art} alt={`Ilustrasi ${d.name}`} className="h-full w-full object-contain" draggable={false} />
          </div>
        ) : (
          <div className="absolute -right-3 -top-3 opacity-20">
            <OrganIcon id={g.icon} size={92} strokeWidth={1.4} />
          </div>
        )}
        <div className={art ? 'pr-[88px]' : ''}>
          <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.14em] text-white/85">
            <OrganIcon id={g.icon} size={14} className="shrink-0" /> <span className="truncate">Kelompok {g.id} · {g.name}</span>
          </div>
          <div className="mt-1 font-display text-xl font-extrabold leading-tight">{d.name}</div>
          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-sm font-semibold">
            <span className="rounded-full bg-white/20 px-2 py-0.5">Kartu Penyakit #{d.no}</span>
            <span className="inline-flex items-center gap-1 rounded-full bg-black/25 px-2.5 py-0.5">
              <Coin size={14} /> {d.price}
            </span>
          </div>
        </div>
      </div>
      <div className="space-y-3 p-4">
        <p className="rounded-xl bg-brand-50 p-3 text-[13px] leading-relaxed text-navy-800 ring-1 ring-brand-100">
          <span className="mb-1 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-brand-700">
            <BookOpenCheck size={13} /> Ringkasan patofisiologi
          </span>
          {d.summary}
        </p>
        {!compact && (
          <table className="w-full text-[13px]">
            <tbody>
              {rows.map(([k, v], i) => (
                <tr key={k} className={`border-b border-dashed border-navy-900/10 last:border-0 ${level === i ? 'bg-amber-100 font-bold' : ''} ${level == null && i === 0 && owner ? 'bg-amber-100 font-bold' : ''}`}>
                  <td className="py-1 pl-1">{k}</td>
                  <td className="py-1 pr-1 text-right font-semibold tabular-nums">{v}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <div className="grid grid-cols-2 gap-2 text-[12px]">
          <div className="rounded-lg bg-cream px-2.5 py-1.5">
            <div className="text-navy-700/70">Biaya 1 modul</div>
            <div className="font-bold">{g.moduleCost} koin</div>
          </div>
          <div className="rounded-lg bg-cream px-2.5 py-1.5">
            <div className="text-navy-700/70">Gadai / Tebus</div>
            <div className="font-bold">
              {mortgageValue(square)} / {redeemCost(square)}
            </div>
          </div>
        </div>
        {state && <OwnershipLine state={state} square={square} />}
      </div>
    </div>
  );
}

function OwnershipLine({ state, square }: { state: GameState; square: number }) {
  const prop = state.properties[square];
  const owner = prop.owner ? state.players.find((p) => p.id === prop.owner) : null;
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl bg-navy-900 px-3 py-2 text-[12px] text-white">
      {owner ? (
        <>
          <span className="size-3 rounded-full" style={{ background: owner.color }} />
          <span>
            Milik <b>{owner.name}</b>
          </span>
          {prop.modules > 0 && (
            <span className="chip bg-white/10">
              <Layers size={12} /> {prop.modules} modul
            </span>
          )}
          {prop.certificate && (
            <span className="chip bg-amber-400/20 text-amber-200">
              <Award size={12} /> Sertifikat
            </span>
          )}
          {prop.mortgaged && (
            <span className="chip bg-red-500/20 text-red-200">
              <Lock size={12} /> Digadaikan
            </span>
          )}
        </>
      ) : (
        <span className="text-brand-200">Belum dimiliki — tersedia di bank</span>
      )}
    </div>
  );
}

/* ---------------- Info petak lain ---------------- */
export function SquareInfoCard({ square, state }: { square: number; state?: GameState | null }) {
  const sq = BOARD[square];
  if (sq.type === 'disease') return <DiseaseCard square={square} state={state} />;
  const info: Record<string, { title: string; body: React.ReactNode; color: string }> = {
    lab: {
      title: sq.name,
      color: '#0369a1',
      body: (
        <>
          <p>Laboratorium dapat dibeli tanpa soal seharga {RULES.labPrice} koin.</p>
          <table className="mt-2 w-full text-[13px]">
            <tbody>
              {[1, 2, 3, 4].map((n) => (
                <tr key={n} className="border-b border-dashed border-navy-900/10 last:border-0">
                  <td className="py-1">Memiliki {n} laboratorium</td>
                  <td className="py-1 text-right font-semibold">{RULES.labRent[n]} koin</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      ),
    },
    facility: {
      title: sq.name,
      color: '#4338ca',
      body: (
        <>
          <p>Fasilitas dapat dibeli tanpa soal seharga {RULES.facilityPrice} koin.</p>
          <ul className="mt-2 space-y-1">
            <li>• Memiliki satu fasilitas: sewa <b>4 × jumlah mata dadu</b></li>
            <li>• Menguasai kedua fasilitas: sewa <b>10 × jumlah mata dadu</b></li>
          </ul>
        </>
      ),
    },
    clinical: {
      title: 'Kasus Klinis',
      color: '#0f766e',
      body: <p>Ambil satu kartu kasus klinis. Jawaban benar mendapat bonus <b>50 koin</b> dari bank, jawaban salah membayar <b>25 koin</b> ke bank.</p>,
    },
    chance: { title: 'Kesempatan', color: '#2563eb', body: <p>Ambil satu kartu kesempatan dan jalankan perintahnya secara otomatis.</p> },
    fee: { title: sq.name, color: '#b91c1c', body: <p>Bayar <b>{sq.fee} koin</b> ke bank.</p> },
    start: { title: 'Mulai', color: '#0d9488', body: <p>Setiap kali melewati atau berhenti di petak Mulai, pemain menerima <b>200 koin</b> uang saku koas dari bank.</p> },
    rest: { title: 'Ruang Istirahat Jaga', color: '#15803d', body: <p>Pemain hanya beristirahat — tidak mendapat dan tidak membayar apa pun.</p> },
    isolation: {
      title: 'Ruang Isolasi',
      color: '#b45309',
      body: (
        <>
          <p>Jika hanya mendarat di sini, pemain sekadar berkunjung. Pemain yang diisolasi keluar dengan salah satu cara:</p>
          <ul className="mt-2 space-y-1">
            <li>• Membayar 50 koin</li>
            <li>• Menggunakan kartu Bebas Isolasi</li>
            <li>• Menjawab benar satu kartu kasus klinis</li>
            <li>• Mendapat dadu kembar</li>
          </ul>
          <p className="mt-2">Batas maksimal tiga giliran.</p>
        </>
      ),
    },
    goToIsolation: { title: 'Masuk Isolasi', color: '#b91c1c', body: <p>Pindahkan pion langsung ke Ruang Isolasi tanpa melewati petak Mulai.</p> },
  };
  const x = info[sq.type];
  const prop = state?.properties[square];
  return (
    <div className="w-full overflow-hidden rounded-2xl bg-paper text-navy-900 shadow-xl ring-1 ring-black/10">
      <div className="flex items-center gap-3 px-4 py-3.5 text-white" style={{ background: `linear-gradient(135deg, ${x.color}, color-mix(in oklab, ${x.color} 60%, black))` }}>
        <SquareIcon sq={sq} size={26} />
        <div className="font-display text-xl font-extrabold">{x.title}</div>
        {sq.price && (
          <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-black/25 px-2.5 py-0.5 text-sm font-semibold">
            <Coin size={14} /> {sq.price}
          </span>
        )}
      </div>
      <div className="space-y-3 p-4 text-[14px] leading-relaxed">
        {x.body}
        {prop && state && <OwnershipLine state={state} square={square} />}
      </div>
    </div>
  );
}

/* ---------------- Punggung kartu ---------------- */
export function CardBack({ kind }: { kind: 'clinical' | 'chance' }) {
  const clinical = kind === 'clinical';
  return (
    <div
      className="relative flex h-full w-full flex-col items-center justify-center overflow-hidden rounded-[22px] text-white shadow-2xl ring-1 ring-white/20"
      style={{ background: clinical ? 'linear-gradient(150deg,#2dd4bf,#0f766e 60%,#0b3b3a)' : 'linear-gradient(150deg,#60a5fa,#1d4ed8 60%,#172554)' }}
    >
      <div className="absolute inset-3 rounded-2xl border-2 border-white/25" />
      <div className="absolute inset-0 opacity-15 bg-[radial-gradient(#fff_1px,transparent_1px)] bg-[size:14px_14px]" />
      <div className="relative grid size-20 place-items-center rounded-full bg-white/15 ring-4 ring-white/25">
        {clinical ? <ClipboardPlus size={40} /> : <HelpCircle size={40} />}
      </div>
      <div className="relative mt-4 font-display text-2xl font-extrabold tracking-wide">{clinical ? 'KASUS KLINIS' : 'KESEMPATAN'}</div>
      <div className="relative mt-1 text-xs font-semibold tracking-[0.25em] text-white/70">PATHOPOLY</div>
    </div>
  );
}

/** Kartu yang membalik dari punggung ke muka */
export function FlipCard({ kind, flipped, children, className = '' }: { kind: 'clinical' | 'chance'; flipped: boolean; children: React.ReactNode; className?: string }) {
  return (
    <div className={`perspective ${className}`}>
      <motion.div
        className="preserve-3d relative grid"
        initial={{ rotateY: 0 }}
        animate={{ rotateY: flipped ? 180 : 0 }}
        transition={{ duration: 0.7, ease: [0.3, 1.3, 0.5, 1] }}
      >
        <div className="backface-hidden col-start-1 row-start-1 min-h-[260px]">
          <CardBack kind={kind} />
        </div>
        <div className="backface-hidden col-start-1 row-start-1 grid" style={{ transform: 'rotateY(180deg)' }}>
          {children}
        </div>
      </motion.div>
    </div>
  );
}

export function CaseFace({ cardNo, variant = 0, showAnswer = false }: { cardNo: number; variant?: number; showAnswer?: boolean }) {
  const c = CLINICAL_CASES.find((x) => x.no === cardNo)!;
  const t = caseText(cardNo, variant);
  const d = DISEASES.find((x) => x.id === c.diseaseId)!;
  const g = GROUPS[d.group];
  return (
    <div className="overflow-hidden rounded-[22px] bg-paper text-navy-900 shadow-2xl ring-1 ring-black/10">
      <div className="flex items-center gap-2 bg-gradient-to-r from-brand-600 to-brand-800 px-4 py-2.5 text-white">
        <ClipboardPlus size={18} />
        <span className="text-xs font-bold uppercase tracking-[0.16em]">Kasus Klinis #{c.no}</span>
        <span className="ml-auto inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-bold" style={{ background: g.color }}>
          <OrganIcon id={g.icon} size={12} /> {g.short}
        </span>
      </div>
      <div className="space-y-3 p-4 sm:p-5">
        <div className="flex items-center gap-2.5">
          {diseaseArt(d.id) && (
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white p-1 shadow-sm ring-1 ring-black/10">
              <img src={diseaseArt(d.id)} alt="" className="h-full w-full object-contain" draggable={false} />
            </span>
          )}
          <div className="text-[12px] font-bold uppercase tracking-wider text-brand-700">{c.diseaseName}</div>
          <span className="ml-auto shrink-0 rounded-full bg-brand-100 px-2 py-0.5 text-[10.5px] font-extrabold uppercase tracking-wider text-brand-800" title={t.variant === 0 ? 'Soal dari Tabel 2.2 proposal' : 'Variasi soal tambahan'}>
            Soal {t.variant + 1}/{CASE_VARIANTS}
          </span>
        </div>
        <p className="text-[15px] leading-relaxed text-navy-800">{t.vignette}</p>
        <p className="rounded-xl bg-navy-900 px-4 py-3 font-display text-lg font-bold leading-snug text-white">{t.question}</p>
        {showAnswer && (
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="rounded-xl border-2 border-dashed border-brand-500 bg-brand-50 p-3">
            <div className="mb-1 text-[11px] font-bold uppercase tracking-wider text-brand-700">Kunci jawaban</div>
            <p className="text-[14px] font-medium leading-relaxed text-navy-900">{t.answer}</p>
          </motion.div>
        )}
      </div>
    </div>
  );
}

export function ChanceFace({ cardNo }: { cardNo: number }) {
  const c = CHANCE_CARDS.find((x) => x.no === cardNo)!;
  const good = ['collect', 'advanceToStart', 'collectFromEach', 'freeIsolation'].includes(c.effect.kind);
  return (
    <div className="overflow-hidden rounded-[22px] bg-paper text-navy-900 shadow-2xl ring-1 ring-black/10">
      <div className="flex items-center gap-2 bg-gradient-to-r from-blue-500 to-blue-800 px-4 py-2.5 text-white">
        <HelpCircle size={18} />
        <span className="text-xs font-bold uppercase tracking-[0.16em]">Kesempatan #{c.no}</span>
      </div>
      <div className="space-y-4 p-5 text-center">
        <p className="font-display text-xl font-bold leading-snug">{c.text}</p>
        <div className={`rounded-xl px-4 py-3 text-[15px] font-semibold ${good ? 'bg-green-100 text-green-900' : 'bg-amber-100 text-amber-900'}`}>{c.action}</div>
      </div>
    </div>
  );
}

export { Money };
