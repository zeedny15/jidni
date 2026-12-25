// Suara buatan sendiri lewat Web Audio: ledakan, laser, runtuh, api. Baru aktif setelah pemain mengeklik atau menekan tombol.
export class Suara {
  constructor() {
    this.siap = false; let bisu = false; try { bisu = localStorage.getItem('geng-bisu') === '1'; } catch { /* penyimpanan bisa dimatikan peramban */ } this.bisu = bisu;
    const mulai = () => { if (this.siap) { if (this.c.state !== 'running' && !document.hidden) this.c.resume?.(); return; } const A = window.AudioContext ?? window.webkitAudioContext; if (!A) return; try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* hanya ada di Safari */ } try { this.c = new A({ latencyHint: 'interactive' }); } catch { return; }
      const c = this.c; this.keluar = c.createDynamicsCompressor(); this.gain = c.createGain(); this.gain.gain.value = this.bisu ? 0 : .7; this.keluar.connect(this.gain).connect(c.destination); const n = c.sampleRate * 2, b = this.derau = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < n; i++) { l = l * .6 + (Math.random() * 2 - 1) * .4; d[i] = l * 1.6; } this.siap = true; c.resume?.(); this.saatSiap?.(); };
    for (const e of ['pointerdown', 'pointerup', 'keydown', 'touchend', 'click']) addEventListener(e, mulai, true); document.addEventListener('visibilitychange', () => { if (this.siap) document.hidden ? this.c.suspend?.() : this.c.resume?.(); });
  }
  /** Menyalakan atau mematikan semua suara; pilihannya diingat peramban. */
  alih(bisu = !this.bisu) { this.bisu = bisu; try { localStorage.setItem('geng-bisu', bisu ? '1' : '0'); } catch { /* tidak apa-apa */ } if (this.siap) this.gain.gain.setTargetAtTime(bisu ? 0 : .7, this.c.currentTime, .04); return bisu; }
  /** Jalankan f dengan suara sepelan k: untuk memutar ulang kejadian yang jauh. */
  sepelan(k, f) { const lama = this.redam; this.redam = k; try { return f(); } finally { this.redam = lama; } }
  bising(dur, f0, f1, kuat, tunda = 0, tipe = 'lowpass') { kuat *= this.redam ?? 1; if (kuat < .002) return; const c = this.c, t = c.currentTime + tunda, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.derau; s.loop = true; s.playbackRate.value = .7 + Math.random() * .5; f.type = tipe; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(kuat, t + .012); g.gain.exponentialRampToValueAtTime(.0008, t + dur); s.connect(f).connect(g).connect(this.keluar); s.start(t); s.stop(t + dur + .05); }
  nada(f0, f1, dur, kuat, tipe = 'sine', tunda = 0) { kuat *= this.redam ?? 1; if (kuat < .002) return; const c = this.c, t = c.currentTime + tunda, o = c.createOscillator(), g = c.createGain(); o.type = tipe; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(kuat, t); g.gain.exponentialRampToValueAtTime(.0008, t + dur); o.connect(g).connect(this.keluar); o.start(t); o.stop(t + dur + .05); }
  ledakan(R, jarak) { if (!this.siap) return; const k = Math.min(1.2, R / 7) / (1 + jarak * .018), t = jarak / 340; this.musik?.tunduk(k * 1.1); this.nada(110, 26, .9 + R * .05, .95 * k, 'sine', t); this.bising(.16, 7000, 900, .8 * k, t); this.bising(1.4 + R * .12, 1400 / (1 + jarak * .01), 60, 1.1 * k, t); for (let i = 0; i < 5; i++) this.bising(.12, 2600, 500, .16 * k, t + .35 + Math.random() * 1.1); }
  runtuh(besar, jarak) { if (!this.siap) return; const k = Math.min(1.3, .4 + besar) / (1 + jarak * .01); this.musik?.tunduk(k * 1.4); this.bising(4.5, 260, 45, 1.2 * k); this.nada(48, 24, 4, .5 * k); for (let i = 0; i < 16; i++) this.bising(.18, 1800, 220, .28 * k, .3 + Math.random() * 3); }
  lempar() { if (this.siap) this.bising(.28, 500, 2200, .22, .12, 'bandpass'); }
  laser(nyala) { if (!this.siap) return; const c = this.c; if (nyala && !this.l) { const g = c.createGain(), a = c.createOscillator(), b = c.createOscillator(), n = c.createBufferSource(), f = c.createBiquadFilter(); a.type = 'sawtooth'; a.frequency.value = 92; b.type = 'square'; b.frequency.value = 187; n.buffer = this.derau; n.loop = true; f.type = 'bandpass'; f.frequency.value = 1500; f.Q.value = .8; g.gain.setValueAtTime(0, c.currentTime); g.gain.linearRampToValueAtTime(.12, c.currentTime + .05); a.connect(f); b.connect(f); n.connect(f); f.connect(g).connect(this.keluar); a.start(); b.start(); n.start(); this.nada(900, 240, .18, .12, 'sawtooth'); this.l = { g, s: [a, b, n] }; } else if (!nyala && this.l) { const l = this.l; this.l = null; l.g.gain.linearRampToValueAtTime(0, c.currentTime + .09); l.s.forEach((x) => x.stop(c.currentTime + .12)); } }
  // ---------- terbang ----------
  /** Hembusan angin: membesar pelan lalu menghilang, tanpa nada. f: warna di awal, puncak, dan akhir. */
  hembus(dur, f, kuat, tunda = 0) { kuat *= this.redam ?? 1; if (kuat < .002) return; const c = this.c, t = c.currentTime + tunda, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(), n = 24, A = new Float32Array(n + 1), B = new Float32Array(n + 1); for (let i = 0; i <= n; i++) { const u = i / n, m = Math.sin(Math.PI * u ** .62); A[i] = kuat * m * m; B[i] = u < .38 ? f[0] + (f[1] - f[0]) * Math.sin(u / .38 * Math.PI / 2) : f[2] + (f[1] - f[2]) * (1 - (u - .38) / .62) ** 1.6; } s.buffer = this.derau; s.loop = true; b.type = 'bandpass'; b.Q.value = .45; g.gain.value = 0; b.frequency.setValueCurveAtTime(B, t, dur); g.gain.setValueCurveAtTime(A, t, dur); s.connect(b).connect(g).connect(this.keluar); s.start(t, Math.random()); s.stop(t + dur + .02); }
  lepasLandas() { if (!this.siap) return; this.bising(.24, 420, 90, .42); this.hembus(1.0, [220, 980, 340], .62); }
  mendarat(k = 1) { if (!this.siap) return; this.nada(92, 34, .26, .6 * k); this.bising(.26, 700, 110, .45 * k); }
  turunTerbang() { if (!this.siap) return; this.hembus(.75, [520, 620, 170], .30); }
  melesat() { if (!this.siap) return; this.hembus(1.15, [320, 1750, 460], .60); this.hembus(.8, [130, 260, 90], .5, .08); }
  // ---------- kampus ----------
  starter(mobil = false) { if (!this.siap) return; for (let i = 0; i < (mobil ? 5 : 3); i++) { this.nada(mobil ? 92 : 150, mobil ? 74 : 118, .075, .16, 'sawtooth', i * .085); this.bising(.06, 900, 400, .14, i * .085, 'bandpass'); } const t = mobil ? .42 : .26; this.nada(mobil ? 38 : 62, mobil ? 78 : 170, .32, .34, 'sawtooth', t); this.bising(.30, 420, 1100, .22, t, 'bandpass'); }
  /** Ban berdecit saat mengerem keras atau menikung kencang. */
  decit(k = 1) { if (!this.siap) return; const f = 1250 + Math.random() * 260; this.bising(.20, f, f * .9, .20 * k, 0, 'bandpass'); this.nada(f * .8, f * .74, .17, .018 * k, 'triangle'); }
  /** Rana kamera. */
  jepret() { if (!this.siap) return; this.bising(.028, 6800, 2600, .55, 0, 'bandpass'); this.nada(1900, 900, .02, .10, 'square'); this.bising(.045, 4200, 1500, .50, .085, 'bandpass'); this.nada(1200, 500, .03, .08, 'square', .085); }
  /** Hitung mundur: t true untuk nada mulai. */
  /** Siulan jauh dari orang yang sembunyi. */
  siul(d = 20, pan = 0) { if (!this.siap) return; const c = this.c, t = c.currentTime, g = c.createGain(), s = c.createStereoPanner?.(); g.gain.value = .5 / (1 + d * .03); if (s) { s.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(s).connect(this.keluar); } else g.connect(this.keluar); [[1150, 1900, 0, .34], [1700, 1250, .42, .42]].forEach(([a, b, n, l]) => { const o = c.createOscillator(), e = c.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(a, t + n); o.frequency.exponentialRampToValueAtTime(b, t + n + l * .7); e.gain.setValueAtTime(0, t + n); e.gain.linearRampToValueAtTime(.30, t + n + .05); e.gain.setValueAtTime(.30, t + n + l * .7); e.gain.linearRampToValueAtTime(0, t + n + l); o.connect(e).connect(g); o.start(t + n); o.stop(t + n + l + .05); }); }
  /** Detak jantung; k 0 sampai 1. */
  detak(k = .5) { if (!this.siap) return; this.nada(58, 40, .13, .55 * k, 'sine'); this.nada(50, 36, .16, .42 * k, 'sine', .17); }
  aba(t = false) { if (!this.siap) return; const f = t ? 1047 : 523; this.nada(f, f, t ? .55 : .16, .17, 'triangle'); this.nada(f * 2, f * 2, t ? .42 : .10, .05, 'sine'); }
  klakson(d = 0, mobil = false) { if (!this.siap) return; const k = this.jauh(d, .07) * .11, L = mobil ? [392, 494] : [612, 640], n = Math.random() < .5 ? 2 : 1; for (let i = 0; i < n; i++) for (const f of L) { this.nada(f, f * .995, .17, k, 'square', i * .24); this.nada(f * 2, f * 1.99, .15, k * .35, 'sawtooth', i * .24); } }
  brak(d = 0, k = 1) { if (!this.siap) return; const v = this.jauh(d) * Math.min(1.2, k); this.nada(96, 38, .30, .55 * v); this.bising(.34, 3400, 260, .6 * v); for (let i = 0; i < 5; i++) { const f = 700 + Math.random() * 1900; this.nada(f, f * .82, .10 + Math.random() * .22, .07 * v, 'square', Math.random() * .16); } this.bising(.5, 7500, 3200, .22 * v, .04, 'highpass'); }
  /** Orang menjerit kaget: sumber suara serak lewat dua ruang gema mulut "aa", nadanya naik lalu turun. */
  jerit(d = 0, pan = 0) {
    if (!this.siap) return; const c = this.c, t = c.currentTime + Math.random() * .25, L = Math.random() < .62, f = L ? 520 + Math.random() * 260 : 270 + Math.random() * 120, dur = .45 + Math.random() * .65, v = this.jauh(d, .06) * (.10 + Math.random() * .07), o = c.createOscillator(), n = c.createBufferSource(), ng = c.createGain(), g = c.createGain(), lfo = c.createOscillator(), lg = c.createGain(), p = c.createStereoPanner?.(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f * .72, t); o.frequency.exponentialRampToValueAtTime(f * 1.25, t + dur * .28); o.frequency.exponentialRampToValueAtTime(f * .8, t + dur); lfo.frequency.value = 9 + Math.random() * 6; lg.gain.value = f * .03; lfo.connect(lg).connect(o.frequency); n.buffer = this.derau; n.loop = true; ng.gain.value = .16; n.connect(ng);
    for (const [q, Q, a] of [[L ? 980 : 760, 5, 1], [L ? 1650 : 1250, 7, .7], [3100, 6, .28]]) { const b = c.createBiquadFilter(), h = c.createGain(); b.type = 'bandpass'; b.frequency.value = q * (.93 + Math.random() * .14); b.Q.value = Q; h.gain.value = a; o.connect(b); ng.connect(b); b.connect(h).connect(g); } g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * 2.2, t + .05); g.gain.setValueAtTime(v * 2.2, t + dur * .5); g.gain.exponentialRampToValueAtTime(.0006, t + dur); if (p) { p.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(p).connect(this.keluar); } else g.connect(this.keluar); for (const s of [o, n, lfo]) { s.start(t); s.stop(t + dur + .05); }
  }
  // ---------- kucing ----------
  /** Mengeong: nada melengkung lewat bukaan mulut "mi-a-ung". t: tinggi suara. */
  meong(d = 0, pan = 0, t = 1) {
    if (!this.siap || d > 45) return; const c = this.c, w = c.currentTime + .02, dur = (.42 + Math.random() * .34), f = (560 + Math.random() * 120) * t, v = this.jauh(d, .09) * .13, o = c.createOscillator(), b = c.createBiquadFilter(), h = c.createBiquadFilter(), g = c.createGain(), s = c.createStereoPanner?.(), l = c.createOscillator(), lg = c.createGain();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(f * .82, w); o.frequency.linearRampToValueAtTime(f * 1.18, w + dur * .32); o.frequency.linearRampToValueAtTime(f * 1.05, w + dur * .6); o.frequency.exponentialRampToValueAtTime(f * .62, w + dur); l.frequency.value = 6.5; lg.gain.value = f * .012; l.connect(lg).connect(o.frequency);
    b.type = 'bandpass'; b.Q.value = 2.6; b.frequency.setValueAtTime(700, w); b.frequency.linearRampToValueAtTime(2100, w + dur * .35); b.frequency.exponentialRampToValueAtTime(620, w + dur); h.type = 'peaking'; h.frequency.value = 3100; h.gain.value = 7; h.Q.value = 3;
    g.gain.setValueAtTime(0, w); g.gain.linearRampToValueAtTime(v * 1.6, w + .07); g.gain.setValueAtTime(v * 1.5, w + dur * .55); g.gain.exponentialRampToValueAtTime(.0004, w + dur); o.connect(b).connect(h).connect(g); if (s) { s.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(s).connect(this.keluar); } else g.connect(this.keluar); o.start(w); l.start(w); o.stop(w + dur + .05); l.stop(w + dur + .05);
  }
  /** Mendengkur: getaran halus 26 kali sedetik, naik turun mengikuti napas. */
  dengkur(dur = 3) {
    if (!this.siap) return; const c = this.c, w = c.currentTime + .05, n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), k = c.createGain(), l = c.createOscillator(), lg = c.createGain(); n.buffer = this.derau; n.loop = true; f.type = 'lowpass'; f.frequency.value = 240; f.Q.value = 1.4; g.gain.value = .5; l.type = 'sawtooth'; l.frequency.value = 26; lg.gain.value = .5; l.connect(lg).connect(g.gain); k.gain.setValueAtTime(0, w); for (let t = 0; t < dur; t += 1.1) { k.gain.linearRampToValueAtTime(.55, w + t + .35); k.gain.linearRampToValueAtTime(.22, w + t + 1.0); } k.gain.linearRampToValueAtTime(0, w + dur + .3); n.connect(f).connect(g).connect(k).connect(this.keluar); n.start(w); l.start(w); n.stop(w + dur + .4); l.stop(w + dur + .4);
  }
  desis(d = 0, pan = 0) { if (!this.siap || d > 40) return; const v = this.jauh(d, .09); void pan; this.bising(.34, 5200, 3300, .26 * v, .05, 'bandpass'); this.nada(760, 1250, .16, .05 * v, 'sawtooth'); }
  // ---------- lobi ----------
  pilih() { if (!this.siap) return; this.nada(523, 523, .14, .07, 'triangle'); this.nada(784, 784, .22, .06, 'triangle', .06); this.bising(.18, 1200, 3600, .10, 0, 'bandpass'); }
  masuk() { if (!this.siap) return; this.nada(73, 36, 1.2, .7); this.bising(1.1, 300, 3800, .34, 0, 'bandpass'); [294, 440, 587, 880].forEach((f, i) => this.nada(f, f, .8, .07, 'triangle', .05 + i * .06)); }
  // ---------- pertempuran ----------
  jauh(d, k = .05) { return 1 / (1 + d * k); }
  tebas(k = 1) { if (!this.siap) return; this.bising(.20, 900, 4200, .30 * k, 0, 'bandpass'); this.nada(340, 150, .22, .07 * k, 'sawtooth'); }
  kenaPedang(k = 1) { if (!this.siap) return; this.bising(.12, 6000, 900, .42 * k); this.nada(1500, 420, .16, .10 * k, 'square'); this.nada(120, 50, .16, .4 * k); }
  tembak(k = 1) { if (!this.siap) return; this.nada(1250, 190, .13, .16 * k, 'sawtooth'); this.bising(.07, 5200, 900, .22 * k); }
  tembakMusuh(d = 0) { if (!this.siap) return; const k = this.jauh(d); this.nada(620, 110, .17, .16 * k, 'square'); this.bising(.08, 3000, 600, .2 * k); }
  busur(k = 1) { if (!this.siap) return; this.nada(210 + k * 90, 90, .16, .22, 'triangle'); this.bising(.30, 3200, 700, .20, .01, 'bandpass'); }
  roket(d = 0) { if (!this.siap) return; const k = this.jauh(d, .06); this.bising(.9, 700, 2400, .5 * k, 0, 'bandpass'); this.bising(.22, 2600, 200, .7 * k); this.nada(130, 46, .3, .45 * k); }
  petir(d = 0) { if (!this.siap) return; const k = this.jauh(d, .03), t = min_(.5, d / 340); this.bising(.10, 9000, 2600, .8 * k, t, 'highpass'); this.bising(1.5, 1500, 70, .75 * k, t + .02); this.nada(75, 28, 1.1, .5 * k, 'sine', t); }
  ayunBerat(k = 1) { if (this.siap) this.bising(.36, 240, 1100, .45 * k, .06, 'bandpass'); }
  hantam(d = 0) { if (!this.siap) return; const k = this.jauh(d); this.nada(95, 30, .55, .9 * k); this.bising(.6, 900, 80, .7 * k); }
  langkahBerat(d = 0) { if (!this.siap) return; const k = this.jauh(d); this.nada(62, 26, .38, .75 * k); this.bising(.30, 420, 60, .45 * k); }
  gigit() { if (!this.siap) return; this.bising(.12, 2600, 500, .45); this.nada(260, 90, .14, .2, 'sawtooth'); }
  kena() { if (!this.siap || this.tk > this.c.currentTime) return; this.tk = this.c.currentTime + .12; this.nada(170, 60, .18, .45, 'triangle'); this.bising(.10, 1500, 250, .4); }
  pecahEs() { if (!this.siap) return; for (let i = 0; i < 7; i++) this.nada(1800 + Math.random() * 2600, 900 + Math.random() * 900, .12 + Math.random() * .16, .05, 'triangle', Math.random() * .12); this.bising(.28, 8000, 2200, .30, 0, 'highpass'); }
  es() { if (!this.siap) return; this.bising(.9, 6500, 1400, .34, 0, 'bandpass'); for (let i = 0; i < 9; i++) this.nada(1300 + i * 210, 2100 + i * 160, .14, .03, 'sine', .12 + i * .045); }
  semburan(dur) { if (!this.siap) return; this.bising(dur + .3, 900, 260, .75); this.bising(dur, 2600, 900, .30, 0, 'bandpass'); }
  perisai() { if (!this.siap) return; this.nada(220, 660, .45, .18); this.nada(331, 990, .5, .12, 'triangle', .03); }
  teleport() { if (!this.siap) return; this.nada(300, 2200, .14, .16); this.nada(2200, 240, .22, .13, 'sine', .12); this.bising(.25, 1200, 6000, .25, 0, 'bandpass'); }
  cepat() { if (!this.siap) return; this.nada(120, 980, .4, .16, 'sawtooth'); this.bising(.5, 500, 5000, .28, 0, 'bandpass'); }
  raksasa() { if (!this.siap) return; this.nada(46, 92, 1.4, .8); this.nada(70, 140, 1.4, .3, 'sawtooth'); this.bising(1.5, 160, 900, .7); }
  armor() { if (!this.siap) return; for (let i = 0; i < 6; i++) { this.nada(900 - i * 60, 300, .10, .14, 'square', i * .12); this.bising(.06, 5000, 1500, .30, i * .12); } this.nada(180, 520, .6, .16, 'triangle', .7); }
  jurus(k = 1) { if (!this.siap) return; this.nada(98, 196, .9, .4 * k, 'sawtooth'); this.nada(147, 294, .9, .26 * k, 'triangle'); this.bising(.9, 300, 3600, .4 * k, 0, 'bandpass'); }
  angin(dur) { if (!this.siap) return; this.bising(dur, 380, 620, .85, 0, 'bandpass'); this.bising(dur, 1100, 500, .3, .2, 'bandpass'); }
  gelombang(k = 1) { if (!this.siap) return; this.nada(120, 22, 1.5, 1.0 * k); this.bising(1.3, 1800, 60, 1 * k); }
  lubang(dur) { if (!this.siap) return; this.nada(52, 34, dur, .7); this.nada(78, 150, dur, .2, 'sawtooth'); this.bising(dur, 200, 900, .5, 0, 'bandpass'); }
  isiDaya(dur) { if (!this.siap) return; this.nada(130, 780, dur, .3, 'triangle'); this.nada(196, 1170, dur, .14); }
  pedang() { if (!this.siap) return; for (let i = 0; i < 8; i++) this.nada(1400 + i * 130, 1700 + i * 130, .35, .035, 'triangle', i * .06); }
  desing(k = 1) { if (this.siap) this.bising(.16, 5200, 1400, .22 * k, 0, 'bandpass'); }
  gerbang() { if (!this.siap) return; this.nada(70, 130, .8, .3, 'sawtooth'); this.bising(.9, 260, 1300, .35, 0, 'bandpass'); }
  kristal() { if (!this.siap) return; [784, 988, 1175, 1568].forEach((f, i) => this.nada(f, f, .32, .11, 'triangle', i * .075)); }
  capaian() { if (!this.siap) return; [523, 659, 784].forEach((f, i) => this.nada(f, f, .3, .10, 'triangle', i * .09)); }
  menang() { if (!this.siap) return; [392, 523, 659, 784, 1047].forEach((f, i) => { this.nada(f, f, .7, .16, 'triangle', i * .14); this.nada(f / 2, f / 2, .7, .10, 'sine', i * .14); }); }
  pingsan() { if (!this.siap) return; this.nada(330, 82, .8, .24, 'triangle'); }
  bangkit() { if (!this.siap) return; this.nada(262, 523, .4, .14, 'triangle'); }
}
const min_ = Math.min;
