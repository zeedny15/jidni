// Dialog "Mau main apa?": memilih mode bermain, atau berhenti dari mode yang sedang berjalan.
import { jam } from '../mode/pengatur.js';
const $ = (s, e = document) => e.querySelector(s);

export class DialogMode {
  /** daftar(): kartu mode [{ id, judul, ket, pilih: [{ k, nilai: [[id, teks]] }], tombol: [[teks, (pilihan) => void]], isi }]; kini(): tombol selagi sebuah mode berjalan. */
  constructor({ daftar, kini }) { this.d = $('#mode'); this.isi = $('#mode-isi'); this.daftar = daftar; this.kini = kini; this.pilihan = {}; }
  get terbuka() { return this.d.open; }
  buka() { document.exitPointerLock?.(); this.tulis(); if (!this.d.open) this.d.showModal(); this.isi.scrollTop = 0; }
  tutup() { if (this.d.open) this.d.close(); }
  tulis() {
    const K = this.kini(); $('h2', this.d).textContent = K ? K.judul : 'Mau main apa?'; if (K) { this.isi.innerHTML = `<article><p>${K.ket}</p><div class="tombol">${K.tombol.map(([t], i) => `<button data-i="${i}"${i ? '' : ' class="utama"'}>${t}</button>`).join('')}</div></article>${K.isi ?? ''}`; this.isi.querySelectorAll('[data-i]').forEach((b) => { b.onclick = () => { this.tutup(); K.tombol[+b.dataset.i][1](); }; }); K.pasang?.(this.isi); return; }
    const L = this.daftar(); this.isi.innerHTML = L.map((q, n) => `<article data-n="${n}"><h3>${q.judul}</h3><p>${q.ket}</p>${(q.pilih ?? []).map((g) => { const kini = this.pilihan[q.id + g.k] ??= g.nilai[0][0]; return `<div class="pilih" role="radiogroup" aria-label="${g.nama}">${g.nilai.map(([id, t]) => `<button role="radio" aria-checked="${id === kini}" data-k="${g.k}" data-v="${id}">${t}</button>`).join('')}</div>`; }).join('')}${q.isi ?? ''}<div class="tombol">${q.tombol.map(([t], i) => `<button data-i="${i}"${i ? '' : ' class="utama"'}>${t}</button>`).join('')}</div></article>`).join('');
    this.isi.querySelectorAll('article').forEach((e) => { const q = L[+e.dataset.n]; e.querySelectorAll('.pilih button').forEach((b) => { b.onclick = () => { this.pilihan[q.id + b.dataset.k] = b.dataset.v; b.parentElement.querySelectorAll('button').forEach((c) => c.setAttribute('aria-checked', c === b)); }; }); e.querySelectorAll('[data-i]').forEach((b) => { b.onclick = () => { const o = Object.fromEntries((q.pilih ?? []).map((g) => [g.k, this.pilihan[q.id + g.k]])); if (q.tombol[+b.dataset.i][1](o, e) !== false) this.tutup(); }; }); q.pasang?.(e); });
  }
}
export { jam };
