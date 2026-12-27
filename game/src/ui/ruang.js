// Ruang main bareng di layar: membuat ruang, masuk dengan kode, mengajak teman, daftar pemain, dan papan nama di atas kepala teman.
import * as THREE from 'three';
import { nama } from '../inti/tokoh.js';
import { WARNA } from '../aksi/efek.js';
import { kodeSah, rapikanKode } from '../jaring/sandi.js';
import { ikon } from './hud.js';

const $ = (s, e = document) => e.querySelector(s), RUMAH = 'https://zeedny15.github.io/jidni/geng-wimaya/', { hypot, max, min, round } = Math;
export const warnaTokoh = (id) => `rgb(${WARNA[id].map((v) => round(255 * min(1, v * .75 + .25))).join(' ')})`;
const disini = /(^|\.)github\.io$|^localhost$|^127\./.test(location.hostname), alamat = (kode) => { const u = new URL(disini ? location.pathname : RUMAH, disini ? location.origin : RUMAH); u.searchParams.set('ruang', kode); return u.href; };
const GALAT = {
  kode: 'Kodenya lima huruf atau angka, tanpa huruf I, O, L, dan angka 0 atau 1.', kosong: 'Ruang itu tidak ditemukan. Cek lagi kodenya, dan pastikan temanmu sedang membuka gamenya.', penuh: 'Ruangnya sudah penuh, delapan orang.', versi: 'Versi permainannya berbeda. Kalian berdua muat ulang halamannya, lalu coba lagi.',
  tembus: 'Ruangnya ketemu, tapi sambungan antar HP tidak tembus. Coba ganti jaringan, misalnya dari Wi-Fi ke paket data.', jaringan: disini ? 'Tidak bisa menghubungi layanan penghubung. Cek internetmu, lalu coba lagi.' : `Main bareng hanya jalan di link GitHub: ${RUMAH.slice(8)}`,
};

export class DialogRuang {
  /** alat: { ruang, bersama, obrolan, alihMic(), tokoh(), diLobi(), pilihMode(), siap() } */
  constructor(alat) { Object.assign(this, alat); this.d = $('#ruang'); this.isi = $('#ruang-isi'); this.galat = ''; this.sibuk = ''; this.kode = ''; this.ruang.on('cari', () => { if (!this.sibuk) return; const t = `Ruang ${this.kode} belum menjawab, masih dicari. Cek kodenya, dan minta temanmu membuka gamenya lagi.`; if (t !== this.sibuk) { this.sibuk = t; this.tulis(); } }); }
  get terbuka() { return this.d.open; }
  buka() { document.exitPointerLock?.(); this.galat = ''; this.tulis(); if (!this.d.open) this.d.showModal(); this.isi.scrollTop = 0; }
  tutup() { if (this.d.open) this.d.close(); }
  catatAlamat(kode) { if (!disini) return; try { const u = new URL(location.href); if (kode) u.searchParams.set('ruang', kode); else u.searchParams.delete('ruang'); history.replaceState(null, '', u); } catch { /* alamat tidak bisa diubah */ } }
  async buat() { await this.kerja('Membuat ruang…', () => this.ruang.buat(this.tokoh())); }
  async masuk(kode) { kode = rapikanKode(kode); this.kode = kode; if (!kodeSah(kode)) { this.galat = GALAT.kode; this.tulis(); return false; } return this.kerja(`Mencari ruang ${kode}…`, () => this.ruang.masuk(kode, this.tokoh())); }
  async kerja(t, f) {
    if (typeof RTCPeerConnection !== 'function') { this.galat = 'Peramban ini tidak mendukung main bareng. Pakai Safari atau Chrome yang baru.'; this.tulis(); return false; } this.sibuk = t; this.galat = ''; this.tulis(); let ok = false; try { ok = !!await f(); } catch (e) { if (e.message !== 'batal') this.galat = GALAT[e.message] ?? GALAT.jaringan; } this.sibuk = ''; if (ok) { this.catatAlamat(this.ruang.kode); this.siap(); } else if (this.galat && this.kode) this.catatAlamat(null); this.tulis(); return ok;
  }
  keluar() { this.ruang.keluar(); this.catatAlamat(null); this.kode = ''; this.tulis(); }
  async ajak(kode) { const url = alamat(kode), text = `Main bareng Geng Wimaya, yuk! Kode ruang: ${kode}`; if (navigator.share && matchMedia('(pointer: coarse)').matches) { try { await navigator.share({ title: 'Geng Wimaya', text, url }); return; } catch (e) { if (e.name === 'AbortError') return; } } window.open(`https://wa.me/?text=${encodeURIComponent(`${text}\n${url}`)}`, '_blank', 'noopener'); }
  async salin(kode, b) { let ok = true; try { await navigator.clipboard.writeText(alamat(kode)); } catch { ok = false; } b.textContent = ok ? 'Tersalin' : 'Gagal menyalin'; setTimeout(() => { b.textContent = 'Salin link'; }, 1800); }
  /** Teks pendek untuk tombol dan kepingan di layar. */
  ringkas() { const R = this.ruang; return this.bersama.ada ? `Ruang ${R.kode}, ${R.anggota.size} orang` : 'Main bareng'; }
  tulis() {
    const R = this.ruang, ada = this.bersama.ada, isi = this.isi, galat = this.galat ? `<p class="galat" role="alert">${this.galat}</p>` : ''; const lama = $('input', isi), ketik = lama && document.activeElement === lama; if (lama) this.kode = lama.value; $('h2', this.d).textContent = ada ? 'Ruangmu' : 'Main bareng';
    if (this.sibuk) { isi.innerHTML = `<article class="tunggu"><i></i><p role="status">${this.sibuk}</p><div class="tombol"><button data-t="batal">Batal</button></div></article>`; $('[data-t=batal]', isi).onclick = () => { this.sibuk = ''; this.ruang.tutup(); this.tulis(); }; return; }
    if (!ada) {
      isi.innerHTML = `${galat}<article><h3>Buat ruang</h3><p>Kamu dapat kode, lalu kirim ke teman-temanmu. Muat sampai delapan orang.</p><div class="tombol"><button class="utama" data-t="buat">Buat ruang</button></div></article><article><h3>Masuk dengan kode</h3><form><input name="kode" maxlength="9" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" enterkeyhint="go" aria-label="Kode ruang" placeholder="Kode"><button class="utama">Masuk</button></form></article><p class="kecil">Gratis dan tanpa akun. Sambungannya langsung antar HP, jadi yang satu ruang bisa saling melihat alamat jaringannya. Main dengan orang yang kamu kenal saja.</p>`;
      const n = $('input', isi); n.value = this.kode; n.oninput = () => { n.value = rapikanKode(n.value).slice(0, 5); }; $('form', isi).onsubmit = (e) => { e.preventDefault(); n.blur(); this.masuk(n.value); }; $('[data-t=buat]', isi).onclick = () => this.buat(); if (ketik) n.focus(); return;
    }
    const L = [...R.anggota.values()].sort((a, b) => a.n - b.n), lobi = this.diLobi(), ulang = R.status === 'menyambung ulang', O = this.obrolan, mic = O.mic, ketMic = O.galat || (mic === 'nyala' ? 'Mic-mu nyala, semua di ruang ini bisa mendengarmu. Kalau suaranya berdengung, pakai earphone.' : mic === 'minta' ? 'Izinkan mikrofon di pertanyaan yang muncul.' : 'Mic-mu mati. Teman yang mic-nya nyala tetap terdengar.'); const tandaMic = (a) => { const s = O.keadaan(a), n = nama(a.tokoh); return !s.mic || a.n === R.n ? `<i class="mic${s.mic ? ' nyala' : ''}" title="${s.mic ? 'Mic nyala' : 'Mic mati'}">${ikon(s.mic ? 'mic' : 'micMati')}</i>` : `<button class="mic nyala" data-bisu="${a.uid}" aria-pressed="${s.bisu}" aria-label="${s.bisu ? 'Dengarkan' : 'Bisukan'} ${n}">${ikon(s.bisu ? 'bisu' : 'suara')}</button>`; }, ketSuara = (a) => { const s = O.keadaan(a); return s.mic && a.n !== R.n && !s.tembus ? (s.sulit ? 'suara belum tembus' : 'menyambung suara') : a.main ? 'di kampus' : 'di lobi'; };
    isi.innerHTML = `${ulang ? '<p class="galat" role="status">Sambungan terputus. Mencoba menyambung lagi…</p>' : ''}<article class="kodenya"><div><span>Kode ruang</span><b>${R.kode}</b></div><div class="tombol"><button class="utama" data-t="ajak">Ajak teman</button><button data-t="salin">Salin link</button></div></article><article><div class="kepala"><h3>${L.length} dari 7 orang</h3><button data-t="mic" data-mic="${mic}" aria-pressed="${mic === 'nyala'}">${ikon(mic === 'nyala' ? 'mic' : 'micMati')}${{ mati: 'Nyalakan mic', minta: 'Menunggu izin…', nyala: 'Matikan mic' }[mic]}</button></div><p class="kecil${O.galat ? ' awas' : ''}"${O.galat ? ' role="alert"' : ''}>${ketMic}</p><ul>${L.map((a) => `<li data-id="${a.tokoh}"${a.n === R.n ? ' data-aku' : ''} style="--w:${warnaTokoh(a.tokoh)}"><b>${nama(a.tokoh)}</b><span>${a.n === R.n ? 'Kamu' : ''}</span><em>${a.putus ? 'terputus' : ketSuara(a)}</em>${tandaMic(a)}</li>`).join('')}</ul>${L.length < 2 ? '<p>Sehabis mengirim link, kembali ke game ini supaya temanmu bisa masuk.</p>' : ''}</article><div class="tombol akhir"><button class="utama" data-t="lanjut">${lobi ? 'Pilih karakter' : 'Pilih permainan'}</button><button data-t="keluar">Keluar dari ruang</button></div>`;
    $('[data-t=mic]', isi).onclick = () => this.alihMic(); for (const b of isi.querySelectorAll('[data-bisu]')) b.onclick = () => O.bisukan(b.dataset.bisu); $('[data-t=ajak]', isi).onclick = () => this.ajak(R.kode); $('[data-t=salin]', isi).onclick = (e) => this.salin(R.kode, e.currentTarget); $('[data-t=lanjut]', isi).onclick = () => { this.tutup(); if (!lobi) this.pilihMode(); }; $('[data-t=keluar]', isi).onclick = () => this.keluar();
  }
}

/** Nama teman di atas kepalanya. Yang jauh diberi jarak, dan di mode tertentu hanya tampak bila orangnya terlihat. */
export class PapanNama {
  constructor({ el, F, kam, badan }) { this.el = el; this.F = F; this.kam = kam; this.badan = badan; this.d = new Map(); this.v = new THREE.Vector3(); this.k = 0; this.sinar = new F.RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 1 }); }
  /** daftar: tokoh teman; aturan(a): 'tampak' (selalu), 'lihat' (bila tidak terhalang), atau null (sembunyi). */
  perbarui(daftar, aturan, W, H, bicara) {
    this.k++; const o = this.kam.position; let i = 0; for (const [a, t] of this.d) if (!daftar.includes(a)) { t.n.remove(); this.d.delete(a); }
    for (const a of daftar) {
      i++; let t = this.d.get(a); if (!t) { const n = document.createElement('div'); n.style.setProperty('--w', warnaTokoh(a.id)); n.innerHTML = `<b>${nama(a.id)}</b><span></span><i></i>`; this.el.append(n); t = { n, jarak: -1, hp: -1, lihat: true, tampil: null }; this.d.set(a, t); }
      const at = aturan(a), y = a.y + (a.naik ? 1.95 : 2.08) * (a.skala ?? 1), v = this.v.set(a.x, y, a.z), j = v.distanceTo(o); let ok = !!at && a.o.akar.visible && !(at === 'lihat' && j > 90);
      if (ok && at === 'lihat') { if ((this.k + i * 3) % 9 === 0) { const s = this.sinar, d = max(j, .01); Object.assign(s.origin, { x: o.x, y: o.y, z: o.z }); Object.assign(s.dir, { x: (a.x - o.x) / d, y: (y - .5 - o.y) / d, z: (a.z - o.z) / d }); t.lihat = !this.F.dunia.castRay(s, max(.1, j - .8), true, undefined, undefined, undefined, this.badan); } ok = t.lihat; } else t.lihat = true;
      v.project(this.kam); ok &&= v.z < 1 && Math.abs(v.x) < 1.02 && Math.abs(v.y) < 1.05; if (ok !== t.tampil) { t.tampil = ok; t.n.hidden = !ok; } if (!ok) continue; const b = !!bicara?.has(a.id); if (b !== t.b) { t.b = b; t.n.classList.toggle('bicara', b); } t.n.style.transform = `translate(${((v.x * .5 + .5) * W).toFixed(1)}px,${((.5 - v.y * .5) * H).toFixed(1)}px) translate(-50%,-100%)`; const m = j > 45 ? round(j / 5) * 5 : 0; if (m !== t.jarak) { t.jarak = m; t.n.children[1].textContent = m ? `${m} m` : ''; } const h = round(max(0, a.hp / a.hpMaks) * 40); if (h !== t.hp) { t.hp = h; t.n.style.setProperty('--n', h / 40); }
    } void hypot;
  }
  bersih() { for (const t of this.d.values()) t.n.remove(); this.d.clear(); }
}
