// Musik latar dan suara suasana. Musiknya digubah khusus untuk gim ini (lihat README), diputar sebagai putaran mulus:
// tiap berkas punya 0,15 detik tambahan di kedua ujung, dan yang diulang hanya bagian tengahnya, jadi sambungannya tidak terdengar.
const LAMA = { lobi: 60, jelajah: 91.428571, tempur: 58.181818, bos: 58.181818, suasana: 40, gumam: 24 }, AWAL = .15;
// volume tiap suasana permainan
const CAMPUR = { lobi: { lobi: .62, suasana: .5 }, jelajah: { jelajah: .46, suasana: 1 }, tempur: { tempur: .56, suasana: .35 }, bos: { tempur: .52, bos: .60, suasana: .2 } };

// lagu yang harus siap pada tiap keadaan; yang lain dilepas begitu tidak terdengar lagi
const PERLU = { lobi: ['lobi', 'suasana', 'gumam'], jelajah: ['jelajah', 'suasana', 'gumam', 'tempur'], tempur: ['tempur', 'jelajah', 'suasana', 'gumam'], bos: ['bos', 'tempur', 'jelajah', 'suasana', 'gumam'] };

export class Musik {
  constructor(suara, dasar = './musik/') {
    this.S = suara; this.dasar = dasar; this.t = {}; this.sedang = new Set(); this.keadaan = 'lobi'; this.sepi = 0; this.menunduk = 0; suara.saatSiap = () => { this.siapkan(); };
  }
  siapkan() {
    const c = this.c = this.S.c; this.induk = c.createGain(); this.induk.gain.value = 1; this.induk.connect(this.S.gain); this.saring = c.createBiquadFilter(); this.saring.type = 'lowpass'; this.saring.frequency.value = 18000; this.saring.connect(this.induk);
    this.muat(PERLU[this.keadaan]); this.siapTerbang(); this.siapMesin();
  }
  /** Berkas dimuat satu per satu, yang paling dibutuhkan lebih dulu, dan hanya yang dipakai keadaan sekarang: satu lagu yang sudah dibuka memakan belasan MB. Laju cuplik 32 kHz menghemat memori tanpa terasa bedanya. */
  async muat(urut) {
    for (const n of urut) { if (this.t[n] || this.sedang.has(n)) continue; this.sedang.add(n); try { const r = await fetch(this.dasar + n + '.mp3'); if (!r.ok) continue; const d = await r.arrayBuffer(); let b; try { b = await new OfflineAudioContext(2, 1, 32000).decodeAudioData(d.slice(0)); } catch { b = await this.c.decodeAudioData(d); } this.t[n] = { b, g: null, s: null }; if (n === 'bos') { this.t.tempur?.s?.stop(); this.t.tempur?.g?.disconnect(); this.mainkan(this.t.tempur ? ['tempur', 'bos'] : ['bos']); } else this.mainkan([n]); } catch (e) { console.warn('musik', n, e.message); } this.sedang.delete(n); }
  }
  mainkan(daftar) { // tempur dan lapisan bos dimulai bersamaan supaya selalu serempak
    const c = this.c, t0 = c.currentTime + .06; for (const n of daftar) { const q = this.t[n], s = q.s = c.createBufferSource(); q.g = c.createGain(); q.g.gain.value = 0; s.buffer = q.b; s.loop = true; const lebih = Math.max(0, (q.b.duration - LAMA[n]) / 2); s.loopStart = Math.min(AWAL, lebih); s.loopEnd = s.loopStart + LAMA[n]; s.connect(q.g).connect(n === 'suasana' || n === 'gumam' ? this.induk : this.saring); s.start(t0, s.loopStart); q.v = 0; }
  }
  /** Putar dari awal saat suasananya berganti, kalau sebelumnya memang belum terdengar. */
  ulang(n) { const q = this.t[n]; if (!q?.s || q.v > .02) return; const lama = n === 'tempur' && this.t.bos ? ['tempur', 'bos'] : [n]; for (const k of lama) { this.t[k].s.stop(); this.t[k].g.disconnect(); } this.mainkan(lama); }
  ganti(k) { if (k === this.keadaan) return; const dulu = this.keadaan; this.keadaan = k; if (!this.c) return; this.muat(PERLU[k]); if (k === 'tempur' && dulu !== 'bos') this.ulang('tempur'); if (k === 'bos' && dulu !== 'tempur') this.ulang('tempur'); if (k === 'lobi') this.ulang('lobi'); }
  /** Dipanggil tiap bingkai. ramai 0..1 = banyaknya orang yang mengobrol di sekitar pemain. */
  perbarui(dt, { ramai = 0, terbang = false, laju = 0, tinggi = 0, jeda = false, panik = 0, mesin = null } = {}) {
    if (!this.c || this.c.state !== 'running') return; const C = CAMPUR[this.keadaan]; this.menunduk = Math.max(0, this.menunduk - dt * .55); const tunduk = 1 - .55 * Math.min(1, this.menunduk);
    for (const n in this.t) { const q = this.t[n]; if (!q.g) continue; let v = C[n] ?? 0; if (n === 'gumam') v = this.keadaan === 'lobi' ? .10 : Math.min(1, ramai * .85 + panik * .3); else if (n === 'suasana') v *= 1 + Math.min(.6, tinggi * .01); else v *= tunduk * (jeda ? .5 : 1); const laj = v > q.v ? (this.keadaan === 'tempur' || this.keadaan === 'bos' ? 1.4 : .5) : (n === 'lobi' || n === 'tempur' || n === 'bos' ? .55 : .9); q.v += (v - q.v) * Math.min(1, dt * laj * 2); if (Math.abs(v - q.v) < .002) q.v = v; if (q.v === 0 && !PERLU[this.keadaan].includes(n)) { q.s.stop(); q.g.disconnect(); delete this.t[n]; continue; } if (q.v !== q.w) { q.g.gain.setTargetAtTime(q.v, this.c.currentTime, .03); q.w = q.v; } }
    this.saring.frequency.setTargetAtTime(jeda ? 900 : 18000, this.c.currentTime, .12); this.terbang(dt, terbang, laju); this.mesin(jeda ? null : mesin);
  }
  /** Ledakan besar menekan musik sebentar supaya dentumannya terasa. */
  tunduk(k) { this.menunduk = Math.min(1.3, Math.max(this.menunduk, k)); }
  // ---------- kendaraan ----------
  siapMesin() { // satu mesin untuk kendaraan terdekat: letupan silinder yang disaring, ditambah desis ban
    const c = this.c, S = this.S, o = c.createOscillator(), o2 = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain(), n = c.createBufferSource(), nf = c.createBiquadFilter(), ng = c.createGain(), p = c.createStereoPanner?.(); o.type = 'sawtooth'; o2.type = 'square'; f.type = 'lowpass'; f.Q.value = 1.1; g.gain.value = 0; ng.gain.value = 0; n.buffer = S.derau; n.loop = true; nf.type = 'bandpass'; nf.Q.value = .6; nf.frequency.value = 900; o.connect(f); o2.connect(f); f.connect(g); n.connect(nf).connect(ng); const k = p ?? S.keluar; g.connect(k); ng.connect(k); p?.connect(S.keluar); o.start(); o2.start(); n.start(); this.nm = { o, o2, f, g, ng, p };
  }
  /** m: { d jarak, laju, mobil, gas, pan } atau null */
  mesin(m) { const n = this.nm; if (!n) return; const t = this.c.currentTime, set = (a, v, h = .09) => a.setTargetAtTime(v, t, h), k = m && m.d < 60 ? 1 / (1 + m.d * .16) * (1 - m.d / 60) : 0; if (!k && !this.kM) return; this.kM = k; set(n.g.gain, k * (m?.mobil ? .16 : .21)); if (!m) { set(n.ng.gain, 0); return; } const v = m.laju, f = m.mobil ? 34 + v * 4.6 : 46 + v * 7.5; set(n.o.frequency, f); set(n.o2.frequency, f * .5); set(n.f.frequency, (m.mobil ? 190 : 420) + v * (m.mobil ? 26 : 62)); set(n.ng.gain, k * Math.min(1, v / 9) * (m.mobil ? .16 : .07)); if (n.p) set(n.p.pan, m.pan * .8, .05); }
  // ---------- terbang ----------
  siapTerbang() { // angin menderu (rendah), desir di telinga (tinggi), dan dengung tenaga; semuanya mengikuti laju
    const c = this.c, S = this.S, buat = (tipe, f, q, laju) => { const s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner?.(); s.buffer = S.derau; s.loop = true; s.playbackRate.value = laju; s.loopStart = Math.random(); s.loopEnd = 2; b.type = tipe; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; s.connect(b).connect(g); if (p) { g.connect(p); p.connect(S.keluar); } else g.connect(S.keluar); s.start(); return { b, g, p }; };
    const n = this.n = { deru: buat('bandpass', 260, .6, .55), desirA: buat('bandpass', 1500, .8, 1), desirB: buat('bandpass', 1700, .8, .83) }; if (n.desirA.p) { n.desirA.p.pan.value = -.7; n.desirB.p.pan.value = .7; }
    const o = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter(); o.type = 'triangle'; o2.type = 'sine'; o.frequency.value = 74; o2.frequency.value = 111.4; f.type = 'lowpass'; f.frequency.value = 420; g.gain.value = 0; o.connect(f); o2.connect(f); f.connect(g).connect(S.keluar); o.start(); o2.start(); n.dengung = { o, o2, g, f }; this.vT = 0; this.kT = 0; this.wT = 0;
  }
  terbang(dt, ada, laju) {
    const n = this.n; if (!n) return; const t = this.c.currentTime, set = (p, v) => p.setTargetAtTime(v, t, .07); this.wT += dt; this.kT += ((ada ? 1 : 0) - this.kT) * Math.min(1, dt * (ada ? 5 : 3.5)); this.vT += (laju - this.vT) * Math.min(1, dt * 4); const k = this.kT, v = Math.min(1, this.vT / 42), w = this.wT, hembus = .78 + .22 * Math.sin(w * 1.7) * Math.sin(w * .63 + 1);
    if (k < .004 && this.kT0) { return; } this.kT0 = k < .004; set(n.deru.g.gain, k * (.10 + v * .62) * hembus); set(n.deru.b.frequency, 190 + v * 520 + Math.sin(w * .9) * 40); set(n.desirA.g.gain, k * (.015 + v * v * .34) * (.8 + .2 * Math.sin(w * 2.3))); set(n.desirB.g.gain, k * (.015 + v * v * .34) * (.8 + .2 * Math.sin(w * 2.9 + 2))); set(n.desirA.b.frequency, 900 + v * 2600); set(n.desirB.b.frequency, 1050 + v * 2900); set(n.dengung.g.gain, k * (.055 + v * .05)); set(n.dengung.o.frequency, 68 + v * 58); set(n.dengung.o2.frequency, 102.4 + v * 88); set(n.dengung.f.frequency, 300 + v * 700);
  }
}
