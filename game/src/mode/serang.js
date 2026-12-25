// Saling serang (hanya online): semua senjata dan jurus dipakai melawan teman, yang KO bangkit lagi di tempat lain, dan KO terbanyak menang.
// Tiap HP menghitung luka tokohnya sendiri; penembak hanya memberi tahu "kena".
import { WARNA } from '../aksi/efek.js';
import { PERCIK } from '../aksi/partikel.js';
import { nama } from '../inti/tokoh.js';
import { kait } from '../jaring/kait.js';
import { warnaCss } from './balap.js';
import { jam } from './pengatur.js';

const { abs, atan2, ceil, cos, hypot, max, min, PI, random, sin } = Math, FAKTOR = .38, BATAS = 70, JATAH = 65, ISI = 18, BANGKIT = 4, PUSAT = [143, -37], dua = (v) => Math.round(v * 100) / 100;

/** Teman yang boleh dibidik dan dikenai, dibuat serupa musuh supaya semua senjata mengenalinya. */
class Lawan {
  constructor(n, a) { Object.assign(this, { n, a, jenis: 'pemain', nama: nama(a.id), muncul: 1, hpMaks: 1, massa: 1, dx: 0, dz: 0, vy: 0, kena: 0, kejut: 0, beku: 0, bakar: 0, menapak: true, jatah: JATAH, B: Array.from({ length: 4 }, () => ({ x: 0, y: 0, z: 0, r: 0 })) }); this.bersih(); }
  get x() { return this.a.x; } get y() { return this.a.y; } get z() { return this.a.z; } get tinggi() { return 1.75 * (this.a.skala ?? 1); } get r() { return .42 * (this.a.skala ?? 1); } get terbang() { return !!this.a.terbang; }
  set x(v) { void v; } set y(v) { void v; } set z(v) { void v; } set r(v) { void v; } set tinggi(v) { void v; } set terbang(v) { void v; } set mati(v) { void v; }
  get mati() { return this.a.pingsan > 0 || this.a.absen || !this.a.jauh; } get hp() { return this.a.hp / this.a.hpMaks; } set hp(v) { void v; }
  bola() { const { a, B } = this, k = a.skala ?? 1, n = a.naik ? .25 : 0; [[1.62, .21], [1.25, .32], [.80, .34], [.35, .28]].forEach(([y, r], i) => Object.assign(B[i], { x: a.x, y: a.y + (y + n) * k, z: a.z, r: r * k })); return B; }
  bersih() { this.q = { n: 0, ax: 0, az: 0, d: 0, beku: 0, bakar: 0, t: 0 }; }
  langkah() {} kalah() {} hilang() {} dibekukan() {}
}

export class Duel {
  constructor(alat) { Object.assign(this, alat); Object.assign(this, { nama: 'serang', kunciTokoh: true }); this.L = []; this.nilai = new Map(); }

  larangKuasa(id) { return this.fase !== 'jalan' ? 'Tunggu aba-aba.' : this.kemudi.duduk && id !== 'perisai' ? 'Turun dulu dari kendaraan.' : null; }

  // ---------- mulai dan selesai ----------
  /** opsi: { lama: 3 | 5 (menit), daring } */
  mulai(opsi) {
    this.opsi = opsi; const { T, geng, p, k } = this, D = this.daring = opsi.daring; this.lama = opsi.lama * 60; this.fase = 'aba'; this.abaLalu = 9; this.waktu = 0; this.tampil = false; this.penyerang = null; this.api = 0; this.tDorong = 0; this.sisaLalu = 99; this.nilai = new Map(D.nomor.map((n, i) => [n, { n, id: D.ikut[i], ko: 0, mati: 0, keluar: false }])); this.saya = this.nilai.get(D.saya);
    this.L = D.nomor.filter((n) => n !== D.saya).map((n) => new Lawan(n, geng.anggota[this.nilai.get(n).id])); T.musuh.push(...this.L); T.duel = true; kait.kena = (m, n, o) => this.kenai(m, n, o); this.m.tenang = true;
    const i = D.nomor.indexOf(D.saya), s = i / D.nomor.length * 2 * PI, [x, y] = this.dekat(PUSAT[0] + sin(s) * 26, PUSAT[1] + cos(s) * 26), h = atan2(PUSAT[0] - x, -(PUSAT[1] - y)); p.pindah(x, y, .2, h); k.yaw = h + PI; k.pitch = -.05; k.mulai = true; const a = T.pemain; a.kebal = 5; this.perbarui(0);
  }
  selesai() { const { T } = this; kait.kena = null; T.duel = false; T.musuh = T.musuh.filter((m) => m.jenis !== 'pemain'); T.sasaran = null; this.L = []; this.hud.tunjuk('#tuju-lawan', null, 1, 1); for (const a of this.geng.daftar) if (a.pingsan && !a.jauh) { a.pingsan = 0; a.hp = a.hpMaks; } }

  // ---------- menyerang ----------
  /** Dipanggil saat serangan di HP ini mengenai seorang teman. Jatah luka per lawan membatasi jurus beruntun, supaya tidak ada yang KO seketika. */
  kenai(m, n, { arah, dorong = 0, beku = 0, bakar = 0 }) { if (this.fase !== 'jalan' || m.a.kebal > 0) return; const q = m.q, l = min(n * FAKTOR, m.jatah); m.jatah -= l; q.n += l; if (l <= 0 && !dorong) return; if (arah) { q.ax = arah.x; q.az = arah.z; } q.d = max(q.d, dorong); q.beku ||= +(beku > 0); q.bakar ||= +(bakar > 0); if (q.n > 8) this.kirimKena(m); }
  kirimKena(m) { const q = m.q; if (q.n > .2) this.daring.kirimKe(m.n, 'kena', dua(min(BATAS, q.n)), dua(q.ax), dua(q.az), dua(q.d), q.beku, q.bakar); m.bersih(); }

  // ---------- kabar dari teman ----------
  terima(n, k, ...e) {
    if (k === 'kena') this.terkena(n, ...e); else if (k === 'dorong') { const a = this.T.pemain; if (this.fase === 'jalan' && !a.pingsan && !this.p.naik && !(a.perisai > 0) && e.every(Number.isFinite)) { const J = (v, b) => max(-b, min(b, v)); this.p.v.x += J(e[0], 14); this.p.v.z += J(e[1], 14); if (e[2] > .3) { this.p.v.y = max(this.p.v.y, J(e[2], 7)); this.p.tanah = false; this.p.sejakTanah = 1; } } } else if (k === 'ko') this.catat(n, e[0]); else if (k === 'nilai') { const q = this.nilai.get(n); if (q && e.every(Number.isFinite) && (q.ko !== e[0] || q.mati !== e[1])) { q.ko = e[0]; q.mati = e[1]; if (this.tampil && this.atur.el.skor.open) this.hasil(); } }
  }
  terkena(n, d, ax, az, dorong, beku, bakar) {
    const { T, p } = this, a = T.pemain; if (this.fase !== 'jalan' || a.pingsan || a.kebal > 0 || !(d > 0)) return; this.penyerang = { n, t: this.waktu }; const q = this.daring.jauh(n)?.a, tameng = a.perisai > 0; T.lukaiGeng(a, min(BATAS, d), q ?? null); if (tameng || a.pingsan) return;
    if (dorong > 1 && !p.naik && !(a.raksasa > 0)) { const v = min(7, dorong * .5); a.dorong?.(ax * v, az * v, dorong > 5 ? 3 : 0); } if (beku) a.lambat = max(a.lambat ?? 0, 1.5); if (bakar) this.api = 1.3;
  }
  /** Tokoh sendiri KO. */
  saatPingsan(a) { const s = this.penyerang, n = s && this.waktu - s.t < 8 ? s.n : -1; a.pingsan = BANGKIT; this.api = 0; if (this.fase !== 'jalan') return; this.daring.kirim('ko', n); this.catat(this.daring.saya, n); this.atur.aba('Kamu KO', 2.6, n >= 0 ? `oleh ${nama(this.nilai.get(n)?.id ?? a.id)}` : ''); this.penyerang = null; }
  catat(korban, n) { const K = this.nilai.get(korban), P = n !== korban ? this.nilai.get(n) : null; if (!K) return; K.mati++; if (P) P.ko++; if (P === this.saya) { this.suara.capaian(); this.atur.aba(`${nama(K.id)} KO`, 1.6, `KO ke-${P.ko}`); } else if (K !== this.saya) this.pesan(P ? `${nama(P.id)} meng-KO ${nama(K.id)}` : `${nama(K.id)} KO`, 1.8); }
  /** Bangkit di tempat lapang yang paling jauh dari lawan. */
  bangkit() {
    const { T, p, k, efek } = this, a = T.pemain; if (this.kemudi.duduk) this.kemudi.turun({ paksa: true }); let b = null, j = -1; for (let i = 0; i < 10; i++) { const s = random() * 2 * PI, r = 20 + random() * 42, x = PUSAT[0] + sin(s) * r, y = PUSAT[1] + cos(s) * r, d = min(70, ...this.L.filter((m) => !m.mati).map((m) => hypot(m.x - x, m.z + y))); if (d > j) { j = d; b = [x, y]; } }
    const [x, y] = this.dekat(...b), h = atan2(PUSAT[0] - x, -(PUSAT[1] - y)); Object.assign(a, { pingsan: 0, hp: a.hpMaks, energi: 1, kebal: 3, raksasa: 0, armor: 0, perisai: 0, cepat: false, lambat: 0, tenang: 9 }); p.pingsan = false; p.terbang = false; p.pindah(x, y, .3, h); k.yaw = h + PI; k.pitch = -.05; k.mulai = true; efek.cincin(p.pos.x, p.pos.y - p.T, p.pos.z, 2.4, .6, WARNA[a.id], 1); this.suara.bangkit(); this.pesan('Kebal 3 detik.', 1.6);
  }
  saatAnggota() { for (const q of this.nilai.values()) if (!this.daring.ada(q.n)) q.keluar = true; this.L = this.L.filter((m) => { if (this.daring.ada(m.n)) return true; m.buang = true; return false; }); this.T.musuh = this.T.musuh.filter((m) => m.jenis !== 'pemain' || !m.buang); if (!this.L.length && this.fase === 'jalan') { this.pesan('Semua lawan sudah keluar.', 2.6); this.usai(); } }

  // ---------- tiap bingkai ----------
  perbarui(dt) {
    const { T, atur, suara, L } = this, a = T.pemain, t = this.t = this.daring.jam(); this.waktu += dt;
    if (this.fase === 'aba') { const n = ceil(-t); if (n !== this.abaLalu && n >= 0 && n <= 3) { this.abaLalu = n; suara.aba(n === 0); if (n) atur.aba(String(n)); } if (t >= 0) { this.fase = 'jalan'; this.m.tenang = false; a.kebal = 0; atur.aba('Serang!', 1.1, 'KO terbanyak menang'); } }
    if (this.fase === 'jalan') {
      if (a.pingsan > 0 && a.pingsan < .15) this.bangkit(); if (this.api > 0 && !a.pingsan) { this.api -= dt; if ((this.tApi = (this.tApi ?? 0) - dt) <= 0) { this.tApi = .45; T.lukaiGeng(a, 2.4, null); } if (random() < dt * 14) this.rusak.P.lahir(PERCIK, a.x, a.y + 1, a.z, random() - .5, 1.5, random() - .5, .5, .02, .01); }
      const kirim = (this.tDorong -= dt) <= 0; if (kirim) this.tDorong = .1; for (const m of L) { m.jatah = m.mati ? JATAH : min(JATAH, m.jatah + ISI * dt); m.q.t += dt; if (m.q.n > 0 && m.q.t > .12) this.kirimKena(m); else if (!m.q.n) m.q.t = 0; if (kirim) { if (abs(m.dx) + abs(m.dz) + max(0, m.vy) > .25 && !m.mati && !(m.a.perisai > 0)) this.daring.kirimKe(m.n, 'dorong', dua(m.dx * 1.6), dua(m.dz * 1.6), dua(max(0, m.vy))); m.dx = m.dz = m.vy = 0; } }
      const s = ceil(this.lama - t); if (s !== this.sisaLalu) { this.sisaLalu = s; if (s <= 5 && s > 0) { suara.aba(false); atur.aba(String(s), .9); } } if (t >= this.lama) this.usai();
      // panah ke lawan terdekat bila semuanya jauh
      let b = null, j = 1e9; for (const m of L) { if (m.mati) continue; const d = hypot(m.x - a.x, m.y - a.y, m.z - a.z); if (d < j) { j = d; b = m; } } this.hud.tunjuk('#tuju-lawan', b && j > 40 ? { x: b.x, y: b.y + 1.4, z: b.z } : null, innerWidth, innerHeight, true);
    }
    if (this.fase !== 'aba' && (this.tSiar = (this.tSiar ?? 3) - dt) <= 0) { this.tSiar = 3; this.daring.kirim('nilai', this.saya.ko, this.saya.mati); }
    if (this.fase === 'usai' && (this.tHasil -= dt) <= 0 && !this.tampil) { this.tampil = true; this.hasil(); }
    const U = this.urut(), i = U.indexOf(this.saya); atur.papan(jam(max(0, this.fase === 'aba' ? this.lama : ceil(this.lama - t)), 0), `Posisi ${i + 1} dari ${U.length}`, U.map((q) => [nama(q.id), `${q.ko}`, q === this.saya ? 'saya' : q.keluar ? 'mati' : '']));
  }
  urut() { return [...this.nilai.values()].sort((a, b) => b.ko - a.ko || a.mati - b.mati || a.n - b.n); }
  usai() { if (this.fase === 'usai') return; this.fase = 'usai'; this.tHasil = 2.4; this.m.tenang = true; const a = this.T.pemain; if (a.pingsan) this.bangkit(); a.kebal = 9; this.hud.tunjuk('#tuju-lawan', null, 1, 1); this.menang = this.urut()[0] === this.saya && this.saya.ko > 0; this.atur.aba('Selesai', 2.2); this.menang ? this.suara.menang() : this.suara.capaian(); this.daring.beres(); }
  hasil() { const U = this.urut(), J = U[0]; this.menang = J === this.saya && J.ko > 0; this.atur.skor(this.menang ? 'Kamu menang!' : J.ko ? `${nama(J.id)} menang` : 'Seri', `Kamu meng-KO ${this.saya.ko} kali dan KO ${this.saya.mati} kali.`, U.map((q) => [nama(q.id), `${q.ko} KO`, q.keluar ? 'keluar' : `jatuh ${q.mati} kali`, warnaCss(WARNA[q.id]), q === this.saya]), this.daring.tombol); }
  aturanNama(a) { const m = this.L.find((q) => q.a === a); return !m ? 'tampak' : this.T.waktu - (m.terakhir ?? -9) < 3 ? 'tampak' : 'lihat'; }
  tanda() { return this.L.filter((m) => !m.mati).map((m) => [m.x, -m.z, warnaCss(WARNA[m.a.id]), 12]); }
}
