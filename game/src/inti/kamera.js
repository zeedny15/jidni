import * as THREE from 'three';
import { TENAGA } from '../warga/kemudi.js';
/** Kamera orang ketiga: berputar mengelilingi pemain dan maju bila terhalang dinding. */
export class Kamera {
  constructor(kam, { RAPIER, dunia }) { this.kam = kam; this.R = RAPIER; this.w = dunia; this.yaw = Math.PI; this.pitch = .12; this.jarak = 5.2; this.kini = 5.2; this.fokus = new THREE.Vector3(); this.sinar = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 1 }); this.mulai = true; this.arah = new THREE.Vector3(); this.guncang = 0; }
  perbarui(dt, m, p) {
    const s = m.sentuh ? .0030 : .0024; this.yaw -= m.lihat.x * s; this.pitch = Math.max(-1.15, Math.min(1.35, this.pitch + m.lihat.y * s)); if (m.gulir) this.jarak = Math.max(2.2, Math.min(32, this.jarak * Math.pow(1.13, m.gulir)));
    const N = p.naik?.s, B = N && TENAGA[N.j], geser = Math.abs(m.lihat.x) + Math.abs(m.lihat.y) > .4; this.tambah = (this.tambah ?? 1) + ((B ? B.kamera / 5.2 : 1) - (this.tambah ?? 1)) * Math.min(1, dt * 3);
    if (N) { // di atas kendaraan kamera kembali ke belakang sendiri bila tidak digeser
      this.tLihat = geser ? 1.25 : Math.max(0, (this.tLihat ?? 0) - dt); if (!this.tLihat && !m.laser()) { const laju = Math.abs(N.v); let d = p.hadap + (N.v < -1.2 ? 0 : Math.PI) - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); this.yaw += d * Math.min(1, dt * (.9 + Math.min(3.6, laju * .34))); this.pitch += (.17 - this.pitch) * Math.min(1, dt * 1.6); }
    }
    const S = p.skala, f = p.tampil, y = f.y + (B ? B.fokus : .72) * S - (p.rendah ?? 0); if (this.mulai) { this.fokus.set(f.x, y, f.z); this.mulai = false; } this.fokus.x = f.x; this.fokus.z = f.z; this.fokus.y += (y - this.fokus.y) * Math.min(1, dt * 16);
    const c = Math.cos(this.pitch), dx = Math.sin(this.yaw) * c, dy = Math.sin(this.pitch), dz = Math.cos(this.yaw) * c; Object.assign(this.sinar.origin, { x: this.fokus.x, y: this.fokus.y, z: this.fokus.z }); Object.assign(this.sinar.dir, { x: dx, y: dy, z: dz });
    const kx = Math.cos(this.yaw), kz = -Math.sin(this.yaw), J = this.jarak * (1 + (S - 1) * .72) * this.tambah, bahu = N ? 0 : Math.min(.62, this.jarak * .13) * S; this.sinar.origin.x += kx * bahu; this.sinar.origin.z += kz * bahu; this.sinar.origin.y += .12;
    const h = this.w.castRay(this.sinar, J + .3, true, undefined, undefined, undefined, p.badan, (c) => c.handle !== p.F.tanah.handle), b = h ? Math.max(.6, h.timeOfImpact - .3) : J; this.kini = b < this.kini ? b : this.kini + (b - this.kini) * Math.min(1, dt * 6);
    const O = this.sinar.origin, cx = O.x + dx * this.kini, cz = O.z + dz * this.kini, lantai = p.F.tinggiTanah(cx, cz) + .28; let cy = O.y + dy * this.kini; this.arah.set(-dx, -dy, -dz); if (cy < lantai) cy = lantai;
    this.kam.position.set(cx, cy, cz); if (this.guncang > .002) { this.guncang *= Math.exp(-dt * 3.4); const g = this.guncang; this.waktu = (this.waktu ?? 0) + dt; const w = this.waktu; this.kam.position.x += Math.sin(w * 61) * g * .22; this.kam.position.y += Math.sin(w * 73 + 1) * g * .24; this.kam.position.z += Math.sin(w * 67 + 2) * g * .22; } this.kam.lookAt(this.kam.position.x + this.arah.x, this.kam.position.y + this.arah.y, this.kam.position.z + this.arah.z); const v = N ? Math.min(1, Math.abs(N.v) / 24) * .85 : p.terbang ? Math.min(1, p.v.length() / 42) : p.kali > 1 ? Math.min(1, p.v.length() / 26) : 0, fov = 62 + v * 16; if (Math.abs(this.kam.fov - fov) > .05) { this.kam.fov += (fov - this.kam.fov) * Math.min(1, dt * 5); this.kam.updateProjectionMatrix(); }
  }
}
