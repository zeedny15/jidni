// Keadaan satu pemain dalam paket biner kecil (24 sampai 42 bita, 20 kali per detik), dan cara menghaluskannya di HP teman.
import { SENJATA } from '../aksi/senjata.js';

const { abs, atan2, cos, floor, hypot, max, min, PI, round, sin } = Math, jepit = (v, a, b) => (v > a ? (v < b ? v : b) : a), lur = (a) => atan2(sin(a), cos(a)), TAU = PI * 2, X0 = 400, Z0 = 300, Y0 = 10;
export const NAMA_SENJATA = SENJATA.map((q) => q[0]);
/** Bendera keadaan. */
export const B = { terbang: 1, tanah: 2, bidik: 4, laser: 8, pingsan: 16, cepat: 32, perisai: 64, armor: 128, raksasa: 256, tuju: 512, naik: 1024, simpan: 2048, mundur: 4096, kebal: 8192, pergi: 16384, api: 32768 };

const buf = new ArrayBuffer(64), D = new DataView(buf), U = new Uint8Array(buf);
/** o: { t, f, x, y, z, vx, vy, vz, hadap, kx, ky, pitch, hp, skala, senjata, tarik, w, tx, ty, tz, unit, kursi, miring, jungkit, stir, belok, pedal } */
export function kemas(o) {
  let i = 0; const u16 = (v) => { D.setUint16(i, jepit(round(v), 0, 65535)); i += 2; }, i16 = (v) => { D.setInt16(i, jepit(round(v), -32768, 32767)); i += 2; }, u8 = (v) => { D.setUint8(i++, jepit(round(v), 0, 255)); }, i8 = (v) => { D.setInt8(i++, jepit(round(v), -127, 127)); };
  D.setUint16(0, floor(o.t * 1000) % 65536); i = 2; u16(o.f); u16((o.x + X0) * 64); u16((o.z + Z0) * 64); u16((o.y + Y0) * 256); i16(o.vx * 256); i16(o.vy * 256); i16(o.vz * 256); u16(((o.hadap % TAU + TAU) % TAU) / TAU * 65535); i8(o.kx * 60); i8(o.ky * 60); i8(o.pitch * 80); u8(o.hp * 255); u8(o.skala * 40); u8(max(0, NAMA_SENJATA.indexOf(o.senjata)) | round(jepit(o.tarik ?? 0, 0, 1) * 31) << 3); u8((o.w ?? 0) * 255);
  if (o.f & B.tuju) { u16((o.tx + 1000) * 32); u16((o.tz + 1000) * 32); u16((o.ty + 100) * 64); }
  if (o.f & B.naik) { u16(o.unit); u8(o.kursi); if (!o.kursi) { i8(o.miring * 90); i8(o.jungkit * 90); i8(o.stir * 100); i8(o.belok * 100); u8(o.pedal); } }
  return buf.slice(0, i);
}
/** Kebalikan dari kemas; null bila paketnya tidak masuk akal. jam: jam bersama saat diterima, untuk memulihkan waktu lengkapnya. */
export function buka(b, jam) {
  if (!(b instanceof ArrayBuffer) || b.byteLength < 24) return null; const V = new DataView(b), n = b.byteLength; let i = 2; const u16 = () => { i += 2; return V.getUint16(i - 2); }, i16 = () => { i += 2; return V.getInt16(i - 2); }, u8 = () => V.getUint8(i++), i8 = () => V.getInt8(i++);
  const ms = V.getUint16(0), kini = jam * 1000; let t = floor(kini / 65536) * 65536 + ms; if (t - kini > 32768) t -= 65536; else if (kini - t > 32768) t += 65536; const o = { t: t / 1000, f: u16(), x: u16() / 64 - X0, z: u16() / 64 - Z0, y: u16() / 256 - Y0, vx: i16() / 256, vy: i16() / 256, vz: i16() / 256, hadap: u16() / 65535 * TAU, kx: i8() / 60, ky: i8() / 60, pitch: i8() / 80, hp: u8() / 255, skala: u8() / 40 }, s = u8(); o.senjata = NAMA_SENJATA[s & 7] ?? 'laser'; o.tarik = (s >> 3) / 31; o.w = u8() / 255;
  if (o.f & B.tuju) { if (i + 6 > n) return null; o.tx = u16() / 32 - 1000; o.tz = u16() / 32 - 1000; o.ty = u16() / 64 - 100; } if (o.f & B.naik) { if (i + 3 > n) return null; o.unit = u16(); o.kursi = u8(); if (!o.kursi) { if (i + 5 > n) return null; o.miring = i8() / 90; o.jungkit = i8() / 90; o.stir = i8() / 100; o.belok = i8() / 100; o.pedal = u8(); } } return o;
}
void U;

/** Deretan keadaan yang diterima dari satu teman; dibaca sedikit di belakang waktu sekarang supaya geraknya mulus walau paketnya tersendat. */
export class Jalur {
  constructor() { this.L = []; this.tunda = .13; this.telat = []; this.hasil = {}; this.siap = false; }
  masuk(o, jam) {
    const L = this.L, z = L.at(-1); if (z && o.t <= z.t) { if (z.t - o.t < 5) return; L.length = 0; } this.telat.push(jam - o.t); if (this.telat.length > 30) this.telat.shift(); L.push(o); if (L.length > 40) L.shift(); this.siap = true; this.akhir = jam;
    const T = [...this.telat].sort((a, b) => a - b), p = T[floor(T.length * .92)] + .045; this.mau = jepit(p, .07, .45); // cukup untuk hampir semua paket yang datang terlambat
  }
  /** Keadaan halus pada jam sekarang, atau null bila belum ada kabar. */
  baca(jam, dt) {
    const L = this.L; if (!L.length) return null; this.tunda += jepit((this.mau ?? .13) - this.tunda, -dt * .05, dt * .25); const t = jam - this.tunda; let i = L.length - 1; while (i > 0 && L[i].t > t) i--; const a = L[i], b = L[i + 1], h = this.hasil; Object.assign(h, a); h.basi = jam - this.akhir;
    if (!b) { const e = jepit(t - a.t, 0, .22); h.x = a.x + a.vx * e; h.y = a.y + (a.f & B.tanah ? 0 : a.vy * e); h.z = a.z + a.vz * e; if (t - a.t > .6) h.vx = h.vy = h.vz = 0; }
    else if (t < a.t) return h; else {
      const d = b.t - a.t || .001, u = jepit((t - a.t) / d, 0, 1), jauh = hypot(b.x - a.x, b.y - a.y, b.z - a.z); if (jauh > 9 && jauh / d > 130) { h.lompat = b.t; return u > .5 ? Object.assign(h, b, { basi: h.basi }) : h; } // berpindah tempat, bukan bergerak
      const u2 = u * u, u3 = u2 * u, A = 2 * u3 - 3 * u2 + 1, C = u3 - 2 * u2 + u, E = -2 * u3 + 3 * u2, G = u3 - u2, H = d < .4 ? d : 0; for (const [p, v] of [['x', 'vx'], ['y', 'vy'], ['z', 'vz']]) { h[p] = A * a[p] + C * H * a[v] + E * b[p] + G * H * b[v]; h[v] = a[v] + (b[v] - a[v]) * u; } if (a.f & b.f & B.tanah && abs(b.y - a.y) < .02) h.y = a.y + (b.y - a.y) * u;
      h.hadap = a.hadap + lur(b.hadap - a.hadap) * u; for (const p of ['kx', 'ky', 'pitch', 'skala', 'tarik', 'w']) h[p] = a[p] + (b[p] - a[p]) * u; if (a.f & b.f & B.tuju) for (const p of ['tx', 'ty', 'tz']) h[p] = a[p] + (b[p] - a[p]) * u; if (a.f & b.f & B.naik && a.unit === b.unit && !a.kursi && !b.kursi) for (const p of ['miring', 'jungkit', 'stir', 'belok']) h[p] = a[p] + (b[p] - a[p]) * u;
    } return h;
  }
  /** Tambahan untuk kendaraan: bila sudah lama tidak ada kabar. */
  get diam() { return !this.siap; }
}
void max; void min;
