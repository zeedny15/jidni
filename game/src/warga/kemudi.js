// Naik motor dan mobil: tokoh pemain menyetir, teman membonceng, mengisi kursi mobil, atau menyusul dengan motornya sendiri.
import * as THREE from 'three';
import { ASAP, PERCIK } from '../aksi/partikel.js';
import { WARNA } from '../aksi/efek.js';
import { KABIN, UK } from './kendaraan.js';
import { MOBIL, setirMobil } from './rakit.js';
import { BALENO } from './baleno.js';
import { MERCEDES } from './mercedes.js';
import { pasangSenjata } from '../aksi/senjata.js';
import { meniru } from '../jaring/kait.js';

const { abs, atan, atan2, ceil, cos, exp, hypot, max, min, PI, random, sign, sin } = Math, lur = (a) => atan2(sin(a), cos(a)), jepit = (v, a, b) => max(a, min(b, v)), halus = (x) => { x = jepit(x, 0, 1); return x * x * (3 - 2 * x); }, lerp = (a, b, t) => a + (b - a) * t, ac = (n) => (random() * 2 - 1) * n;
const _p = new THREE.Vector3(), _q = new THREE.Quaternion(), TEGAK = { x: 0, y: 0, z: 0, w: 1 };

/** mak: laju tertinggi (m/s); tarik dan rem: percepatan; mundur: laju mundur; R: jari-jari belok; pegang: cengkeraman ban; as: setengah jarak roda; roda: jari-jari roda. */
export const TENAGA = [
  { nama: 'motor', mak: 20.5, tarik: 7.6, rem: 13, mundur: 2.4, R: 2.2, pegang: 10.5, as: .63, roda: .275, kamera: 5.4, fokus: .66 },
  { nama: 'mobil', mak: 23, tarik: 6.2, rem: 12, mundur: 5.5, R: 4.7, pegang: 8.4, as: 1.31, roda: .305, kamera: 7.4, fokus: .62 },
  { nama: 'mobil', mak: 24, tarik: 6.8, rem: 12, mundur: 5.5, R: 4.2, pegang: 9, as: 1.15, roda: .305, kamera: 6.8, fokus: .56 },
  { nama: 'mobil', mak: 25, tarik: 7.2, rem: 12.5, mundur: 5.5, R: 4.3, pegang: 9.4, as: 1.26, roda: .31, kamera: 7.0, fokus: .57 },
  { nama: 'mobil', mak: 28, tarik: 8.4, rem: 13.5, mundur: 6, R: 4.8, pegang: 9.8, as: 1.47, roda: .334, kamera: 7.8, fokus: .57 },
];
// Kursi. h pinggul, c condong pinggul/pinggang/dada (derajat), kk pergelangan kaki dan lt arah lutut, tg pergelangan tangan dan sk arah siku (sisi kiri; sisi kanan dicerminkan), pr telungkup tangan, jr genggaman jari.
const jok = (C, x, y, z, kaki, L = {}) => ({ h: [x, y - (C.rendah ?? 0), z], c: [-13, 5, 5], kk: [.11, .315, z + kaki], lt: [.10, .9, .45], tp: -14, tg: [.115, .705, z + .27], sk: [.75, -.45, -.35], pr: 78, jr: 24, sisi: x < -.1 ? -1 : x > .1 ? 1 : 0, ...L });
// bangku belakang Baleno dan Mercedes diisi berempat: bahu bergantian maju dan mundur supaya muat
const EMPAT = [[-.450, 0, [-12, 4, 4]], [.450, .13, [-5, 8, 6]], [-.150, .13, [-5, 8, 6]], [.150, 0, [-12, 4, 4]]];
const kursiMobil = (i) => { const C = [...MOBIL, BALENO, MERCEDES][i - 1], [a, b, c] = KABIN[i], K = [jok(C, -.36, .62, a, .68, { setir: setirMobil(C), sk: [.55, -.8, -.15], pr: 34, jr: 74, tp: -24 }), jok(C, .36, .62, a, .66), ...(i < 3 ? [jok(C, -.42, .63, b, .50), jok(C, .42, .63, b, .50), jok(C, 0, .63, b, .50)] : EMPAT.map(([x, dz, c]) => jok(C, x, .63, b + dz, .50 - dz * .6, { c, tg: [.085, .715, b + .30 + dz * .5], sk: [.42, -.75, -.5] })))]; if (c !== undefined) K.push(jok(C, -.30, .64, c, .38), jok(C, .30, .64, c, .38)); return K; };
export const KURSI = [[
  { h: [0, .855, -.20], c: [7, 4, 3], kk: [.115, .405, .12], lt: [.30, .8, .55], tp: 0, tg: [.300, 1.062, .165], sk: [.62, -.72, -.30], pr: 78, jr: 74, stang: .36, tapak: true, sisi: 1 },
  { h: [0, .925, -.62], c: [9, 4, 1], kk: [.195, .345, -.27], lt: [.55, .7, .55], tp: -8, tg: [.185, .965, -.30], pegang: [.170, 1.045, -.215], sk: [.70, -.55, -.40], pr: 60, jr: 34, sisi: -1 },
], kursiMobil(1), kursiMobil(2), [ // Vespa: jok lebih datar, kaki di dek
  { h: [0, .885, -.21], c: [4, 4, 3], kk: [.108, .392, .20], lt: [.26, .8, .55], tp: 0, tg: [.298, 1.090, .200], sk: [.62, -.72, -.30], pr: 78, jr: 74, stang: .36, tapak: true, sisi: 1 },
  { h: [0, .905, -.60], c: [8, 4, 1], kk: [.215, .345, -.25], lt: [.62, .65, .5], tp: -6, tg: [.185, .985, -.30], pegang: [.170, 1.060, -.225], sk: [.70, -.55, -.40], pr: 60, jr: 34, sisi: -1 },
], kursiMobil(3), kursiMobil(4)];
/** Barisan teman yang membawa motor sendiri: [geser ke samping, jarak di belakang pemain], di luar garis pandang kamera. */
const BARISAN = [[[-1.55, 1.5], [1.6, 2.3], [-.9, 8.6], [.9, 10.8]], [[-1.95, 3.2], [1.95, 4], [-.9, 11], [.9, 13.2]]];
/** Kursi satu kendaraan. */
export const kursi = (u) => KURSI[u.rupa];

export class Kemudi {
  /** alat: { F, G, kendaraan, warga, geng, p, k, m, kam, suara, efek, rusak, dekat, pesan } */
  constructor(alat) {
    Object.assign(this, alat); const R = this.F.RAPIER; this.R = R; this.s = null; this.semua = []; this.mandiri = []; this.otomatis = null; this.tetap = false; this.luncur = []; this.calon = null; this.jejak = []; this.panjang = 0; this.kunci = false; this.tCari = 0; this.tTeman = 0; this.konvoi = true; this.temanIkut = true; this.sentuhan = [];
    this.bentuk = [new R.RoundCuboid(.15, .20, .82, .14), new R.RoundCuboid(.62, .16, 1.86, .2), new R.RoundCuboid(.61, .16, 1.56, .2), new R.RoundCuboid(.65, .16, 1.77, .2), new R.RoundCuboid(.70, .16, 2.22, .2)]; this.sinar = new R.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 });
    this.kotak = this.F.dunia.createCollider(R.ColliderDesc.cuboid(.36, .6, 1), this.p.badan); this.kotak.setEnabled(false); this.F.pemilik.set(this.kotak.handle, { jenis: 'tanah', pemain: true }); this.kendaraan.saatTerlempar = (u, x, z, k, r) => this.terlempar(u, x, z, k, r);
  }
  /** Pemain sedang duduk di kendaraan, menyetir atau menumpang. */
  get duduk() { return this.s ?? this.tp?.s ?? null; }
  get saya() { return this.geng.anggota[this.geng.dipakai]; }

  // ---------- naik dan turun ----------
  /** mandiri: kendaraan yang punya pengendali sendiri lewat s.kendali(s, dt), lepas dari rombongan pemain (lawan balap, pemain daring). */
  siapkan(u, mandiri = false) { this.kendaraan.ambil(u); const s = { u, j: u.j, isi: [], x: u.x, y: u.y, z: u.z, hadap: u.hadap, miring: u.miring, jungkit: 0, v: 0, vy: 0, w: 0, stir: 0, gas: 0, rem: 0, henti: 1, belok: 0, udara: 0, d: 0, macet: 0 }; this.salin(s); (mandiri ? this.mandiri : this.semua).push(s); return s; }
  salin(s) { s.lx = s.x; s.ly = s.y; s.lz = s.z; s.lh = s.hadap; s.lm = s.miring; s.lj = s.jungkit; }
  duduki(a, s, i) { const o = a.o.akar; pasangSenjata(a, 'laser'); a.naik = { s, i, t: 0, lama: jepit(hypot(o.position.x - s.x, o.position.z - s.z) / 16, .42, .95), x: o.position.x, y: o.position.y, z: o.position.z, q: o.quaternion.clone(), d: { k: kursi(s.u)[i], w: 0, henti: 1, stir: 0, belok: 0, laju: 0, rebah: 0, tegak: 0 }, kepala: { x: 0, y: 0 } }; s.isi[i] = a; Object.assign(a, { vx: 0, vy: 0, vz: 0, terbang: false, lawan: null, laserT: 0, bid: 0, macet: 0 }); }
  /** Tokoh pemain naik sebagai pengemudi. */
  naik(u = this.calon) {
    const { p } = this, a = this.saya; if (u?.st === 'rongsok') this.kendaraan.tegakkan(u); if (this.s || !u || u.st !== 'parkir' || !a || p.pingsan) return false; if (a.skala > 1.2) { this.pesan('Kembali ke ukuran biasa dulu, baru bisa naik.', 2); return false; }
    const s = this.s = this.siapkan(u), U = UK[u.j]; this.duduki(a, s, 0); this.calon = null; p.naik = this; this.m.berkendara = true; p.terbang = false; p.bidik = 0; p.v.set(0, 0, 0); this.kotak.setShape(new this.R.Cuboid(U.l, U.t - .1, U.p - .05)); this.kotak.setTranslationWrtParent({ x: 0, y: U.t + .15 - p.T, z: 0 }); this.kotak.setEnabled(true);
    this.jejak = [{ x: s.x, z: s.z, d: 0 }]; this.panjang = 0; this.tTeman = .15; this.k.tLihat = 0; this.suara.starter?.(u.j > 0); this.saatNaik?.(s); return true;
  }
  /** Turun semua. o.lontar: { x, z, k } bila terlempar ledakan; o.terbang: pemain langsung melesat ke atas. */
  turun(o = {}) {
    if (this.tp) return this.turunTumpang(o); const s = this.s, { p } = this; if (!s || this.tetap && !o.paksa) return false; this.s = null; p.naik = null; Object.assign(this.m, { berkendara: false, gas: false, rem: false }); this.kotak.setEnabled(false); p.badan.setRotation(TEGAK, true); p.badan.setNextKinematicRotation(TEGAK); const L = this.semua; this.semua = []; for (const q of L) this.bubar(q, q === s ? o : {}); if (o.terbang) { p.v.set(sin(s.hadap) * s.v * .8, 5, cos(s.hadap) * s.v * .8); p.tanah = false; } this.mauTurun = false; this.saatTurun?.(s); return true;
  }
  /** Lepaskan semua penumpang satu kendaraan ke tanah kosong di sampingnya. */
  bubar(s, o = {}) {
    const u = s.u, { p, geng } = this, L = o.lontar, cepat = abs(s.v) > 3; if (!L) { if (cepat && o.terbang) this.luncur.push(s); else { u.jungkit = s.jungkit; this.kendaraan.parkirkan(u); } }
    const c = cos(s.hadap), q = sin(s.hadap), U = UK[s.j]; s.isi.forEach((a) => {
      if (!a) return; const K = a.naik.d.k, sisi = K.sisi || (random() < .5 ? 1 : -1), x = sisi * (U.l + .55), z = K.h[2], ta = a.id === geng.dipakai; a.naik = null; let wx = s.x + c * x + q * z, wz = s.z - q * x + c * z; if (!L && !o.terbang) { const [a1, b1] = this.dekat(wx, -wz); wx = a1; wz = -b1; } else { wx = s.x; wz = s.z; }
      const y = max(this.tanahDi(wx, wz, s.y), L || o.terbang ? s.y + .4 : -9), h = s.hadap; a.o.akar.rotation.set(0, h, 0); a.o.akar.visible = true; const dx = L ? (s.x - L.x) : 0, dz = L ? (s.z - L.z) : 0, l = hypot(dx, dz) || 1, g = L ? 5 + L.k * 8 : 0;
      if (ta) { p.pindah(wx, -wz, y, h); if (L) { p.v.set(dx / l * g + ac(1.5), 5 + L.k * 4, dz / l * g + ac(1.5)); p.tanah = false; p.sejakTanah = 1; } } else Object.assign(a, { x: wx + (L ? ac(.4) : 0), y, z: wz + (L ? ac(.4) : 0), vx: dx / l * g + (L ? ac(2) : 0), vy: L ? 5 + L.k * 4 : 0, vz: dz / l * g + (L ? ac(2) : 0), hadap: h, tanah: !L, menapak: !L, terbang: false });
    }); s.isi = [];
  }
  /** Ledakan di dekat kendaraan yang dinaiki. Mengembalikan true bila kendaraannya ikut terlempar. */
  terlempar(u, x, z, k) { if (this.mandiri.some((q) => q.u === u)) return false; const s = this.semua.find((q) => q.u === u); if (!s) { this.luncur = this.luncur.filter((q) => q.u !== u); return true; } if (k < .34 || this.kebal) { u.gosong = max(u.gosong, .2); if (s === this.s) { this.k.guncang = min(1.6, this.k.guncang + .6); s.v *= .7; } return false; } if (s === this.s) this.turun({ lontar: { x, z, k } }); else { this.semua = this.semua.filter((q) => q !== s); this.bubar(s, { lontar: { x, z, k } }); } return true; }
  /** Ganti tokoh sambil berkendara: yang dipilih pindah ke kursi pengemudi, yang lama mengisi kursinya. */
  tukar(id) {
    const s = this.s, a = this.saya, b = this.geng.anggota[id]; if (!s || !b || a === b || b.pingsan) return false; const n = b.naik; if (n) { this.duduki(a, n.s, n.i); } else { a.naik = null; a.o.akar.rotation.set(0, s.hadap, 0); const [x, y] = this.dekat(s.x + cos(s.hadap) * 1.4, -(s.z - sin(s.hadap) * 1.4)); Object.assign(a, { x, z: -y, y: this.tanahDi(x, -y, s.y) }); } this.duduki(b, s, 0); b.x = s.x; b.y = s.y; b.z = s.z; this.geng.pakai(id, this.p); this.p.naik = this; return true;
  }

  // ---------- menumpang kendaraan teman (main bareng) ----------
  /** Kendaraan yang disetir teman, hampir berhenti di dekat pemain, dan masih punya kursi. */
  cariTumpangan() {
    const { p } = this; let b = null, j = 1.7; for (const s of this.mandiri) { if (!s.jauh || !s.isi[0] || abs(s.v) > 4 || abs(s.y - (p.pos.y - p.T)) > 1.5 || !this.kursiKosong(s)) continue; const U = UK[s.j], c = cos(s.hadap), q = sin(s.hadap), dx = p.pos.x - s.x, dz = p.pos.z - s.z, d = hypot(max(0, abs(dx * c - dz * q) - U.l), max(0, abs(dx * q + dz * c) - U.p)); if (d < j) { j = d; b = s; } } return b;
  }
  kursiKosong(s) { for (let i = 1; i < kursi(s.u).length; i++) if (!s.isi[i]) return i; return 0; }
  tumpang(s, i = this.kursiKosong(s)) {
    const { p } = this, a = this.saya; if (!i || this.duduk || !a || p.pingsan) return false; if (a.skala > 1.2) { this.pesan('Kembali ke ukuran biasa dulu, baru bisa naik.', 2); return false; } this.duduki(a, s, i); this.tp = { s, i }; this.calonT = this.calon = null; this.m.berkendara = true; p.terbang = false; p.bidik = 0; p.v.set(0, 0, 0); this.k.tLihat = 0;
    p.naik = { s, langkah: () => { p.lalu.copy(p.pos); p.pos.set(s.x, s.y + p.T, s.z); p.v.set(sin(s.hadap) * s.v, 0, cos(s.hadap) * s.v); p.hadap = s.hadap; p.tanah = true; p.sejakTanah = 0; p.badan.setNextKinematicTranslation(p.pos); }, gambar: (dt) => { s.kendali?.(s, dt); p.tampil.set(s.x, s.y + p.T, s.z); p.hadap = s.hadap; } }; return true;
  }
  turunTumpang(o = {}) {
    const { p, tp } = this, a = this.saya; if (!tp) return false; const { s, i } = tp, K = kursi(s.u)[i], c = cos(s.hadap), q = sin(s.hadap), x = (K.sisi || 1) * (UK[s.j].l + .55), z = K.h[2]; this.tp = null; p.naik = null; Object.assign(this.m, { berkendara: false, gas: false, rem: false }); if (s.isi[i] === a) s.isi[i] = null; a.naik = null; a.o.akar.rotation.set(0, s.hadap, 0); a.o.akar.visible = true; let wx = s.x + c * x + q * z, wz = s.z - q * x + c * z; if (!o.terbang) { const [e, f] = this.dekat(wx, -wz); wx = e; wz = -f; }
    p.pindah(wx, -wz, o.terbang ? s.y + 1.2 : this.tanahDi(wx, wz, s.y), s.hadap); if (o.terbang) { p.v.set(q * s.v * .8, 5, c * s.v * .8); p.tanah = false; } this.mauTurun = false; return true;
  }

  // ---------- fisika ----------
  /** Tinggi permukaan di bawah satu titik roda. */
  tanahDi(x, z, y) {
    const { F } = this, r = this.sinar, k = F.diKawah(x, z), t = F.tinggiTanah(x, z); r.origin.x = x; r.origin.y = y + .75; r.origin.z = z; const h = F.dunia.castRay(r, 9, true, undefined, undefined, undefined, this.p.badan, (c) => { if (c.handle === F.tanah.handle) return !k; if (k && F.tipis.has(c.handle)) return false; const m = F.pemilik.get(c.handle); return !(m && (m.u || m.grup || m.pemain)); }); return h ? max(k ? t : -9, y + .75 - h.timeOfImpact, k ? -9 : t) : t;
  }
  /** Dorong kendaraan keluar dari benda yang ditembusnya. Mengembalikan kerasnya benturan (m/s). */
  tabrak(s) {
    const { F, R } = this, B = this.bentuk[s.j], L = this.sentuhan, rot = { x: 0, y: sin(s.hadap / 2), z: 0, w: cos(s.hadap / 2) }, pos = { x: s.x, y: s.y + .84, z: s.z }, k = F.diKawah(s.x, s.z); let keras = 0; void R;
    for (let ulang = 0; ulang < 3; ulang++) {
      L.length = 0; F.dunia.intersectionsWithShape(pos, rot, B, (c) => { L.push(c); return L.length < 12; }, undefined, undefined, undefined, this.p.badan, (c) => c.handle !== F.tanah.handle && !(k && F.tipis.has(c.handle)) && !((m) => m && (m.u === s.u || s.j && (m.grup || m.u && !m.u.j)))(F.pemilik.get(c.handle))); let kena = false;
      for (const c of L) {
        const q = c.contactShape(B, pos, rot, .01); if (!q || !(q.distance < -.001)) continue; const l = hypot(q.normal1.x, q.normal1.z); if (l < .3) continue; const nx = q.normal1.x / l, nz = q.normal1.z / l, d = min(.4, -q.distance / l + .002); s.x += nx * d; s.z += nz * d; pos.x = s.x; pos.z = s.z; kena = true; const fx = sin(s.hadap), fz = cos(s.hadap), m = F.pemilik.get(c.handle), u2 = m?.u, bx = u2?.st === 'jalan' ? sin(u2.hadap) * u2.v : 0, bz = u2?.st === 'jalan' ? cos(u2.hadap) * u2.v : 0, vn = (fx * s.v - bx) * nx + (fz * s.v - bz) * nz; if (vn >= -.05) continue;
        const b = -vn, lurus = -(fx * nx + fz * nz) * sign(s.v || 1); if (b > keras) { keras = b; s.kena = { x: q.point1.x, y: q.point1.y, z: q.point1.z, nx, nz, m }; } s.v *= lurus > .78 ? -.16 : 1 - max(0, lurus) * .72; // benturan lurus memantul, benturan menyamping menggeser
        if (lurus < .92 && lurus > 0) { const t = sign(fx * nz - fz * nx) || 1; s.hadap -= t * min(.16, .05 + b * .010) * (s.v < 0 ? -1 : 1); }
      } if (!kena) break;
    } return keras;
  }
  /** Mobil menyapu motor di depannya: motornya terpental, mobilnya nyaris tidak melambat. Dipanggil sebelum tabrakan biasa dihitung. */
  sapu(s, dt, hanyaLalin = false) {
    const v = s.v, l = abs(v); if (!s.j || l < .06) return; const V = this.kendaraan, A = UK[s.j], M = UK[0], ar = sign(v), fx = sin(s.hadap) * ar, fz = cos(s.hadap) * ar, maju = l * dt + .10, cx = s.x + fx * maju / 2, cz = s.z + fz * maju / 2, ap = A.p + maju / 2 + .04, al = A.l + .05, t = this.waktu ?? 0; let n = 0, X = 0, Y = 0, Z = 0;
    for (const u of V.unit) {
      if (u.j || u.hilang || hanyaLalin && u.awal || abs(u.x - s.x) > 5.5 || abs(u.z - s.z) > 5.5 || !(u.st === 'parkir' || u.st === 'jalan' || u.st === 'rongsok') || t < (u.tSapu ?? -1) || abs(u.y - s.y) > 1.1) continue;
      // dua kotak miring dilihat dari atas: terpisah bila ada satu sumbu yang memisahkannya
      const dx = u.x - cx, dz = u.z - cz, gx = sin(u.hadap), gz = cos(u.hadap), c = abs(fx * gx + fz * gz), q = abs(fx * gz - fz * gx), rebah = u.st === 'rongsok' ? .16 : 0, mp = M.p - .06, ml = M.l + rebah, f = dx * fx + dz * fz, g = dx * fz - dz * fx;
      if (abs(f) > ap + mp * c + ml * q || abs(g) > al + mp * q + ml * c || abs(dx * gx + dz * gz) > mp + ap * c + al * q || abs(dx * gz - dz * gx) > ml + ap * q + al * c) continue; if (f < -A.p * .5 && u.st !== 'rongsok') continue;
      const lagi = u.st === 'rongsok', samping = jepit(g / al, -1, 1), k = lagi ? .8 : 1.04 + random() * .16, kv = max(l * k, .9); u.tSapu = t + (lagi ? .30 : .55);
      V.pentalkan(u, fx * kv + fz * samping * (.6 + l * .22), fz * kv - fx * samping * (.6 + l * .22), lagi ? .5 + l * .05 : min(8.5, .7 + l * .30 + random() * l * .06), min(9, .7 + l * .36) * (lagi ? .6 : 1), fx, fz, l); s.v *= lagi ? .996 : .97; n++; X += u.x - fx * .4; Y += u.y + .5; Z += u.z - fz * .4;
    }
    if (!n) return; X /= n; Y /= n; Z /= n; const P = this.rusak.P, saya = s === this.s; if (l > 2.5) for (let i = 0; i < min(26, 5 + l * n * .7); i++) P.lahir(PERCIK, X + ac(.35), Y + ac(.3), Z + ac(.35), fx * l * .7 + ac(5), 1.2 + random() * 5, fz * l * .7 + ac(5), .3 + random() * .45, .017, .012); if (l > 6) for (let i = 0; i < 3; i++) P.lahir(ASAP, X + ac(.4), Y, Z + ac(.4), fx * l * .3 + ac(1), .8, fz * l * .3 + ac(1), 1.0, .22, .7);
    if (saya) { if (t - (s.tSapu ?? -9) > .10) { s.tSapu = t; this.suara.brak(0, min(1.25, .18 + l / 15)); } this.k.guncang = min(.8, this.k.guncang + min(.38, l * .018)); } this.saatSapu?.(s, l, n);
  }
  gerak(s, dt) {
    const T = TENAGA[s.j], mak = T.mak * (s.kali ?? 1); this.salin(s); let a = -s.v * .26 - sign(s.v) * min(.6, abs(s.v) / dt); if (s.udara <= .12) { if (s.gas > 0) a += s.v < -.2 ? T.rem : T.tarik * s.gas * (s.kali ?? 1) * max(-.5, 1 - (max(0, s.v) / mak) ** 1.7) + s.v * .26; if (s.rem > 0) a = s.v > .35 ? -T.rem * s.rem : s.rem < .5 ? a : -T.tarik * .55 * max(0, 1 + s.v / T.mundur); } s.v += a * dt; if (!s.gas && !s.rem && abs(s.v) < .12) s.v = 0; if (s.kunci) s.v = 0;
    const laju = abs(s.v), w = s.w = s.stir * min(laju / T.R, T.pegang / max(laju, 1)) * sign(s.v || 1); s.hadap -= w * dt; const mr = s.j ? jepit(-s.v * w * .0052, -.05, .05) : jepit(atan(abs(s.v) * w * sign(s.v || 1) / 9.8) * .96, -.68, .68); s.miring += (mr - s.miring) * min(1, dt * (s.j ? 6 : 7.5)); s.selip = s.udara > .1 ? 0 : max(s.rem > 0 && s.v > 6 ? .75 : 0, abs(s.stir) > .92 && laju > 13 ? .45 : 0); s.belok += (-s.stir * lerp(.52, .10, min(1, laju / 14)) - s.belok) * min(1, dt * 12); s.henti += ((laju < 1.1 ? 1 : 0) - s.henti) * min(1, dt * 7);
    this.sapu(s, dt); const n = max(1, ceil(laju * dt / .2)); let keras = 0; for (let i = 0; i < n; i++) { s.x += sin(s.hadap) * s.v * dt / n; s.z += cos(s.hadap) * s.v * dt / n; keras = max(keras, this.tabrak(s)); } if (keras > 2.2) this.benturan(s, keras); s.x = jepit(s.x, -383, 423); s.z = jepit(s.z, -288, 248); this.tapak(s, dt);
  }
  /** Roda depan dan belakang mengikuti permukaan; kendaraan jatuh bila tanahnya hilang. */
  tapak(s, dt) {
    const e = TENAGA[s.j].as, fx = sin(s.hadap) * e, fz = cos(s.hadap) * e; let a = this.tanahDi(s.x + fx, s.z + fz, s.y), b = this.tanahDi(s.x - fx, s.z - fz, s.y); if (a - s.y > .5) a = min(b, s.y + .5); if (b - s.y > .5) b = min(a, s.y + .5); const d = max(.012, (a + b) / 2), jk = atan2(a - b, 2 * e);
    if (s.y > d + .07 || s.vy > .1) { s.vy -= 20 * dt; s.y += s.vy * dt; s.udara += dt; if (s.y <= d) { if (s.vy < -4.5) this.mendarat?.(s, -s.vy); s.y = d; s.vy = 0; s.udara = 0; } } else { s.vy = 0; s.udara = 0; s.y += (d - s.y) * min(1, dt * 18); } s.jungkit += ((s.udara > .1 ? jepit(s.vy * .02, -.25, .1) : jepit(jk, -.5, .5)) + (s.j ? 0 : 0) - s.jungkit) * min(1, dt * 12);
  }
  benturan(s, v) {
    const { rusak, suara, k } = this, q = s.kena, t = this.waktu ?? 0; if (!q || t - (s.tBentur ?? -9) < .22) return; s.tBentur = t; const saya = s === this.s, P = rusak.P; if (saya) { suara.brak(0, v / 13); k.guncang = min(1.1, k.guncang + v * .035); } for (let i = 0; i < min(14, v); i++) P.lahir(PERCIK, q.x, q.y + ac(.2), q.z, q.nx * 3 + ac(4), 1 + random() * 4, q.nz * 3 + ac(4), .25 + random() * .3, .013, .01);
    const m = q.m; if (m?.grup && v > 3.4) this.kendaraan.rubuhkan(m, q.x, q.z, -q.nx, -q.nz); const u = m?.u; if (u?.st === 'jalan') { u.berhenti = 1.4; this.kendaraan.saatKlakson?.(u); if (v > 9.5) this.kendaraan.lontar(u, s.x, s.z, u.j ? .10 : .16, 4); } this.saatBentur?.(s, v, m);
  }

  // ---------- pemain menyetir ----------
  /** Gas, rem, dan setir dari papan ketik, tombol sentuh, atau lingkaran kiri. */
  kendali(dt, m, s) {
    if (this.otomatis) { s.kunci = this.kunci; this.otomatis(s, dt); return; }
    const kunci = this.kunci || m.mati, x = m.stik.x, y = m.stik.y, kb = (m.tahan('KeyD', 'ArrowRight') ? 1 : 0) - (m.tahan('KeyA', 'ArrowLeft') ? 1 : 0); let stir = jepit(kb + sign(x) * abs(x) ** 1.35 * 1.05, -1, 1), gas = max(m.tahan('KeyW', 'ArrowUp') || m.gas ? 1 : 0, jepit((y - .42) / .38, 0, 1)), rem = max(m.tahan('KeyS', 'ArrowDown', 'Space') || m.rem ? 1 : 0, y < -.62 ? 1 : 0); if (kunci) { stir = gas = 0; rem = 0; } if (this.mauTurun) { gas = 0; rem = abs(s.v) > .4 ? 1 : 0; } s.kunci = kunci && this.kunci;
    const cepat = abs(stir) > abs(s.stir) ? 5.2 : 8; s.stir += jepit(stir - s.stir, -cepat * dt, cepat * dt); s.gas += (gas - s.gas) * min(1, dt * 14); if (!gas && s.gas < .04) s.gas = 0; s.rem = rem;
  }
  /** Satu langkah fisika; menggantikan langkah kaki pemain. */
  langkah(dt, m) {
    const s = this.s, { p } = this; this.waktu = (this.waktu ?? 0) + dt; this.kendali(dt, m, s); this.gerak(s, dt); if (this.mauTurun && this.tetap) this.mauTurun = false; if (this.mauTurun && abs(s.v) < 1.2) { this.turun(); return; }
    p.lalu.copy(p.pos); p.pos.set(s.x, s.y + p.T, s.z); p.v.set(sin(s.hadap) * s.v, s.vy, cos(s.hadap) * s.v); p.hadap = s.hadap; p.tanah = s.udara < .1; p.sejakTanah = 0; p.badan.setNextKinematicTranslation(p.pos); p.badan.setNextKinematicRotation({ x: 0, y: sin(s.hadap / 2), z: 0, w: cos(s.hadap / 2) });
    const L = this.jejak, q = L[L.length - 1], l = hypot(s.x - q.x, s.z - q.z); if (l > .8) { this.panjang = q.d + l; L.push({ x: s.x, z: s.z, d: this.panjang }); if (L.length > 170) L.shift(); }
  }
  /** Letak antara dua langkah fisika, lalu pose semua penumpangnya. */
  gambar(dt, alfa) { const s = this.s, u = s.u, { p } = this; u.x = lerp(s.lx, s.x, alfa); u.y = lerp(s.ly, s.y, alfa); u.z = lerp(s.lz, s.z, alfa); u.hadap = s.lh + lur(s.hadap - s.lh) * alfa; u.miring = lerp(s.lm, s.miring, alfa); u.jungkit = lerp(s.lj, s.jungkit, alfa); this.rupa(s, dt); p.tampil.set(u.x, u.y + p.T, u.z); p.hadap = u.hadap; for (const a of s.isi) if (a) this.tampilkan(a, dt); }
  /** Roda, lampu rem, dan asap knalpot. */
  rupa(s, dt) { const u = s.u, T = TENAGA[s.j]; u.v = s.v; u.belok = s.belok; u.lampu = 1; u.rem += ((s.rem > 0 && s.v > -.2 || s.henti > .9 && !s.gas ? 1 : 0) - u.rem) * min(1, dt * 14); u.putar = (u.putar + s.v * dt / T.roda) % (2 * PI); this.kendaraan.tata(u); if (s.gas > .5 && s.v < 9 && random() < dt * 14) { _p.set(s.j ? -.5 : -.176, s.j ? .30 : .43, s.j ? -2.05 : -.92).applyMatrix4(u.M); this.rusak.P.lahir(ASAP, _p.x, _p.y, _p.z, -sin(s.hadap) * 1.2 + ac(.2), .25, -cos(s.hadap) * 1.2 + ac(.2), .55 + random() * .4, .05, .26); } }
  tampilkan(a, dt) {
    const n = a.naik, s = n.s, u = s.u, K = n.d.k, o = a.o, saya = a.id === this.geng.dipakai; if (n.t < 1) n.t = min(1, n.t + dt / n.lama); const w = halus(n.t); if (w < 1) { _p.set(lerp(n.x, u.x, w), lerp(n.y, u.y, w) + sin(n.t * PI) * (.35 + n.lama * .9), lerp(n.z, u.z, w)); _q.copy(n.q).slerp(u.q, w); } else { _p.set(u.x, u.y, u.z); _q.copy(u.q); } o.akar.position.copy(_p); o.akar.quaternion.copy(_q); o.akar.scale.setScalar(a.skala);
    const c = cos(u.hadap), q = sin(u.hadap); if (!saya) { a.x = _p.x + (c * K.h[0] + q * K.h[2]) * w; a.z = _p.z + (-q * K.h[0] + c * K.h[2]) * w; a.y = _p.y; a.hadap = u.hadap; a.tanah = a.menapak = true; } a.vx = q * s.v; a.vz = c * s.v; const d = n.d, dg = u.miring * 180 / PI; d.w = n.t; d.henti = s.henti; d.stir = s.stir; d.belok = u.belok; d.laju = halus((abs(s.v) - 3) / 6); d.rebah = s.j ? 0 : dg * .10; d.tegak = s.j ? 0 : dg * .62;
    const h = n.kepala, T = this.waktuKepala = (this.waktuKepala ?? 0) + dt * .14; if (saya) { h.x = this.p.kepala.x; h.y = this.p.kepala.y - s.stir * .34 * (1 - (this.p.laser ? 1 : 0)); } else if (a.jauh) { h.x += (a.kepala.x - h.x) * min(1, dt * 10); h.y += (a.kepala.y - h.y) * min(1, dt * 10); } else { h.y += ((n.i ? sin(T * 1.7 + a.i * 2.3) * .62 + sin(T * .61 + a.i) * .35 : -s.stir * .3) - h.y) * min(1, dt * 3); h.x = sin(T * .9 + a.i * 1.3) * .07; }
    const kk = this.kam?.position; o.akar.visible = !kk || hypot(a.x - kk.x, a.y + 1.2 - kk.y, a.z - kk.z) > .85; o.perbarui(dt, { laju: 0, vy: 0, duduk: d, kepala: h, laser: saya && this.p.laser || !!a.laserJauh, senjata: false });
  }

  // ---------- teman ----------
  /** Titik di jejak pemain pada jarak d dari awal. */
  titikJejak(d, o = _p) { const L = this.jejak, z = L[L.length - 1], P = this.s; if (P && d >= z.d) { const l = hypot(P.x - z.x, P.z - z.z), e = d - z.d; return e <= l && l > .01 ? o.set(z.x + (P.x - z.x) * e / l, P.hadap, z.z + (P.z - z.z) * e / l) : o.set(P.x + sin(P.hadap) * (e - l), P.hadap, P.z + cos(P.hadap) * (e - l)); } let i = L.length - 1; while (i > 0 && L[i - 1].d > d) i--; const b = L[i], a = L[max(0, i - 1)], l = b.d - a.d || 1, t = jepit((d - a.d) / l, 0, i === L.length - 1 ? 1.6 : 1); return o.set(a.x + (b.x - a.x) * t, atan2(b.x - a.x, b.z - a.z), a.z + (b.z - a.z) * t); }
  /** Teman mencari kursi kosong; yang tidak kebagian mengambil motor sendiri dan menyusul. */
  aturTeman() {
    const s = this.s, { geng, kendaraan: V } = this; if (!s || !this.temanIkut) return; const cari = geng.daftar.filter((a) => a.id !== geng.dipakai && !a.naik && !a.pingsan && !a.jauh && !a.absen && a.skala < 1.2 && a.raksasa <= 0).sort((a, b) => hypot(a.x - s.x, a.z - s.z) - hypot(b.x - s.x, b.z - s.z)), kosong = (q, a, r) => { for (let i = 1; i < kursi(q.u).length; i++) if (!q.isi[i] && abs(q.v) < 3 && hypot(a.x - q.x, a.z - q.z) < r) return i; return 0; };
    for (const a of cari) {
      let i = kosong(s, a, 16); if (i) { this.duduki(a, s, i); this.saatBonceng?.(a, s); continue; } if (!this.konvoi) continue; const m = this.semua.find((q) => q !== s && q.ai && kosong(q, a, 16)); if (m) { this.duduki(a, m, 1); continue; }
      if (hypot(a.x - s.x, a.z - s.z) > 70) continue; let u = V.terdekat(a.x, a.z, 9, (q) => q.j === 0); if (!u) { u = V.pinjam(); if (!u) continue; const h = s.hadap, n = this.semua.length, sx = n % 2 ? 1 : -1, [x, y] = this.dekat(s.x - sin(h) * (2.6 + n * 1.6) + cos(h) * sx * 1.5, -(s.z - cos(h) * (2.6 + n * 1.6) - sin(h) * sx * 1.5)); V.ambil(u); Object.assign(u, { x, z: -y, y: this.tanahDi(x, -y, s.y), hadap: h, miring: 0 }); this.efek.cincin(x, u.y, -y, 1.5, .4, WARNA[a.id], .9); this.rusak.P.lahir(4, x, u.y + .7, -y, 0, 0, 0, .25, .5, 1.2); }
      const q = this.siapkan(u); q.ai = true; q.sisi = this.semua.length % 2 ? 1 : -1; this.duduki(a, q, 0);
    }
  }
  /** Setir otomatis menuju titik (x,z) dengan laju vt. */
  arahkan(s, x, z, vt, dt) {
    const T = TENAGA[s.j], e = lur(atan2(x - s.x, z - s.z) - s.hadap), laju = abs(s.v), mak = min(laju / T.R, T.pegang / max(laju, 1)) || .001; s.stir += (jepit(-e * 3.6 / mak, -1, 1) - s.stir) * min(1, dt * 12); const w = jepit(e * 3.6, -mak, mak); s.w = -w; s.hadap += w * dt; if (abs(e) > 1.1) vt = min(vt, 4.5); s.gas = vt > s.v + .3 ? 1 : 0; s.rem = vt < s.v - 1.2 ? 1 : 0; s.v += jepit(vt - s.v, -T.rem * .8 * dt, T.tarik * (s.kali ?? 1.15) * dt); s.v = max(0, s.v); s.x += sin(s.hadap) * s.v * dt; s.z += cos(s.hadap) * s.v * dt;
    s.miring += (jepit(-atan(s.v * w / 9.8) * .96, -.66, .66) * (s.j ? -.05 : 1) - s.miring) * min(1, dt * 6.5); s.belok += (jepit(e * .9, -.45, .45) * lerp(1, .25, min(1, laju / 14)) - s.belok) * min(1, dt * 8); s.henti += ((laju < 1 ? 1 : 0) - s.henti) * min(1, dt * 7);
  }
  /** Salin keadaan setir ke kendaraan yang digambar. */
  pasang(s, dt) { const u = s.u; u.x = s.x; u.y = s.y; u.z = s.z; u.hadap = s.hadap; u.miring = s.miring; u.jungkit = s.jungkit; this.rupa(s, dt); }
  ikut(s, no, dt) {
    const P = this.s, L = this.jejak, kini = this.panjang + hypot(P.x - L[L.length - 1].x, P.z - L[L.length - 1].z), [sisi, jarak] = BARISAN[P.j ? 1 : 0][min(no, 3)], mau = kini - jarak; let b = 1e9; for (let i = 0; i < L.length; i++) { const q = L[i]; if (q.d < s.d - 6 || q.d > s.d + 26) continue; const e = hypot(q.x - s.x, q.z - s.z); if (e < b) { b = e; s.dBaru = q.d; } } if (b < 1e8) s.d = max(s.d, s.dBaru); const t = this.titikJejak(s.d + 2.6 + s.v * .42), h = t.y; let g = sisi; while (abs(g) > .3 && !(this.G.bebas(t.x + cos(h) * g, t.z - sin(h) * g) && this.G.bebas(s.x + cos(h) * g * .3, s.z - sin(h) * g * .3))) g *= .55; const sempit = abs(sisi) - abs(g) > .5 ? 3.4 : 0, x = t.x + cos(h) * g, z = t.z - sin(h) * g; // jalan menyempit: mundur ke belakang pemain
    let vt = mau - sempit > s.d ? jepit(abs(P.v) + (mau - sempit - s.d) * .85, 0, TENAGA[0].mak * 1.35) : max(0, abs(P.v) * .9 - (s.d - mau + sempit) * 1.5); if (mau <= 0) vt = 0; for (const q of this.semua) if (q !== s) { const dx = q.x - s.x, dz = q.z - s.z, f = dx * sin(s.hadap) + dz * cos(s.hadap), l = abs(dx * cos(s.hadap) - dz * sin(s.hadap)); if (f > 0 && f < 2.3 + s.v * .22 && l < .75) vt = min(vt, max(0, abs(q.v) - .6)); } s.kali = 1.5; this.arahkan(s, x, z, vt, dt); s.macet = vt > 2 && s.v < .6 ? s.macet + dt : 0;
    if (hypot(P.x - s.x, P.z - s.z) > 62 || s.macet > 2.5) { const q = this.titikJejak(max(0, mau)); s.x = q.x; s.z = q.z; s.hadap = q.y; s.y = P.y; s.v = abs(P.v); s.d = max(0, mau); s.macet = 0; const a = s.isi[0]; this.efek.cincin(s.x, s.y, s.z, 1.8, .4, WARNA[a?.id] ?? [1, .7, .3], .9); }
  }

  // ---------- orang di jalan ----------
  orangDiJalan() {
    for (const s of this.semua) {
      const v = abs(s.v); if (v < 1.2 || s.jauh) continue; const u = s.u, a = sign(s.v), fx = sin(u.hadap) * a, fz = cos(u.hadap) * a, U = UK[s.j], jauh = U.p + 1.6 + v * 1.15, saya = s === this.s;
      for (const o of this.warga.orang) { if (o.sembunyi || o.naik) continue; const dx = o.x - u.x, dz = o.z - u.z; if (abs(dx) > jauh || abs(dz) > jauh || abs(o.y - u.y) > 1.3) continue; const f = dx * fx + dz * fz, g = abs(dx * fz - dz * fx); if (saya && f > -U.p && f < U.p + .22 && g < U.l + .12) { if (o.st === 'jatuh') continue; if (v > 3) { o.bx = u.x; o.bz = u.z; o.takut = 0; this.warga.lempar(o, u.x - fx * .5, u.z - fz * .5, 1.6 + v * .24); this.suara.jerit(3); this.suara.brak(4, .35); s.v *= .88; } continue; } if (f > 0 && f < jauh && g < U.l + .75 && v > 2) this.warga.minggir(o, u.x, u.z, fx, fz); }
      if (v > 4) for (const m of this.T.musuh) { if (m.mati || m.jenis === 'pemain' || (m.tTabrak ?? 0) > this.T.waktu) continue; const dx = m.x - u.x, dz = m.z - u.z, f = dx * fx + dz * fz, g = abs(dx * fz - dz * fx); if (f > -.5 && f < U.p + m.r + .3 && g < U.l + m.r && abs(m.y - u.y) < 2) { m.tTabrak = this.T.waktu + .6; this.T.lukai(m, v * (s.j ? 4.2 : 2.6), { arah: new THREE.Vector3(fx, .3, fz), dorong: 7 + v * .5 }); s.v *= m.jenis === 'bos' ? -.2 : .72; if (saya) { this.suara.brak(0, v / 14); this.k.guncang = min(1, this.k.guncang + .35); } } }
    }
  }
  klakson() { const s = this.s; if (!s || (this.waktu ?? 0) < (this.tKlakson ?? 0)) return; this.tKlakson = (this.waktu ?? 0) + .3; this.suara.klakson(0, s.j > 0); const fx = sin(s.hadap), fz = cos(s.hadap); for (const o of this.warga.orang) { if (o.sembunyi || o.naik) continue; const dx = o.x - s.x, dz = o.z - s.z, f = dx * fx + dz * fz; if (f > 0 && f < 15 && abs(dx * fz - dz * fx) < 1.9) this.warga.minggir(o, s.x, s.z, fx, fz); } }

  /** Teman yang pingsan jatuh dari kendaraannya. */
  lepas(a) { const n = a.naik; if (!n) return; if (n.s === this.s && n.i === 0) { this.turun(); return; } if (n.i === 0) { this.semua = this.semua.filter((q) => q !== n.s); this.bubar(n.s); return; } const s = n.s, c = cos(s.hadap), q = sin(s.hadap), l = (n.d.k.sisi || 1) * (UK[s.j].l + .6), [x, y] = this.dekat(s.x + c * l, -(s.z - q * l)); s.isi[n.i] = null; a.naik = null; a.o.akar.rotation.set(0, s.hadap, 0); Object.assign(a, { x, z: -y, y: this.tanahDi(x, -y, s.y), hadap: s.hadap, vx: 0, vy: 0, vz: 0, tanah: true, menapak: true }); }
  /** Suara mesin kendaraan sendiri; mobil berganti gigi. */
  mesin() { const s = this.duduk; if (!s) return null; let v = abs(s.v); if (s.j) { const G = [0, 6.5, 12, 18, 40]; let g = 0; while (v > G[g + 1]) g++; v = 3 + g * 1.4 + (v - G[g]) / (G[g + 1] - G[g]) * (g === 3 ? 26 : 15); } return { d: 1.2, laju: v + s.gas * 2.2, mobil: s.j > 0, pan: 0 }; }
  /** Dipanggil tiap bingkai sesudah kamera. */
  perbarui(dt) {
    const { p, geng } = this; if (this.semua.length) for (const s of [...this.semua]) for (const a of [...s.isi]) if (a?.pingsan && !a.jauh) this.lepas(a); if (this.s) { if ((this.tTeman -= dt) <= 0) { this.tTeman = .4; this.aturTeman(); } let no = 0; for (const s of this.semua) if (s !== this.s && s.ai) { if (dt > 0) { this.ikut(s, no, dt); this.tapak(s, dt); } no++; this.pasang(s, dt); for (const a of s.isi) if (a) this.tampilkan(a, dt); } this.orangDiJalan();
      const k = this.s.selip ?? 0; if (k && dt > 0) { this.tDecit = (this.tDecit ?? 0) - dt; if (this.tDecit <= 0) { this.tDecit = .13; this.suara.decit(k); } if (random() < dt * 26 * k) { const s = this.s, e = TENAGA[s.j].as; this.rusak.P.lahir(ASAP, s.x - sin(s.hadap) * e + ac(.1), s.y + .06, s.z - cos(s.hadap) * e + ac(.1), ac(.5), .5, ac(.5), .5 + random() * .5, .08, .5); } } }
    for (const s of this.mandiri) { if (dt > 0) { s.kendali?.(s, dt); if (!s.jauh) this.tapak(s, dt); else if (s.j) meniru(() => this.sapu(s, dt, true)); } this.pasang(s, dt); for (const a of s.isi) if (a) this.tampilkan(a, dt); }
    for (const s of this.luncur) { s.v *= exp(-dt * 2.4); s.x += sin(s.hadap) * s.v * dt; s.z += cos(s.hadap) * s.v * dt; s.gas = 0; s.rem = 1; if (!this.G.bebas(s.x + sin(s.hadap), s.z + cos(s.hadap))) s.v = 0; this.tapak(s, dt); this.pasang(s, dt); if (s.v < .4) { s.habis = true; this.kendaraan.parkirkan(s.u); } } if (this.luncur.length) this.luncur = this.luncur.filter((s) => !s.habis && s.u.st === 'dikendarai');
    if (!this.duduk && (this.tCari -= dt) <= 0) { this.tCari = .14; const a = this.saya, bisa = a && !p.pingsan && !p.terbang && a.skala < 1.2 && !this.larang; this.calonT = bisa ? this.cariTumpangan() : null; const u = bisa ? this.kendaraan.terdekat(p.pos.x, p.pos.z, 1.9) : null; this.calon = u && abs(u.y - (p.pos.y - p.T)) < 1.4 ? u : null; } void geng;
  }
  /** Bubarkan satu kendaraan mandiri; pulang: kembalikan ke parkirannya semula. */
  lepaskan(s, pulang = true) { this.mandiri = this.mandiri.filter((q) => q !== s); this.bubar(s); if (pulang) this.kendaraan.pulangkan(s.u); }
  /** Kembalikan semuanya ke keadaan awal (lobi, pindah tempat). */
  beres() { if (this.s || this.tp) this.turun({ paksa: true }); for (const s of this.luncur) this.kendaraan.parkirkan(s.u); this.luncur = []; this.calon = null; }
}
