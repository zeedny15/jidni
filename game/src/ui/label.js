import * as THREE from 'three';
import { NAMA_STATUS, namaGedung, pusat } from './peta.js';
/** Label nama gedung di dunia 3D. Yang tertutup gedung lain disembunyikan lewat sinar fisika. */
export class Label {
  constructor(el, K, { RAPIER, dunia }) {
    this.el = el; this.w = dunia; this.sinar = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 1 }); this.aktif = true; this.v = new THREE.Vector3(); this.k = 0;
    this.d = K.gedung.filter((g) => g.dalam && (g.nama || g.luas > 140)).map((g) => { const [x, y] = pusat(g), n = document.createElement('div'); n.className = g.foto; n.append(namaGedung(g).replace(/^Fakultas Ekonomi dan Bisnis$/, 'Fakultas Ekonomi dan Bisnis')); const s = document.createElement('small'); s.textContent = NAMA_STATUS[g.foto]; n.append(s); n.hidden = true; el.append(n); return { n, p: new THREE.Vector3(x, g.tinggi + 2.5, -y), jauh: g.nama ? 230 : 55, besar: g.nama ? 1 : 0, lihat: false, lebar: 0 }; });
  }
  perbarui(kam, W, H) {
    this.el.hidden = !this.aktif; if (!this.aktif) return; this.k++; const o = kam.position, taruh = [];
    const calon = this.d.map((l) => ({ l, j: l.p.distanceTo(o) })).sort((a, b) => a.j - b.j); let n = 0;
    for (const { l, j } of calon) {
      let ok = j < l.jauh && n < 14; this.v.copy(l.p).project(kam); if (ok) ok = this.v.z < 1 && Math.abs(this.v.x) < 1.05 && Math.abs(this.v.y) < 1.1;
      if (ok && (this.k + n) % 8 === 0 || ok && l.n.hidden) { const d = l.p.clone().sub(o).normalize(); Object.assign(this.sinar.origin, { x: o.x, y: o.y, z: o.z }); Object.assign(this.sinar.dir, { x: d.x, y: d.y, z: d.z }); l.lihat = !this.w.castRay(this.sinar, j - 1.5, true); }
      const x = (this.v.x * .5 + .5) * W, y = (-this.v.y * .5 + .5) * H; if (ok && l.lihat) { if (!l.lebar) { l.n.hidden = false; l.lebar = l.n.offsetWidth; } const s = l.lebar / 2 + 6, kecil = W < 760 ? 132 : 210; if (x < s || x > W - s || y < 50 || (x + s > W - kecil && y < kecil + 44) || (x - s < Math.min(420, W * .5) && y < 128)) ok = false; if (ok && taruh.some(([a, b, c]) => Math.abs(a - x) < (c + l.lebar) / 2 + 4 && Math.abs(b - y) < 44)) ok = false; }
      if (ok && l.lihat) { n++; taruh.push([x, y, l.lebar]); l.n.hidden = false; l.n.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)`; l.n.style.opacity = Math.min(1, (l.jauh - j) / 30 + .1).toFixed(2); } else l.n.hidden = true;
    }
  }
}
