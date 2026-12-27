// Main bareng: menggerakkan tokoh teman dari kabar yang diterima, memutar ulang senjata dan jurus mereka, dan menjaga supaya
// gedung, pohon, dan kendaraan di semua HP sama. Lapisan jaringannya ada di ruang.js.
import * as THREE from 'three';
import { API, ASAP, KILAT, PERCIK } from '../aksi/partikel.js';
import { sinarMata, WARNA } from '../aksi/efek.js';
import { pasangSenjata, titikSenjata } from '../aksi/senjata.js';
import { TIDUR } from '../aksi/tempur.js';
import { nama } from '../inti/tokoh.js';
import { kursi } from '../warga/kemudi.js';
import { B, buka, Jalur, kemas } from './keadaan.js';
import { kait, meniru, menerapkan } from './kait.js';

const { abs, atan2, cos, hypot, max, min, random, round, sin } = Math, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), ac = (n = 1) => (random() - .5) * 2 * n, dua = (v) => round(v * 100) / 100, tiga = (q) => [dua(q.x), dua(q.y), dua(q.z)], vek = (t) => V(+t[0] || 0, +t[1] || 0, +t[2] || 0), angka = (...n) => n.every(Number.isFinite);
const JARAK = ['blaster', 'busur', 'roket'], LUNCUR = ['baut', 'panah', 'roket', 'meteor', 'bola', 'pedang'], WARNA_L = { roket: [1, .5, .2], meteor: [1, .45, .12] };
/** Kejadian yang hanya tontonan: dibuang bila sudah basi. Yang lain mengubah dunia dan selalu dipasang. */
const TONTONAN = new Set(['u', 't', 'h', 'b', 'k', 'tp', 'j', 's', 'z']), A = V(), M = V(), N = V();

export class Bersama {
  /** alat: { ruang, geng, T, P, kuasa, serang, rusak, efek, suara, kemudi, kendaraan, mode, p, k, m, F, D, kam, pesan, pulihkan, dekat, ganti, saatBerubah } */
  constructor(alat) {
    Object.assign(this, alat); this.jauh = new Map(); this.main = false; this.antre = []; this.dunia = []; this.tKirim = 0; this.pemroses = new Map(); this.waktu = 0; const R = this.ruang;
    kait.lapor = (...e) => this.lapor(...e);
    R.on('anggota', () => this.atur()); R.on('status', (s) => { if (s === 'kosong') this.bubar(); this.saatBerubah?.(); }); R.on('keadaan', (n, b) => { const r = this.jauh.get(n); if (!r) return; const o = buka(b, R.jam()); if (o) r.J.masuk(o, R.jam()); }); R.on('acara', (n, e) => { if (!Array.isArray(e) || typeof e[0] !== 'string') return; if (e[0][0] === '!') this.pemroses.get(e[0])?.(n, ...e.slice(1)); else if (this.main) this.antre.push([performance.now(), n, e]); });
    R.on('pergi', (a) => { if (a.main && this.main) this.pesan(`${nama(a.tokoh)} keluar.`, 2.4); }); R.on('ketua', () => this.saatBerubah?.());
  }
  /** Sedang berada di sebuah ruang. */
  get ada() { return this.ruang.n >= 0; }
  /** Sedang bermain bersama di kampus (bukan di lobi). */
  get aktif() { return this.main && this.ada; }
  jam() { return this.ruang.jam(); }
  /** Jam bersama saat gerak sendiri terakhir dihitung. Di HP yang lambat, letak yang dikirim bisa seumur satu bingkai. */
  jamGerak() { const t = this.tGerak; return t && performance.now() - t < 700 ? this.ruang.geser + t / 1000 : this.jam(); }
  tokohDi(n) { return this.ruang.anggota.get(n)?.tokoh ?? null; }
  nomor(id) { for (const a of this.ruang.anggota.values()) if (a.tokoh === id) return a.n; return -1; }
  /** Tokoh yang dipegang orang lain. */
  terpakai(id) { const n = this.nomor(id); return this.ada && n >= 0 && n !== this.ruang.n; }
  /** Anggota yang sedang bermain, urut nomor. */
  pemain() { return [...this.ruang.anggota.values()].filter((a) => a.main).sort((a, b) => a.n - b.n); }
  terima(k, f) { this.pemroses.set(k, f); }

  // ---------- siapa memegang siapa ----------
  atur() {
    const R = this.ruang, { geng } = this, ada = this.aktif; kait.aktif = ada; if (ada) { const saya = R.aku?.tokoh; if (saya && saya !== geng.dipakai) this.gantiTokoh(saya); }
    for (const [n, r] of this.jauh) { const a = R.anggota.get(n); if (!ada || !a?.main || a.tokoh !== r.id || a.uid !== r.uid) this.hapus(r); }
    if (ada) for (const a of R.anggota.values()) if (a.n !== R.n && a.main && !this.jauh.has(a.n)) { const g = geng.anggota[a.tokoh]; if (g.naik) this.kemudi.lepas(g); Object.assign(g, { hp: g.hpMaks, pingsan: 0, perisai: 0, armor: 0, raksasa: 0, skala: 1, cepat: false, lawan: null, laserT: 0, tebasT: 0, bid: 0, sasarJauh: null, kepala: { x: 0, y: 0 } }); this.jauh.set(a.n, { n: a.n, uid: a.uid, id: a.tokoh, a: g, J: new Jalur(), st: null, s: null, w: 0, udara: 0 }); }
    for (const g of geng.daftar) { const n = this.nomor(g.id), lain = ada && g.id !== geng.dipakai; g.jauh = lain && this.jauh.has(n); g.absen = lain && !g.jauh; if (g.absen) { g.o.akar.visible = false; g.perisai = 0; g.cepat = false; g.laserJauh = false; } if (!g.jauh) g.laserJauh = false; }
    this.kemudi.temanIkut = !ada; this.saatBerubah?.();
  }
  hapus(r) { this.lepasKendaraan(r); if (r.bola) r.bola.removeFromParent(); this.jauh.delete(r.n); r.a.laserJauh = false; r.a.sasarJauh = null; if (r.a.naik && !r.s) { const s = r.a.naik.s; s.isi[r.a.naik.i] = null; r.a.naik = null; r.a.o.akar.rotation.set(0, r.a.hadap, 0); } }
  /** Pindah ke tokoh lain di tempat yang sama; nyawa, energi, dan jeda jurus ikut terbawa. */
  gantiTokoh(id) {
    const { geng, p, kemudi } = this, a = geng.anggota[geng.dipakai], b = geng.anggota[id]; if (!b || a === b) return; if (kemudi.tp) kemudi.turun(); for (const r of [...this.jauh.values()]) if (r.id === id) this.hapus(r); geng.selaras(p); const k = a ? a.hp / a.hpMaks : 1; Object.assign(b, { hp: max(1, b.hpMaks * k), energi: a?.energi ?? 1, cd: { ...(a?.cd ?? {}) }, pingsan: 0, raksasa: 0, armor: 0, perisai: 0, cepat: false, skala: 1, jauh: false, absen: false, x: p.pos.x, y: p.pos.y - p.T, z: p.pos.z, vx: p.v.x, vy: p.v.y, vz: p.v.z, hadap: p.hadap, terbang: p.terbang });
    if (a) Object.assign(a, { raksasa: 0, armor: 0, perisai: 0, skala: 1, cepat: false }); if (kemudi.s) { kemudi.tukar(id); if (a) { a.naik = null; } } else geng.pakai(id, p); this.sesudahGanti?.(id);
  }
  /** Dipanggil saat pemain masuk ke kampus dari lobi, atau kembali ke lobi. */
  mulaiMain(v) { if (this.main === v) return; this.main = v; this.antre.length = 0; this.dunia.length = 0; if (this.ada) this.ruang.setMain(v); this.atur(); if (v && this.ada) this.mintaDunia(); }
  bubar() { for (const r of [...this.jauh.values()]) this.hapus(r); this.antre.length = 0; this.dunia.length = 0; kait.aktif = false; for (const g of this.geng.daftar) { g.jauh = g.absen = false; if (g.pingsan && g.id !== this.geng.dipakai) { g.pingsan = 0; g.hp = g.hpMaks; } } this.kemudi.temanIkut = true; }

  // ---------- kampus yang sama untuk semua ----------
  mintaDunia() { const L = this.pemain().filter((a) => a.n !== this.ruang.n && !a.putus); meniru(() => menerapkan(() => this.pulihkan(true))); if (L.length) this.ruang.kirimKe(L[0].n, 'dunia?'); }
  potretDunia() {
    const { D, kendaraan: K } = this, g = [], p = [], v = []; D.bangunan.forEach((b, i) => { if (b.roboh) g.push(i); }); D.pohon.daftar.forEach((q, i) => { if (q.tumbang || q.hilang) p.push(i, dua(q.arah ?? 0)); }); for (const u of K.pindahan) if (u.st === 'parkir' && u.pindah) v.push([K.unit.indexOf(u), dua(u.x), dua(u.y), dua(u.z), dua(u.hadap)]); return { g, p, v };
  }
  terapkanDunia(d) {
    const { D, rusak, kendaraan: K } = this; if (Array.isArray(d.v)) for (const [i, x, y, z, h] of d.v) { const u = K.unit[i]; if (u?.awal && u.st === 'parkir' && angka(x, y, z, h)) { K.ambil(u); Object.assign(u, { x, y, z, hadap: h }); K.parkirkan(u); } }
    for (const i of d.g ?? []) { const b = D.bangunan[i]; if (b) this.dunia.push([.35, () => { const [a, e, c, f] = b.batas; rusak.runtuhkan(b, (a + e) / 2, -(c + f) / 2); }]); } const p = d.p ?? []; for (let i = 0; i + 1 < p.length; i += 2) { const q = D.pohon.daftar[p[i]], h = +p[i + 1] || 0; if (q) this.dunia.push([.03, () => rusak.tumbangkan(q, h, 2)]); }
  }

  // ---------- melaporkan kejadian sendiri ----------
  lapor(k, ...e) {
    const R = this.ruang, S = this.geng, kirim = (...q) => R.kirim(k, ...q);
    if (k === 'u') { const [q] = e; kirim(LUNCUR.indexOf(q.jenis), tiga(q.p), tiga(q.v), dua(q.r), dua(q.R ?? 0), dua(q.s ?? 1), q.g, q.umur, +!!q.rusak, dua(q.panjang ?? 0), q.kejar?.jenis === 'pemain' ? q.kejar.n : -1, dua(q.belok ?? 0)); }
    else if (k === 't' || k === 'h') kirim(tiga(e[0])); else if (k === 'b') kirim(tiga(e[0]), tiga(e[1]), dua(e[2]), dua(e[3])); else if (k === 'l') kirim(tiga(e[0]), dua(e[1]), e[2] ? tiga(e[2]) : 0); else if (k === 'k') kirim(e[0], e[1] ? tiga(e[1]) : 0); else if (k === 'tp') kirim(tiga(e[0]), tiga(e[1])); else if (k === 'j') kirim(tiga(e[0])); else kirim(...e.map((v) => (typeof v === 'number' ? dua(v) : v))); void S;
  }

  // ---------- memutar ulang kejadian teman ----------
  redam(x, z) { const K = this.kam.position; return min(1, 1.25 / (1 + hypot(x - K.x, z - K.z) * .055)); }
  ulang(n, [k, ...e]) {
    const f = this.pemroses.get(k); if (f) { f(n, ...e); return; } if (k === 'dunia?') { this.ruang.kirimKe(n, 'dunia', this.potretDunia()); return; } if (k === 'dunia') { this.terapkanDunia(e[0] ?? {}); return; }
    const r = this.jauh.get(n), { rusak: R, kuasa: Q, serang: S, efek: E, suara, T, D, P } = this;
    if (k === 'g') { const b = D.bangunan[e[0]]; if (b && !b.roboh && angka(e[1], e[2])) menerapkan(() => R.runtuhkan(b, e[1], e[2])); return; } if (k === 'p') { const q = D.pohon.daftar[e[0]]; if (q && !q.tumbang && !q.hilang) menerapkan(() => R.tumbangkan(q, +e[1] || 0, +e[2] || 1)); return; }
    if (k === 'l') { const t = vek(e[0]); let b = null, j = 14; for (const q of S.bom) if (q.jauh && q.jauh === r?.a) { const d = q.o.position.distanceTo(t); if (d < j) { j = d; b = q; } } if (b) { b.mati = true; b.o.removeFromParent(); } meniru(() => { R.ledak(t.x, t.y, t.z, min(16, +e[1] || 1), { n: e[2] ? vek(e[2]) : null }); if (!this.mode.kini?.tanpaSerang) S.terdorong(t, min(16, +e[1] || 1)); }); return; }
    if (k === 'x') { const u = this.kendaraan.unit[e[0]]; if (u?.awal && u.st !== 'dikendarai' && angka(...e.slice(1, 10))) meniru(() => { if (u.st === 'parkir' || u.st === 'rongsok') { this.kendaraan.lepasKotak(u); u.x = e[1]; u.z = e[2]; } this.kendaraan.pentalkan(u, ...e.slice(3, 10)); }); return; }
    if (k === 'pulih') { this.dunia.length = 0; menerapkan(() => this.pulihkan(true)); this.pesan(`${r ? nama(r.id) : 'Temanmu'} memulihkan kampus.`, 2.4); return; }
    if (!r || !r.a.jauh) return; const a = r.a, w = WARNA[a.id], kr = this.redam(a.x, a.z);
    meniru(() => suara.sepelan(kr, () => {
      if (k === 'u') {
        const jenis = LUNCUR[e[0]], p = vek(e[1]), v = vek(e[2]), kj = e[10], kejar = kj >= 0 ? (kj === this.ruang.n ? T.pemain : this.jauh.get(kj)?.a) : null; if (!jenis) return;
        if (jenis === 'baut' || jenis === 'roket' || jenis === 'panah') { const u = titikSenjata(a, 'ujung', A); if (u.distanceTo(p) < 9) { if (jenis !== 'panah') { const l = v.length(), t = M.copy(v).setLength(60).add(p); v.copy(t).sub(u).setLength(l); } p.copy(u); } }
        T.tembak({ jenis, p, v, r: e[3], R: e[4], s: e[5], g: e[6], umur: min(8, e[7]), rusak: !!e[8], panjang: e[9], n: 0, dari: a, tiru: true, w: WARNA_L[jenis] ?? w, kejar, belok: e[11] });
        if (jenis === 'baut') { a.sentak = true; E.pijar(p, .16, w, 2); R.P.lahir(KILAT, p.x, p.y, p.z, 0, 0, 0, .05, .12, .3); suara.tembak(); } else if (jenis === 'panah') suara.busur(min(1, (v.length() - 38) / 46)); else if (jenis === 'roket') { a.sentak = true; const d = M.copy(v).normalize(), q = titikSenjata(a, 'ekor', N); for (let i = 0; i < 9; i++) R.P.lahir(ASAP, q.x, q.y, q.z, -d.x * (4 + random() * 5) + ac(), ac(.6), -d.z * (4 + random() * 5) + ac(), 1 + random(), .12, .8); R.P.lahir(API, q.x, q.y, q.z, -d.x * 5, 0, -d.z * 5, .2, .12, .35); suara.roket(0); } else if (jenis === 'meteor') { const L = .95; E.cincin(p.x + v.x * L, p.y + v.y * L, p.z + v.z * L, 3.4, L, [1, .42, .1], .55, 1); } else if (jenis === 'bola') { a.o.mulaiAksi?.('lempar'); suara.roket(0); } else suara.desing(.5);
      } else if (k === 't') P.tebas(a, vek(e[0]), false); else if (k === 'h') P.hantam(a, vek(e[0]), false); else if (k === 'b') { suara.lempar(); S.bomJauh(vek(e[0]), vek(e[1]), +e[2] || 0, min(5, +e[3] || 1), a); } else if (k === 's') { if (angka(e[0], e[1], e[2])) Q.sambaran(a, e[0], e[1], e[2], true, w); } else if (k === 'z') { if (angka(e[0], e[1])) a.zona = { x: e[0], z: e[1] }; }
      else if (k === 'k') { if (e[1]) a.sasarJauh = { titik: vek(e[1]) }; const id = e[0]; if (id === 'perisai') { a.o.mulaiAksi?.('silang'); suara.perisai(); E.cincin(a.x, a.y, a.z, 3.4, .5, w, 1); } else if (id === 'raksasa') Q.raksasaTampak(a, a.terbang); else if (['es', 'api', 'cepat', 'armor'].includes(id)) Q[id](a); }
      else if (k === 'tp') { const o = vek(e[0]), t = vek(e[1]); Q.kilat(a, o.x, o.y, o.z); Q.kilat(a, t.x, t.y, t.z); suara.teleport(); } else if (k === 'j') Q.jurus(a, vek(e[0]), true);
    }));
  }

  // ---------- tiap bingkai ----------
  /** Kirim keadaan sendiri dan teruskan keadaan semua orang (ketua). Jalan terus walau permainan di HP ini sedang dijeda. */
  detak() { const R = this.ruang; if (R.n < 0) return; const t = performance.now(); if (this.main && t - this.tKirim >= 49) { this.tKirim = t; const b = this.keadaanKu(); if (b) R.kirimKeadaan(b); } if (R.ketua) R.bagikan(); }
  keadaanKu() {
    const { T, p, m, serang: S, P, kemudi: K } = this, a = T.pemain; if (!a) return null; const s = K.duduk, i = K.tp?.i ?? 0, h = S.sasaran, arah = p.bidik > 0 || p.laser; let f = 0; const y = (k, n) => { if (k) f |= n; };
    y(p.terbang, B.terbang); y(p.tanah, B.tanah); y(p.bidik > 0, B.bidik); y(p.laser, B.laser); y(a.pingsan > 0, B.pingsan); y(a.cepat, B.cepat); y(a.perisai > 0, B.perisai); y(a.armor > 0, B.armor); y(a.raksasa > 0, B.raksasa); y(arah && h, B.tuju); y(m.tenang || this.menyimpan?.(), B.simpan); y(a.kebal > 0, B.kebal); y(s, B.naik); y(p.jongkok || a.jongkok, B.mundur);
    return kemas({ t: this.jamGerak(), f, x: s ? s.x : p.pos.x, y: s ? s.y : p.pos.y - p.T, z: s ? s.z : p.pos.z, vx: p.v.x, vy: p.v.y, vz: p.v.z, hadap: s ? s.hadap : p.hadap, kx: p.kepala.x, ky: p.kepala.y, pitch: S.pitch, hp: max(0, a.hp / a.hpMaks), skala: a.skala, senjata: m.senjata ?? 'laser', tarik: P.isi, w: S.isi, tx: h?.titik.x, ty: h?.titik.y, tz: h?.titik.z, unit: s ? this.kendaraan.unit.indexOf(s.u) : 0, kursi: i, miring: s?.miring ?? 0, jungkit: s?.jungkit ?? 0, stir: s?.stir ?? 0, belok: s?.belok ?? 0, pedal: s ? round(max(0, s.gas) * 15) | (s.rem > 0 ? 16 : 0) : 0 });
  }
  /** Awal bingkai: baca keadaan halus semua teman, lalu putar kejadian yang sudah datang. */
  baca(dt) {
    if (!this.aktif) return; const jam = this.jam(); const M = this.mode.kini; for (const r of this.jauh.values()) { r.st = r.J.baca(jam, dt); if (r.st && M?.ramal) M.ramal(r.n, r.st, r.J.L, jam, dt); } if (!this.antre.length && !this.dunia.length) return;
    const t = performance.now(), sisa = []; let berat = 0; for (const q of this.antre) { const k = q[2][0]; if (berat >= 3 && k === 'l') { sisa.push(q); continue; } if (TONTONAN.has(k) && t - q[0] > 1500) continue; if (k === 'l' || k === 'g') berat++; try { this.ulang(q[1], q[2]); } catch (e) { console.warn('kejadian teman gagal diputar', k, e); } } this.antre = sisa;
    this.tDunia = (this.tDunia ?? 0) - dt; let n = 0; while (this.dunia.length && this.tDunia <= 0 && n++ < 12) { const [l, f] = this.dunia.shift(); menerapkan(f); this.tDunia += l; } if (this.tDunia < 0) this.tDunia = 0;
  }
  /** Sesudah teman AI: letakkan dan gerakkan tokoh teman. */
  perbarui(dt) {
    if (!this.aktif) return; this.waktu += dt; const saya = this.kemudi;
    for (const r of this.jauh.values()) {
      const a = r.a, s = r.st; if (!s) { a.o.akar.visible = false; continue; } const f = s.f, laser = !!(f & B.laser) && !!(f & B.tuju);
      a.hp = s.hp * a.hpMaks; if (f & B.pingsan) { if (!a.pingsan) { a.pingsan = TIDUR; this.efek.debu(s.x, s.y, s.z, 1.2, 6); } } else a.pingsan = 0; a.skala = abs(s.skala - 1) < .03 ? 1 : s.skala; a.armor = f & B.armor ? .5 : 0; a.raksasa = f & B.raksasa ? .5 : 0; a.cepat = !!(f & B.cepat); a.kebal = f & B.kebal ? .2 : 0; a.jongkok = !!(f & B.mundur);
      if (f & B.perisai) { if (!(a.perisai > 0)) { a.perisai = a.perisaiL = .9; a.perisaiHp = 170; } else a.perisai = max(a.perisai, .5); } else if (a.perisai > 0) a.perisai = min(a.perisai, .25);
      if (f & B.tuju) { const h = a.sasarJauh ??= { titik: V() }; h.titik.set(s.tx, s.ty, s.tz); } a.pitchS = f & B.bidik ? s.pitch : 0; a.kepala.x = s.kx; a.kepala.y = s.ky; a.laserJauh = laser;
      if (this.duduki(r, s)) { if (laser) this.laser(r, dt); continue; }
      Object.assign(a, { x: s.x, y: s.y, z: s.z, vx: s.vx, vy: s.vy, vz: s.vz, hadap: s.hadap, terbang: !!(f & B.terbang), tanah: !!(f & B.tanah), menapak: !!(f & B.tanah) }); r.udara = a.tanah || a.terbang ? 0 : r.udara + dt;
      if (a.pingsan) { this.geng.gambarTeman(a, dt, { pingsan: true, laju: 0 }); continue; }
      const sj = f & B.simpan ? 'laser' : s.senjata, jarak = JARAK.includes(sj); pasangSenjata(a, sj); const bidik = jarak && !!(f & B.bidik) && !laser && s.w < .02, gaya = this.mode.kini?.gayaJauh?.(a, s, dt) ?? null;
      this.geng.gambarTeman(a, dt * (1 - min(.35, (a.skala - 1) * .09)), { laju: min(13, hypot(s.vx, s.vz) / a.skala), vy: s.vy, terbang: a.terbang, udara: r.udara > .1, laser, kepala: a.kepala, pose: jarak ? sj : null, bidik, pitch: s.pitch, senjata: sj !== 'laser' && sj !== 'roket', tarik: sj === 'busur' ? s.tarik : 0, sentak: a.sentak, ...gaya }); a.sentak = false; this.P.tampil(a, dt, sj === 'busur' ? s.tarik : 0);
      // bom di tangan selagi diisi
      if (s.w > .02) { const b = r.bola ??= this.serang.buatBom(); if (!b.parent) this.serang.scene.add(b); const h = a.o.t?.handR; if (h) b.position.set(0, -.09, .02).applyMatrix4(h.matrixWorld); else b.position.set(a.x, a.y + 1.9, a.z); b.scale.setScalar((1 + s.w * .5) * a.skala); b.visible = a.o.akar.visible; } else { if (r.w > .02) a.o.mulaiAksi?.('lempar'); if (r.bola) r.bola.visible = false; } r.w = s.w;
      if (laser) this.laser(r, dt);
    } void saya; void atan2; void cos; void sin;
  }
  laser(r, dt) {
    const a = r.a, t = a.sasarJauh.titik, sm = sinarMata(r.id ?? a.id), w = sm.garis; if (a.o.posisiMata) a.o.posisiMata(A, M); else { A.set(a.x, a.y + 1.6 * a.skala, a.z); M.copy(A); } const tb = .038 * (1 + (a.skala - 1) * .55); this.efek.sinar(A, t, tb, w, 1.2); this.efek.sinar(M, t, tb, w, 1.2); const R = this.rusak, P = R.P, K = this.kam.position; if (hypot(t.x - K.x, t.z - K.z) > 160) return;
    P.lahir(KILAT, t.x, t.y, t.z, 0, 0, 0, .07, .28, .5); if (random() < dt * 60) P.lahir(PERCIK, t.x, t.y, t.z, ac(6), random() * 6, ac(6), .35 + random() * .4, .016, .012); if (random() < dt * 14) P.lahir(ASAP, t.x, t.y, t.z, 0, .8, 0, 2 + random() * 2, .12, .8); this.efek.cahaya(t, 9, sm.sorot, 2.4); this.serang.pantulkan(a, null, t, 0);
    if ((r.tBakar = (r.tBakar ?? 0) - dt) > 0) return; r.tBakar = .07; const d = N.copy(t).sub(A), l = d.length(); if (l < .5) return; d.divideScalar(l); const h = this.serang.kena(A, d, l + .6, true, true); if (h.jenis === 'pohon') R.bakar(h.benda, .05); else if (h.jenis) { R.bekas.cap(1, h.titik.x, h.titik.y, h.titik.z, h.n.x, h.n.y, h.n.z, .28); if (h.jenis === 'tanah' && random() < .2) R.nyala(h.titik.x, h.titik.y + .03, h.titik.z, .22, 2 + random() * 2); }
  }

  // ---------- kendaraan ----------
  /** Semua teman turun: kampus akan dirapikan untuk permainan baru. Kabar kendaraan yang masih di jalan diabaikan sebentar. */
  lepasSemua() { for (const r of this.jauh.values()) { this.lepasKendaraan(r); if (r.a.naik) { const n = r.a.naik; if (n.s.isi[n.i] === r.a) n.s.isi[n.i] = null; r.a.naik = null; r.a.o.akar.rotation.set(0, r.a.hadap, 0); } } this.tahanNaik = performance.now() + 1300; }
  lepasKendaraan(r) { const s = r.s; if (!s) return; r.s = null; const K = this.kemudi; if (K.tp?.s === s) { K.turun(); this.pesan(`${nama(r.id)} turun dari kendaraan.`, 2.2); } for (const q of this.jauh.values()) if (q.a.naik?.s === s && q !== r) { s.isi[q.a.naik.i] = null; q.a.naik = null; q.a.o.akar.rotation.set(0, s.hadap, 0); } s.v = 0; const w = s.u.sewa; K.lepaskan(s, !!w); if (w) { s.u.cat = w.cat; s.u.sewa = null; } }
  /** Atur kendaraan seorang teman. Mengembalikan true bila ia sedang duduk, jadi tidak perlu digambar berdiri. */
  duduki(r, st) {
    const { kemudi: K, kendaraan: U, ruang: R } = this, a = r.a, naik = !!(st.f & B.naik) && performance.now() > (this.tahanNaik ?? 0), u = naik ? U.unit[st.unit] : null;
    if (!naik || !u?.awal || st.kursi >= kursi(u).length) { if (r.s) this.lepasKendaraan(r); else if (a.naik) { const n = a.naik; if (n.s.isi[n.i] === a) n.s.isi[n.i] = null; a.naik = null; a.o.akar.rotation.set(0, st.hadap, 0); } return false; }
    if (!st.kursi) {
      if (r.s && r.s.u !== u) this.lepasKendaraan(r); if (!r.s) {
        if (a.naik) { a.naik.s.isi[a.naik.i] = null; a.naik = null; } if (K.s?.u === u) { if (r.n > R.n) return false; K.turun({ paksa: true }); this.pesan(`${nama(r.id)} lebih dulu naik.`, 2.2); } if ([...this.jauh.values()].some((q) => q.s?.u === u)) return false; if (K.luncur.length) K.luncur = K.luncur.filter((q) => q.u !== u); if (u.st === 'lempar' || u.st === 'rongsok') U.tegakkan(u); if (K.calon === u) K.calon = null;
        Object.assign(u, { x: st.x, y: st.y, z: st.z, hadap: st.hadap }); const s = r.s = K.siapkan(u, true); s.jauh = true; s.r = r; s.kendali = (q, dt) => { const e = r.st; if (!e) return; q.x = e.x; q.y = e.y; q.z = e.z; q.hadap = e.hadap; if (e.unit === undefined || e.kursi) return; q.v = e.vx * sin(e.hadap) + e.vz * cos(e.hadap); if (abs(q.v) < .06) q.v = 0; q.miring = e.miring ?? 0; q.jungkit = e.jungkit ?? 0; q.stir = e.stir ?? 0; q.belok = e.belok ?? 0; q.gas = ((e.pedal ?? 0) & 15) / 15; q.rem = (e.pedal ?? 0) & 16 ? 1 : 0; q.henti += ((abs(q.v) < 1.1 ? 1 : 0) - q.henti) * min(1, dt * 7); }; a.x = st.x; a.y = st.y; a.z = st.z; K.duduki(a, s, 0); this.suara.sepelan(this.redam(st.x, st.z), () => this.suara.starter?.(u.j > 0));
      } return true;
    }
    if (r.s) this.lepasKendaraan(r); const s = K.s?.u === u ? K.s : [...this.jauh.values()].find((q) => q.s?.u === u)?.s; if (a.naik && (a.naik.s !== s || a.naik.i !== st.kursi)) { if (a.naik.s.isi[a.naik.i] === a) a.naik.s.isi[a.naik.i] = null; a.naik = null; } if (!s) { a.o.akar.visible = false; a.x = st.x; a.y = st.y; a.z = st.z; return true; }
    if (!a.naik) { const q = s.isi[st.kursi]; if (q && q !== a) { if (q === this.T.pemain && K.tp) { if (r.n > R.n) return true; const i = K.kursiKosong(s); K.turun(); if (i) K.tumpang(s, i); } else if (q.jauh) return true; } if (!a.o.akar.visible) a.o.akar.position.set(s.x, s.y, s.z); K.duduki(a, s, st.kursi); } return true;
  }
}
