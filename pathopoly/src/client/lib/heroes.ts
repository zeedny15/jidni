import { useSyncExternalStore } from 'react';
import { AVATARS, PAWNS, type PawnId } from '../../engine/pieces';

/**
 * Enam karakter (hero) PATHOPOLY. Setiap hero terikat satu-satu dengan pion pada engine
 * (id hero = id pion), sehingga protokol permainan & aturan tidak berubah: memilih hero
 * berarti memilih pion. Profil hero hanya kosmetik — tidak memberi keuntungan permainan.
 */
export type HairStyle = 'short' | 'bob' | 'spiky' | 'bun' | 'slick' | 'ponytail';
export type Prop = 'stethoscope' | 'capsule' | 'virus' | 'syringe' | 'heart' | 'testtube';

export interface HeroDef {
  id: PawnId;
  name: string;
  role: string;
  motto: string;
  /** Warna identitas: dipakai sebagai warna pemain di papan */
  color: string;
  /** Warna seragam/scrub */
  scrub: string;
  skin: string;
  hair: string;
  hairStyle: HairStyle;
  coat: boolean;
  glasses?: boolean;
  nurseCap?: boolean;
  prop: Prop;
  /** Avatar emoji untuk protokol (harus termasuk AVATARS) */
  avatar: (typeof AVATARS)[number];
}

export const HEROES: HeroDef[] = [
  {
    id: 'stetoskop',
    name: 'dr. Sena',
    role: 'Dokter Penyakit Dalam',
    motto: 'Anamnesis yang baik adalah separuh diagnosis.',
    color: '#14b8a6',
    scrub: '#0f9c8c',
    skin: '#e9b98f',
    hair: '#1d1b2b',
    hairStyle: 'short',
    coat: true,
    prop: 'stethoscope',
    avatar: '🧑‍⚕️',
  },
  {
    id: 'kapsul',
    name: 'Apt. Kira',
    role: 'Apoteker Klinis',
    motto: 'Dosis tepat, terapi selamat.',
    color: '#f97316',
    scrub: '#f97316',
    skin: '#f1c7a3',
    hair: '#6b3a24',
    hairStyle: 'bob',
    coat: true,
    prop: 'capsule',
    avatar: '👩‍⚕️',
  },
  {
    id: 'mikroskop',
    name: 'Rafi',
    role: 'Peneliti Patologi',
    motto: 'Setiap sel menyimpan cerita.',
    color: '#8b5cf6',
    scrub: '#7c4ee6',
    skin: '#c98e62',
    hair: '#2a2238',
    hairStyle: 'spiky',
    coat: true,
    glasses: true,
    prop: 'virus',
    avatar: '🧑‍🔬',
  },
  {
    id: 'spuit',
    name: 'Ners Lala',
    role: 'Perawat Gawat Darurat',
    motto: 'Cepat, tepat, penuh empati.',
    color: '#3b82f6',
    scrub: '#3b82f6',
    skin: '#f3cfae',
    hair: '#3a2418',
    hairStyle: 'bun',
    coat: false,
    nurseCap: true,
    prop: 'syringe',
    avatar: '👩‍⚕️',
  },
  {
    id: 'jantung',
    name: 'dr. Jaya',
    role: 'Dokter Spesialis Jantung',
    motto: 'Dengarkan irama, pahami mekanismenya.',
    color: '#ef4444',
    scrub: '#dc3b3b',
    skin: '#b97a52',
    hair: '#141018',
    hairStyle: 'slick',
    coat: true,
    prop: 'heart',
    avatar: '👨‍⚕️',
  },
  {
    id: 'tabung',
    name: 'Tia',
    role: 'Analis Laboratorium',
    motto: 'Hasil lab bicara lewat angka.',
    color: '#eab308',
    scrub: '#d9a406',
    skin: '#e7b48c',
    hair: '#4a2c1c',
    hairStyle: 'ponytail',
    coat: true,
    prop: 'testtube',
    avatar: '👩‍🔬',
  },
];

if (HEROES.length !== PAWNS.length) throw new Error('Jumlah hero harus sama dengan jumlah pion');

export const HERO: Record<string, HeroDef> = Object.fromEntries(HEROES.map((h) => [h.id, h]));
export const heroOf = (pawn: string | null | undefined): HeroDef => HERO[pawn ?? ''] ?? HEROES[0];
export const heroColor = (pawn: string) => heroOf(pawn).color;

/* ---------------- Potret hero (dirender sekali dari model 3D saat memuat) ---------------- */
let portraits: Record<string, string> = {};
const subs = new Set<() => void>();
export function setPortraits(p: Record<string, string>) {
  portraits = { ...portraits, ...p };
  subs.forEach((f) => f());
}
export function getPortrait(id: string): string | undefined {
  return portraits[id];
}
export function usePortraits() {
  return useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => portraits,
  );
}
