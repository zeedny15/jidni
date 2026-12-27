// Mode foto: semua tombol permainan hilang, dunia berhenti, geng berpose menghadap kamera, lalu fotonya bisa dikirim atau disimpan.
// Tombol fotonya sendiri ikut menghilang setelah beberapa saat; menyentuh layar memunculkannya lagi.
import * as THREE from 'three';
import { gayaUntuk, SUSUNAN, TEMPUR, GAYA, cermin } from '../inti/gaya.js';
import { TOKOH } from '../inti/tokoh.js';
import { pasangSenjata } from '../aksi/senjata.js';
import { kursi } from '../warga/kemudi.js';

const $ = (s) => document.querySelector(s), { sin, cos, tan, atan2, hypot, min, max, abs, exp, PI } = Math, D = PI / 180, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), beda = (a, b) => { const d = b - a; return atan2(sin(d), cos(d)); }, halus = (x) => { x = min(1, max(0, x)); return x * x * (3 - 2 * x); }, jepit = (x, a, b) => min(b, max(a, x));
const ADEGAN = { id: 'adegan', nama: 'Adegan ini' }, SUNYI = 2.6;
const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;

export class Foto {
  constructor({ geng, kam, kanvas, gambar, efek, suara, warga, F, P, serang, kemudi, kendaraan, T, m, k, p, ikon, titikMenara }) {
    Object.assign(this, { geng, kam, kanvas, gambar, efek, suara, warga, F, P, serang, kemudi, kendaraan, T, m, k, p }); this.petir = []; this.aktif = false; this.O = V(); this.kini = { yaw: 0, v: 0, d: 5, fov: 40, T: V() }; this.mau = { yaw: 0, v: 0, d: 5, fov: 40, T: V() }; this.alih = 0; this.dariP = V(); this.dariQ = new THREE.Quaternion(); this.dariF = 62; this.arah = 0; this.no = 0; this.waktu = 0; this.sunyi = 0; this.tamu = new Map(); this.hilang = new Set(); this.sinar = new F.RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 1 }); this.a = V(); this.b = V(); this.url = null; this.terang = .30;
    this.tempat = [{ id: 'sini', nama: 'Di sini' }, { id: 'menara', nama: 'Menara Wimaya', titik: () => titikMenara(14, 38), ke: () => titikMenara(14, 60), v: -.17, d: 1.16 }, { id: 'baleno', nama: 'Baleno', mobil: () => kendaraan.baleno }, { id: 'mercedes', nama: 'Mercedes', mobil: () => kendaraan.mercedes }, { id: 'vespa', nama: 'Vespa biru', mobil: () => kendaraan.vespa }]; this.tp = 0;
    this.el = $('#foto'); this.bidang = $('#foto-bidang'); this.tutupB = $('#foto-tutup'); this.tutupB.insertAdjacentHTML('afterbegin', ikon('tutup')); $('#foto-gaya').onclick = () => { this.gaya(1); this.bangun(); }; $('#foto-tempat').onclick = () => { this.pindah(1); this.bangun(); }; $('#foto-jepret').onclick = () => this.jepret(); this.tutupB.onclick = () => this.tutup();
    // jari: satu untuk memutar, dua untuk mendekat; roda tetikus juga mendekat
    const J = this.jari = new Map(); let awal = null; const e0 = this.bidang; e0.addEventListener('pointerdown', (e) => { if (this.el.classList.contains('sunyi') && this.diTombolTutup(e.clientX, e.clientY)) { this.tutup(); return; } this.bangun(); e0.setPointerCapture(e.pointerId); J.set(e.pointerId, [e.clientX, e.clientY]); awal = null; });
    e0.addEventListener('pointermove', (e) => { const q = J.get(e.pointerId); this.bangun(); if (!q) return; const dx = e.clientX - q[0], dy = e.clientY - q[1]; q[0] = e.clientX; q[1] = e.clientY; if (J.size === 1) { const s = .0052 * (e.pointerType === 'mouse' ? .8 : 1); this.mau.yaw -= dx * s; this.mau.v = jepit(this.mau.v + dy * s * .8, -.62, 1.25); } else if (J.size === 2) { const [a, b] = [...J.values()], l = hypot(a[0] - b[0], a[1] - b[1]); if (awal) this.mau.d = jepit(this.mau.d * awal / max(20, l), ...this.jauh()); awal = l; } });
    for (const v of ['pointerup', 'pointercancel']) e0.addEventListener(v, (e) => { J.delete(e.pointerId); awal = null; }); e0.addEventListener('wheel', (e) => { e.preventDefault(); this.bangun(); this.mau.d = jepit(this.mau.d * Math.pow(1.1, Math.sign(e.deltaY)), ...this.jauh()); }, { passive: false }); addEventListener('resize', () => { this.tutupB.style.cssText = ''; }); this.el.addEventListener('click', (e) => e.target.closest('button')?.blur());
    const d = this.hasil = $('#hasil'); $('#hasil-kirim').onclick = () => { navigator.share({ files: [this.berkas] }).catch(() => {}); }; $('#hasil-simpan').onclick = () => { const a = document.createElement('a'); a.href = this.url; a.download = this.berkas.name; document.body.append(a); a.click(); a.remove(); }; d.addEventListener('close', () => this.bangun());
  }
  get susunan() { return this.adegan ? ADEGAN : SUSUNAN[this.no]; }
  jauh() { return this.susunan.selfie ? [.9, 1.9] : [1.5, 22]; }
  /** Letak tombol keluar sama dengan tombol yang tadi ditekan, jadi menekan tempat yang sama mengembalikan semua tombol. */
  diTombolTutup(x, y) { const r = this.tutupB.getBoundingClientRect(); return x > r.left - 10 && x < r.right + 10 && y > r.top - 10 && y < r.bottom + 10; }
  bangun() { this.sunyi = SUNYI; this.el.classList.remove('sunyi'); }

  buka() {
    if (this.aktif) return; this.petir = []; const asal = [...document.querySelectorAll('#hud [data-aksi=foto]')].map((b) => b.getBoundingClientRect()).find((r) => r.width > 0); this.tutupB.style.cssText = asal ? `left:${asal.left}px;top:${asal.top}px;width:${asal.width}px;height:${asal.height}px;right:auto` : '';
    const { p, k, kam, geng } = this; document.exitPointerLock?.(); this.aktif = true; document.body.classList.add('berfoto'); this.el.hidden = false; this.bangun(); this.alih = 1; this.dariP.copy(kam.position); this.dariQ.copy(kam.quaternion); this.dariF = kam.fov; this.jari.clear(); this.tp = 0; this.tamu.clear();
    const T = geng.anggota[geng.dipakai], ramai = this.T.musuh.some((q) => !q.mati && hypot(q.x - T.x, q.z - T.z) < 32); this.adegan = !!this.kemudi.duduk || p.terbang || !p.tanah || T.pingsan > 0 || ramai; for (const a of geng.daftar) this.tamu.set(a.id, { x: a.x, y: a.y, z: a.z, h: a.hadap, v: 0, w: 0, g: null, no: -1 });
    this.arah = this.mau.yaw = this.kini.yaw = k.yaw; this.mulaiSusun(true); if (this.adegan) { this.alih = 0; }
  }
  tutup() {
    if (!this.aktif) return; this.aktif = false; document.body.classList.remove('berfoto'); this.el.hidden = true; if (this.hasil.open) this.hasil.close(); for (const o of this.hilang) o.sembunyi = false; this.hilang.clear(); for (const a of this.geng.daftar) { pasangSenjata(a, a.id === this.geng.dipakai ? a.pilihan : a.senjata); a.o.akar.scale.setScalar(a.skala); } this.k.mulai = true; if (this.bola) this.bola.visible = false; this.efek.mulai(); this.saatTutup?.();
  }
  gaya(n) {
    const lama = this.adegan; let i = this.adegan ? SUSUNAN.length : this.no; i = (i + n + SUSUNAN.length + 1) % (SUSUNAN.length + 1); if (i === SUSUNAN.length && this.tp) i = n > 0 ? 0 : SUSUNAN.length - 1; this.adegan = i === SUSUNAN.length; if (!this.adegan) this.no = i; this.suara.pilih?.(); this.mulaiSusun(lama || this.adegan);
  }
  pindah(n) { for (let i = 0; i < this.tempat.length; i++) { this.tp = (this.tp + n + this.tempat.length) % this.tempat.length; const q = this.tempat[this.tp]; if (!q.mobil || q.mobil().st === 'parkir') break; } if (this.tp) this.adegan = false; this.suara.pilih?.(); this.mulaiSusun(true); }

  /** Tentukan titik kumpul dan bingkai awal untuk susunan yang dipilih. */
  mulaiSusun(baru) {
    const { p, geng, mau } = this, q = this.tempat[this.tp], s = this.susunan, a = geng.anggota[geng.dipakai]; $('#foto-gaya b').textContent = q.mobil ? 'Bersama ' + q.nama : s.nama; $('#foto-tempat b').textContent = q.nama; this.mobil = q.mobil?.() ?? null; this.slot = null;
    if (this.adegan) { this.O.set(p.tampil.x, p.tampil.y - p.T, p.tampil.z); for (const t of geng.daftar) { const g = this.tamu.get(t.id); Object.assign(g, { x: t.x, y: t.y, z: t.z, h: t.hadap, v: 0, w: 0, g: null, no: -1 }); } if (baru) { const k = this.k; mau.yaw = k.yaw; mau.v = k.pitch; mau.d = max(2.2, k.kini); mau.fov = this.kam.fov; mau.T.copy(this.O).setY(this.O.y + .8 + .72 * p.skala); this.samakan(); } this.beku = true; return; }
    this.beku = false; const as = innerWidth / innerHeight; if (baru) {
      if (this.mobil) { const u = this.mobil; this.O.set(u.x, u.y, u.z); mau.yaw = this.hadapMobil(); mau.v = .03; } else if (q.titik) { const [x, y] = q.titik(), [i, j] = q.ke(); this.taruhDi(x, -y); mau.yaw = atan2(i - x, -(j - y)); mau.v = q.v; } else this.taruhDi(a.x, a.z, mau.yaw); if (!this.mobil) this.O.y = this.lantai(this.O.x, this.O.z); if (!this.mobil && !q.titik) mau.v = -.05; if (this.tp || this.alih < 1) this.arah = mau.yaw;
      for (const t of geng.daftar) { const g = this.tamu.get(t.id), dx = g.x - this.O.x, dz = g.z - this.O.z, d = hypot(dx, dz); if (d > 6.5) { const r = 4.2; g.x = this.O.x + dx / d * r; g.z = this.O.z + dz / d * r; } g.y = this.O.y; }
    }
    const S = this.slot = this.mobil ? this.susunMobil() : s.susun(this.ikut().length, as < 1), lebar = 2 * max(...S.map((t) => abs(t.x))) + 1.0, tinggi = s.id === 'lompat' && !this.mobil ? 2.75 : 2.05; if (s.selfie && !this.mobil) { mau.fov = as < 1 ? 74 : 62; mau.d = 1.22; mau.v = as < 1 ? .34 : .16; mau.T.set(this.O.x, this.O.y + 1.50, this.O.z); } else { mau.fov = 38; const t = tan(19 * D), d = max(tinggi * 1.14 / 2 / t, lebar * 1.08 / 2 / t / as) * (q.d ?? 1) + max(...S.map((r) => r.z)); mau.d = baru || abs(mau.d - d) > d * .45 ? d : mau.d; if (baru || mau.v > .4) mau.v = jepit(mau.v, -.4, .3); mau.T.set(this.O.x, this.O.y + tinggi * .5, this.O.z); }
    if (baru && this.tp) this.samakan();
  }
  /** Pemain di urutan pertama supaya mendapat tempat paling depan. */
  ikut() { const g = this.geng; return [g.anggota[g.dipakai], ...g.daftar.filter((a) => a.id !== g.dipakai && !a.absen)]; }
  samakan() { const { kini, mau } = this; Object.assign(kini, { yaw: mau.yaw, v: mau.v, d: mau.d, fov: mau.fov }); kini.T.copy(mau.T); }
  /** Tempat lapang terdekat yang muat satu geng dan tidak ada orang duduk di tengahnya. */
  taruhDi(x, z, yaw = null) {
    const G = this.warga.G, orang = this.warga.orang, muat = (a, b) => { for (let i = 0; i < 12; i++) for (const r of [1.1, 2.1]) if (!G.bebas(a + cos(i / 6 * PI) * r, b + sin(i / 6 * PI) * r)) return false; return G.bebas(a, b); }; let baik = null; for (let r = 0; r < 15; r += 1.2) { for (let i = 0; i < (r ? 14 : 1); i++) { const a = x + cos(i / 7 * PI) * r, b = z + sin(i / 7 * PI) * r; if (!muat(a, b)) continue; let n = r; for (const o of orang) { const d = hypot(o.x - a, o.z - b); if (d < 2.3) n += (2.3 - d) * 3; } if (yaw !== null) n += max(0, 4.5 - G.lapang(a, b, sin(yaw), cos(yaw), 4.5)) * 2; if (!baik || n < baik[0]) baik = [n, a, b]; } if (baik && baik[0] < r) break; } this.O.set(baik?.[1] ?? x, 0, baik?.[2] ?? z);
  }
  hadapMobil() { const u = this.mobil; return u.hadap + (u.rupa === 3 ? .62 : .52); }
  /** Susunan di sekitar kendaraan yang diparkir, menghadap kamera di depan kirinya. Dua orang pertama naik Vespa. */
  susunMobil() {
    const S = (x, z, g, h = 0, c = false) => ({ x, z, g, h, c }); return this.mobil.rupa === 3 ? [{ ...S(.55, .78, null), kursi: 0 }, { ...S(.95, .45, 'boncengDamai'), kursi: 1 }, S(-1.04, -.12, 'silang', 12), S(1.16, .02, 'jempol', -10, true), S(-1.52, .52, 'jongkok', 14), S(1.62, .46, 'jongkokJempol', -14, true), S(-.52, -1.00, 'kepal', 4), S(.06, -1.16, 'damai', 0)]
      : [S(1.32, .46, 'jempol', -8, true), S(-2.10, .30, 'silang', 14), S(-2.24, 1.72, 'jongkok', 14), S(.62, 1.80, 'jongkokJempol', -6, true), S(1.88, -.06, 'damai', -12, true), S(2.42, -.56, 'metal', -16, true), S(-1.56, -.36, 'duaDamai', 8), S(-2.72, -.40, 'kepal', 16)];
  }

  // ---------- tiap bingkai ----------
  perbarui(dt) {
    const { m, efek } = this; this.waktu += dt; if (!this.hasil.open) { if (m.tekan('KeyP') || m.tekan('Escape')) { this.tutup(); return; } if (m.tekan('ArrowRight')) { this.gaya(1); this.bangun(); } if (m.tekan('ArrowLeft')) { this.gaya(-1); this.bangun(); } if (m.tekan('Enter') || m.tekan('Space')) this.jepret(); if (this.sunyi > 0 && (this.sunyi -= dt) <= 0) this.el.classList.add('sunyi'); }
    if (this.bola) this.bola.visible = false; if (!this.beku) { const asli = efek.petirK; efek.petirK = this.petir; efek.mulai(); for (const q of this.petir) q.t += dt; this.atur(dt); efek.perbarui(0); this.petir = efek.petirK; efek.petirK = asli; } this.kamera(dt); this.bersihkanJalan(); this.kam.updateMatrixWorld(); this.warga.perbarui(0, this.kam, [], []);
  }
  atur(dt) {
    const tetap = !!this.mobil, y0 = this.arah + beda(this.arah, this.mau.yaw) * (tetap ? 0 : min(1, dt * 5)); this.arah = tetap ? this.hadapMobil() : y0; const f = [sin(this.arah), cos(this.arah)], r = [f[1], -f[0]], P = this.kam.position, L = this.ikut(), s = this.susunan;
    L.forEach((a, i) => {
      const t = this.slot[i % this.slot.length], g = this.tamu.get(a.id); if (g.slot !== t) { g.slot = t; g.sampai = false; } const tx = this.O.x + r[0] * t.x + f[0] * t.z, tz = this.O.z + r[1] * t.x + f[1] * t.z, dx = tx - g.x, dz = tz - g.z, d = hypot(dx, dz), mau = d > .02 ? min(4.2, d * 3.4 + .2) : 0; g.v += (mau - g.v) * min(1, dt * 10); if (d > 1e-4) { const l = min(d, g.v * dt); g.x += dx / d * l; g.z += dz / d * l; } if (d < .02) g.v = 0; g.sampai = g.sampai ? d < .5 : d < .16;
      const e = !this.mobil && s.senjata ? TEMPUR[TOKOH[a.id].andalan] : null, h0 = (tetap ? this.mau.yaw : this.arah) + (t.h + (e?.h ?? 0)) * D, h = d > .45 ? atan2(dx, dz) : h0; g.h += beda(g.h, h) * min(1, dt * 9); g.y += (this.lantai(g.x, g.z) - g.y) * min(1, dt * 14);
      // gaya lama dilepas dulu, baru gaya baru dipasang
      const G = this.gayaDi(a, t, e, i), naik = t.kursi !== undefined; if (g.g !== G && g.w <= .02) g.g = G; const ke = g.g === G && g.sampai && G && (!naik || g.dk > .9) ? 1 : 0; g.w += jepit(ke - g.w, -dt * 5, dt * 3.4);
      if (naik) { g.u = this.mobil; g.K = { k: kursi(g.u)[t.kursi], w: 0, henti: 1, stir: 0, belok: 0, laju: 0, rebah: 0, tegak: 0 }; } g.dk = jepit((g.dk ?? 0) + (naik && g.sampai ? dt * 1.7 : -dt * 3.5), 0, 1); const ndk = halus(g.dk);
      const o = a.o; o.akar.visible = true; o.akar.position.set(g.x, g.y, g.z); o.akar.rotation.set(0, g.h, 0); o.akar.scale.setScalar(1); if (ndk > 0) { const u = g.u; o.akar.position.lerp(this.a.set(u.x, u.y, u.z), ndk); o.akar.position.y += sin(g.dk * PI) * .3; o.akar.quaternion.slerp(u.q, ndk); g.K.w = g.dk; } const mx = P.x - g.x, mz = P.z - g.z, my = P.y - g.y - (g.g?.duduk ? 1.0 : 1.58) - (g.g?.naik ?? 0), lh = beda(ndk > .5 ? g.u.hadap : g.h, atan2(mx, mz)), kepala = d < .5 && abs(lh) < 1.45 ? { x: -atan2(my, hypot(mx, mz)), y: lh * .96 } : { x: 0, y: 0 }, senj = e ? TOKOH[a.id].andalan : 'laser'; pasangSenjata(a, senj);
      o.perbarui(dt, { laju: d > .02 ? g.v : 0, kepala, pose: e?.pose ?? null, bidik: !!e?.pose && g.sampai, pitch: .04, duduk: ndk > 0 ? g.K : null, senjata: !!e && ['pedang', 'palu', 'busur', 'blaster'].includes(senj), tarik: e?.pose === 'busur' && g.sampai ? 1 : 0, foto: g.g && g.w > 0 ? { g: g.g, w: g.w, t: t.t ?? 0, W: g.w > .02 ? this.rangkulan(a, g, t, i, L) : null } : null });
      if (e) { this.P.tampil(a, dt, e.pose === 'busur' && g.sampai ? 1 : 0); if (e.mata && g.sampai && o.posisiMata) { o.posisiMata(this.a, this.b); for (const q of [this.a, this.b]) { this.efek.pijar(q, .034, [1, .20, .08], 2.2); this.efek.pijar(q, .10, [1, .10, .04], .5); } } if (e.bom && o.t && g.w > .5) { if (!this.bola) { this.bola = this.serang.buatBom(); this.serang.scene.add(this.bola); } this.bola.visible = true; this.bola.scale.setScalar(.64); this.bola.position.copy(o.telapak.R.n).multiplyScalar(.115).addScaledVector(o.telapak.R.f, .07).applyMatrix4(o.t.handR.matrixWorld); this.bola.rotation.set(.3, this.waktu * .8, .2); } }
    });
    // cahaya lembut di sisi kamera supaya wajah tidak gelap saat membelakangi matahari
    this.efek.cahaya({ x: this.O.x + sin(this.mau.yaw) * 2.6, y: this.O.y + 2.1, z: this.O.z + cos(this.mau.yaw) * 2.6 }, 6.5, [1, .90, .80], this.terang);
  }
  lantai(x, z) { return this.warga.G.tinggi(x, z); }
  gayaDi(a, t, e, i) { if (t.kursi === 0) return null; if (e) return e.pose ? null : GAYA[e.g]; if (t.g === 'selfie') return SELFIE; if (t.rangkul) { if (!t.luar) return t.rangkul[0] || t.rangkul[1] ? GAYA.santai : GAYA.saku; return t.rangkul[1] ? RANGKUL_KIRI : RANGKUL_KANAN; } void i; return gayaUntuk(a.id, t); }
  /** Titik jangkau tangan yang bergantung pada orang lain atau kamera: merangkul bahu teman, memegang HP saat selfie. */
  rangkulan(a, g, t, i, L) {
    const o = a.o; if (!o.t) return null; if (t.g === 'selfie') { const p = this.a.copy(this.kam.position); p.y -= .30; const q = this.b.set(cos(this.kini.yaw), 0, -sin(this.kini.yaw)); p.addScaledVector(q, -.42); p.x -= sin(this.kini.yaw) * .28; p.z -= cos(this.kini.yaw) * .28; o.akar.updateMatrixWorld(true); o.akar.worldToLocal(p); return { R: { p, J: [-.45, -.8, -.1], F: [.25, .75, .5], N: [.35, .1, .92], j: [10, 34, 38, 42, 46] } }; }
    if (!t.rangkul) return null; const W = {}; o.akar.updateMatrixWorld(true); for (const [k, S] of [[0, 'R'], [1, 'L']]) { if (!t.rangkul[k]) continue; const n = L.findIndex((_, j) => this.slot[j]?.u === t.u + (k ? 1 : -1)), b = L[n], q = b && this.tamu.get(b.id); if (!q || !b.o.bahu) continue; const sg = k ? 1 : -1, c = cos(q.h), s = sin(q.h), y = b.o.bahu.L.y, l = V(q.x + c * sg * .085 - s * .050, q.y + y + .080, q.z - s * sg * .085 - c * .050); W[S] = { p: o.akar.worldToLocal(l), J: [sg * .22, -.95, -.55], F: [sg * .40, -.50, .77], N: [-sg * .20, -.80, -.56], j: [6, 22, 26, 28, 30], naik: 3 }; } return W;
  }
  /** Kamera mengelilingi geng. Menggeser ke bawah batas membuat kamera mendongak, supaya gedung tinggi ikut terfoto. */
  kamera(dt) {
    const { kini: q, mau: w, kam } = this, f = 1 - exp(-dt * 11); q.yaw += (w.yaw - q.yaw) * f; q.v += (w.v - q.v) * f; q.d += (w.d - q.d) * f; q.fov += (w.fov - q.fov) * f; q.T.lerp(w.T, f); const p = max(-.02, q.v), dongak = max(0, -q.v - .02), c = cos(p), dx = sin(q.yaw) * c, dy = sin(p), dz = cos(q.yaw) * c, S = this.sinar; Object.assign(S.origin, { x: q.T.x, y: q.T.y, z: q.T.z }); Object.assign(S.dir, { x: dx, y: dy, z: dz });
    const h = this.mobil ? null : this.F.dunia.castRay(S, q.d + .25, true, undefined, undefined, undefined, this.p.badan, (k) => k.handle !== this.F.tanah.handle), d = h ? max(.9, h.timeOfImpact - .25) : q.d, x = q.T.x + dx * d, z = q.T.z + dz * d, y = max(q.T.y + dy * d - dongak * d * .9, this.F.tinggiTanah(x, z) + .32); kam.position.set(x, y, z); const e = atan2(q.T.y - y, d * c) * (1 - min(1, dongak * 1.2) * .35) + dongak, j = cos(e); kam.lookAt(x - sin(q.yaw) * j, y + sin(e), z - cos(q.yaw) * j);
    if (this.alih > 0) { this.alih = max(0, this.alih - dt / .75); const g = halus(this.alih); kam.position.lerp(this.dariP, g); kam.quaternion.slerp(this.dariQ, g); kam.fov = q.fov + (this.dariF - q.fov) * g; } else kam.fov = q.fov; kam.updateProjectionMatrix();
  }
  /** Mahasiswa yang berdiri di antara kamera dan geng, atau di tengah barisan, disembunyikan selama berfoto. */
  bersihkanJalan() {
    if (this.beku) { if (this.hilang.size) { for (const o of this.hilang) o.sembunyi = false; this.hilang.clear(); } return; } const P = this.kam.position, dx = this.O.x - P.x, dz = this.O.z - P.z, L = hypot(dx, dz) || 1, fx = dx / L, fz = dz / L, lb = (this.slot ? max(...this.slot.map((t) => abs(t.x))) : 1.5) + .7;
    for (const o of this.warga.orang) { const ax = o.x - P.x, az = o.z - P.z, j = ax * fx + az * fz, s = abs(ax * fz - az * fx), tutup = j > -.6 && j < L + 1.5 && s < .5 + lb * max(.15, j / L); if (tutup && !o.sembunyi) { o.sembunyi = true; this.hilang.add(o); } else if (!tutup && this.hilang.has(o)) { o.sembunyi = false; this.hilang.delete(o); } }
  }

  // ---------- hasil ----------
  jepret() {
    if (this.sibuk || this.hasil.open) return; this.sibuk = true; const n = this.alih; this.alih = 0; this.kamera(0); this.kam.updateMatrixWorld(); this.gambar(0, this.pusat()); this.alih = n; // digambar dan disalin dalam satu tugas, karena isi kanvas tidak disimpan
    this.kanvas.toBlob((b) => { this.sibuk = false; if (b && this.aktif) this.tampilkan(b); }, 'image/jpeg', .94); this.suara.jepret(); const k = $('#foto-kilat'); k.classList.remove('nyala'); void k.offsetWidth; k.classList.add('nyala');
  }
  pusat() { return this.adegan ? this.p.tampil : this.O; }
  tampilkan(b) {
    if (this.url) URL.revokeObjectURL(this.url); this.url = URL.createObjectURL(b); const t = new Date(), n = (v) => String(v).padStart(2, '0'); this.berkas = new File([b], `geng-wimaya-${t.getFullYear()}${n(t.getMonth() + 1)}${n(t.getDate())}-${n(t.getHours())}${n(t.getMinutes())}${n(t.getSeconds())}.jpg`, { type: 'image/jpeg' }); let bagi = false; try { bagi = !!navigator.canShare?.({ files: [this.berkas] }); } catch { bagi = false; }
    $('#hasil img').src = this.url; $('#hasil-kirim').hidden = !bagi; $('#hasil-kirim').textContent = IOS ? 'Kirim atau simpan' : 'Kirim'; $('#hasil-simpan').hidden = bagi && IOS; $('#hasil p').textContent = bagi && IOS ? 'Pilih WhatsApp untuk mengirim, atau Simpan Gambar supaya masuk ke galeri.' : bagi ? 'Kirim langsung ke WhatsApp, atau simpan dulu.' : this.m.sentuh ? 'Kalau tombolnya tidak bereaksi, tekan lama fotonya lalu pilih simpan.' : 'Kalau tombolnya tidak bereaksi, klik kanan fotonya lalu pilih simpan.'; this.hasil.showModal();
  }
}
const R0 = GAYA.damai, SELFIE = { kaki: GAYA.santai.kaki, pg: [0, .02, 0], badan: { x: [0, 1, 2], y: [6, 2, 6] }, kp: -4, L: GAYA.santai.L }, RANGKUL_KIRI = { ...GAYA.santai, R: R0.R }, RANGKUL_KANAN = { ...GAYA.santai, L: cermin(R0).L };
