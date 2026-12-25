// Pengatur permainan online: ketua memutuskan mulainya, semua HP memakai aba-aba yang sama, lalu tiap orang boleh keluar kapan saja.
import { nama } from '../inti/tokoh.js';

export const JUDUL = { balap: 'Balapan', umpet: 'Petak umpet', serang: 'Saling serang' };
const SELA = { balap: 5.6, umpet: 1.2, serang: 5.6 }, SEMBUNYI = 22;

export class Permainan {
  /** alat: { ruang, daring, mode, isi: { balap, umpet, serang }, geng, pesan, pulihDunia, bersiap(), pilihMode(), saatBerubah() } */
  constructor(alat) {
    Object.assign(this, alat); this.kini = null; this.ikut = false; this.no = 0; const { ruang: R, daring: D } = this;
    R.on('minta', (n, [k, ...e]) => { if (k === 'mode') this.putuskan(n, ...e); }); R.on('pergi', (a) => this.lepas(a.n)); R.on('status', (s) => { if (s === 'kosong') { this.kini = null; if (this.ikut) { this.ikut = false; this.mode.berhenti(); } } });
    D.terima('!mode', (n, d) => { if (n === R.nKetua) this.pasang(d); }); D.terima('!stop', (n, id) => { if (this.kini?.id === id && (n === R.nKetua || n === this.kini.oleh)) this.hentikan(`${this.siapa(n)} menghentikan permainan.`); }); D.terima('!lepas', (n, id) => { if (this.kini?.id === id) this.lepas(n); }); D.terima('!beres', (n, id) => { if (this.kini?.id === id) this.kini.beres.add(n); }); D.terima('!kata', (n, t) => { if (n === R.nKetua) this.kata(t); });
    D.terima('m', (n, id, ...e) => { if (this.ikut && id === this.kini?.id) this.mode.kini?.terima?.(n, ...e); });
    R.on('datang', (a) => { if (R.ketua && this.kini) R.kirimKe(a.n, '!mode', this.potret()); });
    this.mode.saatBerubah = () => { if (this.mode.kini || !this.ikut) return; this.ikut = false; const K = this.kini; if (!K) return; R.kirim('!lepas', K.id); this.lepas(R.n); };
  }
  siapa(n) { const t = this.daring.tokohDi(n); return t ? nama(t) : 'Temanmu'; }
  kata(t) { this.pesan(String(t).slice(0, 120), 3.2); const M = this.mode.kini; if (M?.fase === 'usai') { M.tampil = false; M.tHasil = 2.4; } }

  // ---------- memulai ----------
  minta(nm, opsi = {}) { const M = this.mode.kini; if (M?.fase === 'usai') { M.tampil = false; M.tHasil = 6; } this.ruang.minta('mode', nm, opsi); }
  /** Ketua: periksa lalu umumkan ke semua orang. */
  putuskan(n, nm, opsi) {
    const { ruang: R, daring: D } = this, tolak = (t) => { if (n === R.n) this.kata(t); else R.kirimKe(n, '!kata', t); }; if (!JUDUL[nm]) return; const K = this.kini; if (K && [...K.masih].some((q) => !K.beres.has(q))) { tolak(`${JUDUL[K.nama]} masih berjalan. Tunggu sampai selesai.`); return; }
    const P = D.pemain().filter((a) => !a.putus); if (P.length < 2) { tolak('Butuh paling sedikit dua orang di kampus. Tunggu temanmu menekan Main dulu.'); return; } if (!P.some((a) => a.n === n)) return;
    const urut = P.map((a) => a.n); for (let i = urut.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [urut[i], urut[j]] = [urut[j], urut[i]]; } const o = opsi && typeof opsi === 'object' ? opsi : {}, d = { id: `${R.masa}.${R.n}.${++this.no}`, nama: nm, o: { motor: o.motor === 'vespa' ? 'vespa' : 'motor', peran: ['acak', 'jaga'].includes(o.peran) ? o.peran : 'acak', lama: +o.lama === 5 ? 5 : 3 }, t0: R.jam() + SELA[nm] + (nm === 'umpet' ? SEMBUNYI : 0), ikut: urut, tokoh: urut.map((q) => D.tokohDi(q)), oleh: n }; if (nm === 'balap' && d.o.motor === 'vespa') d.vespa = urut.includes(o.vespa) ? o.vespa : n;
    if (nm === 'umpet') { const L = P.map((a) => a.n), i = L.findIndex((q) => q > (this.jagaLalu ?? -1)); d.jaga = d.o.peran === 'jaga' ? n : this.jagaLalu === undefined ? urut[0] : L[i < 0 ? 0 : i]; this.jagaLalu = d.jaga; }
    R.kirim('!mode', d); this.pasang(d);
  }
  pasang(d) {
    const { ruang: R, daring: D } = this; if (!d || !JUDUL[d.nama] || !Array.isArray(d.ikut) || !Array.isArray(d.tokoh) || !d.o || !Number.isFinite(d.t0)) return; this.ikut = false; this.kini = { ...d, masih: new Set(d.masih ?? d.ikut), beres: new Set(d.beres ?? []) }; this.jagaLalu = d.jaga ?? this.jagaLalu; this.sah();
    if (D.main && !d.susulan) { D.lepasSemua(); if (d.ikut.includes(R.n) && this.kini?.masih.has(R.n)) { this.bersiap(); this.mode.berhenti(true); this.ikut = true; this.mode.mulai(this.isi[d.nama], { ...d.o, daring: this.alat(d) }); } else if (this.kini) { this.pesan(`${JUDUL[d.nama]} dimulai. Kamu ikut ronde berikutnya.`, 3.2); this.pulihDunia(); if (d.nama === 'balap') this.isi.balap.sewakan(d); } } this.saatBerubah();
  }
  /** Buang peserta yang sudah tidak ada di ruang. */
  sah() { const K = this.kini; if (!K) return; for (const n of [...K.masih]) if (!this.ruang.anggota.has(n)) K.masih.delete(n); if (!K.masih.size) this.kini = null; }
  alat(d) {
    const { ruang: R, daring: D } = this, id = (n) => d.tokoh[d.ikut.indexOf(n)], ikut = d.ikut.filter((n) => D.tokohDi(n) === id(n) && (n === R.n || D.jauh.has(n)));
    return { d, nomor: ikut, ikut: ikut.map(id), saya: R.n, penjaga: d.jaga !== undefined ? id(d.jaga) : null, petak: (t) => d.tokoh.indexOf(t), nomorDari: (t) => d.ikut[d.tokoh.indexOf(t)], oleh: d.oleh, jam: () => R.jam() - d.t0, kirim: (...e) => R.kirim('m', d.id, ...e), kirimKe: (n, ...e) => R.kirimKe(n, 'm', d.id, ...e), jauh: (n) => D.jauh.get(n) ?? null, ada: (n) => n === R.n || D.jauh.has(n) && (this.kini?.id !== d.id || this.kini.masih.has(n)), beres: () => { if (this.kini?.id !== d.id) return; this.kini.beres.add(R.n); R.kirim('!beres', d.id); },
      tombol: [['Main lagi', () => this.minta(d.nama, { ...d.o, peran: 'acak', vespa: d.vespa })], ['Ganti permainan', () => { this.mode.berhenti(true); setTimeout(() => this.pilihMode()); }], ['Jelajah bebas', () => this.mode.berhenti()]] };
  }

  // ---------- selesai ----------
  lepas(n) { const K = this.kini; if (!K) return; K.masih.delete(n); K.beres.delete(n); if (!K.masih.size) this.kini = null; this.mode.kini?.saatAnggota?.(); this.saatBerubah(); }
  hentikan(t) { const saya = this.ikut; this.kini = null; this.ikut = false; if (saya) this.mode.berhenti(); this.pesan(t, 2.8); this.saatBerubah(); }
  hentikanSemua() { const K = this.kini; if (!K) return; this.ruang.kirim('!stop', K.id); this.hentikan('Permainan dihentikan untuk semua.'); }
  get bolehHentikan() { return !!this.kini && (this.ruang.ketua || this.kini.oleh === this.ruang.n); }
  /** Untuk orang yang baru datang. */
  potret() { const K = this.kini; return K ? { ...K, masih: [...K.masih], beres: [...K.beres], susulan: true } : null; }
}
