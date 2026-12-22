import * as THREE from 'three';
/** Kamera orang ketiga: berputar mengelilingi pemain dan maju bila terhalang dinding. */
export class Kamera {
  constructor(kam, { RAPIER, dunia }) { this.kam = kam; this.R = RAPIER; this.w = dunia; this.yaw = Math.PI; this.pitch = .12; this.jarak = 5.2; this.kini = 5.2; this.fokus = new THREE.Vector3(); this.sinar = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 1 }); this.mulai = true; }
  perbarui(dt, m, p) {
    const s = m.sentuh ? .0030 : .0024; this.yaw -= m.lihat.x * s; this.pitch = Math.max(-1.15, Math.min(1.35, this.pitch + m.lihat.y * s)); if (m.gulir) this.jarak = Math.max(2.2, Math.min(32, this.jarak * Math.pow(1.13, m.gulir)));
    const f = p.tampil, y = f.y + .72; if (this.mulai) { this.fokus.set(f.x, y, f.z); this.mulai = false; } this.fokus.x = f.x; this.fokus.z = f.z; this.fokus.y += (y - this.fokus.y) * Math.min(1, dt * 16);
    const c = Math.cos(this.pitch), dx = Math.sin(this.yaw) * c, dy = Math.sin(this.pitch), dz = Math.cos(this.yaw) * c; Object.assign(this.sinar.origin, { x: this.fokus.x, y: this.fokus.y, z: this.fokus.z }); Object.assign(this.sinar.dir, { x: dx, y: dy, z: dz });
    const h = this.w.castRay(this.sinar, this.jarak + .3, true, undefined, undefined, undefined, p.badan), b = h ? Math.max(.6, h.timeOfImpact - .3) : this.jarak; this.kini = b < this.kini ? b : this.kini + (b - this.kini) * Math.min(1, dt * 6);
    this.kam.position.set(this.fokus.x + dx * this.kini, Math.max(.25, this.fokus.y + dy * this.kini), this.fokus.z + dz * this.kini); this.kam.lookAt(this.fokus); const v = p.terbang ? Math.min(1, p.v.length() / 42) : 0, fov = 62 + v * 16; if (Math.abs(this.kam.fov - fov) > .05) { this.kam.fov += (fov - this.kam.fov) * Math.min(1, dt * 5); this.kam.updateProjectionMatrix(); }
  }
}
