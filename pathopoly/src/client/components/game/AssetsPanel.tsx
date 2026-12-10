import { useState } from 'react';
import { Award, Hammer, Landmark, Layers, Lock, LockOpen, Minus, Microscope, ScanLine } from 'lucide-react';
import { BOARD, LAB_INDICES, FACILITY_INDICES, groupSquares } from '../../../engine/board';
import { GROUPS, type GroupId } from '../../../engine/data';
import {
  buildLevel,
  canManageAssets,
  diseaseRent,
  labRent,
  moduleCostOf,
  moduleSaleValue,
  mortgageValue,
  ownsWholeGroup,
  redeemCost,
  wealthOf,
} from '../../../engine/engine';
import type { Action, GameState } from '../../../engine/types';
import { OrganIcon } from '../Icons';
import { diseaseArt } from '../../lib/diseaseArt';
import { Coin } from '../Brand';
import { canActAs, type GameController } from '../../lib/controller';
import { sfx } from '../../lib/sound';
import { Avatar } from './PlayersPanel';

/** Tombol pengelolaan aset yang tersedia untuk satu petak */
export function propertyActions(state: GameState, actor: string, i: number) {
  const prop = state.properties[i];
  const sq = BOARD[i];
  if (prop.owner !== actor) return [];
  const out: { action: Action; label: string; tone: 'build' | 'sell' | 'mortgage' | 'redeem' | 'cert'; cost?: number; gain?: number }[] = [];
  const raising = canManageAssets(state, actor, true);
  const building = canManageAssets(state, actor, false);
  if (sq.type === 'disease') {
    const g = sq.group!;
    const squares = groupSquares(g);
    const full = ownsWholeGroup(state, actor, g);
    const anyMortgaged = squares.some((x) => state.properties[x].mortgaged);
    const minLevel = Math.min(...squares.map((x) => buildLevel(state, x)));
    const maxLevel = Math.max(...squares.map((x) => buildLevel(state, x)));
    const lvl = buildLevel(state, i);
    if (building && full && !anyMortgaged && !prop.certificate && prop.modules < 4 && prop.modules <= minLevel && state.bank.modules > 0) {
      out.push({ action: { type: 'BUILD', square: i }, label: 'Bangun modul', tone: 'build', cost: moduleCostOf(i) });
    }
    if (building && prop.modules === 4 && squares.every((x) => buildLevel(state, x) >= 4) && state.bank.certificates > 0) {
      out.push({ action: { type: 'CERTIFY', square: i }, label: 'Tukar sertifikat', tone: 'cert' });
    }
    if (raising && lvl > 0 && (lvl >= maxLevel || prop.certificate)) {
      out.push({ action: { type: 'SELL_BUILDING', square: i }, label: 'Jual bangunan', tone: 'sell', gain: prop.certificate && state.bank.modules < 4 ? moduleSaleValue(i) * 4 : moduleSaleValue(i) });
    }
    if (raising && !prop.mortgaged && maxLevel === 0) out.push({ action: { type: 'MORTGAGE', square: i }, label: 'Gadai', tone: 'mortgage', gain: mortgageValue(i) });
  } else if (raising && !prop.mortgaged) {
    out.push({ action: { type: 'MORTGAGE', square: i }, label: 'Gadai', tone: 'mortgage', gain: mortgageValue(i) });
  }
  if (building && prop.mortgaged) out.push({ action: { type: 'UNMORTGAGE', square: i }, label: 'Tebus', tone: 'redeem', cost: redeemCost(i) });
  return out;
}

const TONE: Record<string, string> = {
  build: 'bg-brand-500 text-navy-950 hover:bg-brand-400',
  cert: 'bg-amber-400 text-navy-950 hover:bg-amber-300',
  sell: 'bg-white/10 text-white hover:bg-white/20',
  mortgage: 'bg-white/10 text-white hover:bg-white/20',
  redeem: 'bg-blue-500 text-white hover:bg-blue-400',
};
const TONE_ICON: Record<string, React.ReactNode> = {
  build: <Hammer size={13} />,
  cert: <Award size={13} />,
  sell: <Minus size={13} />,
  mortgage: <Lock size={13} />,
  redeem: <LockOpen size={13} />,
};

export function ActionButtons({ c, actor, square, onDone }: { c: GameController; actor: string; square: number; onDone?: () => void }) {
  const [busy, setBusy] = useState(false);
  if (!canActAs(c, actor)) return null;
  const acts = propertyActions(c.state, actor, square);
  if (!acts.length) return null;
  return (
    <div className="flex flex-wrap gap-1.5">
      {acts.map((a) => (
        <button
          key={a.action.type}
          disabled={busy || (a.cost != null && c.state.players.find((p) => p.id === actor)!.coins < a.cost)}
          onClick={async () => {
            setBusy(true);
            sfx.click();
            await c.dispatch(actor, a.action);
            setBusy(false);
            onDone?.();
          }}
          className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold transition disabled:opacity-40 ${TONE[a.tone]}`}
        >
          {TONE_ICON[a.tone]} {a.label}
          {a.cost != null && <span className="opacity-75">−{a.cost}</span>}
          {a.gain != null && <span className="opacity-75">+{a.gain}</span>}
        </button>
      ))}
    </div>
  );
}

export function AssetsPanel({ c, playerId, onOpenSquare }: { c: GameController; playerId: string; onOpenSquare: (i: number) => void }) {
  const s = c.state;
  const p = s.players.find((x) => x.id === playerId)!;
  const w = wealthOf(s, playerId);
  const groups = (Object.keys(GROUPS).map(Number) as GroupId[]).map((g) => ({ g, squares: groupSquares(g) }));
  const owned = (i: number) => s.properties[i].owner === playerId;
  const labs = LAB_INDICES.filter(owned);
  const facs = FACILITY_INDICES.filter(owned);

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3 rounded-2xl bg-white/5 p-3 ring-1 ring-white/10">
        <Avatar p={p} size={44} />
        <div className="min-w-0 flex-1">
          <div className="truncate font-display text-lg font-bold">{p.name}</div>
          <div className="text-xs text-slate-400">Total kekayaan</div>
        </div>
        <div className="text-right">
          <div className="flex items-center justify-end gap-1 font-display text-xl font-extrabold text-amber-200">
            <Coin size={18} />
            {w.wealth.toLocaleString('id-ID')}
          </div>
          <div className="text-[11px] text-slate-400">
            Koin {w.coins.toLocaleString('id-ID')} · Petak {w.propertyValue.toLocaleString('id-ID')}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2 text-center text-[11px]">
        <Stat label="Modul" value={w.moduleValue} />
        <Stat label="Sertifikat" value={w.certificateValue} />
        <Stat label="Sewa diterima" value={p.stats.rentReceived} />
      </div>

      <div className="space-y-2">
        {groups.every(({ squares }) => !squares.some(owned)) && labs.length + facs.length === 0 && (
          <div className="rounded-2xl border border-dashed border-white/15 p-5 text-center text-sm text-slate-400">Belum memiliki petak. Jawab kasus klinis dengan benar untuk membeli penyakit!</div>
        )}
        {groups.map(({ g, squares }) => {
          const G = GROUPS[g];
          const mine = squares.filter(owned);
          const full = mine.length === squares.length;
          if (!mine.length) return null;
          return (
            <div key={g} className={`rounded-2xl p-2.5 ring-1 ${full ? 'bg-white/8 ring-white/25' : 'bg-white/[0.03] ring-white/8'}`}>
              <div className="mb-1.5 flex items-center gap-2 text-[12px] font-bold">
                <span className="grid size-6 place-items-center rounded-lg text-white" style={{ background: G.color }}>
                  <OrganIcon id={G.icon} size={14} />
                </span>
                <span className="truncate">{G.name}</span>
                <span className={`ml-auto chip ${full ? 'bg-amber-400 text-navy-900' : 'bg-white/8 text-slate-300'}`}>
                  {full ? 'Dikuasai' : `${mine.length}/${squares.length}`}
                </span>
              </div>
              <div className="space-y-1">
                {squares.map((i) => {
                  const pr = s.properties[i];
                  const mineHere = pr.owner === playerId;
                  const other = pr.owner && !mineHere ? s.players.find((x) => x.id === pr.owner) : null;
                  return (
                    <div key={i} className={`rounded-xl px-2 py-1.5 ${mineHere ? 'bg-navy-950/50' : 'opacity-55'}`}>
                      <div className="flex items-center gap-2">
                        <button onClick={() => onOpenSquare(i)} className="flex min-w-0 flex-1 items-center gap-2 text-left text-[13px] font-semibold hover:underline">
                          {diseaseArt(BOARD[i].diseaseId) && (
                            <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-white p-0.5">
                              <img src={diseaseArt(BOARD[i].diseaseId)} alt="" className="h-full w-full object-contain" draggable={false} />
                            </span>
                          )}
                          <span className="truncate">{BOARD[i].name}</span>
                        </button>
                        {other && <span className="size-2.5 shrink-0 rounded-full" style={{ background: other.color }} title={`Milik ${other.name}`} />}
                        {mineHere && pr.certificate && <Award size={14} className="text-amber-300" />}
                        {mineHere && pr.modules > 0 && (
                          <span className="inline-flex items-center gap-0.5 text-[11px] text-brand-200">
                            <Layers size={12} />
                            {pr.modules}
                          </span>
                        )}
                        {mineHere && pr.mortgaged && <Lock size={13} className="text-red-300" />}
                        {mineHere && <span className="text-[11px] tabular-nums text-slate-400">sewa {diseaseRent(s, i)}</span>}
                      </div>
                      {mineHere && (
                        <div className="mt-1">
                          <ActionButtons c={c} actor={playerId} square={i} />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
        {(labs.length > 0 || facs.length > 0) && (
          <div className="rounded-2xl bg-white/[0.03] p-2.5 ring-1 ring-white/8">
            <div className="mb-1.5 flex items-center gap-2 text-[12px] font-bold">
              <span className="grid size-6 place-items-center rounded-lg bg-sky-700 text-white">
                <Landmark size={14} />
              </span>
              Laboratorium & Fasilitas
            </div>
            {[...labs, ...facs].map((i) => (
              <div key={i} className="rounded-xl bg-navy-950/50 px-2 py-1.5">
                <div className="flex items-center gap-2">
                  {BOARD[i].type === 'lab' ? <Microscope size={14} className="text-sky-300" /> : <ScanLine size={14} className="text-indigo-300" />}
                  <button onClick={() => onOpenSquare(i)} className="min-w-0 flex-1 truncate text-left text-[13px] font-semibold hover:underline">
                    {BOARD[i].name}
                  </button>
                  {s.properties[i].mortgaged && <Lock size={13} className="text-red-300" />}
                  {BOARD[i].type === 'lab' && <span className="text-[11px] text-slate-400">sewa {labRent(s, i)}</span>}
                </div>
                <div className="mt-1">
                  <ActionButtons c={c} actor={playerId} square={i} />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      <div className="rounded-xl bg-white/5 px-3 py-2 text-[11px] text-slate-400">
        Bank: {s.bank.modules} token Modul Pemahaman · {s.bank.certificates} token Sertifikat Kompetensi
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl bg-white/5 px-2 py-2 ring-1 ring-white/8">
      <div className="font-bold text-white tabular-nums">{value.toLocaleString('id-ID')}</div>
      <div className="text-slate-400">{label}</div>
    </div>
  );
}
