import { Gavel, ListChecks, Minus, Plus, Timer, Trophy } from 'lucide-react';
import type { AnswerMode, GameMode, Settings } from '../../engine/types';
import { Choice, Label } from './Game';

export const DEFAULT_SETTINGS: Settings = { mode: 'standard', shortMinutes: 45, answerMode: 'examiner' };

/** Pengaturan pertandingan: mode menang & cara menilai jawaban kasus klinis */
export function MatchSettings({ settings, onChange, disabled }: { settings: Settings; onChange: (s: Settings) => void; disabled?: boolean }) {
  return (
    <div className="space-y-3">
      <div>
        <Label className="mb-1.5">Mode kemenangan</Label>
        <div className="grid grid-cols-2 gap-1.5">
          <Choice<GameMode> value="standard" current={settings.mode} onPick={(mode) => onChange({ ...settings, mode })} disabled={disabled}>
            <span className="flex items-center gap-1.5">
              <Trophy size={14} /> Standar
            </span>
            <span className="mt-0.5 block text-[11px] font-semibold text-slate-400">Bertahan terakhir · ±60 mnt</span>
          </Choice>
          <Choice<GameMode> value="short" current={settings.mode} onPick={(mode) => onChange({ ...settings, mode })} disabled={disabled}>
            <span className="flex items-center gap-1.5">
              <Timer size={14} /> Singkat
            </span>
            <span className="mt-0.5 block text-[11px] font-semibold text-slate-400">Kekayaan terbesar menang</span>
          </Choice>
        </div>
        {settings.mode === 'short' && (
          <div className="mt-1.5 flex items-center gap-2 rounded-lg bg-white/[0.05] px-3 py-1.5 ring-1 ring-inset ring-white/10">
            <Timer size={14} className="text-brand-300" />
            <span className="font-game text-[13px] font-bold">Batas waktu</span>
            <div className="ml-auto flex items-center gap-1.5">
              <button type="button" disabled={disabled} className="press grid size-7 place-items-center rounded-md bg-white/10" onClick={() => onChange({ ...settings, shortMinutes: Math.max(15, settings.shortMinutes - 5) })} aria-label="Kurangi waktu">
                <Minus size={13} />
              </button>
              <span className="w-14 text-center font-game font-extrabold tabular-nums">{settings.shortMinutes} mnt</span>
              <button type="button" disabled={disabled} className="press grid size-7 place-items-center rounded-md bg-white/10" onClick={() => onChange({ ...settings, shortMinutes: Math.min(120, settings.shortMinutes + 5) })} aria-label="Tambah waktu">
                <Plus size={13} />
              </button>
            </div>
          </div>
        )}
      </div>
      <div>
        <Label className="mb-1.5">Penilaian kasus klinis</Label>
        <div className="grid grid-cols-2 gap-1.5">
          <Choice<AnswerMode> value="examiner" current={settings.answerMode} onPick={(answerMode) => onChange({ ...settings, answerMode })} disabled={disabled}>
            <span className="flex items-center gap-1.5">
              <Gavel size={14} /> Penguji
            </span>
            <span className="mt-0.5 block text-[11px] font-semibold text-slate-400">Aturan asli · pemain kiri menilai</span>
          </Choice>
          <Choice<AnswerMode> value="choice" current={settings.answerMode} onPick={(answerMode) => onChange({ ...settings, answerMode })} disabled={disabled}>
            <span className="flex items-center gap-1.5">
              <ListChecks size={14} /> Pilihan ganda
            </span>
            <span className="mt-0.5 block text-[11px] font-semibold text-slate-400">4 opsi · dinilai otomatis</span>
          </Choice>
        </div>
      </div>
    </div>
  );
}
