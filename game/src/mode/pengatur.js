// Pengatur mode bermain: jelajah bebas, balapan, petak umpet, dan mode daring memakai papan nilai, aba-aba, dan hasil yang sama.
const $ = (s) => document.querySelector(s), { floor, max } = Math;
/** 92.43 menjadi "1:32,4". */
export const jam = (t, d = 1) => { if (!(t < 1e6)) return 'belum ada'; t = max(0, t); const k = 10 ** d, n = floor(t * k + 1e-6), s = floor(n / k); return `${floor(s / 60)}:${String(s % 60).padStart(2, '0')}${d ? ',' + String(n % k).padStart(d, '0') : ''}`; };
export const simpanan = { baca: (k, a) => { try { return JSON.parse(localStorage.getItem(k)) ?? a; } catch { return a; } }, tulis: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* penyimpanan peramban tidak tersedia */ } } };

export class Pengatur {
  /** alat: semua bagian permainan yang boleh dipakai sebuah mode. */
  constructor(alat) { this.alat = alat; this.kini = null; $('#skor').addEventListener('cancel', (e) => e.preventDefault()); this.nilai = new Map(); this.el = { papan: $('#papan'), besar: $('#papan-besar'), ket: $('#papan-ket'), isi: $('#papan-isi'), aba: $('#aba'), skor: $('#skor') }; }
  get nama() { return this.kini?.nama ?? null; }
  isi(k, v, f) { if (this.nilai.get(k) === v) return; this.nilai.set(k, v); f(v); }
  /** Mulai sebuah mode. Yang lama dibereskan dulu, jalan dan kampus dirapikan. */
  mulai(mode, opsi = {}) { this.berhenti(true); this.alat.rapikan(); this.kini = mode; this.alat.m.tenang = !!mode.tanpaSerang; if (mode.tombolTurun) $('[data-s=turun2]').textContent = mode.tombolTurun; if (mode.nama === 'umpet') { const b = $('#aksi [data-s=turun]'); b.textContent = 'Jongkok'; b.disabled = false; } this.nilai.clear(); $('#hud').classList.add('mode', 'm-' + mode.nama); this.el.papan.hidden = false; mode.atur = this; mode.mulai(opsi); this.saatBerubah?.(); }
  berhenti(diam = false) { const m = this.kini; if (!m) return; this.kini = null; this.alat.m.tenang = false; $('[data-s=turun2]').textContent = 'Turun'; if (m.nama === 'umpet') { const b = $('#aksi [data-s=turun]'); b.textContent = 'Turun'; b.disabled = true; } m.selesai(); $('#hud').classList.remove('mode', 'm-' + m.nama); this.el.papan.hidden = true; this.aba(''); if (this.el.skor.open) this.el.skor.close(); if (!diam) this.alat.usai?.(m); this.saatBerubah?.(); }
  perbarui(dt) { this.kini?.perbarui(dt); if (this.tAba > 0 && (this.tAba -= dt) <= 0) this.aba(''); }
  /** Papan di kiri atas: teks besar, keterangan, dan baris [label, nilai, tanda]. */
  papan(besar, ket, baris) { const { el } = this; this.isi('b', besar, (t) => { el.besar.innerHTML = t; }); this.isi('k', ket, (t) => { el.ket.textContent = t; }); this.isi('i', baris.map((q) => q.join('|')).join('/'), () => { el.isi.innerHTML = baris.map(([a, b, c]) => `<li${c ? ` class="${c}"` : ''}><span>${a}</span><b>${b}</b></li>`).join(''); }); }
  /** Teks besar di tengah layar: hitungan mundur atau peringatan. */
  aba(t, lama = 0, ket = '') { const e = this.el.aba; if (!t) { e.hidden = true; e.dataset.t = ''; this.tAba = 0; return; } this.tAba = lama; if (e.dataset.t === t + ket && !e.hidden) return; e.dataset.t = t + ket; e.innerHTML = `<b>${t}</b>${ket ? `<span>${ket}</span>` : ''}`; e.hidden = false; e.classList.remove('masuk'); void e.offsetWidth; e.classList.add('masuk'); }
  /** Dialog hasil. baris: [nama, nilai, keterangan, warna, saya]; tombol: [[teks, tindakan], ...]. */
  skor(judul, ket, baris, tombol) { document.exitPointerLock?.(); const d = this.el.skor; d.innerHTML = `<h2>${judul}</h2><p>${ket}</p><ol>${baris.map(([a, b, c, w, s]) => `<li class="${s ? 'saya' : ''}" style="--w:${w ?? 'var(--krem)'}"><span>${a}</span><em>${c ?? ''}</em><b>${b}</b></li>`).join('')}</ol><div>${tombol.map(([t], i) => `<button data-i="${i}">${t}</button>`).join('')}</div>`; d.querySelectorAll('button').forEach((b) => { b.onclick = () => { d.close(); tombol[+b.dataset.i][1](); }; }); if (!d.open) d.showModal(); }
}
