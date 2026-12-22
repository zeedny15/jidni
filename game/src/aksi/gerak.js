// Penggerak teman dan musuh: satu bentuk kapsul dipinjam bergantian, jadi mereka tidak menghalangi kamera, laser, atau pemain.
export class Gerak {
  constructor(F) { this.F = F; const w = F.dunia, k = this.k = w.createCharacterController(.02); k.enableAutostep(.5, .2, false); k.enableSnapToGround(.4); k.setMaxSlopeClimbAngle(55 * Math.PI / 180); k.setSlideEnabled(true); this.b = new Map(); this.sinar = new F.RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 1 }); }
  bentuk(r, t) { const n = r + '|' + t; if (!this.b.has(n)) this.b.set(n, this.F.dunia.createCollider(this.F.RAPIER.ColliderDesc.capsule(Math.max(.02, t / 2 - r), r).setTranslation(0, -500, 0))); return this.b.get(n); }
  /** a: { x, y (telapak), z, vx, vy, vz, r, t, terbang } */
  langkah(a, dt) {
    const F = this.F, c = this.bentuk(a.r, a.t), h = a.t / 2 + .02; if (!a.terbang) a.vy -= 24 * dt; c.setTranslation({ x: a.x, y: a.y + h, z: a.z });
    if (a.terbang || a.vy > 0) this.k.disableSnapToGround(); else this.k.enableSnapToGround(.4); const diK = F.diKawah(a.x, a.z), tanah = F.tanah.handle, badan = this.badanPemain;
    this.k.computeColliderMovement(c, { x: a.vx * dt, y: a.vy * dt, z: a.vz * dt }, undefined, undefined, (q) => q.handle !== tanah && q.handle !== badan && !(diK && F.tipis.has(q.handle))); const g = this.k.computedMovement(); a.tanah = this.k.computedGrounded(); a.maju = Math.hypot(g.x, g.z) / (Math.hypot(a.vx, a.vz) * dt + 1e-5);
    a.x = Math.max(-385, Math.min(425, a.x + g.x)); a.y = Math.min(170, a.y + g.y); a.z = Math.max(-290, Math.min(250, a.z + g.z)); if (a.vy > 0 && g.y < a.vy * dt * .3) a.vy = 0; if (a.tanah && a.vy < -1) a.vy = -1; const d = F.tinggiTanah(a.x, a.z); if (a.y <= d + .012 || !a.terbang && a.vy <= 0 && a.y - d < .4 && !a.tanah && a.menapak) { a.y = d; if (a.vy < 0) a.vy = 0; a.tanah = true; } a.menapak = a.tanah;
    c.setTranslation({ x: 0, y: -500, z: 0 });
  }
  /** Jarak ke penghalang pertama, atau null bila bebas. */
  halang(x, y, z, dx, dy, dz, l) { const s = this.sinar; s.origin.x = x; s.origin.y = y; s.origin.z = z; s.dir.x = dx; s.dir.y = dy; s.dir.z = dz; const tanah = this.F.tanah.handle, badan = this.badanPemain, h = this.F.dunia.castRay(s, l, true, undefined, undefined, undefined, undefined, (q) => q.handle !== tanah && q.handle !== badan && q.parent() === null); return h ? h.timeOfImpact : null; }
  lihat(a, b) { const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, l = Math.hypot(dx, dy, dz); return l < .1 || this.halang(a.x, a.y, a.z, dx / l, dy / l, dz / l, l - .2) === null; }
  /** Tempat kosong di sekitar titik untuk kapsul r, t; null bila tidak ada. */
  kosong(x, z, r, t) { const R = this.F.RAPIER, c = new R.Capsule(Math.max(.02, t / 2 - r), r), badan = this.badanPemain, tanah = this.F.tanah.handle; return !this.F.dunia.intersectionWithShape({ x, y: this.F.tinggiTanah(x, z) + t / 2 + .5, z }, { x: 0, y: 0, z: 0, w: 1 }, c, undefined, undefined, undefined, undefined, (q) => q.handle !== tanah && q.handle !== badan); }
}
