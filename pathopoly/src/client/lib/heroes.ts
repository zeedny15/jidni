import { useSyncExternalStore } from 'react';
import { AVATARS, PAWNS, type PawnId } from '../../engine/pieces';

/**
 * Enam karakter (hero) PATHOPOLY: lima anggota tim pengusul (Lampiran 2 proposal) dengan
 * gelar sesuai permintaan tim, ditambah satu mentor fiktif agar tersedia 6 pion. Setiap hero
 * terikat satu-satu dengan pion pada engine (id hero = id pion), sehingga protokol permainan
 * & aturan tidak berubah: memilih hero berarti memilih pion. Hero hanya kosmetik.
 */
/**
 * sidepart: disisir ke sisi kanan (dilihat dari depan)
 * wavy: atas tebal bergelombang disapu ke atas dengan belahan tengah, samping tipis (fade)
 */
export type HairStyle = 'short' | 'spiky' | 'slick' | 'sidepart' | 'curly' | 'gray' | 'wavy';
export type Prop = 'brain' | 'bone' | 'chart' | 'book' | 'pencil' | 'virus';
export type Outfit = 'coat' | 'scrubs' | 'shirt';

/**
 * Struktur wajah khusus yang mengikuti wajah asli anggota tim. Tanpa ini hero memakai
 * wajah chibi bulat standar. Dengan ini: kepala lonjong berahang tegas, alis tebal, mata
 * almond agak sayu, hidung berujung bulat, bibir penuh dengan senyum lebar.
 */
export interface FaceDef {
  /** 0..1: rahang menyempit ke dagu (bentuk V) */
  jaw: number;
  /** 0..1: wajah bagian bawah lebih panjang */
  long: number;
  iris: string;
  lips: string;
  /** skala telinga (1 = standar) */
  ear: number;
}

export interface HeroDef {
  id: PawnId;
  /** Nama lengkap dengan gelar — juga nama pemain bawaan */
  name: string;
  /** Nama singkat tanpa gelar */
  short: string;
  /** Gelar */
  title: string;
  role: string;
  motto: string;
  /** Warna identitas: dipakai sebagai warna pemain di papan */
  color: string;
  /** Warna seragam/scrub/kemeja dalam */
  scrub: string;
  skin: string;
  hair: string;
  hairStyle: HairStyle;
  face?: FaceDef;
  outfit: Outfit;
  /** Kompatibilitas: berjas dokter */
  coat: boolean;
  glasses?: 'round' | 'square' | 'big';
  /** Penutup kepala bedah */
  surgicalCap?: string;
  /** Lampu kepala bedah */
  headlamp?: boolean;
  /** Masker bedah tergantung di leher */
  mask?: boolean;
  /** Dasi */
  tie?: string;
  /** Stetoskop di leher */
  stethoscope?: boolean;
  /** Papan nama kardus khas ospek */
  ospek?: boolean;
  /** Tas ransel */
  backpack?: string;
  /** Kumis */
  mustache?: boolean;
  /** Celana */
  pants?: string;
  /** Kemeja dimasukkan ke celana bersabuk */
  belt?: boolean;
  prop: Prop;
  /** Avatar emoji untuk protokol (harus termasuk AVATARS) */
  avatar: (typeof AVATARS)[number];
}

const H = (h: Omit<HeroDef, 'name' | 'coat'>): HeroDef => ({ ...h, name: `${h.short}, ${h.title}`, coat: h.outfit === 'coat' });

export const HEROES: HeroDef[] = [
  H({
    id: 'stetoskop',
    short: 'dr. Kaka',
    title: 'Sp.BS',
    role: 'Spesialis Bedah Saraf',
    motto: 'Presisi milimeter, keputusan sepersekian detik.',
    color: '#14b8a6',
    scrub: '#0f8f84',
    skin: '#d6a274',
    hair: '#17131c',
    hairStyle: 'short',
    outfit: 'scrubs',
    surgicalCap: '#0b6f73',
    headlamp: true,
    mask: true,
    prop: 'brain',
    avatar: '👨‍⚕️',
  }),
  H({
    id: 'kapsul',
    short: 'dr. Zeedni',
    title: 'Sp.OT',
    role: 'Spesialis Ortopedi & Traumatologi',
    motto: 'Tulang patah bisa disambung, semangat jangan sampai patah.',
    color: '#f97316',
    scrub: '#e8661a',
    skin: '#b87c50',
    hair: '#16110f',
    hairStyle: 'wavy',
    face: { jaw: 0.85, long: 0.7, iris: '#3b2417', lips: '#b0646a', ear: 1.15 },
    outfit: 'coat',
    stethoscope: true,
    prop: 'bone',
    avatar: '🧑‍⚕️',
  }),
  H({
    id: 'mikroskop',
    short: 'dr. Bagas',
    title: 'M.Kes',
    role: 'Magister Kesehatan',
    motto: 'Data yang rapi, kesehatan masyarakat terjaga.',
    color: '#8b5cf6',
    scrub: '#dfe9fb',
    skin: '#e0ad82',
    hair: '#221a26',
    hairStyle: 'slick',
    outfit: 'coat',
    glasses: 'square',
    tie: '#7c4ee6',
    prop: 'chart',
    avatar: '👨‍⚕️',
  }),
  H({
    id: 'spuit',
    short: 'Romy',
    title: 'Mahasiswa FK',
    role: 'Calon dokter, rajin praktikum',
    motto: 'Hari ini praktikum, besok jadi dokter.',
    color: '#3b82f6',
    scrub: '#3b82f6',
    skin: '#c48a5c',
    hair: '#1a1418',
    hairStyle: 'curly',
    outfit: 'coat',
    stethoscope: true,
    prop: 'book',
    avatar: '🧑‍🔬',
  }),
  H({
    id: 'tabung',
    short: 'Rangga',
    title: 'Maba culun',
    role: 'Mahasiswa baru, catatannya paling lengkap',
    motto: 'Kacamata tebal, catatan lengkap, semangat penuh!',
    color: '#eab308',
    scrub: '#f8fafc',
    skin: '#e7b48c',
    hair: '#14111a',
    hairStyle: 'sidepart',
    outfit: 'shirt',
    pants: '#121419',
    belt: true,
    glasses: 'big',
    ospek: true,
    backpack: '#f472b6',
    prop: 'pencil',
    avatar: '🧑‍🔬',
  }),
  H({
    id: 'jantung',
    short: 'Prof. Patho',
    title: 'Mentor',
    role: 'Mentor Patofisiologi',
    motto: 'Pahami mekanismenya, bukan sekadar hafalannya.',
    color: '#ef4444',
    scrub: '#b83a3a',
    skin: '#d9a679',
    hair: '#b9c0ca',
    hairStyle: 'gray',
    outfit: 'coat',
    glasses: 'round',
    mustache: true,
    tie: '#b91c1c',
    prop: 'virus',
    avatar: '👨‍🔬',
  }),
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

/** Apakah nama ini nama bawaan salah satu karakter (belum diganti pemain)? */
export const isHeroName = (n: string) => HEROES.some((h) => h.name === n.trim());
/** Nama tampil pemain: nama yang diketik, atau nama karakter bila kosong */
export const displayName = (name: string, heroId: string) => name.trim() || heroOf(heroId).name;
