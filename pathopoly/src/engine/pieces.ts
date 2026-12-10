/** Pion & avatar yang dapat dipilih pemain. Pion terinspirasi alat medis (komponen: 6 pion). */
export const PAWNS = [
  { id: 'stetoskop', name: 'Stetoskop' },
  { id: 'kapsul', name: 'Kapsul' },
  { id: 'mikroskop', name: 'Mikroskop' },
  { id: 'spuit', name: 'Spuit' },
  { id: 'jantung', name: 'Jantung' },
  { id: 'tabung', name: 'Tabung Reaksi' },
] as const;

export type PawnId = (typeof PAWNS)[number]['id'];

export const AVATARS = ['🧑‍⚕️', '👩‍⚕️', '👨‍⚕️', '🧑‍🔬', '👩‍🔬', '👨‍🔬', '🦸', '🦉', '🐼', '🦊', '🐨', '🐯'] as const;

/** Warna pemain menurut urutan kursi */
export const PLAYER_COLORS = ['#14b8a6', '#f97316', '#8b5cf6', '#ef4444', '#3b82f6', '#eab308'] as const;

export const isPawn = (p: string): p is PawnId => PAWNS.some((x) => x.id === p);
