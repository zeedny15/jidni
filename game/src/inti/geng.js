// Delapan teman: memuat model, berganti tokoh, dan kecerdasan enam teman yang ikut berjalan, terbang, dan bertarung.
import * as THREE from 'three';
import { muatOrang, Orang } from './orang.js';
import { manekin } from './manekin.js';
import { pasangSenjata } from '../aksi/senjata.js';
import { sinarMata, WARNA } from '../aksi/efek.js';
import { mahir, TOKOH } from './tokoh.js';

const { hypot, atan2, sin, cos, min, max, random, PI, abs } = Math, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), putar = (a, b, k) => { let d = b - a; d = atan2(sin(d), cos(d)); return a + d * k; };
export const TEMAN = Object.entries(TOKOH).map(([id, t]) => [id, t.baju]);
export const JURUS = Object.fromEntries(Object.entries(TOKOH).map(([id, t]) => [id, t.jurus]));
const SENJATA_AI = { P1: 'roket', P2: 'palu', P3: 'busur', P4: 'pedang', P5: 'laser', P6: 'blaster', P7: 'pedang', P8: 'laser' };

export class Geng {
  constructor(scene, F) { this.scene = scene; this.F = F; this.orang = {}; this.dipakai = null; this.kursi = {}; this.asli = 0; }
  async muat(lapor) {
    let n = 0; await Promise.all(TEMAN.map(async ([id]) => { try { this.orang[id] = new Orang(await muatOrang(id)); this.asli++; } catch { this.orang[id] = manekin(); /* model karakter tidak ikut di repo publik */ } lapor?.(++n / TEMAN.length); }));
    this.ada = TEMAN.map(([id]) => id); this.anggota = {}; this.daftar = this.ada.map((id, i) => (this.anggota[id] = { id, i, o: this.orang[id], hp: TOKOH[id].sifat.nyawa, hpMaks: TOKOH[id].sifat.nyawa, energi: 1, pingsan: 0, tenang: 9, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, hadap: 0, r: .3, t: 1.72, tinggi: 1.7, skala: 1, raksasa: 0, armor: 0, zirahK: 0, perisai: 0, perisaiHp: 0, cd: {}, senjata: SENJATA_AI[id], pilihan: SENJATA_AI[id], jeda: 1 + random(), kepala: { x: 0, y: 0 }, menapak: true })); return this.asli;
  }
  /** Barisan: titik peta dan arah hadap untuk tiap orang. */
  baris(f) { this.ada.forEach((id, i) => { const [x, y, h] = f(i, this.ada.length); this.kursi[id] = { x, z: -y, h }; }); }
  taruh(id) { const o = this.orang[id], k = this.kursi[id], a = this.anggota[id]; Object.assign(a, { x: k.x, y: this.F.tinggiTanah(k.x, k.z), z: k.z, hadap: k.h }); o.akar.position.set(a.x, a.y, a.z); o.akar.rotation.y = k.h; if (!o.akar.parent) this.scene.add(o.akar); }
  /** Pindah kendali ke id. Tokoh lama tetap di tempatnya dan menjadi teman AI. */
  pakai(id, p) {
    const a = this.anggota[id]; if (!a || this.dipakai === id || a.pingsan) return false; const lama = this.anggota[this.dipakai]; if (lama) { this.selaras(p); lama.vx = p.v.x; lama.vy = p.v.y; lama.vz = p.v.z; lama.terbang = p.terbang; lama.dorong = null; lama.cepat = false; lama.bid = 0; lama.laserT = 0; }
    this.dipakai = id; a.o.akar.visible = true; p.boneka = a.o; p.sifat = TOKOH[id].sifat; if (!a.o.akar.parent) this.scene.add(a.o.akar); p.kali = 1; p.ukuran(a.skala); p.pos.set(a.x, a.y + p.T + .02, a.z); p.lalu.copy(p.pos); p.tampil.copy(p.pos); p.v.set(a.vx, a.vy, a.vz); p.hadap = a.hadap; p.terbang = !!a.terbang; p.badan.setTranslation(p.pos, true); p.badan.setNextKinematicTranslation(p.pos); return true;
  }
  /** Salin keadaan fisik pemain ke data anggotanya. */
  selaras(p) { const a = this.anggota[this.dipakai]; if (!a) return; a.x = p.pos.x; a.y = p.pos.y - p.T; a.z = p.pos.z; a.vx = p.v.x; a.vy = p.v.y; a.vz = p.v.z; a.hadap = p.hadap; a.terbang = p.terbang; a.tanah = p.tanah; a.dorong = (x, z, y) => { p.v.x += x; p.v.z += z; if (!p.terbang) { p.v.y = max(p.v.y, y); p.tanah = false; p.sejakTanah = 1; } }; }


  // ---------- teman AI ----------
  perbarui(dt, p, X) {
    this.X = X; this.selaras(p); let no = 0; const h = p.hadapJalan ?? p.hadap; if (hypot(p.v.x, p.v.z) > 1.5) p.hadapJalan = putar(h, atan2(p.v.x, p.v.z), min(1, dt * 2)); else p.hadapJalan ??= p.hadap;
    if (X.kam) { this.kam = X.kam; this.kam.getWorldDirection(this.pandang ??= V()); }
    for (const a of this.daftar) { this.urus(a, dt, X); if (a.id === this.dipakai || a.naik || a.jauh || a.absen) continue; if (a.mandor) { a.mandor(a, dt, X); continue; } this.pikir(a, no++, dt, p, X); }
  }
  /** Nyawa, bangkit, zirah, dan ukuran untuk semua anggota termasuk pemain. */
  urus(a, dt, X) {
    if (a.absen) return; a.tenang += dt; a.kebal = max(0, (a.kebal ?? 0) - dt); a.lambat = max(0, (a.lambat ?? 0) - dt); if (a.jauh) { if (a.pingsan) a.pingsan = max(.5, a.pingsan - dt); } else if (a.pingsan) { a.pingsan -= dt; if (a.pingsan <= 0) { a.pingsan = 0; a.hp = a.hpMaks * .6; a.kebal = 2; X.efek.cincin(a.x, a.y, a.z, 2.4, .6, WARNA[a.id], 1); X.saatBangkit?.(a); } } else if (a.tenang > 5 && a.hp < a.hpMaks) a.hp = min(a.hpMaks, a.hp + dt * 7);
    a.armor = max(0, a.armor - dt); a.zirahK += ((a.armor > 0 ? 1 : 0) - a.zirahK) * min(1, dt * 3.2); if (a.zirahK < .004 && a.armor <= 0) a.zirahK = 0; if (a.zirahK > 0 || a.o.zr) a.o.zirah?.(a.zirahK, WARNA[a.id]); a.raksasa = max(0, a.raksasa - dt); if (!a.jauh) { const s = a.raksasa > 0 ? 4.6 : 1; a.skala += (s - a.skala) * min(1, dt * 3); if (abs(a.skala - s) < .01) a.skala = s; } for (const k in a.cd) a.cd[k] = max(0, a.cd[k] - dt);
  }
  pikir(a, no, dt, p, X) {
    const { T, P: S, gerak } = X, P = p.pos, kaki = P.y - p.T, o = a.o, dp = hypot(P.x - a.x, P.z - a.z), udaraP = p.terbang || kaki - this.F.tinggiTanah(P.x, P.z) > 5; a.jeda -= dt; let ix = 0, iz = 0, iy = 0, laju = 0, target = null; a.bid = max(0, (a.bid ?? 0) - dt);
    pasangSenjata(a, a.senjata); if (a.pingsan) { a.vx = a.vz = 0; a.terbang = false; gerak.langkah(a, dt); this.gambarTeman(a, dt, { pingsan: true, laju: 0 }); return; }
    if (dp > 75 || abs(kaki - a.y) > 60) { this.susul(a, no, p, X); return; }
    // cari lawan: yang terdekat, asal tidak jauh dari pemain
    if ((a.tl = (a.tl ?? 0) - dt) <= 0) { a.tl = .35 + random() * .3; const jauh = a.senjata === 'pedang' || a.senjata === 'palu' ? 20 : 30; const bos = T.musuh.find((m) => m.jenis === 'bos' && !m.mati && hypot(m.x - P.x, m.z - P.z) < 70); a.lawan = T.terdekat(a.x, a.y, a.z, bos ? 9 : jauh, (m) => hypot(m.x - P.x, m.z - P.z) < 42) ?? bos ?? null; if (a.lawan) a.lihat = gerak.lihat({ x: a.x, y: a.y + 1.5, z: a.z }, { x: a.lawan.x, y: a.lawan.y + a.lawan.tinggi * .6, z: a.lawan.z }); } target = a.lawan && !a.lawan.mati ? a.lawan : null;
    const dekat = a.senjata === 'pedang' || a.senjata === 'palu'; if (target) {
      const dx = target.x - a.x, dz = target.z - a.z, d = hypot(dx, dz) || .1, ux = dx / d, uz = dz / d, dy = target.y + target.tinggi * .5 - a.y - 1.2, l = d - target.r; a.orbit ??= random() < .5 ? 1 : -1; if (random() < dt * .2) a.orbit = -a.orbit; const mau = dekat ? 1.7 * a.skala : 11 + no, sama = dekat ? l > mau : l > mau + 3 || !a.lihat, mundur = !dekat && l < 6;
      if (sama) { ix = ux; iz = uz; laju = dekat ? (l > 6 ? 10 : 6.5) : 6; } else if (mundur) { ix = -ux; iz = -uz; laju = 5; } else if (!dekat) { ix = -uz * a.orbit; iz = ux * a.orbit; laju = 2.2; } a.hadap = putar(a.hadap, atan2(dx, dz), min(1, dt * 9)); a.pitchS = atan2(dy, d); a.bid = .5; a.sasar = target;
      if (dekat && dy > 2.4 || udaraP && dy > 3) a.terbang = true; if (a.terbang) iy = max(-1, min(1, (target.y + target.tinggi * (dekat ? .35 : .5) - a.y - (dekat ? .6 : 0)) * .4)); this.serangTeman(a, target, ux, dy / hypot(d, dy), uz, l, dt, X); if (a.cd.jurusAI === undefined) a.cd.jurusAI = 18 + random() * 40; if (a.cd.jurusAI <= 0 && (T.musuh.length > 3 || target.jenis === 'bos') && a.lihat) { a.cd.jurusAI = 55 + random() * 40; X.kuasa.jurus(a, V(target.x, target.y + target.tinggi * .4, target.z), false); }
    } else {
      // dua barisan di kiri dan kanan, supaya tidak menutupi kamera
      const sisi = no % 2 ? 1 : -1, b = no >> 1, sudut = p.hadapJalan + PI + sisi * [1.15, 1.4, .82, 1.62][b], R = [2.3, 3.9, 4.7, 5.6][b] + (p.skala - 1) * 2, tx = P.x + sin(sudut) * R, tz = P.z + cos(sudut) * R, dx = tx - a.x, dz = tz - a.z, d = hypot(dx, dz), dT = kaki + (udaraP ? .4 * sin(no * 2) : 0) - a.y; a.lepas = a.lepas ? d > .7 : d > 2.2 || hypot(p.v.x, p.v.z) > 2 && d > 1.2;
      if (a.lepas) { ix = dx / d; iz = dz / d; laju = min(udaraP ? 46 : 15, max(d < 3 ? 1.7 : 3.4, d * 1.55)); if (laju > 1) a.hadap = putar(a.hadap, atan2(ix, iz), min(1, dt * 8)); } else { a.hadap = putar(a.hadap, atan2(P.x - a.x, P.z - a.z), min(1, dt * 1.6)); }
      if (udaraP || dT > 2.6 || a.macet > .8) a.terbang = true; else if (a.terbang && abs(dT) < 1.4 && d < 5 && !udaraP) a.terbang = false; if (a.terbang) { iy = max(-1, min(1, dT * .5)); if (a.macet > .3) iy = 1; }
    }
    for (const s of this.daftar) if (s !== a && !s.absen) { const px = a.x - s.x, pz = a.z - s.z, d = hypot(px, pz); if (d < 1.15 && d > .01) { ix += px / d * (1.15 - d) * 1.3; iz += pz / d * (1.15 - d) * 1.3; laju = max(laju, 1.8); } }
    if (laju > 2 && (a.maju ?? 1) < .28 && !a.terbang) { a.macet = (a.macet ?? 0) + dt; if (a.macet > .35 && a.tanah) { a.vy = 8.6; a.tanah = a.menapak = false; } } else if (a.terbang && laju > 2 && (a.maju ?? 1) < .28) a.macet = min(1.4, (a.macet ?? 0) + dt); else a.macet = max(0, (a.macet ?? 0) - dt * .8);
    const k = min(1, dt * (a.terbang ? 3.6 : a.tanah ? 10 : 3)); a.vx += (ix * laju - a.vx) * k; a.vz += (iz * laju - a.vz) * k; if (a.terbang) a.vy += (iy * (udaraP ? 22 : 7) - a.vy) * k; a.dorong ??= (x, z, y) => { a.vx += x; a.vz += z; if (!a.terbang) { a.vy = max(a.vy, y); a.tanah = a.menapak = false; } }; gerak.langkah(a, dt);
    const m = a.sasar && a.bid > 0 ? a.sasar : null, lh = m ? { x: m.x, y: m.y + m.tinggi * .6, z: m.z } : dp < 12 ? { x: P.x, y: P.y + .74 * p.skala, z: P.z } : null; let hx = 0, hy = 0; if (lh) { const s = atan2(lh.x - a.x, lh.z - a.z) - a.hadap; hy = atan2(sin(s), cos(s)); hx = -atan2(lh.y - a.y - 1.6, hypot(lh.x - a.x, lh.z - a.z)); if (abs(hy) > 1.5) hx = hy = 0; } a.kepala.x = hx; a.kepala.y = hy;
    this.gambarTeman(a, dt, { laju: hypot(a.vx, a.vz) / a.skala, vy: a.vy, terbang: a.terbang, udara: !a.tanah && !a.terbang, laser: a.laserT > 0, kepala: a.kepala, pose: ['blaster', 'busur', 'roket'].includes(a.senjata) ? a.senjata : null, bidik: a.bid > 0, pitch: a.pitchS ?? 0, senjata: a.senjata !== 'laser' && a.senjata !== 'roket', tarik: a.senjata === 'busur' && a.bid > 0 ? min(1, max(0, 1 - a.jeda / .8)) : 0, sentak: a.sentak }); a.sentak = false; S.tampil(a, dt, a.senjata === 'busur' && a.bid > 0 ? min(1, max(0, 1 - a.jeda / .8)) : 0);
  }
  /** Gerakkan anggota yang dikendalikan sebuah mode bermain: arah (ix,iz), laju, dan sikap tubuhnya. */
  jalankan(a, ix, iz, laju, dt, s = null) { if (dt <= 0) return; const k = min(1, dt * (a.tanah ? 10 : 3)); a.terbang = false; a.vx += (ix * laju - a.vx) * k; a.vz += (iz * laju - a.vz) * k; if (laju > 2 && (a.maju ?? 1) < .28) { a.macet = (a.macet ?? 0) + dt; if (a.macet > .3 && a.tanah) { a.vy = 8.6; a.tanah = a.menapak = false; a.macet = 0; } } else a.macet = 0; if (laju > .3) a.hadap = putar(a.hadap, atan2(ix, iz), min(1, dt * 9)); this.X.gerak.langkah(a, dt); if (laju > .3 && !s) a.kepala.x *= 1 - min(1, dt * 5); this.gambarTeman(a, dt, { laju: hypot(a.vx, a.vz), vy: a.vy, udara: !a.tanah, kepala: a.kepala, ...s }); }
  gambarTeman(a, dt, s) { const o = a.o, k = this.kam; let tampak = true; if (k) { const x = a.x - k.position.x, y = a.y + 1.1 * a.skala - k.position.y, z = a.z - k.position.z, m = x * this.pandang.x + y * this.pandang.y + z * this.pandang.z; tampak = !(m > -.8 && m < 2.5 && hypot(x, y * .5, z) ** 2 - m * m < .95); } o.akar.visible = tampak; o.akar.position.set(a.x, a.y, a.z); o.akar.rotation.y = a.hadap; o.akar.scale.setScalar(a.skala); o.perbarui(dt, s); }
  serangTeman(a, m, ux, uy, uz, l, dt, X) {
    const { P: S, efek, T, suara, rusak } = X, t = V(m.x, m.y + m.tinggi * .55, m.z); if (a.laserT > 0) { a.laserT -= dt; const k = V(), q = V(); if (a.o.posisiMata) a.o.posisiMata(k, q); else { k.set(a.x, a.y + 1.6, a.z); q.copy(k); } const w = sinarMata(a.id).garis; efek.sinar(k, t, .035, w, 1.1); efek.sinar(q, t, .035, w, 1.1); T.serang.pantulkan(a, m, t, 46 * mahir(a, 'laser').daya * dt); T.lukai(m, 46 * mahir(a, 'laser').daya * dt, { dari: a }); if (random() < dt * 40) rusak.P.lahir(3, t.x, t.y, t.z, (random() - .5) * 8, random() * 6, (random() - .5) * 8, .4, .014, .01); }
    if (a.jeda > 0) return; if (a.senjata === 'pedang') { if (l < 2.3 * a.skala) { S.tebas(a, V(ux, uy, uz), false); a.jeda = .48 + random() * .2; } } else if (a.senjata === 'palu') { if (l < 3 * a.skala) { S.hantam(a, V(ux, 0, uz), false); a.jeda = 1.7 + random() * .6; } }
    else if (!a.lihat) a.jeda = .3; else if (a.senjata === 'blaster') { S.blaster(a, t, 13, .02); a.salvo = ((a.salvo ?? 0) + 1) % 5; a.jeda = (a.salvo ? .13 : .9 + random() * .5) * mahir(a, 'blaster').jeda; suara?.tembak(.3); } else if (a.senjata === 'busur') { S.panah(a, t, .7, 52); a.jeda = (1.15 + random() * .4) / mahir(a, 'busur').tarik; } else if (a.senjata === 'roket') { S.roket(a, t, 78, false); a.jeda = (2.4 + random()) * mahir(a, 'roket').jeda; } else if (a.senjata === 'laser') { a.laserT = .7; a.jeda = 1.9 + random() * .6; }
  }
  /** Teman yang tertinggal jauh berteleport ke dekat pemain. */
  susul(a, no, p, X) { const s = p.hadap + PI + (no - 2.5) * .5, q = X.dekat(p.pos.x + sin(s) * 4, -(p.pos.z + cos(s) * 4)); a.x = q[0]; a.z = -q[1]; a.terbang = p.terbang; a.y = p.terbang ? p.pos.y - p.T : max(this.F.tinggiTanah(a.x, a.z), abs(p.pos.y - p.T) < 1 ? 0 : p.pos.y - p.T); a.vx = a.vy = a.vz = 0; a.macet = 0; a.lawan = null; X.efek.cincin(a.x, a.y, a.z, 1.8, .4, WARNA[a.id], .9); X.rusak.P.lahir(4, a.x, a.y + 1, a.z, 0, 0, 0, .25, .5, 1.3); this.gambarTeman(a, .016, { laju: 0 }); }
}
