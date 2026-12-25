// Tampilan obrolan suara: tombol mic di mana-mana, siapa yang sedang bicara, dan pesan saat ada yang menyalakan mic.
import { nama } from '../inti/tokoh.js';
import { ikon } from './hud.js';
import { warnaTokoh } from './ruang.js';

const $ = (s) => document.querySelector(s);

export class PapanSuara {
  /** alat: { obrolan, ruang, sentuh, pesan(teks, lama), diLobi(), dialog } */
  constructor(alat) {
    Object.assign(this, alat); const o = this.obrolan; this.tombol = [...document.querySelectorAll('[data-aksi=mic]')]; this.el = $('#bicara');
    o.saatUbah = () => this.tulis(); o.saatBicara = () => this.tandai(); o.saatNyala = (a) => { if (!this.diLobi()) this.pesan(`${nama(a.tokoh)} menyalakan mic.${o.hidup || this.diajak ? '' : this.sentuh ? ' Ketuk ikon mic untuk ikut ngobrol.' : ' Tekan Y untuk ikut ngobrol.'}`, 3); this.diajak = true; };
    o.saatGalat = (t) => { if (this.dialog.terbuka) return; if (this.diLobi()) this.dialog.buka(); else this.pesan(t, 5); }; this.tulis();
  }
  async alih() { const o = this.obrolan, dulu = o.mic; if (!o.bisa) return; const ok = await o.alih(); if (this.dialog.terbuka || this.diLobi()) return; if (ok) this.pesan('Mic nyala. Semua di ruang ini bisa mendengarmu.', 2.6); else if (dulu === 'nyala') this.pesan('Mic mati.', 1.5); }
  tulis() {
    const o = this.obrolan, ada = o.bisa, t = { mati: 'Nyalakan mic', minta: 'Menunggu izin mic', nyala: 'Matikan mic' }[o.mic]; for (const b of this.tombol) { b.hidden = !ada; b.dataset.mic = o.mic; b.setAttribute('aria-label', t); if (b.classList.contains('ikon')) b.innerHTML = ikon(o.hidup ? 'mic' : 'micMati'); else b.innerHTML = `Mic ${o.hidup ? 'nyala' : 'mati'} <kbd>Y</kbd>`; }
    if (this.dialog.terbuka && !this.dialog.sibuk) this.dialog.tulis(); this.tandai();
  }
  /** Hanya mengganti tanda, tanpa menulis ulang halamannya. */
  tandai() {
    const o = this.obrolan, S = o.siapa; for (const b of this.tombol) b.classList.toggle('bicara', o.akuBicara); const isi = [...S].map((id) => `<b style="--w:${warnaTokoh(id)}">${nama(id)}</b>`).join(''); if (isi !== this.isi) { this.isi = isi; this.el.innerHTML = isi && ikon('gelombang') + isi; }
    for (const b of document.querySelectorAll('#lobi-daftar button, #geng button')) b.classList.toggle('bicara', S.has(b.dataset.id)); for (const li of document.querySelectorAll('#ruang li[data-id]')) li.classList.toggle('bicara', S.has(li.dataset.id) || li.dataset.aku !== undefined && o.akuBicara);
  }
}
