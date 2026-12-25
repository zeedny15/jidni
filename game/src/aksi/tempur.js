// Pusat pertempuran: nyawa, luka, bidikan ke musuh, dan proyektil. Serangan geng hanya mengenai musuh, serangan musuh hanya mengenai geng.
import * as THREE from 'three';
import { API, ASAP, BARA, KILAT, PERCIK } from './partikel.js';
import { Gerak } from './gerak.js';
import { arahLuar } from './serang.js';
import { sifat } from '../inti/tokoh.js';
import { kait, lapor } from '../jaring/kait.js';

const { random, hypot, max, min, sqrt, atan2, sin, cos } = Math, ac = (a = 1) => (random() - .5) * 2 * a, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), A = V(), B = V();
const MELEDAK = { roket: 1, batu: 1, meteor: 1, bola: 1 };
export const TIDUR = 9; // detik sebelum anggota yang pingsan bangkit lagi

export class Tempur {
  constructor({ scene, F, D, rusak, efek, suara, p, k, geng }) {
    Object.assign(this, { scene, F, D, rusak, efek, suara, p, k, geng }); this.gerak = new Gerak(F); this.gerak.badanPemain = p.kapsul.handle; this.musuh = []; this.peluru = []; this.waktu = 0; this.jumlahKalah = 0; this.kena = 0; this.pantau = {};
    const roda = new THREE.CylinderGeometry(.045, .045, .5, 12).rotateX(Math.PI / 2), moncong = new THREE.ConeGeometry(.045, .16, 12).rotateX(Math.PI / 2).translate(0, 0, .33), mr = new THREE.MeshStandardMaterial({ color: '#c9ccd0', roughness: .35, metalness: .7 }), mm = new THREE.MeshStandardMaterial({ color: '#c0381c', roughness: .4, metalness: .3 });
    const tangkai = new THREE.CylinderGeometry(.008, .008, .78, 8).rotateX(Math.PI / 2), mata = new THREE.ConeGeometry(.024, .10, 4).rotateX(Math.PI / 2).translate(0, 0, .43), bulu = new THREE.BoxGeometry(.003, .07, .14).translate(0, 0, -.32), mt = new THREE.MeshStandardMaterial({ color: '#2a2521', roughness: .5, metalness: .4 }), ml = new THREE.MeshStandardMaterial({ color: '#123', emissive: '#58e6ff', emissiveIntensity: 5 });
    const batu = new THREE.IcosahedronGeometry(.42, 1), mb = new THREE.MeshStandardMaterial({ color: '#4b4540', roughness: .95, emissive: '#ff4a10', emissiveIntensity: .55, flatShading: true }), mmt = new THREE.MeshStandardMaterial({ color: '#2b2320', roughness: 1, emissive: '#ff5a14', emissiveIntensity: 2.6, flatShading: true });
    this.buat = { roket: () => { const g = new THREE.Group(); g.add(new THREE.Mesh(roda, mr), new THREE.Mesh(moncong, mm)); for (let i = 0; i < 4; i++) { const s = new THREE.Mesh(new THREE.BoxGeometry(.006, .13, .12), mm); s.position.set(sin(i * Math.PI / 2) * .06, cos(i * Math.PI / 2) * .06, -.2); s.rotation.z = -i * Math.PI / 2; g.add(s); } g.traverse((o) => { o.castShadow = true; }); return g; }, panah: () => { const g = new THREE.Group(), b = new THREE.Mesh(bulu, ml), c = new THREE.Mesh(bulu, ml); c.rotation.z = Math.PI / 2; g.add(new THREE.Mesh(tangkai, mt), new THREE.Mesh(mata, ml), b, c); return g; }, batu: () => { const o = new THREE.Mesh(batu, mb); o.castShadow = true; return o; }, meteor: () => { const o = new THREE.Mesh(batu, mmt); o.castShadow = true; return o; } };
  }
  get pemain() { return this.geng.anggota[this.geng.dipakai]; }
  hidup() { return this.geng.daftar.filter((a) => !a.pingsan && !a.jauh && !a.absen); }

  // ---------- geng menyerang musuh ----------
  /** Sinar ke musuh: bola-bola badan tiap musuh. r menebalkan sinarnya. */
  kenaMusuh(o, d, jauh, r = 0, kecuali = null) {
    let h = null, t0 = jauh; for (const m of this.musuh) { if (m.mati || kecuali && m.a === kecuali) continue; const mx = m.x - o.x, my = m.y + m.tinggi / 2 - o.y, mz = m.z - o.z, q = mx * d.x + my * d.y + mz * d.z, R = m.tinggi * .8 + r + 1; if (q < -R || q - R > t0 || mx * mx + my * my + mz * mz - q * q > R * R) continue;
      for (const s of m.bola()) { const cx = s.x - o.x, cy = s.y - o.y, cz = s.z - o.z, b = cx * d.x + cy * d.y + cz * d.z, e = cx * cx + cy * cy + cz * cz - b * b, u = s.r + r; if (b < 0 && cx * cx + cy * cy + cz * cz > u * u || e > u * u) continue; const t = max(0, b - sqrt(u * u - e)); if (t < t0) { t0 = t; h = { m, t, bagian: s }; } } }
    if (h) { h.titik = V(o.x + d.x * h.t, o.y + d.y * h.t, o.z + d.z * h.t); h.n = V(h.titik.x - h.bagian.x, h.titik.y - h.bagian.y, h.titik.z - h.bagian.z).normalize(); } return h;
  }
  lukai(m, n, { arah = null, dorong = 0, beku = 0, bakar = 0, titik = null, dari = null, halus = false } = {}) {
    if (m.mati || m.muncul < 1 || dari?.jauh) return; if (m.jenis === 'pemain') { kait.kena?.(m, n, { arah, dorong, beku, bakar }); m.terakhir = this.waktu; this.sasaran = m; return; } const pemain = dari === this.pemain || dari === true; if (dari && !pemain && dari !== true) n *= .36; if (m.beku > 0 && !beku) n *= 1.35; n *= m.titikLemah && titik && titik.distanceTo(m.titikLemah()) < 1.5 ? 1.7 : 1; m.hp -= n; m.kena = m.jenis === 'bos' ? max(m.kena, .16) : halus ? max(m.kena, .3) : .8; m.terakhir = this.waktu; if (pemain) this.sasaran = m;
    if (arah && dorong) { const k = dorong / m.massa; m.dx += arah.x * k; m.dz += arah.z * k; if (!m.terbang && k > 5) m.vy = max(m.vy, min(6, k * .5)); } if (beku) m.dibekukan(beku); if (bakar) m.bakar = max(m.bakar, bakar); if (dorong > 6) m.kejut = max(m.kejut, .35 / m.massa); if (m.hp <= 0) { m.kalah(); this.jumlahKalah++; this.saatKalah?.(m, pemain); }
  }
  /** Luka area ke musuh. */
  area(x, y, z, R, n, o = {}) { let k = 0; for (const m of this.musuh) { if (m.mati) continue; let d = 1e9; for (const s of m.bola()) d = min(d, hypot(s.x - x, s.y - y, s.z - z) - s.r); if (d > R) continue; const a = A.set(m.x - x, 0, m.z - z).normalize(); this.lukai(m, n * (1 - max(0, d) / R * .6), { arah: a, dorong: 9, ...o }); k++; } return k; }
  kerucut(o, d, jauh, sudut, f) { const c = cos(sudut); for (const m of this.musuh) { if (m.mati) continue; const q = B.set(m.x - o.x, m.y + m.tinggi * .5 - o.y, m.z - o.z), l = q.length(); if (l - m.r > jauh) continue; if (l < m.r + 1 || q.dot(d) / l > c - min(.25, m.r / l)) f(m, l); } }
  terdekat(x, y, z, jauh, syarat) { let b = null, j = jauh; for (const m of this.musuh) { if (m.mati || m.muncul < 1 || syarat && !syarat(m)) continue; const d = hypot(m.x - x, m.y - y, m.z - z) - m.r; if (d < j) { j = d; b = m; } } return b; }

  // ---------- musuh menyerang geng ----------
  lukaiGeng(a, n, dari = null) {
    if (a.pingsan || a.kebal > 0) return; const pemain = a === this.pemain; for (const s of this.geng.daftar) if (s.perisai > 0 && !s.jauh && !s.absen && hypot(s.x - a.x, s.y - a.y, s.z - a.z) < 2.3 * (s.skala ?? 1)) { s.perisaiHp -= n; s.perisaiKena = 1; if (s.perisaiHp <= 0) s.perisai = min(s.perisai, .15); return; }
    n *= sifat(a).tahan * (a.armor > 0 ? .35 : 1); n *= (a.skala ?? 1) > 1.5 ? .45 : 1; if (!pemain) n *= .6; a.hp -= n; a.tenang = 0; if (pemain) { this.kena = min(1, this.kena + n / 22); this.k.guncang = min(1.4, this.k.guncang + n * .02); this.suara?.kena(); if (dari) this.arahKena = atan2(dari.x - a.x, dari.z - a.z); } if (random() < n / 14) a.o?.mulaiAksi?.('kena');
    if (a.hp <= 0) { a.hp = 0; a.pingsan = TIDUR; a.perisai = 0; this.saatPingsan?.(a, pemain); }
  }
  areaGeng(x, y, z, R, n, dari) { for (const a of this.geng.daftar) { if (a.pingsan || a.jauh || a.absen) continue; const d = hypot(a.x - x, a.y + .9 - y, a.z - z); if (d < R + .4) { this.lukaiGeng(a, n * (1 - d / (R + .4) * .5), dari ?? { x, z }); const k = 7 / max(.6, d); a.dorong?.((a.x - x) * k, (a.z - z) * k, 3.5); } } }

  // ---------- proyektil ----------
  /** jenis: baut, panah, roket, batu, api. pihak: true = geng. */
  tembak(o) { if (o.dari?.jauh && !o.tiru) return null; const q = { t: 0, umur: 4, g: 0, r: .12, pihak: true, w: [1, .5, .2], ...o }; if (kait.aktif && q.pihak && !q.tiru && q.dari === this.pemain) lapor('u', q); if (this.buat[q.jenis]) { q.o = this.buat[q.jenis](); q.o.scale.setScalar(q.s ?? 1); q.o.position.copy(q.p); this.arahkan(q); this.scene.add(q.o); } this.peluru.push(q); return q; }
  arahkan(q) { if (q.jenis === 'batu' || q.jenis === 'meteor') { q.o.rotation.x += .16; q.o.rotation.y += .07; return; } q.o.lookAt(A.copy(q.p).add(q.v)); }
  langkahPeluru(dt) {
    const E = this.efek, P = this.rusak.P; for (const q of this.peluru) {
      q.t += dt; if (q.diam) { if ((q.diam -= dt) <= 0) q.mati = true; continue; } if (q.kejar && !q.kejar.mati) { const l = q.v.length(), t = A.set(q.kejar.x, q.kejar.y + q.kejar.tinggi * .55, q.kejar.z).sub(q.p).normalize().multiplyScalar(l); q.v.lerp(t, min(1, dt * (q.belok ?? 3))).setLength(l); } q.v.y -= q.g * dt;
      const l = q.v.length() * dt, d = B.copy(q.v).normalize(), w = this.serang.kena(q.p, d, l, false, true), jw = w.jenis ? w.t : 1e9; let m = null, a = null;
      if (q.pihak) { m = this.kenaMusuh(q.p, d, min(l, jw), q.r, q.dari?.jauh ? q.dari : null); if (!m && q.dari?.jauh && this.duel) { const s = this.pemain, k = s?.skala ?? 1; if (s && !s.pingsan) { const cx = s.x - q.p.x, cy = s.y + .95 * k - q.p.y, cz = s.z - q.p.z, b = max(0, min(l, jw, cx * d.x + cy * d.y + cz * d.z)); if (hypot(cx - d.x * b, max(0, Math.abs(cy - d.y * b) - .55 * k), cz - d.z * b) < q.r + .36 * k) { q.p.addScaledVector(d, b); this.percik(q, d.clone().negate()); if (MELEDAK[q.jenis]) this.pecah(q, null); q.mati = true; continue; } } } } else for (const s of this.geng.daftar) { if (s.pingsan || s.jauh || s.absen) continue; const k = s.skala ?? 1, cx = s.x - q.p.x, cy = s.y + .95 * k - q.p.y, cz = s.z - q.p.z, b = max(0, min(l, cx * d.x + cy * d.y + cz * d.z)), ex = cx - d.x * b, ey = max(0, Math.abs(cy - d.y * b) - .55 * k), ez = cz - d.z * b, R = q.r + .36 * k, pr = s.perisai > 0 ? 1.95 * k : 0; if (hypot(ex, ey, ez) < max(R, pr) && b <= jw) { a = s; break; } }
      if (m) { q.p.copy(m.titik); MELEDAK[q.jenis] ? 0 : this.lukai(m.m, q.n, { arah: d, dorong: q.dorong ?? 2, titik: m.titik, dari: q.dari, beku: q.beku, bakar: q.bakar }); this.percik(q, m.n); if (MELEDAK[q.jenis]) this.pecah(q, null); if (!q.tembus) q.mati = true; continue; }
      if (a) { this.percik(q, d.clone().negate()); if (MELEDAK[q.jenis]) this.pecah(q, null); else this.lukaiGeng(a, q.n, q.dari); q.mati = true; continue; }
      if (w.jenis || q.t > q.umur) { q.p.addScaledVector(d, w.jenis ? w.t : l); if (w.jenis) { if (MELEDAK[q.jenis]) this.pecah(q, w); else { this.percik(q, w.n); if (q.jenis === 'baut' && w.t < l) this.rusak.bekas.cap(1, q.p.x, q.p.y, q.p.z, w.n.x, w.n.y, w.n.z, q.r * 1.3); if (q.jenis === 'panah') { q.p.addScaledVector(d, -.12); q.o.position.copy(q.p); q.diam = 6; continue; } } } q.mati = true; continue; }
      q.p.addScaledVector(d, l); if (q.o) { q.o.position.copy(q.p); this.arahkan(q); }
      if (q.jenis === 'baut') { A.copy(q.p).addScaledVector(d, -min(q.panjang ?? 1.5, q.v.length() * q.t)); E.garis(A, q.p, q.r * .62, q.w, 1.5); } else if (q.jenis === 'panah') { A.copy(q.p).addScaledVector(d, -min(2.6, q.v.length() * q.t)); E.garis(A, q.p, .035, q.w, .8); } else if (q.jenis === 'roket') { A.copy(q.p).addScaledVector(d, -.3); E.pijar(A, .34, [1, .45, .12], 1.3); if (random() < dt * 90) P.lahir(ASAP, A.x, A.y, A.z, ac(.3), .1, ac(.3), 1.1 + random() * .7, .10, .55); if (random() < dt * 70) P.lahir(API, A.x, A.y, A.z, -d.x * 4, -d.y * 4, -d.z * 4, .22, .10, .16); } else if (q.jenis === 'pedang') E.pedang(q.p, d, q.w, 1); else if (q.jenis === 'bola') { E.pijar(q.p, q.r * 1.7, q.w, .8); E.pijar(q.p, q.r * .75, [.85, .95, 1], .9); E.cahaya(q.p, 18, q.w, 2.6); A.copy(q.p).addScaledVector(d, -4); E.garis(A, q.p, q.r * .8, q.w, .7); if (random() < dt * 40) E.sambar(q.p, A.set(q.p.x + ac(2.4), q.p.y + ac(2.4), q.p.z + ac(2.4)), q.w, .06, .14); } else if (q.jenis === 'meteor') { A.copy(q.p).addScaledVector(d, -5); E.garis(A, q.p, .55, q.w, .9); E.cahaya(q.p, 16, q.w, 4); for (let i = 0; i < dt * 110; i++) P.lahir(API, q.p.x + ac(.3), q.p.y + ac(.3), q.p.z + ac(.3), -d.x * 5 + ac(1), -d.y * 5, -d.z * 5 + ac(1), .45, .5, .9); if (random() < dt * 60) P.lahir(ASAP, q.p.x, q.p.y, q.p.z, ac(.6), 0, ac(.6), 2.2, .5, 1.8); } else if (q.jenis === 'batu') { if (random() < dt * 40) P.lahir(ASAP, q.p.x, q.p.y, q.p.z, 0, .2, 0, 1, .2, .8); if (random() < dt * 40) P.lahir(BARA, q.p.x, q.p.y, q.p.z, ac(1), 0, ac(1), .7, .05, .02); }
    }
    this.peluru = this.peluru.filter((q) => { if (q.mati && q.o) this.scene.remove(q.o); return !q.mati; });
  }
  percik(q, n) { const P = this.rusak.P; P.lahir(KILAT, q.p.x, q.p.y, q.p.z, 0, 0, 0, .09, q.r * 1.6, q.r * 4); for (let i = 0; i < 6; i++) { const s = 2 + random() * 5; P.lahir(PERCIK, q.p.x, q.p.y, q.p.z, n.x * s + ac(3), n.y * s + random() * 3, n.z * s + ac(3), .25 + random() * .3, .012, .01); } if (q.w[2] > .8) this.efek.sambar(q.p, A.copy(q.p).addScaledVector(n, .5), q.w, .05, .1); }
  pecah(q, w) { // roket dan batu
    const { x, y, z } = q.p; if (q.dari?.jauh) { if (!q.rusak) this.efek.letus(x, y, z, 1.5, { puing: 2 }); return; } if (q.jenis === 'batu') { this.efek.debu(x, y, z, 2, 10); for (let i = 0; i < 9; i++) this.rusak.puing.tambah(x, y + .2, z, [ac(6), 2 + random() * 6, ac(6)], .12 + random() * .3, ['#4b4540', '#57504a', '#403a36'][i % 3]); this.areaGeng(x, y, z, q.R ?? 2.6, q.n, q.dari); this.k.guncang = min(1.2, this.k.guncang + 3 / (6 + hypot(x - this.p.pos.x, z - this.p.pos.z))); return; }
    if (q.pihak) { if (q.rusak) { this.serang.meledak(q.p, q.R ?? 5, q.dari, q.n, w?.jenis === 'gedung' ? arahLuar(w.n, q.v) : null); } else { this.efek.letus(x, y, z, 1.5, { puing: 3 }); this.area(x, y, z, q.R ?? 3.5, q.n, { dari: q.dari }); } } else { this.efek.letus(x, y, z, 1.5, { puing: 2 }); this.areaGeng(x, y, z, q.R ?? 3, q.n, q.dari); }
  }
  perbarui(dt) { this.waktu += dt; this.kena = max(0, this.kena - dt * 1.6); this.langkahPeluru(dt); }
  bersih() { for (const q of this.peluru) if (q.o) this.scene.remove(q.o); this.peluru = []; for (const m of this.musuh) m.hilang(); this.musuh = []; }
}
