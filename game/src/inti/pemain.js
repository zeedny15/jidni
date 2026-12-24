import * as THREE from 'three';
import { manekin } from './manekin.js';
const JALAN = 3.6, LARI = 9, TERBANG = 15, TERBANG_CEPAT = 42, LOMPAT = 9.2, GRAV = 24;
export class Pemain {
  constructor(F, scene) {
    const { RAPIER, dunia } = F; this.F = F; this.R = RAPIER; this.scene = scene; this.saring = (c) => c.handle !== F.tanah.handle && !(this.diKawah && F.tipis.has(c.handle)); this.w = dunia; this.k = dunia.createCharacterController(.02); this.k.enableAutostep(.45, .2, false); this.k.enableSnapToGround(.4); this.k.setMaxSlopeClimbAngle(52 * Math.PI / 180); this.k.setSlideEnabled(true);
    this.badan = dunia.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased()); this.kapsul = dunia.createCollider(RAPIER.ColliderDesc.capsule(.56, .3), this.badan);
    this.pos = new THREE.Vector3(); this.v = new THREE.Vector3(); this.hadap = Math.PI; this.skala = 1; this.T = .86; this.kali = 1; this.terbang = false; this.tanah = true; this.sejakTanah = 0; this.bidik = 0; this.kepala = { x: 0, y: 0 }; this.sifat = { lari: 1, terbang: 1, lompat: 1 }; this.boneka = manekin(); scene.add(this.boneka.akar); this.tampil = new THREE.Vector3(); this.lalu = new THREE.Vector3();
  }
  /** Ukuran tubuh: kapsul, tinggi pusat, dan langkah ikut berubah (mode raksasa). */
  ukuran(s) { if (Math.abs(s - this.skala) < 1e-4) return; const T = .86 * s, r = Math.min(.3 * s, .3 + (s - 1) * .16); this.pos.y += T - this.T; this.lalu.y += T - this.T; this.skala = s; this.T = T; this.kapsul.setRadius(r); this.kapsul.setHalfHeight(T - r); this.k.enableAutostep(.45 * s, .2, false); this.badan.setTranslation(this.pos, true); this.badan.setNextKinematicTranslation(this.pos); }
  pindah(x, y, h = 0, hadap = this.hadap) { this.pos.set(x, h + this.T + .05, -y); this.v.set(0, 0, 0); this.hadap = hadap; this.lalu.copy(this.pos); this.tampil.copy(this.pos); this.badan.setTranslation(this.pos, true); this.badan.setNextKinematicTranslation(this.pos); }
  langkah(dt, m, yaw) {
    if (this.naik) { this.naik.langkah(dt, m); return; }
    const T = this.T, sk = Math.sqrt(this.skala), a = this.pingsan ? { x: 0, y: 0 } : m.arah(), s = Math.sin(yaw), c = Math.cos(yaw), lari = m.tahan('ShiftLeft', 'ShiftRight') || m.lari, ada = Math.hypot(a.x, a.y) > .05, gx = a.x * c - a.y * s, gz = -a.x * s - a.y * c;
    this.lalu.copy(this.pos); const naik = m.tahan('Space') || m.naik, turun = m.tahan('KeyC', 'ControlLeft') || m.turun;
    if (this.terbang) { const q = (lari ? TERBANG_CEPAT : TERBANG) * this.sifat.terbang * (this.kali > 1 ? 1.5 : 1), k = Math.min(1, dt * 5); this.v.x += (gx * q - this.v.x) * k; this.v.z += (gz * q - this.v.z) * k; this.v.y += (((naik ? 1 : 0) - (turun ? 1 : 0)) * q * .65 - this.v.y) * k; }
    else {
      const q = (this.kali > 1 ? LARI * this.kali : lari ? LARI : JALAN) * sk * this.sifat.lari, k = Math.min(1, dt * (this.tanah ? 12 : 3)); this.v.x += (gx * q - this.v.x) * k; this.v.z += (gz * q - this.v.z) * k; this.v.y -= GRAV * dt; this.sejakTanah += dt;
      if (this.tanah) { this.sejakTanah = 0; if (this.v.y < -1) this.v.y = -1; } if (this.mintaLompat > 0) { this.mintaLompat -= dt; if (this.sejakTanah < .12) { this.v.y = LOMPAT * sk * this.sifat.lompat; this.sejakTanah = 1; this.mintaLompat = 0; this.tanah = false; } }
    }
    if (this.terbang || this.v.y > 0) this.k.disableSnapToGround(); else this.k.enableSnapToGround(.4);
    this.k.computeColliderMovement(this.kapsul, { x: this.v.x * dt, y: this.v.y * dt, z: this.v.z * dt }, undefined, undefined, this.saring); const g = this.k.computedMovement(); this.tanah = this.k.computedGrounded();
    if (this.v.y > 0 && g.y < this.v.y * dt * .3) this.v.y = 0; if (this.terbang && this.tanah && turun) this.terbang = false;
    this.pos.x = Math.max(-385, Math.min(425, this.pos.x + g.x)); this.pos.y = Math.min(170, this.pos.y + g.y); this.pos.z = Math.max(-290, Math.min(250, this.pos.z + g.z)); 
    // tanah (dengan kawah) ditangani lewat fungsi tinggi, bukan benda fisika
    this.diKawah = this.F.diKawah(this.pos.x, this.pos.z); const dasar = this.F.tinggiTanah(this.pos.x, this.pos.z) + T, turunan = !this.terbang && this.v.y <= 0 && this.sejakTanah < .12 && this.pos.y - dasar < .5 * sk && !this.tanah;
    if (this.pos.y <= dasar + .012 || turunan) { this.pos.y = dasar; if (this.v.y < 0) this.v.y = 0; this.tanah = true; if (this.terbang && turun) this.terbang = false; }
    if (this.dorong) { this.dorong.multiplyScalar(Math.exp(-dt * 3)); }
    this.badan.setNextKinematicTranslation(this.pos); if (this.bidik > 0) { this.bidik -= dt; let d = yaw + Math.PI - this.hadap; d = Math.atan2(Math.sin(d), Math.cos(d)); this.hadap += d * Math.min(1, dt * 16); } else if (ada) { let d = Math.atan2(gx, gz) - this.hadap; d = Math.atan2(Math.sin(d), Math.cos(d)); this.hadap += d * Math.min(1, dt * 11); }
  }
  lompat() { if (!this.pingsan && !this.naik) this.mintaLompat = .14; }
  alihTerbang() { if (this.pingsan) return this.terbang; this.terbang = !this.terbang; if (this.terbang) this.v.y = Math.max(this.v.y, 6); return this.terbang; }
  gambar(dt, alfa) { if (this.naik) { this.naik.gambar(dt, alfa); return; } this.tampil.lerpVectors(this.lalu, this.pos, alfa); const b = this.boneka; b.akar.position.set(this.tampil.x, this.tampil.y - this.T, this.tampil.z); b.akar.rotation.y = this.hadap; b.akar.scale.setScalar(this.skala); b.perbarui(dt * (1 - Math.min(.35, (this.skala - 1) * .09)), { ...this.gaya, pingsan: this.pingsan, laju: Math.min(13, Math.hypot(this.v.x, this.v.z) / this.skala), vy: this.v.y, terbang: this.terbang, udara: !this.tanah && this.sejakTanah > .1, laser: this.laser, kepala: this.kepala, foto: this.sikap ?? null }); }
  /** Ganti tokoh tanpa memindahkan posisi. */
  pakai(boneka) { if (this.boneka) this.scene.remove(this.boneka.akar); this.boneka = boneka; this.scene.add(boneka.akar); }
  tinggi() { return this.T; }
  get kaki() { return this.pos.y - this.T; }
}
