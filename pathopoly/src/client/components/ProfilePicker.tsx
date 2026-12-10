import { AVATARS, PAWNS } from '../../engine/pieces';
import { PawnToken } from './Brand';

export interface Profile {
  name: string;
  avatar: string;
  pawn: string;
}

export function ProfilePicker({ value, onChange, takenPawns = [], color = '#14b8a6', compact = false }: { value: Profile; onChange: (p: Profile) => void; takenPawns?: string[]; color?: string; compact?: boolean }) {
  return (
    <div className="space-y-4">
      <label className="block">
        <span className="mb-1.5 block text-sm font-semibold text-slate-300">Nama pemain</span>
        <input className="field" value={value.name} maxLength={18} placeholder="mis. dr. Rani" onChange={(e) => onChange({ ...value, name: e.target.value })} />
      </label>
      <div>
        <span className="mb-1.5 block text-sm font-semibold text-slate-300">Avatar</span>
        <div className={`grid gap-1.5 ${compact ? 'grid-cols-6' : 'grid-cols-6 sm:grid-cols-12'}`}>
          {AVATARS.map((a) => (
            <button
              key={a}
              type="button"
              onClick={() => onChange({ ...value, avatar: a })}
              className={`grid aspect-square place-items-center rounded-xl text-xl transition ${value.avatar === a ? 'bg-brand-500/25 ring-2 ring-brand-400 scale-105' : 'bg-white/5 ring-1 ring-white/10 hover:bg-white/10'}`}
              aria-label={`Avatar ${a}`}
              aria-pressed={value.avatar === a}
            >
              {a}
            </button>
          ))}
        </div>
      </div>
      <div>
        <span className="mb-1.5 block text-sm font-semibold text-slate-300">Pion</span>
        <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6">
          {PAWNS.map((p) => {
            const taken = takenPawns.includes(p.id) && value.pawn !== p.id;
            const sel = value.pawn === p.id;
            return (
              <button
                key={p.id}
                type="button"
                disabled={taken}
                onClick={() => onChange({ ...value, pawn: p.id })}
                className={`flex flex-col items-center gap-1.5 rounded-xl py-2.5 text-[11px] font-semibold transition ${sel ? 'bg-brand-500/20 ring-2 ring-brand-400' : 'bg-white/5 ring-1 ring-white/10 hover:bg-white/10'} disabled:opacity-30`}
                aria-pressed={sel}
              >
                <PawnToken pawn={p.id} color={sel ? color : '#475569'} size={30} />
                {p.name}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
