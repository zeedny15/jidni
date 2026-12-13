import { memo, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { Award } from 'lucide-react';
import { BOARD, type Square } from '../../engine/board';
import { GROUPS } from '../../engine/data';
import type { GameState, PlayerState } from '../../engine/types';
import { OrganIcon, SquareIcon } from './Icons';
import { diseaseArt } from '../lib/diseaseArt';
import { HeroImage } from '../ui/HeroAvatar';

/* ---------------- Geometri papan ---------------- */
const C = 1.6; // lebar petak sudut relatif terhadap petak biasa
const T = 9 + 2 * C;

type Side = 'bottom' | 'left' | 'top' | 'right' | 'corner';

export function tileCell(i: number): { col: number; row: number; side: Side } {
  if (i === 0) return { col: 11, row: 11, side: 'corner' };
  if (i < 10) return { col: 11 - i, row: 11, side: 'bottom' };
  if (i === 10) return { col: 1, row: 11, side: 'corner' };
  if (i < 20) return { col: 1, row: 11 - (i - 10), side: 'left' };
  if (i === 20) return { col: 1, row: 1, side: 'corner' };
  if (i < 30) return { col: 1 + (i - 20), row: 1, side: 'top' };
  if (i === 30) return { col: 11, row: 1, side: 'corner' };
  return { col: 11, row: 1 + (i - 30), side: 'right' };
}

const start = (k: number) => (k === 1 ? 0 : k === 11 ? C + 9 : C + (k - 2));
const size = (k: number) => (k === 1 || k === 11 ? C : 1);

/** Titik tengah petak dalam persen terhadap papan */
export function tileCenter(i: number) {
  const { col, row } = tileCell(i);
  return { x: ((start(col) + size(col) / 2) / T) * 100, y: ((start(row) + size(row) / 2) / T) * 100 };
}

const GRID = `${C}fr repeat(9, 1fr) ${C}fr`;

/* ---------------- Petak ---------------- */
interface TileProps {
  sq: Square;
  owner?: PlayerState | null;
  modules?: number;
  certificate?: boolean;
  mortgaged?: boolean;
  highlight?: boolean;
  onClick?: (i: number) => void;
}

const bandPos: Record<Exclude<Side, 'corner'>, string> = {
  bottom: 'top-0 inset-x-0 h-[20%]',
  top: 'bottom-0 inset-x-0 h-[20%]',
  left: 'right-0 inset-y-0 w-[20%]',
  right: 'left-0 inset-y-0 w-[20%]',
};
/** Ruang isi petak penyakit bergambar (pita warna kelompok di sisi dalam) */
const artPad: Record<Exclude<Side, 'corner'>, string> = {
  bottom: 'pt-[23%] pb-[8%] px-[5%]',
  top: 'pb-[23%] pt-[8%] px-[5%]',
  left: 'pr-[23%] pl-[8%] py-[5%]',
  right: 'pl-[23%] pr-[8%] py-[5%]',
};
const ownerPos: Record<Exclude<Side, 'corner'>, string> = {
  bottom: 'bottom-0 inset-x-0 h-[7%]',
  top: 'top-0 inset-x-0 h-[7%]',
  left: 'left-0 inset-y-0 w-[7%]',
  right: 'right-0 inset-y-0 w-[7%]',
};
const contentPad: Record<Exclude<Side, 'corner'>, string> = {
  bottom: 'pt-[26%] pb-[8%] flex-col',
  top: 'pb-[26%] pt-[8%] flex-col',
  left: 'pr-[26%] pl-[8%] flex-col',
  right: 'pl-[26%] pr-[8%] flex-col',
};

const Tile = memo(function Tile({ sq, owner, modules = 0, certificate, mortgaged, highlight, onClick }: TileProps) {
  const { col, row, side } = tileCell(sq.index);
  const group = sq.group ? GROUPS[sq.group] : null;
  const style = { gridColumn: col, gridRow: row };
  const ring = highlight ? 'ring-[3px] ring-inset ring-amber-400 z-10 shadow-[0_0_24px_#fbbf24aa]' : '';

  if (side === 'corner') return <Corner sq={sq} style={style} ring={ring} onClick={onClick} />;

  const vertical = side === 'left' || side === 'right';
  const art = diseaseArt(sq.diseaseId);
  return (
    <button
      type="button"
      onClick={() => onClick?.(sq.index)}
      style={style}
      className={`group relative overflow-hidden paper-grain border-[0.5px] border-navy-900/25 text-navy-900 transition-[filter] hover:brightness-[0.96] focus-visible:outline-2 focus-visible:outline-brand-400 ${ring}`}
      aria-label={`${sq.name}${sq.price ? `, harga ${sq.price} koin` : ''}${owner ? `, milik ${owner.name}` : ''}`}
    >
      {group && (
        <div className={`absolute ${bandPos[side]} grid place-items-center`} style={{ background: `linear-gradient(135deg, ${group.color}, color-mix(in oklab, ${group.color} 75%, black))` }}>
          {certificate ? (
            <Award className="text-amber-200 drop-shadow w-[70%] h-[70%] max-w-[18px] max-h-[18px]" strokeWidth={2.6} />
          ) : modules > 0 ? (
            <div className={`flex ${vertical ? 'flex-col' : ''} gap-[1.5px]`}>
              {Array.from({ length: modules }).map((_, k) => (
                <span key={k} className="block size-[max(3px,0.55cqw)] rounded-[1px] bg-white shadow-[0_1px_0_#0006]" />
              ))}
            </div>
          ) : (
            <OrganIcon id={group.icon} className="text-white/90 w-[58%] h-[58%] max-w-[14px] max-h-[14px]" strokeWidth={2.4} />
          )}
        </div>
      )}
      {art ? (
        <div className={`absolute inset-0 flex flex-col items-center gap-[2%] text-center ${artPad[side]}`}>
          <span className="hidden w-full shrink-0 font-bold leading-[1.05] text-[max(6px,0.92cqw)] tracking-tight line-clamp-2 text-balance @lg:block">{sq.short}</span>
          <div className={`flex min-h-0 w-full flex-1 items-center justify-center gap-[4%] ${vertical ? 'flex-row' : 'flex-col'}`}>
            <img
              src={art}
              alt=""
              draggable={false}
              decoding="async"
              className={`min-h-0 min-w-0 object-contain drop-shadow-[0_1px_1.5px_#0f172a40] transition-transform duration-300 group-hover:scale-110 ${vertical ? 'h-full max-w-[64%]' : 'w-full flex-1'}`}
            />
            {sq.price != null && <span className="shrink-0 text-[max(6px,0.9cqw)] font-bold text-navy-700/85 tabular-nums">{sq.price}</span>}
          </div>
        </div>
      ) : (
        <div className={`absolute inset-0 flex items-center justify-center text-center ${contentPad[side]} gap-[2%] px-[4%]`}>
          {!group && <SquareIcon sq={sq} className={`w-[42%] h-auto max-w-[26px] ${iconColor(sq)}`} />}
          <span className="hidden @lg:block font-bold leading-[1.08] text-[max(6px,1.02cqw)] tracking-tight line-clamp-3 text-balance">{sq.short}</span>
          {sq.price != null && <span className="text-[max(6px,0.92cqw)] font-semibold text-navy-700/80 tabular-nums">{sq.price}</span>}
          {sq.fee != null && <span className="text-[max(6px,0.92cqw)] font-semibold text-red-700 tabular-nums">−{sq.fee}</span>}
        </div>
      )}
      {owner && (
        <div className={`absolute ${ownerPos[side]}`} style={{ background: owner.color }} title={`Milik ${owner.name}`} />
      )}
      {mortgaged && (
        <div className="absolute inset-0 grid place-items-center bg-[repeating-linear-gradient(45deg,#0f172a22_0_4px,transparent_4px_9px)]">
          <span className="rounded bg-navy-900/85 px-1 text-[max(5px,0.8cqw)] font-bold tracking-wider text-white">GADAI</span>
        </div>
      )}
    </button>
  );
});

function iconColor(sq: Square) {
  switch (sq.type) {
    case 'lab':
      return 'text-sky-700';
    case 'facility':
      return 'text-indigo-700';
    case 'clinical':
      return 'text-brand-700';
    case 'chance':
      return 'text-blue-600';
    case 'fee':
      return 'text-red-600';
    default:
      return 'text-navy-700';
  }
}

function Corner({ sq, style, ring, onClick }: { sq: Square; style: React.CSSProperties; ring: string; onClick?: (i: number) => void }) {
  const theme = {
    start: { bg: 'linear-gradient(135deg,#14b8a6,#0f766e)', fg: 'text-white', sub: '+200 koin' },
    isolation: { bg: 'linear-gradient(135deg,#fef3c7,#fde68a)', fg: 'text-amber-900', sub: 'Hanya berkunjung' },
    rest: { bg: 'linear-gradient(135deg,#dcfce7,#bbf7d0)', fg: 'text-green-900', sub: 'Bebas biaya' },
    goToIsolation: { bg: 'linear-gradient(135deg,#ef4444,#991b1b)', fg: 'text-white', sub: 'Langsung isolasi' },
  }[sq.type as 'start' | 'isolation' | 'rest' | 'goToIsolation'];
  return (
    <button
      type="button"
      onClick={() => onClick?.(sq.index)}
      style={{ ...style, background: theme.bg }}
      className={`relative overflow-hidden border-[0.5px] border-navy-900/30 ${theme.fg} ${ring}`}
      aria-label={sq.name}
    >
      {sq.type === 'isolation' && (
        <div className="absolute right-0 top-0 h-[64%] w-[64%] border-b-[3px] border-l-[3px] border-amber-700/50 bg-[repeating-linear-gradient(90deg,#92400e33_0_3px,transparent_3px_9px)]" />
      )}
      <div className="relative flex h-full flex-col items-center justify-center gap-[4%] p-[6%] text-center">
        <SquareIcon sq={sq} className="w-[34%] h-auto max-w-[44px] drop-shadow-sm" />
        <span className="font-display font-extrabold leading-[1] text-[max(7px,1.45cqw)] uppercase tracking-tight">{sq.name}</span>
        <span className="hidden @md:block text-[max(5px,0.85cqw)] font-semibold opacity-80">{theme.sub}</span>
      </div>
    </button>
  );
}

/* ---------------- Papan ---------------- */
export interface BoardProps {
  state?: GameState | null;
  /** Posisi pion yang ditampilkan (untuk animasi langkah demi langkah) */
  positions?: Record<string, number>;
  activePlayerId?: string | null;
  highlight?: number | null;
  onTileClick?: (i: number) => void;
  center?: ReactNode;
  className?: string;
  /** Efek gelombang saat pion mendarat */
  landing?: { square: number; key: number } | null;
  /** Pemain yang sedang melangkah (pion diangkat) */
  moving?: string | null;
}

const LAND_COLOR: Record<string, string> = {
  disease: '#2dd4bf',
  lab: '#38bdf8',
  facility: '#818cf8',
  clinical: '#34d399',
  chance: '#60a5fa',
  fee: '#f87171',
  start: '#fbbf24',
  isolation: '#fbbf24',
  rest: '#86efac',
  goToIsolation: '#ef4444',
};

export function Board({ state, positions, activePlayerId, highlight, onTileClick, center, className = '', landing, moving }: BoardProps) {
  const players = state?.players ?? [];
  const byId = new Map(players.map((p) => [p.id, p]));
  const pos = positions ?? Object.fromEntries(players.map((p) => [p.id, p.position]));

  // Kelompokkan pion per petak untuk ditata berdampingan
  const stacks = new Map<number, PlayerState[]>();
  for (const p of players) {
    if (p.bankrupt) continue;
    const at = pos[p.id] ?? p.position;
    if (!stacks.has(at)) stacks.set(at, []);
    stacks.get(at)!.push(p);
  }

  return (
    <div className={`@container relative aspect-square w-full select-none ${className}`}>
      <div className="absolute -inset-[3%] rounded-[4%] bg-brand-400/20 blur-2xl" />
      <div className="absolute -inset-[1.6%] rounded-[3.2%] bg-[linear-gradient(135deg,#5eead4,#0f766e_30%,#0b2a40_60%,#14b8a6)] shadow-[0_30px_80px_-20px_#000,0_0_0_1px_#ffffff33_inset]" />
      <div className="absolute -inset-[0.7%] rounded-[2.2%] bg-[#04111f]" />
      <div className="relative grid h-full w-full overflow-hidden rounded-[1.2%] bg-cream" style={{ gridTemplateColumns: GRID, gridTemplateRows: GRID }}>
        {BOARD.map((sq) => {
          const prop = state?.properties[sq.index];
          return (
            <Tile
              key={sq.index}
              sq={sq}
              owner={prop?.owner ? byId.get(prop.owner) : null}
              modules={prop?.modules}
              certificate={prop?.certificate}
              mortgaged={prop?.mortgaged}
              highlight={highlight === sq.index}
              onClick={onTileClick}
            />
          );
        })}
        <div className="relative overflow-hidden" style={{ gridColumn: '2 / 11', gridRow: '2 / 11' }}>
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_45%,#11475a,#0a2a3d_50%,#061a2b)]" />
          <div className="absolute inset-0 hex-bg opacity-70" />
          <div className="absolute inset-0 shadow-[inset_0_0_40px_#000a]" />
          <svg className="absolute inset-x-0 bottom-[10%] w-full opacity-40" viewBox="0 0 400 60" preserveAspectRatio="none" aria-hidden>
            <path className="ecg-line" d="M0 30h120l12-20 18 40 14-30 10 10h226" fill="none" stroke="#2dd4bf" strokeWidth="1.6" />
          </svg>
          <div className="relative h-full w-full">{center}</div>
        </div>
      </div>

      {/* Gelombang mendarat */}
      {landing && (
        <div className="pointer-events-none absolute inset-0" key={landing.key}>
          {[0, 1].map((r) => (
            <span
              key={r}
              className="absolute aspect-square w-[9%] rounded-full border-[max(2px,0.5cqw)]"
              style={{
                left: `${tileCenter(landing.square).x}%`,
                top: `${tileCenter(landing.square).y}%`,
                borderColor: LAND_COLOR[BOARD[landing.square].type] ?? '#fff',
                boxShadow: `0 0 18px ${LAND_COLOR[BOARD[landing.square].type] ?? '#fff'}`,
                animation: `land-ring 0.9s ${r * 0.18}s ease-out both`,
              }}
            />
          ))}
        </div>
      )}

      {/* Pion */}
      <div className="pointer-events-none absolute inset-0">
        {[...stacks.entries()].flatMap(([at, ps]) =>
          ps.map((p, k) => {
            const c = tileCenter(at);
            const n = ps.length;
            const spread = n > 1 ? 2.1 : 0;
            const angle = (k / n) * Math.PI * 2 - Math.PI / 2;
            const x = c.x + Math.cos(angle) * spread;
            const y = c.y + Math.sin(angle) * spread * 0.9;
            const active = activePlayerId === p.id;
            const walking = moving === p.id;
            return (
              <motion.div
                key={p.id}
                className="absolute"
                initial={false}
                animate={{ left: `${x}%`, top: `${y}%`, scale: active ? 1.14 : 0.94 }}
                transition={walking ? { duration: 0.24, ease: 'easeInOut' } : { type: 'spring', stiffness: 380, damping: 28, mass: 0.6 }}
                style={{ translateX: '-50%', translateY: '-66%', zIndex: walking ? 40 : active ? 30 : 20 + k }}
              >
                {/* satu lompatan setiap petak, lalu menapak dengan efek pegas */}
                <motion.div
                  key={walking ? at : 'still'}
                  initial={{ y: '0%', scaleY: 1 }}
                  animate={walking ? { y: ['0%', '-62%', '0%', '0%'], scaleY: [0.88, 1.08, 0.86, 1] } : { y: '0%', scaleY: 1 }}
                  transition={{ duration: 0.29, times: [0, 0.42, 0.83, 1], ease: 'easeInOut' }}
                  style={{ transformOrigin: '50% 100%' }}
                >
                  <motion.div animate={active && !walking ? { y: [0, -3, 0] } : { y: 0 }} transition={active && !walking ? { repeat: Infinity, duration: 1.4, ease: 'easeInOut' } : {}}>
                    <div className="h-[max(18px,4.4cqw)] w-[max(18px,4.4cqw)]">
                      <HeroToken pawn={p.pawn} color={p.color} active={active} />
                    </div>
                  </motion.div>
                </motion.div>
              </motion.div>
            );
          }),
        )}
      </div>
    </div>
  );
}

/** Pion hero: potret bulat dengan cincin warna pemain & bayangan di papan */
function HeroToken({ pawn, color, active }: { pawn: string; color: string; active: boolean }) {
  return (
    <div className="relative h-full w-full">
      <div className="absolute left-1/2 top-[84%] h-[30%] w-[86%] -translate-x-1/2 rounded-[50%] bg-black/50 blur-[2px]" />
      <div
        className="absolute inset-0 overflow-hidden rounded-full"
        style={{
          background: `radial-gradient(circle at 50% 30%, color-mix(in oklab, ${color} 50%, white), ${color} 60%, color-mix(in oklab, ${color} 55%, black))`,
          boxShadow: `0 0 0 max(1.5px,0.28cqw) ${active ? '#ffffff' : `color-mix(in oklab, ${color} 65%, white)`}, 0 4px 8px -2px #000c${active ? `, 0 0 16px 4px ${color}` : ''}`,
        }}
      >
        <HeroImage pawn={pawn} className="absolute inset-0 h-full w-full translate-y-[7%] scale-[1.1]" />
      </div>
    </div>
  );
}
