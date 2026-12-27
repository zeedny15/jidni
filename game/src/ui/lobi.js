// Lobi: delapan teman berbaris di depan Menara Wimaya. Tokoh yang dipilih maju ke depan membawa senjata andalannya,
// panel di sampingnya menerangkan keahliannya, dan permainan baru dimulai setelah tombol Main ditekan.
import * as THREE from 'three';
import { TOKOH, ukuran } from '../inti/tokoh.js';
import { pasangSenjata, SENJATA } from '../aksi/senjata.js';
import { sinarMata, WARNA } from '../aksi/efek.js';

const $ = (s) => document.querySelector(s), { sin, cos, atan2, hypot, min, max, exp, tan, PI } = Math, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), beda = (a, b) => { const d = b - a; return atan2(sin(d), cos(d)); }, halus = (x) => { x = min(1, max(0, x)); return x * x * (3 - 2 * x); };
const NAMA = { ...Object.fromEntries(SENJATA), bom: 'Bom energi' }, css = (w) => `rgb(${w.map((v) => Math.round(255 * min(1, v * .75 + .25))).join(' ')})`;
const POSE = ['blaster', 'busur', 'roket'];
// peragaan laser: arah sinar terhadap badan (x menoleh, y naik) dan kuatnya pada detik ke-u; awal = kepala menoleh lebih dulu
const LASER = { x: -.62, y: -.05 }, sinar = (u, awal = 0) => halus((u - .45 + awal) / .15) * (1 - halus((u - 1.6 - awal) / .2));

export class Lobi {
  /** tinggi(x, z): permukaan paving yang terlihat; pusat: titik peta barisan; arah: sudut (radian, searah jarum jam dari utara) ke kamera. */
  constructor({ geng, kam, efek, suara, serang, P, ikon, kanvas, pusat, arah, tinggi, main, terpakai, saatPilih, teksMain }) {
    Object.assign(this, { geng, kam, efek, suara, serang, P, ikon, tinggi, main, terpakai, saatPilih, teksMain }); this.aktif = false; this.id = null; this.putar = 0; this.waktu = 0; this.maju = V(sin(arah), 0, -cos(arah)); this.kanan = V(cos(arah), 0, sin(arah)).negate(); this.O = V(pusat[0], 0, -pusat[1]); this.hadap = atan2(this.maju.x, this.maju.z);
    this.kP = V(); this.kT = V(); this.fov = 34; this.gerak = new Map(); this.bola = serang.buatBom(); this.bola.scale.setScalar(.62); this.bola.visible = false; geng.scene.add(this.bola);
    geng.baris((i, n) => { const q = i - (n - 1) / 2, x = this.O.x + this.kanan.x * q * .94 - this.maju.x * (i % 2) * .34, z = this.O.z + this.kanan.z * q * .94 - this.maju.z * (i % 2) * .34; return [x, -z, this.hadap]; });
    $('#lobi-daftar').innerHTML = geng.ada.map((id) => `<button role="radio" aria-checked="false" data-id="${id}" style="--w:${css(WARNA[id])}" aria-label="${TOKOH[id].nama}, ${TOKOH[id].gelar}"><canvas width="144" height="144" hidden></canvas><b>${TOKOH[id].pendek ? TOKOH[id].nama.replace(TOKOH[id].pendek, '').trim().replace(/.+/, '<span>$& </span>') + TOKOH[id].pendek : TOKOH[id].nama}</b></button>`).join('');
    this.kartu = [...document.querySelectorAll('#lobi-daftar button')]; this.kartu.forEach((b) => { b.onclick = () => { this.pilih(b.dataset.id); this.saatPilih?.(this.id); b.blur(); }; b.ondblclick = () => this.mulai(); }); $('#lobi-main').onclick = () => this.mulai();
    let x = null; kanvas.addEventListener('pointerdown', (e) => { if (this.aktif) x = e.clientX; }); addEventListener('pointermove', (e) => { if (x === null || !this.aktif) return; this.putar += (e.clientX - x) * .011; x = e.clientX; }); for (const v of ['pointerup', 'pointercancel']) addEventListener(v, () => { x = null; });
    addEventListener('keydown', (e) => { if (!this.aktif || document.querySelector('dialog[open]')) return; const L = geng.ada.filter((q) => q === this.id || !this.terpakai?.(q)), n = L.length, i = L.indexOf(this.id), ke = (id) => { this.pilih(id); this.saatPilih?.(this.id); }; if (e.code === 'ArrowRight' || e.code === 'KeyD') ke(L[(i + 1) % n]); else if (e.code === 'ArrowLeft' || e.code === 'KeyA') ke(L[(i + n - 1) % n]); else if (/^Digit[1-8]$/.test(e.code)) ke('P' + e.code[5]); else if (e.code === 'Enter' && document.activeElement?.tagName !== 'BUTTON') this.mulai(); });
  }
  /** Potret wajah untuk kartu, diambil dari model 3D-nya sendiri. */
  potret(renderer, gambar) {
    const { kam } = this, W = renderer.domElement.width, H = renderer.domElement.height; for (const a of this.geng.daftar) { const h = a.o.t?.head; if (!h) continue; a.o.akar.updateMatrixWorld(true); const p = h.getWorldPosition(V()), s = min(W, H); p.y += .068; kam.position.copy(p).addScaledVector(this.maju, 1.5); kam.position.y += .03; kam.lookAt(p); kam.fov = 2 * atan2(.178 * H / s, 1.5) * 180 / PI; kam.updateProjectionMatrix(); gambar(p); const c = this.kartu.find((b) => b.dataset.id === a.id).firstElementChild; c.getContext('2d').drawImage(renderer.domElement, (W - s) / 2, (H - s) / 2, s, s, 0, 0, c.width, c.height); c.hidden = false; }
  }
  buka(id = this.id ?? this.geng.ada[0]) {
    this.aktif = true; this.gerak.clear(); for (const a of this.geng.daftar) { this.geng.taruh(a.id); a.o.akar.visible = true; a.o.akar.scale.setScalar(1); pasangSenjata(a, 'laser'); } this.id = null; $('#lobi').hidden = false; this.pilih(id, true); this.kamera(-1);
  }
  tutup() { this.aktif = false; this.bola.visible = false; $('#lobi').hidden = true; }
  /** Tandai tokoh yang sudah dipakai teman satu ruang. */
  tandai() { for (const b of this.kartu) { const v = !!this.terpakai?.(b.dataset.id); b.disabled = v; b.classList.toggle('dipakai', v); } if (this.id) $('#lobi-main').textContent = this.teksMain(this.id); }
  mulai() { if (!this.aktif || !this.id || this.terpakai?.(this.id)) return; const id = this.id; this.main(id); }
  pilih(id, langsung = false) {
    if (id === this.id || !this.geng.anggota[id] || this.terpakai?.(id)) return; const lama = this.geng.anggota[this.id]; if (lama) pasangSenjata(lama, 'laser'); this.id = id; this.putar = 0; this.tiba = false; this.tAksi = 0; const t = TOKOH[id], a = this.geng.anggota[id]; pasangSenjata(a, t.andalan); if (langsung) { const k = this.tuju(id); Object.assign(a, { x: k.x, z: k.z, hadap: this.hadap }); } else this.suara.pilih();
    this.kartu.forEach((b) => b.setAttribute('aria-checked', b.dataset.id === id)); const w = css(WARNA[id]); $('#lobi').style.setProperty('--w', w); $('#lobi-id').textContent = t.nama; $('#lobi-gelar').textContent = t.gelar; $('#lobi-baju').textContent = t.baju;
    $('#lobi-ahli').innerHTML = [[t.andalan, 'Senjata andalan', NAMA[t.andalan], t.bonus], ['jurus', 'Jurus khas', t.jurus, t.ketJurus], ['ahli', 'Keahlian', t.ahli, '']].map(([i, q, n, k]) => `<li>${this.ikon(i)}<div><span>${q}</span><b>${n}</b>${k ? `<p>${k}</p>` : ''}</div></li>`).join('');
    $('#lobi-ukuran').innerHTML = ukuran(id).map(([n, v]) => `<dt>${n}</dt><dd aria-label="${Math.round(v * 100)} persen"><i style="--n:${v.toFixed(3)}"></i></dd>`).join(''); $('#lobi-main').textContent = this.teksMain(id);
  }
  tuju(id) { const k = this.geng.kursi[id]; if (id !== this.id) return { x: k.x, z: k.z }; return { x: this.O.x + this.maju.x * 1.75, z: this.O.z + this.maju.z * 1.75 }; }
  tegak() { return innerWidth < innerHeight * .95; }
  /** Bingkai kamera: tokoh terpilih di sisi kiri layar mendatar, atau di bagian atas layar tegak. */
  kamera(dt) {
    const T = this.tuju(this.id), y0 = this.tinggi(T.x, T.z), as = innerWidth / innerHeight, tegak = this.tegak(), hv = tegak ? 4.05 : 2.42, J = hv / 2 / tan(this.fov * PI / 360), y = y0 + (tegak ? -.02 : .84), geser = tegak ? 0 : hv * as * .225, a = -.14 + sin(this.waktu * .22) * .02;
    const d = V(this.maju.x * cos(a) + this.kanan.x * sin(a), .035, this.maju.z * cos(a) + this.kanan.z * sin(a)).normalize(), kn = V(-d.z, 0, d.x).normalize(), c = V(T.x, y, T.z).addScaledVector(kn, -geser), p = c.clone().addScaledVector(d, J), f = dt < 0 ? 1 : 1 - exp(-dt * 5); this.kP.lerp(p, f); this.kT.lerp(c, f); this.kam.position.copy(this.kP); this.kam.position.y = max(this.kam.position.y, this.tinggi(this.kP.x, this.kP.z) + .25); this.kam.lookAt(this.kT); if (this.kam.fov !== this.fov) { this.kam.fov = this.fov; this.kam.updateProjectionMatrix(); }
  }
  perbarui(dt) {
    this.waktu += dt; this.kamera(dt); const P = this.kam.position;
    for (const a of this.geng.daftar) {
      const terpilih = a.id === this.id, k = this.tuju(a.id), dx = k.x - a.x, dz = k.z - a.z, d = hypot(dx, dz), g = this.gerak.get(a.id) ?? { v: 0 }; this.gerak.set(a.id, g); const mau = d > .03 ? min(2.7, d * 3.2 + .25) : 0; g.v += (mau - g.v) * min(1, dt * 9); if (d > .001) { const l = min(d, g.v * dt); a.x += dx / d * l; a.z += dz / d * l; } if (d < .03) g.v = 0;
      const lihat = atan2(P.x - a.x, P.z - a.z), h = d > .35 ? atan2(dx, dz) : terpilih ? lihat + .10 + this.putar : this.hadap; a.hadap += beda(a.hadap, h) * min(1, dt * (d > .35 ? 9 : 7)); a.y = this.tinggi(a.x, a.z);
      const s = beda(a.hadap, lihat), jauh = hypot(P.x - a.x, P.z - a.z), sampai = terpilih && d < .12; if (sampai && !this.tiba) { this.tiba = true; this.tAksi = 0; this.efek.cincin(a.x, a.y, a.z, 1.7, .55, WARNA[a.id], .8); } if (terpilih && this.tiba) this.tAksi += dt;
      const senj = TOKOH[a.id].andalan, pose = terpilih && POSE.includes(senj) ? senj : null, t = this.tAksi, bidik = sampai && pose && t > .25 && (t % 9) < 2.6;
      a.o.akar.position.set(a.x, a.y, a.z); a.o.akar.rotation.y = a.hadap; a.o.perbarui(dt, { laju: d > .03 ? g.v : 0, pose, bidik: !!bidik, pitch: 0, senjata: terpilih && ['pedang', 'palu', 'busur', 'blaster', 'bom'].includes(senj), tarik: senj === 'busur' && bidik ? halus((t % 9 - .6) / 1) * (t % 9 < 2.2 ? 1 : 0) : 0, kepala: terpilih && sampai && senj === 'laser' && sinar(t % 9, .25) > .01 ? { x: -LASER.y, y: LASER.x } : !bidik && Math.abs(s) < 1.3 ? { x: -atan2(P.y - a.y - 1.62, max(jauh, 1)) * .8, y: s } : { x: 0, y: 0 } });
      if (terpilih) { pasangSenjata(a, senj); this.gaya(a, senj, t, dt, sampai); this.efek.cahaya({ x: a.x + this.maju.x * 1.5 - this.kanan.x * .9, y: a.y + 2.3, z: a.z + this.maju.z * 1.5 - this.kanan.z * .9 }, 4.2, [1, .90, .80], .16); } // cahaya senja lembut di wajahnya
    }
  }
  /** Peragaan singkat tiap senjata sesudah tokoh tiba di depan, lalu diulang sesekali. */
  gaya(a, senj, t, dt, sampai) {
    const w = WARNA[a.id], u = t % 9, baru = (x) => sampai && u >= x && u - dt < x; a.skala = 1; this.bola.visible = senj === 'bom'; if (senj === 'bom') { const h = a.o.t?.handR; if (h) this.bola.position.set(0, -.10, .035).applyMatrix4(h.matrixWorld); else this.bola.position.set(a.x, a.y + 1.1, a.z); }
    if (senj === 'pedang') { [.3, .75, 1.2].forEach((x, i) => { if (baru(x)) { a.o.mulaiAksi?.('tebas' + i); a.tebasT = .02; a.tebasL = [.30, .28, .40][i]; this.suara.tebas(.35); } }); this.P.tampil(a, dt, 0); }
    else if (senj === 'palu') { if (baru(.35)) { a.o.mulaiAksi?.('hantam'); this.suara.ayunBerat(.5); } if (baru(.72)) { const o = V(a.x + sin(a.hadap) * .95, a.y + .12, a.z + cos(a.hadap) * .95); for (let i = 0; i < 7; i++) { const s = i / 7 * 6.28, l = .7 + Math.random() * .8; this.efek.sambar(o, V(o.x + cos(s) * l, o.y + Math.random() * .7, o.z + sin(s) * l), w, .035, .3); } this.efek.cincin(o.x, a.y, o.z, 1.6, .45, w, 1); this.suara.petir(26); } this.P.tampil(a, dt, 0); }
    else if (senj === 'laser') { const n = sinar(u); if (n > .01 && sampai && a.o.posisiMata) { const k = V(), q = V(); a.o.posisiMata(k, q); const h = V(sin(a.hadap + LASER.x), LASER.y, cos(a.hadap + LASER.x)).multiplyScalar(26); for (const m of [k, q]) { this.efek.sinar(m, m.clone().add(h), .017, sinarMata(a.id).garis, 1.2 * n); this.efek.pijar(m, .024, sinarMata(a.id).sorot, 1.3 * n); } } if (baru(.4)) this.suara.laser(true); if (baru(1.6)) this.suara.laser(false); }
    else if (senj === 'bom') { if (baru(.5)) a.o.mulaiAksi?.('angkat'); if (sampai) this.efek.pijar(this.bola.position, .10 + .03 * sin(this.waktu * 6), [1, .34, .10], .5); }
    else this.P.tampil(a, dt, senj === 'busur' && u > .25 && u < 2.2 ? halus((u - .6) / 1) : 0);
  }
}
