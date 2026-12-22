// Misi: mengunjungi gedung, mengumpulkan kristal wimaya, lalu melawan Raksasa Karat di Lapangan Menara Wimaya.
import * as THREE from 'three';
import { KILAT, PERCIK } from './partikel.js';

const { random, hypot, max, sin, PI } = Math, KUNCI = 'geng-wimaya-misi', SYARAT = 12, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), ac = (a = 1) => (random() - .5) * 2 * a, W = [.25, .95, .85];
export class Misi {
  constructor({ scene, K, F, D, T, efek, rusak, suara, geng, kawanan, depan, pusat, nama, pesan, umumkan }) {
    Object.assign(this, { K, F, D, T, efek, rusak, suara, geng, kawanan, pesan, umumkan, nama }); this.syarat = SYARAT; this.w = 0; const t = K.plaza; this.plaza = [t.reduce((s, q) => s + q[0], 0) / t.length, t.reduce((s, q) => s + q[1], 0) / t.length];
    this.tujuan = K.gedung.filter((g) => g.dalam && g.nama && !/belum selesai/i.test(g.nama)); let s = {}; try { s = JSON.parse(localStorage.getItem(KUNCI)) ?? {}; } catch { /* penyimpanan peramban tidak tersedia */ } this.gedung = new Set(s.gedung ?? []); this.ambil = new Set(s.kristal ?? []); this.menang = !!s.menang; this.kalah = s.kalah ?? 0; this.lama = s.lama ?? 0;
    // satu kristal di depan tiap gedung, ditambah lima di atap gedung tertinggi
    this.kristal = []; for (const g of this.tujuan) { const [x, y] = depan(g); this.kristal.push({ id: 'd' + g.id, g, x, z: -y, y: F.tinggiTanah(x, -y) + 1.25 }); }
    const B = this.tujuan.map((g) => D.bangunan.find((b) => b.g === g)).filter(Boolean).sort((a, b) => b.puncak - a.puncak).slice(0, 5); for (const b of B) { const [x, y] = pusat(b.g), r = F.dunia.castRay(new F.RAPIER.Ray({ x, y: b.puncak + 30, z: -y }, { x: 0, y: -1, z: 0 }), b.puncak + 30, true); this.kristal.push({ id: 'a' + b.g.id, g: b.g, b, atap: true, x, z: -y, y: max(b.puncak, r ? b.puncak + 30 - r.timeOfImpact : 0) + 1.6 }); }
    const g = new THREE.CylinderGeometry(0, .20, .42, 6, 1).toNonIndexed(), h = new THREE.CylinderGeometry(.20, 0, .26, 6, 1).toNonIndexed(); g.translate(0, .21, 0); h.translate(0, -.13, 0); const p = [...g.attributes.position.array, ...h.attributes.position.array], G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); G.computeVertexNormals();
    this.m = new THREE.InstancedMesh(G, new THREE.MeshStandardMaterial({ color: '#7ff2de', roughness: .08, metalness: .1, emissive: '#19c9ae', emissiveIntensity: 1.5, envMapIntensity: 1.8 }), this.kristal.length); this.m.frustumCulled = false; this.m.castShadow = true; scene.add(this.m); this.M = new THREE.Matrix4(); this.Q = new THREE.Quaternion(); this.sumbu = V(0, 1, 0); this.mulai = 0;
  }
  simpan() { try { localStorage.setItem(KUNCI, JSON.stringify({ gedung: [...this.gedung], kristal: [...this.ambil], menang: this.menang, kalah: this.kalah, lama: Math.round(this.lama) })); } catch { /* tidak disimpan */ } }
  ulang() { this.gedung.clear(); this.ambil.clear(); this.menang = false; this.kalah = 0; this.lama = 0; this.mundurBos(); this.simpan(); }
  mundurBos() { const b = this.kawanan.bos; if (b) { b.hilang(); this.T.musuh = this.T.musuh.filter((m) => m !== b); this.kawanan.bos = null; } this.panggilan = false; }
  kunjungi(g) { if (!g || this.gedung.has(g.id) || !this.tujuan.includes(g)) return; this.gedung.add(g.id); this.suara?.capaian(); this.pesan(`${this.nama(g)} dikunjungi. ${this.gedung.size} dari ${this.tujuan.length} gedung.`); this.cek(); this.simpan(); }
  get terbuka() { return this.ambil.size >= SYARAT; }
  cek() { if (!this.usai && this.menang && this.gedung.size === this.tujuan.length && this.ambil.size === this.kristal.length) { this.usai = true; this.efek.nanti(2.5, () => this.umumkan('usai')); } }
  /** Tujuan yang sedang disarankan: { x, z, nama, jenis }. */
  arahan() {
    const p = this.T.p.pos; if (this.kawanan.bos) return null; if (this.terbuka && !this.menang) return { x: this.plaza[0], z: -this.plaza[1], nama: 'Lapangan Menara Wimaya', jenis: 'bos' }; let b = null, j = 1e9; for (const k of this.kristal) if (!this.ambil.has(k.id)) { const d = hypot(k.x - p.x, k.z - p.z); if (d < j) { j = d; b = k; } } if (b) return { x: b.x, z: b.z, nama: `Kristal, ${b.atap ? 'atap ' : ''}${this.nama(b.g)}`, jenis: 'kristal' };
    for (const g of this.tujuan) if (!this.gedung.has(g.id)) { const q = this.kristal.find((k) => k.g === g), d = hypot(q.x - p.x, q.z - p.z); if (d < j) { j = d; b = q; } } return b && { x: b.x, z: b.z, nama: this.nama(b.g), jenis: 'gedung' };
  }
  perbarui(dt) {
    this.w += dt; this.lama += dt; const T = this.T, p = T.p.pos, a = T.pemain, S = a.skala; this.kristal.forEach((k, i) => {
      if (this.ambil.has(k.id)) { this.m.setMatrixAt(i, this.M.makeScale(0, 0, 0)); return; } if (k.b?.roboh && k.y > 6) k.y = max(this.F.tinggiPuing(k.x, k.z) + 1.4, k.y - dt * 14); const y = k.y + sin(this.w * 1.7 + i) * .12, d = hypot(k.x - p.x, k.z - p.z), e = hypot(d, y - (a.y + .9 * S)); this.m.setMatrixAt(i, this.M.compose(V(k.x, y, k.z), this.Q.setFromAxisAngle(this.sumbu, this.w * 1.2 + i), V(1, 1, 1).multiplyScalar(1.15)));
      if (d < 190) { this.efek.garis(V(k.x, y + .5, k.z), V(k.x, y + 22, k.z), .10, W, .10 + .05 * sin(this.w * 2 + i)); this.efek.pijar(V(k.x, y + .05, k.z), .75, W, .34); if (random() < dt * 3 && d < 50) this.rusak.P.lahir(PERCIK, k.x + ac(.4), y + ac(.4), k.z + ac(.4), ac(.6), 1.4, ac(.6), .6, .010, .008); }
      if (e < 1.7 + S * .5) { this.ambil.add(k.id); this.suara?.kristal(); a.hp = Math.min(a.hpMaks, a.hp + 30); a.energi = 1; this.efek.cincin(k.x, a.y, k.z, 3, .5, W, 1.2); this.rusak.P.lahir(KILAT, k.x, y, k.z, 0, 0, 0, .2, .5, 1.6); for (let j = 0; j < 22; j++) this.rusak.P.lahir(PERCIK, k.x, y, k.z, ac(6), random() * 6, ac(6), .6, .016, .012); const n = this.ambil.size; if (!k.atap) this.kunjungi(k.g); this.pesan(n === SYARAT ? 'Kristal cukup. Bos sudah menunggu di Lapangan Menara Wimaya.' : `Kristal wimaya ${n} dari ${this.kristal.length}.`, n === SYARAT ? 6 : 2.4); this.cek(); this.simpan(); } }); this.m.instanceMatrix.needsUpdate = true;
    // bos muncul saat pemain masuk lapangan dan kristalnya cukup
    const [x, y] = this.plaza, dB = hypot(p.x - x, p.z + y); if (this.terbuka && !this.menang && !this.kawanan.bos && !this.panggilan && dB < 34 && this.w > 3) this.panggilBos(); if (this.kawanan.bos && !this.kawanan.bos.mati && dB > 210) { this.mundurBos(); this.pesan('Raksasa Karat kembali ke lapangan. Datang lagi kalau sudah siap.', 5); }
    if (this.terbuka && !this.menang && !this.kawanan.bos && dB < 200) { this.efek.garis(V(x, .5, -y), V(x, 60, -y), .5, [1, .22, .06], .16 + .05 * sin(this.w * 3)); }
  }
  panggilBos() { this.panggilan = true; this.umumkan('bos'); this.suara?.raksasa(); this.efek.nanti(.6, () => { const q = this.kawanan.tempat(this.plaza[0], -this.plaza[1], 0, 0, 12, 1.6, 10) ?? [this.plaza[0], -this.plaza[1]]; const b = this.kawanan.tambah('bos', ...q); b.hadap = Math.atan2(this.T.p.pos.x - b.x, this.T.p.pos.z - b.z); this.panggilan = false; }); }
  bosKalah() { this.menang = true; this.suara?.menang(); this.simpan(); this.umumkan('menang'); this.cek(); }
}
void PI;
