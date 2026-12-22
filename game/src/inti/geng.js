// Tujuh teman: memuat model, memilih, berganti tokoh, dan menaruh yang lain berdiri di lapangan.
import { muatOrang, Orang } from './orang.js';
export const TEMAN = [['P1', 'Kemeja cokelat oranye'], ['P2', 'Polo hitam'], ['P3', 'Kemeja putih'], ['P4', 'Kemeja ungu'], ['P5', 'Kemeja hitam, kaus putih'], ['P6', 'Kemeja "spirit"'], ['P7', 'Flanel kotak-kotak']];
export class Geng {
  constructor(scene, F) { this.scene = scene; this.F = F; this.orang = {}; this.dipakai = null; this.kursi = {}; }
  async muat(lapor) { let n = 0; await Promise.all(TEMAN.map(async ([id]) => { try { this.orang[id] = new Orang(await muatOrang(id)); } catch { /* model karakter tidak ikut di repo publik */ } lapor?.(++n / TEMAN.length); })); this.ada = TEMAN.filter(([id]) => this.orang[id]).map(([id]) => id); return this.ada.length; }
  /** Barisan: titik peta dan arah hadap untuk tiap orang. */
  baris(f) { this.ada.forEach((id, i) => { const [x, y, h] = f(i, this.ada.length); this.kursi[id] = { x, z: -y, h }; }); }
  taruh(id) { const o = this.orang[id], k = this.kursi[id]; if (!o || !k) return; o.akar.position.set(k.x, this.F.tinggiTanah(k.x, k.z) + (k.dasar ?? 0), k.z); o.akar.rotation.y = k.h; if (!o.akar.parent) this.scene.add(o.akar); }
  pakai(id, p) { const o = this.orang[id]; if (!o || this.dipakai === id) return false; const lama = this.dipakai; o.akar.visible = true; p.pakai(o); this.dipakai = id; if (lama) { this.kursi[lama] = this.kursi[id]; this.taruh(lama); } this.kursi[id] = null; return true; }
  perbarui(dt, pos) { for (const id of this.ada) { if (id === this.dipakai) continue; const o = this.orang[id], k = this.kursi[id]; if (!k) continue; const dx = pos.x - k.x, dz = pos.z - k.z, d = Math.hypot(dx, dz); o.akar.visible = d < 130; if (d > 45) continue; let s = Math.atan2(dx, dz) - k.h; s = Math.atan2(Math.sin(s), Math.cos(s)); const lihat = d < 14 && Math.abs(s) < 1.3; o.perbarui(dt, { laju: 0, kepala: { x: lihat ? -Math.atan2(pos.y - .86 - 0, Math.max(d, 1)) * .8 : 0, y: lihat ? s : 0 } }); } }
}
