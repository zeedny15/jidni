// Obrolan suara di ruang main bareng. Suaranya dikirim langsung antar HP lewat WebRTC (terenkripsi dan tidak direkam); ketua ruang hanya
// mengantarkan surat perkenalannya. Mic selalu mati sampai pemiliknya menyalakan sendiri, dan sambungan suara baru dibuat bila ada yang
// menyalakan mic. Tiap pasang orang memakai satu sambungan: yang uid-nya lebih kecil yang menawarkan, jadi tidak pernah bertabrakan.
import { ICE } from './sambungan.js';
import { acakHex } from './sandi.js';

const kini = () => performance.now(), AMBANG = .013, TAHAN = 450, BATAS_TEMBUS = 14000;
/** Suara orang cukup 32 kbps; saat diam hampir tidak ada yang dikirim. */
const hemat = (sdp) => sdp.replace(/(a=fmtp:\d+ [^\r\n]*useinbandfec=1)(?![^\r\n]*usedtx)/g, '$1;usedtx=1;maxaveragebitrate=32000');
const GALAT = {
  peramban: 'Mic tidak bisa dipakai di sini. Buka link gamenya di Safari atau Chrome, bukan dari dalam aplikasi lain.', NotAllowedError: 'Izin mic ditolak. Izinkan Mikrofon di pengaturan situs pada browsermu, lalu coba lagi.', NotFoundError: 'Tidak ada mic di perangkat ini.', NotReadableError: 'Mic sedang dipakai aplikasi lain. Tutup dulu aplikasinya, lalu coba lagi.', lain: 'Mic gagal dinyalakan. Coba lagi.',
};

export class Obrolan {
  /** alat: { ruang, suara, uji, saatUbah(), saatBicara(), saatNyala(anggota), saatGalat(teks) } */
  constructor(alat) {
    Object.assign(this, alat); this.mic = 'mati'; this.trek = null; this.galat = ''; this.P = new Map(); this.nyala = new Set(); this.dibisukan = new Set(); this.coba = new Map(); this.siapa = new Set(); this.sidik = acakHex(4); this.lawan = new Map(); this.akuBicara = false; this.tUkur = 0; this.tPeriksa = 0; const R = this.ruang;
    R.on('acara', (n, e) => { if (!Array.isArray(e) || e[0] !== '!suara') return; const a = R.anggota.get(n); if (a && n !== R.n) this.terima(a, e[1], e[2], e[3]); }); // surat: [jenis, nomor sambungan atau nyala, isi]
    R.on('pergi', (a) => this.lupakan(a.uid)); R.on('status', (s) => { if (s === 'kosong') this.bubar(); else if (s === 'tersambung') { R.kirim('!suara', 'hai', +this.hidup, this.sidik); this.tPeriksa = 0; this.saatUbah?.(); } });
    document.addEventListener('visibilitychange', () => { const t = this.trek; if (!t) return; if (!document.hidden && t.readyState === 'ended') { this.matikan(); this.nyalakan(); } else t.enabled = !document.hidden; }); // sedang membuka aplikasi lain: mic diam dulu
  }
  get hidup() { return this.mic === 'nyala'; }
  get bisa() { return this.ruang.aktif; }

  // ---------- mic sendiri ----------
  alih() { if (this.mic === 'mati') return this.nyalakan(); this.matikan(); return false; }
  async nyalakan() {
    if (this.mic !== 'mati' || !this.bisa) return false; this.galat = ''; if (!navigator.mediaDevices?.getUserMedia) return this.gagalMic('peramban'); const sesi = this.sesi = {}; this.mic = 'minta'; this.saatUbah?.(); this.jenisAudio('play-and-record'); let st;
    try { st = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } }); } catch (e) { if (this.sesi !== sesi) return false; this.mic = 'mati'; this.jenisAudio('playback'); return this.gagalMic(GALAT[e.name] ? e.name : e.name === 'SecurityError' ? 'NotAllowedError' : e.name === 'OverconstrainedError' ? 'NotFoundError' : 'lain'); }
    if (this.sesi !== sesi || !this.bisa) { for (const t of st.getTracks()) t.stop(); return false; } const t = this.trek = st.getAudioTracks()[0]; t.enabled = !document.hidden; t.onended = () => { if (this.trek !== t || document.hidden) return; this.matikan(); this.galat = 'Mic terputus. Nyalakan lagi kalau masih mau ngobrol.'; this.saatGalat?.(this.galat); this.saatUbah?.(); };
    this.mic = 'nyala'; this.pasangUkuran(st); this.ruang.kirim('!suara', 'mic', 1, this.sidik); for (const q of this.P.values()) this.isi(q); this.periksa(); this.saatUbah?.(); return true;
  }
  matikan() {
    if (this.mic === 'mati') return; this.sesi = null; const dulu = this.hidup; this.mic = 'mati'; for (const q of this.P.values()) this.isi(q); if (this.trek) { this.trek.onended = null; this.trek.stop(); this.trek = null; } this.ukurAku?.src.disconnect(); this.ukurAku = null; this.akuBicara = false; this.jenisAudio('playback'); if (dulu && this.ruang.aktif) this.ruang.kirim('!suara', 'mic', 0); this.saatUbah?.(); this.saatBicara?.();
  }
  gagalMic(k) { this.galat = GALAT[k]; this.saatGalat?.(this.galat); this.saatUbah?.(); return false; }
  /** Safari perlu diberi tahu apakah halaman ini sedang merekam. Tanpa mic, suara tetap keluar seperti pemutar musik biasa. */
  jenisAudio(j) { try { if (navigator.audioSession) navigator.audioSession.type = j; } catch { /* hanya ada di Safari */ } if (this.suara.siap) this.suara.c.resume?.(); }
  isi(q) { try { q.kirim?.replaceTrack(this.hidup ? this.trek : null)?.catch(() => {}); } catch { /* sambungannya sudah tutup */ } }

  // ---------- surat-menyurat ----------
  surat(uid, ...e) { const a = [...this.ruang.anggota.values()].find((q) => q.uid === uid); if (a) this.ruang.kirimKe(a.n, '!suara', ...e); }
  terima(a, k, id, d) {
    const q = this.P.get(a.uid);
    if (k === 'hai' || k === 'mic') { const dulu = this.nyala.has(a.uid); if (id) this.nyala.add(a.uid); else this.nyala.delete(a.uid); if (d) { if (this.lawan.has(a.uid) && this.lawan.get(a.uid) !== d) this.lepas(a.uid); this.lawan.set(a.uid, d); } /* sidiknya berganti: halamannya dimuat ulang, sambungan lama sudah mati */ if (k === 'hai' && this.hidup) this.surat(a.uid, 'mic', 1, this.sidik); if (!!id !== dulu) { if (id) this.saatNyala?.(a); this.saatUbah?.(); } this.coba.delete(a.uid); this.sambungkan(a); }
    else if (k === 'o') { if (a.uid < this.ruang.uid && typeof d === 'string' && d.length < 20000) this.jawab(a, String(id), d); }
    else if (k === 'u') { if (this.menawar(a)) { this.coba.delete(a.uid); this.tawar(a); } }
    else if (!q || q.id !== id) return;
    else if (k === 'j') { if (q.penawar && typeof d === 'string') q.c.setRemoteDescription({ type: 'answer', sdp: d }).then(() => this.kuras(q), () => this.rusak(q)); }
    else if (k === 'c' && d && typeof d === 'object') { if (q.siap) q.c.addIceCandidate(d).catch(() => {}); else if (q.antre.length < 60) q.antre.push(d); }
  }

  // ---------- sambungan dengan tiap teman ----------
  menawar(a) { return this.ruang.uid < a.uid; }
  perlu(a) { return a.uid !== this.ruang.uid && (this.hidup || this.nyala.has(a.uid)); }
  sambungkan(a) { if (!this.perlu(a) || this.P.has(a.uid) || a.putus || this.ruang.status !== 'tersambung') return; const t = kini(), s = this.coba.get(a.uid) ?? { n: 0, t: 0 }; if (t < s.t) return; s.n++; s.t = t + Math.min(30000, (this.menawar(a) ? 1500 : 5000) * 1.7 ** (s.n - 1)); this.coba.set(a.uid, s); if (this.menawar(a)) this.tawar(a); else if (s.n > 1) this.surat(a.uid, 'u'); }
  pasang(a, id, penawar) {
    this.lepas(a.uid); const c = new RTCPeerConnection({ iceServers: this.uji?.ice ?? ICE, bundlePolicy: 'max-bundle' }), q = { uid: a.uid, id, penawar, c, kirim: null, siap: false, antre: [], lahir: kini(), tembus: false, putus: 0, trek: null, bicara: false, tBicara: 0 }; this.P.set(a.uid, q);
    c.onicecandidate = (e) => { if (e.candidate && this.P.get(a.uid) === q) this.surat(a.uid, 'c', id, e.candidate.toJSON()); }; c.ontrack = (e) => { q.trek = e.track; };
    c.onconnectionstatechange = () => { if (this.P.get(a.uid) !== q) return; const s = c.connectionState; if (s === 'connected') { q.putus = 0; if (!q.tembus) { q.tembus = true; this.coba.delete(a.uid); this.saatUbah?.(); } } else if (s === 'disconnected') q.putus = kini(); else if (s === 'failed') this.rusak(q); }; return q;
  }
  async tawar(a) { const q = this.pasang(a, acakHex(4), true), c = q.c; try { q.kirim = c.addTransceiver('audio', { direction: 'sendrecv' }).sender; this.isi(q); await c.setLocalDescription(await c.createOffer()); if (this.P.get(a.uid) === q) this.surat(a.uid, 'o', q.id, hemat(c.localDescription.sdp)); } catch { this.rusak(q); } }
  async jawab(a, id, sdp) { const q = this.pasang(a, id, false), c = q.c; try { await c.setRemoteDescription({ type: 'offer', sdp }); const t = c.getTransceivers()[0]; t.direction = 'sendrecv'; q.kirim = t.sender; this.isi(q); await c.setLocalDescription(await c.createAnswer()); if (this.P.get(a.uid) !== q) return; this.surat(a.uid, 'j', id, hemat(c.localDescription.sdp)); this.kuras(q); } catch { this.rusak(q); } }
  kuras(q) { q.siap = true; for (const d of q.antre.splice(0)) q.c.addIceCandidate(d).catch(() => {}); }
  rusak(q) { if (this.P.get(q.uid) !== q) return; this.lepas(q.uid); this.saatUbah?.(); }
  lepas(uid) { const q = this.P.get(uid); if (!q) return; this.P.delete(uid); q.c.onicecandidate = q.c.ontrack = q.c.onconnectionstatechange = null; try { q.c.close(); } catch { /* sudah tertutup */ } q.src?.disconnect(); q.keras?.disconnect(); if (q.el) { q.el.pause(); q.el.srcObject = null; } }
  lupakan(uid) { this.lepas(uid); this.nyala.delete(uid); this.lawan.delete(uid); this.dibisukan.delete(uid); this.coba.delete(uid); this.catatBicara(); this.saatUbah?.(); }
  bubar() { this.matikan(); for (const uid of [...this.P.keys()]) this.lepas(uid); this.nyala.clear(); this.dibisukan.clear(); this.coba.clear(); this.galat = ''; if (this.siapa.size) { this.siapa.clear(); this.saatBicara?.(); } this.saatUbah?.(); }
  /** Yang seharusnya tersambung tapi belum, dicoba lagi dengan jeda yang makin panjang. */
  periksa() { const t = kini(); for (const q of this.P.values()) if (q.putus && t - q.putus > 6000 || !q.tembus && t - q.lahir > BATAS_TEMBUS) this.rusak(q); for (const a of this.ruang.anggota.values()) this.sambungkan(a); }

  // ---------- mendengarkan ----------
  pengukur() { const n = this.suara.c.createAnalyser(); n.fftSize = 512; n.smoothingTimeConstant = 0; return n; }
  pasangUkuran(st) { if (!this.suara.siap || this.ukurAku) return; try { const src = this.suara.c.createMediaStreamSource(st), ana = this.pengukur(); src.connect(ana); this.ukurAku = { src, ana }; } catch { /* penanda bicara sendiri saja yang hilang */ } }
  /** Suara obrolan tidak ikut tombol Suara, supaya teman tetap terdengar walau suara permainannya dimatikan. */
  get keluar() { if (!this.induk) { const c = this.suara.c, g = c.createGain(), k = c.createDynamicsCompressor(); g.gain.value = 1.5; k.threshold.value = -16; k.ratio.value = 6; g.connect(k).connect(c.destination); this.induk = g; } return this.induk; }
  dengarkan(q) {
    const c = this.suara.c, st = new MediaStream([q.trek]); q.el = new Audio(); q.el.muted = true; q.el.srcObject = st; q.el.play?.()?.catch(() => {}); // Chrome baru mengalirkan suaranya bila ada pemutar yang memegangnya
    q.src = c.createMediaStreamSource(st); q.ana = this.pengukur(); q.keras = c.createGain(); q.keras.gain.value = this.dibisukan.has(q.uid) ? 0 : 1; q.src.connect(q.ana).connect(q.keras).connect(this.keluar);
  }
  bisukan(uid, ya = !this.dibisukan.has(uid)) { if (ya) this.dibisukan.add(uid); else this.dibisukan.delete(uid); const q = this.P.get(uid); if (q?.keras) q.keras.gain.setTargetAtTime(ya ? 0 : 1, this.suara.c.currentTime, .03); if (q?.langsung) q.el.muted = ya; this.saatUbah?.(); return ya; }
  keras(ana) { const b = this.buf ??= new Uint8Array(512); ana.getByteTimeDomainData(b); let s = 0; for (let i = 0; i < 512; i++) { const v = (b[i] - 128) / 128; s += v * v; } return Math.sqrt(s / 512); }
  /** Suaranya sampai tapi pengolah suara diam saja (pernah terjadi di beberapa peramban): putar langsung lewat pemutar biasa. */
  jaga(q, r, t) { if (q.langsung) return; const l = q.c.getReceivers()[0]?.getSynchronizationSources?.()[0]; if (r > .0005 || !(l?.audioLevel > .01) || this.suara.c.state !== 'running') { q.tSunyi = t; return; } if (t - (q.tSunyi ??= t) < 3000) return; q.langsung = true; q.src.disconnect(); q.el.muted = this.dibisukan.has(q.uid); q.el.play().catch(() => { q.langsung = false; q.tSunyi = t + 5000; q.src.connect(q.ana); q.el.muted = true; }); }
  /** Dipanggil tiap bingkai; mengukur sepuluh kali sedetik. Hasilnya: tokoh siapa saja yang sedang bicara. */
  perbarui() {
    const t = kini(); if (t < this.tUkur || !this.P.size && !this.hidup && !this.nyala.size) return; this.tUkur = t + 100; if (t > this.tPeriksa) { this.tPeriksa = t + 1500; this.periksa(); } if (!this.suara.siap) return; let ubah = false;
    for (const q of this.P.values()) { if (q.trek && !q.src) { try { this.dengarkan(q); } catch (e) { console.warn('suara teman', e.message); q.trek = null; } } if (!q.ana) continue; let r = this.keras(q.ana); this.jaga(q, r, t); if (q.langsung) r = q.c.getReceivers()[0]?.getSynchronizationSources?.()[0]?.audioLevel ?? 0; if (r > AMBANG) q.tBicara = t; const b = t - q.tBicara < TAHAN && q.tBicara > 0 && this.nyala.has(q.uid) && !this.dibisukan.has(q.uid); if (b !== q.bicara) { q.bicara = b; ubah = true; } }
    if (this.hidup) { if (!this.ukurAku && this.trek) this.pasangUkuran(new MediaStream([this.trek])); if (this.ukurAku && this.keras(this.ukurAku.ana) > AMBANG) this.tAku = t; const b = t - (this.tAku ?? -1e9) < TAHAN; if (b !== this.akuBicara) { this.akuBicara = b; ubah = true; } }
    if (ubah) this.catatBicara();
  }
  catatBicara() { this.siapa.clear(); for (const a of this.ruang.anggota.values()) if (this.P.get(a.uid)?.bicara) this.siapa.add(a.tokoh); this.saatBicara?.(); }
  /** Keadaan suara seorang teman untuk daftar di dialog. */
  keadaan(a) { return { mic: a.uid === this.ruang.uid ? this.hidup : this.nyala.has(a.uid), bisu: this.dibisukan.has(a.uid), tembus: !!this.P.get(a.uid)?.tembus, sulit: (this.coba.get(a.uid)?.n ?? 0) > 2 }; }
}
