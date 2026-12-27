// Ruang main bareng: satu orang menjadi ketua (penghubung), yang lain tersambung kepadanya. Bila ketua keluar atau sambungannya hilang,
// orang berikutnya menggantikan tanpa membubarkan ruang. Modul ini tidak tahu apa-apa soal permainannya.
import { acakHex, kodeBaru, kodeSah, Sandi } from './sandi.js';
import { dengar, hubungi } from './sinyal.js';
import { Sambungan } from './sambungan.js';

export const VERSI = 2, MAKS = 8, TOKOH_ADA = ['P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'P7', 'P8'];
const DIAM = 4600, TENGGANG = 16000, kini = () => performance.now(), simpan = (k, v) => { try { if (v === null) sessionStorage.removeItem(k); else if (v !== undefined) sessionStorage.setItem(k, v); return sessionStorage.getItem(k); } catch { return null; } };

export class Ruang {
  /** uji: { layanan, ice } hanya untuk pengujian. */
  constructor({ uji = {} } = {}) { this.uji = uji; this.kode = null; this.anggota = new Map(); this.n = -1; this.nKetua = -1; this.masa = 0; this.geser = 0; this.rtt = 0; this.pendengar = new Map(); this.sambung = new Map(); this.status = 'kosong'; this.tDetak = 0; this.tKirim = 0; this.keadaan = new Map(); this.ukur = []; this.tik = kini(); this.pilihan = null; }
  on(k, f) { (this.pendengar.get(k) ?? this.pendengar.set(k, []).get(k)).push(f); return this; }
  picu(k, ...a) { for (const f of this.pendengar.get(k) ?? []) f(...a); }
  get ketua() { return this.n >= 0 && this.n === this.nKetua; }
  get aktif() { return this.status === 'tersambung' || this.status === 'menyambung ulang'; }
  get aku() { return this.anggota.get(this.n) ?? null; }
  /** Jam bersama (detik), sama di semua HP. */
  jam() { return kini() / 1000 + this.geser; }
  setStatus(s) { if (this.status === s) return; this.status = s; this.picu('status', s); }

  // ---------- membuat, masuk, keluar ----------
  async buat(tokoh) {
    this.tutup(); this.setStatus('menyambung'); const giliran = this.giliran = {}; this.kode = kodeBaru(); this.sandi = await Sandi.dari(this.kode); this.uid = acakHex(8); this.n = 0; this.masa = 0; this.geser = 0; this.anggota = new Map([[0, { n: 0, uid: this.uid, tokoh, main: false }]]); this.nKetua = 0;
    this.telinga = []; await this.pasangTelinga(0); const ok = await Promise.race([Promise.any(this.telinga.map((q) => q.siap)), new Promise((r) => setTimeout(() => r(false), 9000))]); if (this.giliran !== giliran) return null; if (!ok) { this.tutup(); throw new Error('jaringan'); } simpan('ruang-' + this.kode, this.uid); this.jalankan(); this.setStatus('tersambung'); this.picu('anggota'); return this.kode;
  }
  async masuk(kode, tokoh) {
    if (!kodeSah(kode)) throw new Error('kode'); this.tutup(); this.setStatus('menyambung'); const giliran = this.giliran = {}; this.kode = kode; this.sandi = await Sandi.dari(kode); this.uid = simpan('ruang-' + kode) ?? acakHex(8); this.pilihan = tokoh;
    // Ruang yang belum menjawab dicari terus sampai dua menit: HP pembuatnya bisa saja sedang membuka aplikasi lain.
    for (let i = 0, tembus = 0, batas = kini() + 120000; ; i++) { try { await this.sambungKe(0, i ? 15000 : 11000, i > 0); break; } catch (e) { const g = e instanceof Error ? e : new Error(e); if (this.giliran !== giliran) throw new Error('batal'); if (kini() < batas && (g.message === 'kosong' || g.message === 'tembus' && !tembus++)) { this.picu('cari', i + 1); continue; } this.tutup(); throw g; } } if (this.giliran !== giliran) return null; simpan('ruang-' + kode, this.uid); this.jalankan(); this.setStatus('tersambung'); return kode;
  }
  /** Tamu: menyambung ke ketua yang mendengarkan di alamat masa tertentu, sampai salamnya diterima. */
  async sambungKe(masa, lama, sabar = this.menata) {
    const giliran = this.giliran, tolak = (m) => { throw new Error(m); }; let siap; const salam = new Promise((r) => { siap = r; }); const s = new Sambungan({ ice: this.uji.ice, buka: () => {}, tutup: () => { siap(null); this.putus(s); }, andal: (d) => { if (d[0] === 'S' && !s.disalami) { s.disalami = true; if (this.giliran !== giliran) { s.akhiri(); return; } this.terimaSalam(s, d[1]); siap(true); } else if (s.disalami) this.dariKetua(d); }, cepat: (b) => { if (s.disalami) this.bongkar(b); } }); this.calon?.akhiri(); this.calon = s;
    try {
      const sdp = await s.tawar(); if (this.giliran !== giliran) tolak('batal'); const h = this.panggilan = hubungi(this.sandi, await this.sandi.alamat(masa), { v: VERSI, ke: Date.now(), uid: this.uid, tokoh: this.aku?.tokoh ?? this.pilihan, main: !!this.aku?.main, sdp }, { lama, layanan: this.uji.layanan, sabar }), j = await h.hasil.catch((e) => tolak(e)); if (j.tolak) tolak(j.tolak); await s.terima(j.sdp);
      const ok = await Promise.race([salam, new Promise((r) => setTimeout(() => r(null), 12000))]); if (!ok) tolak('tembus'); if (this.giliran !== giliran) tolak('batal'); this.masa = Math.max(this.masa, masa);
    } catch (e) { s.saatTutup = null; s.akhiri(); throw e; } finally { this.panggilan = null; if (this.calon === s) this.calon = null; }
  }
  terimaSalam(s, q) { this.pusat?.akhiri(); this.pusat = s; this.n = q.n; this.masa = q.masa; this.ukur = []; this.lihatDaftar = 0; this.teksDaftar = null; const j = q.jam - kini() / 1000 + .04; if (Math.abs(j - this.geser) > .5 || !this.pernahUkur) this.geser = j; this.pasangDaftar(q.L, q.k); this.tDetak = 0; this.ping = 0; }
  keluar() { if (this.ketua) this.siarkan(['B']); else this.pusat?.kirim(['K']); simpan('ruang-' + this.kode, null); setTimeout(() => {}, 0); const S = [...this.sambung.values(), this.pusat]; this.tutup(true); setTimeout(() => S.forEach((s) => s?.akhiri()), 250); }
  tutup(lembut = false) {
    this.giliran = {}; this.panggilan?.batal(); this.panggilan = null; this.calon?.akhiri(); this.calon = null; clearInterval(this.jamKerja); for (const t of this.telinga ?? []) t.tutup(); this.telinga = []; const S = [...this.sambung.values(), this.pusat]; for (const s of S) if (s) { s.saatTutup = null; if (!lembut) s.akhiri(); } this.sambung = new Map(); this.pusat = null; this.anggota = new Map(); this.keadaan = new Map(); this.n = this.nKetua = -1; this.suratAkhir = null; this.kode = null; this.pernahUkur = false; this.menata = false; this.setStatus('kosong'); this.picu('anggota');
  }

  // ---------- ketua ----------
  async pasangTelinga(masa) { const t = dengar(this.sandi, await this.sandi.alamat(masa), (m) => this.tamu(m), this.uji.layanan); if (!this.sandi || this.n < 0) { t.tutup(); return; } (this.telinga ??= []).push(t); }
  /** Surat dari orang yang mau masuk (atau anggota yang menyambung ulang). Relai umum bisa mengantar surat basi, jadi surat yang lebih tua dari orang yang sama diabaikan. */
  async tamu(m) {
    if (!this.ketua || typeof m.sdp !== 'string' || typeof m.uid !== 'string' || m.uid.length > 40) return null; if (m.v !== VERSI) return { tolak: 'versi' }; if (m.uid === this.uid) return null; const ke = +m.ke || 0, S = this.suratAkhir ??= new Map(); if (ke < (S.get(m.uid) ?? 0)) return null; S.set(m.uid, ke); const lama = [...this.anggota.values()].find((a) => a.uid === m.uid); for (const q of this.calonTamu ?? []) if (q.mati) this.calonTamu.delete(q); else if (q.uid === m.uid && !q.terbuka) q.akhiri(); if (!lama && this.anggota.size + this.pesanan() >= MAKS) return { tolak: 'penuh' };
    const s = new Sambungan({ ice: this.uji.ice, buka: () => this.sambut(s, m), tutup: () => this.lepas(s), andal: (d) => this.dariTamu(s, d), cepat: (b) => { if (s.n !== undefined) this.keadaan.set(s.n, b); this.bagikan(); } }); s.calon = true; s.uid = m.uid; (this.calonTamu ??= new Set()).add(s); setTimeout(() => { if (!s.terbuka) s.akhiri(); }, 20000);
    try { return { sdp: await s.jawab(m.sdp) }; } catch { s.akhiri(); return null; }
  }
  /** Orang baru yang sedang menyambung. Anggota yang menyambung ulang tidak memakan tempat lagi. */
  pesanan() { const ada = new Set([...this.anggota.values()].map((a) => a.uid)), Q = new Set(); for (const s of this.calonTamu ?? []) if (!s.terbuka && !s.mati && !ada.has(s.uid)) Q.add(s.uid); return Q.size; }
  sambut(s, m) {
    this.calonTamu?.delete(s); if (!this.ketua) { s.akhiri(); return; } let a = [...this.anggota.values()].find((q) => q.uid === m.uid); const baru = !a; if (!a) { if (this.anggota.size >= MAKS) { s.akhiri(); return; } let n = 0; while (this.anggota.has(n)) n++; a = { n, uid: m.uid, tokoh: null, main: false }; this.anggota.set(n, a); a.tokoh = this.bebas(m.tokoh, n); a.main = !!m.main; } const L = this.sambung.get(a.n); if (L && L !== s) { L.saatTutup = null; L.akhiri(); }
    s.n = a.n; a.putus = 0; this.sambung.set(a.n, s); s.kirim(['S', { n: a.n, masa: this.masa, jam: this.jam(), L: this.daftar(), k: this.n }]); this.siarkanDaftar(); this.picu('anggota'); this.picu(baru ? 'datang' : 'kembali', a);
  }
  /** Tokoh yang diminta bila masih bebas, atau tokoh bebas pertama. */
  bebas(mau, n) { const pakai = new Set([...this.anggota.values()].filter((a) => a.n !== n).map((a) => a.tokoh)); return TOKOH_ADA.includes(mau) && !pakai.has(mau) ? mau : TOKOH_ADA.find((t) => !pakai.has(t)); }
  daftar() { return [...this.anggota.values()].map((a) => [a.n, a.uid, a.tokoh, +!!a.main, +!!a.putus]); }
  /** Bernomor urut dan diulang berkala, supaya daftar di tiap layar selalu kembali sama walau ada yang terlewat. */
  siarkanDaftar(baru = true) { if (baru) this.urutDaftar = (this.urutDaftar ?? 0) + 1; this.siarkan(['L', this.daftar(), this.n, this.urutDaftar ?? 0]); }
  siarkan(d, kecuali = -1) { const t = JSON.stringify(d); for (const [n, s] of this.sambung) if (n !== kecuali) s.kirim(t); }
  dariTamu(s, d) {
    const n = s.n; if (n === undefined) return; if (d[0] === 'p') { s.kirim(['P', d[1], this.jam()]); return; } if (d[0] === 'a') { this.siarkan(['a', n, ...d.slice(1)], n); this.picu('acara', n, d.slice(1)); } else if (d[0] === 'u') { const t = this.sambung.get(d[1]); if (d[1] === this.n) this.picu('acara', n, d.slice(2)); else t?.kirim(['a', n, ...d.slice(2)]); } else if (d[0] === 't') this.ubahTokoh(n, d[1]); else if (d[0] === 'm') this.ubahMain(n, !!d[1]); else if (d[0] === 'M') this.picu('minta', n, d.slice(1)); else if (d[0] === 'K') { s.saatTutup = null; s.akhiri(); this.sambung.delete(n); this.buang(n); }
  }
  ubahTokoh(n, t) { const a = this.anggota.get(n); if (!a || !TOKOH_ADA.includes(t)) return; if (a.tokoh !== t && ![...this.anggota.values()].some((q) => q !== a && q.tokoh === t)) a.tokoh = t; this.siarkanDaftar(); this.picu('anggota'); }
  ubahMain(n, v) { const a = this.anggota.get(n); if (!a || a.main === v) return; a.main = v; this.siarkanDaftar(); this.picu('anggota'); }
  lepas(s) { this.calonTamu?.delete(s); if (s.n === undefined || this.sambung.get(s.n) !== s) return; this.sambung.delete(s.n); const a = this.anggota.get(s.n); if (!a) return; a.putus = kini(); this.siarkanDaftar(); this.picu('anggota'); }
  buang(n) { const a = this.anggota.get(n); if (!a) return; this.anggota.delete(n); this.keadaan.delete(n); this.siarkanDaftar(); this.picu('pergi', a); this.picu('anggota'); }

  // ---------- tamu ----------
  pasangDaftar(L, k) {
    if (!Array.isArray(L)) return; const baru = new Map(); for (const q of L.slice(0, MAKS)) { const [n, uid, tokoh, main, putus] = q; if (!(n >= 0 && n < 32) || !TOKOH_ADA.includes(tokoh)) continue; const a = this.anggota.get(n), o = a && a.uid === uid ? a : { n, uid }; o.tokoh = tokoh; o.main = !!main; o.putus = putus ? kini() : 0; baru.set(n, o); } const lama = this.anggota; this.anggota = baru; this.nKetua = k; for (const [n, a] of lama) if (!baru.has(n) || baru.get(n).uid !== a.uid) this.picu('pergi', a); for (const [n, a] of baru) if (!lama.has(n) && n !== this.n) this.picu('datang', a); this.picu('anggota');
  }
  dariKetua(d) {
    if (d[0] === 'P') { const t = kini(), r = t - d[1]; if (!(r >= 0 && r < 8000) || typeof d[2] !== 'number') return; this.ukur.push([r, d[2] + r / 2000 - t / 1000]); if (this.ukur.length > 9) this.ukur.shift(); const b = this.ukur.reduce((x, y) => (y[0] < x[0] ? y : x)); this.rtt = b[0]; const e = b[1] - this.geser; this.geser += !this.pernahUkur || Math.abs(e) > .25 ? e : e * .3; this.pernahUkur = true; } else if (d[0] === 'a') this.picu('acara', d[1], d.slice(2)); else if (d[0] === 'L') { const u = +d[3] || 0; if (u < (this.lihatDaftar ?? 0)) return; this.lihatDaftar = u; const t = JSON.stringify([d[1], d[2]]); if (u && t === this.teksDaftar) return; this.teksDaftar = t; this.pasangDaftar(d[1], d[2]); } else if (d[0] === 'B') this.ketuaPergi = true, this.pusat?.akhiri();
  }
  putus(s) { if (s !== this.pusat) return; this.pusat = null; if (this.n >= 0 && this.status !== 'kosong') this.tataUlang(this.ketuaPergi); this.ketuaPergi = false; }
  /** Sambungan ke ketua hilang: coba lagi ke ketua yang sama, lalu anggota berikutnya menjadi ketua. */
  async tataUlang(pergi) {
    if (this.menata) return; this.menata = true; this.setStatus('menyambung ulang'); const giliran = this.giliran, batal = () => this.giliran !== giliran, lamaMasa = this.masa, uidKu = this.uid;
    const coba = async (masa, lama) => { try { await this.sambungKe(masa, lama); return true; } catch { return false; } };
    const urut = [...this.anggota.values()].filter((a) => a.n !== this.nKetua && !a.putus).sort((a, b) => a.n - b.n); let ok = !pergi && await coba(lamaMasa, 3600); if (batal()) return;
    for (let i = 0; !ok && i < urut.length; i++) { const masa = lamaMasa + 1 + i; if (urut[i].uid === uidKu) { await this.jadiKetua(masa, urut); ok = true; } else ok = await coba(masa, 10000); if (batal()) return; }
    ok ||= await coba(0, 8000); if (batal()) return; this.menata = false; if (ok) { this.setStatus('tersambung'); this.picu('anggota'); } else { this.tutup(); this.picu('tamat'); }
  }
  async jadiKetua(masa, urut) {
    const lama = this.nKetua; this.masa = masa; this.nKetua = this.n; this.sambung = new Map(); const a = this.anggota.get(lama); if (a) { this.anggota.delete(lama); this.picu('pergi', a); } for (const q of this.anggota.values()) if (q.n !== this.n) q.putus = kini(); void urut; this.telinga = []; await this.pasangTelinga(masa); await this.pasangTelinga(0); this.picu('ketua');
  }
  /** Ketua yang baru bangun dari jeda panjang: mungkin ruangnya sudah dipimpin orang lain. */
  async periksaPindah() {
    if (this.menata || !this.ketua || this.sambung.size || this.anggota.size < 2) return; this.menata = true; const giliran = this.giliran, masa = this.masa; let ok = false; for (let i = 1; i < 3 && !ok; i++) { try { await this.sambungKe(masa + i, 5000); ok = true; } catch { /* tidak ada ketua lain */ } if (this.giliran !== giliran) return; } if (ok) { for (const t of this.telinga) t.tutup(); this.telinga = []; } this.menata = false; this.picu('anggota');
  }

  // ---------- kirim ----------
  /** Kejadian untuk semua orang lain. */
  kirim(...e) { if (this.ketua) this.siarkan(['a', this.n, ...e]); else this.pusat?.kirim(['a', ...e]); }
  /** Kejadian untuk satu orang. */
  kirimKe(n, ...e) { if (n === this.n) return; if (this.ketua) this.sambung.get(n)?.kirim(['a', this.n, ...e]); else this.pusat?.kirim(['u', n, ...e]); }
  /** Permintaan kepada ketua; bila saya ketuanya, langsung diproses. */
  minta(...e) { if (this.ketua) this.picu('minta', this.n, e); else this.pusat?.kirim(['M', ...e]); }
  pilihTokoh(t) { if (this.ketua) this.ubahTokoh(this.n, t); else { this.pilihan = t; this.pusat?.kirim(['t', t]); } }
  setMain(v) { if (this.ketua) this.ubahMain(this.n, v); else { const a = this.aku; if (a) a.main = v; this.pusat?.kirim(['m', +v]); } }
  /** Keadaan tokoh sendiri (biner), dikirim berkala. */
  kirimKeadaan(b) { if (this.ketua) this.keadaan.set(this.n, b); else this.pusat?.kirimCepat(b); }
  /** Ketua: gabungkan keadaan semua orang menjadi satu paket untuk tiap tamu. */
  bagikan(paksa = false) {
    const t = kini(); if (!this.ketua || !paksa && t - this.tKirim < 48) return; this.tKirim = t; for (const [n, s] of this.sambung) { let l = 0; for (const [k, b] of this.keadaan) if (k !== n) l += b.byteLength + 2; if (!l) continue; const o = new Uint8Array(l); let i = 0; for (const [k, b] of this.keadaan) if (k !== n) { o[i++] = k; o[i++] = b.byteLength; o.set(new Uint8Array(b.buffer ?? b), i); i += b.byteLength; } s.kirimCepat(o); } for (const [k, b] of this.keadaan) if (k !== this.n && !b.lihat) { b.lihat = true; this.picu('keadaan', k, b); } this.keadaan = new Map([...this.keadaan].filter(([k, b]) => k !== this.n && !b.basi && ((b.basi = true), false)));
  }
  bongkar(b) { const u = new Uint8Array(b); for (let i = 0; i + 2 <= u.length;) { const n = u[i], l = u[i + 1]; if (i + 2 + l > u.length) break; this.picu('keadaan', n, b.slice(i + 2, i + 2 + l)); i += 2 + l; } }

  // ---------- detak ----------
  jalankan() { clearInterval(this.jamKerja); this.tik = kini(); this.jamKerja = setInterval(() => this.detak(), 250); }
  detak() {
    const t = kini(), jeda = t - this.tik > 3000; this.tik = t; if (jeda) { for (const s of [...this.sambung.values(), this.pusat]) if (s) s.dengar = Math.max(s.dengar, t - DIAM + 2500); }
    if (this.ketua) { for (const [, s] of this.sambung) if (t - s.dengar > DIAM) s.akhiri(); for (const a of [...this.anggota.values()]) if (a.putus && a.n !== this.n && t - a.putus > TENGGANG) this.buang(a.n); if (t - (this.tHidup ?? 0) > 1500) { this.tHidup = t; this.siarkan(['h']); if ((this.kaliHidup = (this.kaliHidup ?? 0) + 1) % 2 === 0) this.siarkanDaftar(false); } if (jeda) setTimeout(() => this.periksaPindah(), 3000); if (document.hidden) this.bagikan(); }
    else if (this.pusat) { if (t - this.pusat.dengar > DIAM) { this.pusat.akhiri(); return; } if (t > this.tDetak) { this.ping = (this.ping ?? 0) + 1; this.tDetak = t + (this.ping < 6 ? 220 : 1500); this.pusat.kirim(['p', t]); } }
  }
}
