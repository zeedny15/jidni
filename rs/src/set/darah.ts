import * as THREE from 'three';
import type { Kam, Param, Waktu } from '../three/inti';
import { WARNA } from '../three/bahan';
import { Bentuk, kerut } from '../three/bentuk';
import type { Tingkat } from '../three/kualitas';
import { gumpal } from './enzim';
import { Butir, SetIlustrasi, V, acak, giliran, klem, mix, pusing, ss, type V3 } from './alat';

const SUB: V3[] = [[-0.72, 0.62, 0.1], [0.72, 0.62, -0.1], [-0.72, -0.62, -0.1], [0.72, -0.62, 0.1]], HEM: V3[] = [[-1.0, 0.85, 0.62], [1.0, 0.85, 0.5], [-1.0, -0.85, 0.5], [1.0, -0.85, 0.62]];
/** Hemoglobin: empat subunit, empat heme, empat O₂. */
export class SetHb extends SetIlustrasi {
  awal: Param = { alir: 1, ikat: 0, lepas: 0, asam: 0, co2: 0, panas: 0, bpg: 0, o2: 0.5 };
  kamera: Record<string, Kam> = { depan: { p: [0.9, 0.9, 7.4], k: [0, 0, 0], f: 30 }, dekat: { p: [-0.6, 1.2, 4.6], k: [-0.7, 0.6, 0.3], f: 28 } };
  private sub: THREE.Mesh[] = []; private heme!: Butir; private o2!: Butir; private bebas!: Butir; private h!: Butir; private c!: Butir; private bpg!: Butir;
  async muat(t: Tingkat) {
    this.tingkat = t; const g = gumpal([0.11, 0.08, 0.065][t], 1).scale(0.72, 0.72, 0.72); SUB.forEach((c, i) => { const m = this.jala('hb', 'Hemoglobin', i ? g.clone() : g, { warna: i % 3 ? '#b8485a' : '#a83a6a', warna2: '#8a2a44', kasar: 0.45, basah: 0.45, detail: 'd_mukosa', skala: 1.5, kuat: 0.4, sss: '#ff9ab0', kuatSss: 0.15 }); m.position.set(...c); m.rotation.set(0, c[0] > 0 ? 0 : Math.PI, c[1] > 0 ? 0.3 : -0.9); this.sub.push(m); });
    this.heme = this.butir('heme', 'Heme (tempat O₂ menempel)', new THREE.CylinderGeometry(0.26, 0.26, 0.07, 4), { warna: '#ffb04a', warna2: '#e08a2a', kasar: 0.35, basah: 0.5, pancar: '#ff8a2a', kuatPancar: 0.4 }, 4); this.o2 = this.butir('o2', 'O₂', Bentuk.o2(), { warna: WARNA.o2, kasar: 0.3, basah: 0.6, pancar: WARNA.o2, kuatPancar: 0.6 }, 4); this.bebas = this.butir('o2', '', Bentuk.o2(), { warna: WARNA.o2, kasar: 0.3, basah: 0.6, pancar: WARNA.o2, kuatPancar: 0.5 }, 40);
    this.h = this.butir('asam', 'H⁺', new THREE.IcosahedronGeometry(1, 2), { warna: '#b8e04a', kasar: 0.2, basah: 0.8, pancar: '#a8e02a', kuatPancar: 0.5 }, 34); this.c = this.butir('co2', 'CO₂', Bentuk.co2(), { warna: WARNA.co2, kasar: 0.3, basah: 0.6, pancar: WARNA.co2, kuatPancar: 0.45 }, 30); this.bpg = this.butir('bpg', '2,3-BPG', new THREE.TetrahedronGeometry(1, 0), { warna: '#6ad0c8', kasar: 0.3, basah: 0.5, pancar: '#3ab0a8', kuatPancar: 0.4 }, 14);
    const T = this.titik.bind(this); T('hb', 'Hemoglobin', 0.2, 1.25, 0.4); T('heme', 'Tempat O₂ menempel', 1.0, -0.85, 0.72); this.tanda('o2', 'O₂', (o, p) => { o.set(-1.0, 0.85, 0.92); return p.ikat * (1 - p.lepas) > 0.2; }); this.tanda('empat', 'Satu Hb membawa 4 O₂', (o, p) => { o.set(1.0, 0.85, 0.85); return p.ikat * (1 - p.lepas) > 0.85; }); T('asam', 'H⁺', -2.0, 0.3, 0.6, (p) => p.asam > 0.3); T('co2', 'CO₂', 2.0, 0.3, 0.6, (p) => p.co2 > 0.3); T('bpg', '2,3-BPG', 0, 0, 0.95, (p) => p.bpg > 0.3);
  }
  perbarui(p: Param, w: Waktu) {
    this.u.uWaktu.value = w.t; const c = new THREE.Color(), jml = klem(p.ikat * (1 - p.lepas)), kj = ss(0.1, 1, jml);
    // begitu O₂ pertama menempel, bentuk Hb berubah: subunit merapat dan berputar
    this.sub.forEach((m, i) => { const s = SUB[i]; m.position.set(s[0] * mix(1.08, 0.94, kj), s[1] * mix(1.08, 0.94, kj), s[2]); m.rotation.z = (s[1] > 0 ? 0.3 : -0.9) + kj * (s[0] > 0 ? 0.16 : -0.16); (m.material as THREE.MeshPhysicalMaterial).color.set('#7a3a7a').lerp(c.set('#d8303c'), jml); m.scale.setScalar(1 + 0.012 * Math.sin(w.t * (2 + p.panas * 9) + i) * (1 + p.panas * 2)); });
    HEM.forEach((q, i) => { const k = mix(1.08, 0.94, kj); this.heme.taruh(i, q[0] * k, q[1] * k, q[2], 1, 1.2, 0.4, i); const s = ss(i === 0 ? 0 : 0.2 + i * 0.18, i === 0 ? 0.25 : 0.42 + i * 0.18, p.ikat), l = ss((3 - i) * 0.2, (3 - i) * 0.2 + 0.4, p.lepas); const d = Math.max(1 - s, l), dx = q[0] > 0 ? 1.8 : -1.8, dy = q[1] > 0 ? 1.2 : -1.2; this.o2.taruh(i, q[0] * k + dx * d, q[1] * k + dy * d, q[2] + 0.27, s < 0.02 ? 0 : 0.2 * (l > 0.97 ? 0 : 1), 0.4, 0.2, 0.7 + d * 4); }); this.heme.beres(); this.o2.beres();
    const kel = (b: Butir, id: string, m: number, uk: number, r0: number) => { this.opas(id, m > 0.01 ? 1 : 0); for (let i = 0; i < b.count; i++) { const s = giliran(m, i); if (s < 0.01) { b.mati(i); continue; } const a = acak(i, 1) * 6.28 + w.t * 0.05, r = r0 + acak(i, 2) * 0.8 + (1 - s) * 1.5; b.taruh(i, Math.cos(a) * r * 1.25, Math.sin(a) * r * 0.85 + Math.sin(w.t * 0.8 + i) * 0.06, 0.3 + (acak(i, 3) - 0.5) * 1.2, uk, ...pusing(i, w.t)); } b.beres(); };
    kel(this.bebas, 'o2', Math.max(0.001, p.o2 + p.lepas * 0.3), 0.115, 1.85); this.opas('o2', 1); kel(this.h, 'asam', p.asam, 0.08, 1.5); kel(this.c, 'co2', p.co2, 0.1, 1.7);
    this.opas('bpg', p.bpg > 0.01 ? 1 : 0); for (let i = 0; i < 14; i++) { const s = giliran(p.bpg, i); if (i === 0) this.bpg.taruh(0, 0, mix(2.6, 0, s), 0.72, s < 0.01 ? 0 : 0.24, 0.5, w.t * 0.2, 0); else { const a = acak(i, 1) * 6.28; this.bpg.taruh(i, Math.cos(a) * 2.6, Math.sin(a) * 1.8, 0.3, 0.13 * s, ...pusing(i, w.t)); } } this.bpg.beres();
  }
}

/** Eritrosit dibelah: CO₂ menjadi bikarbonat di jaringan, lalu kembali menjadi CO₂ di paru. */
export class SetEritrosit extends SetIlustrasi {
  awal: Param = { alir: 1, co2: 0, enzim: 0, bikarb: 0, klorida: 0, hb: 0, paru: 0, o2: 0 };
  kamera: Record<string, Kam> = { depan: { p: [1.0, 1.2, 7.6], k: [0, 0, 0], f: 30 }, dekat: { p: [0.8, 0.9, 4.8], k: [0.1, 0, 0], f: 28 } };
  private co!: Butir; private bi!: Butir; private hp!: Butir; private kl!: Butir; private hb!: Butir; private o!: Butir; private enz!: THREE.Mesh;
  async muat(t: Tingkat) {
    this.tingkat = t; this.potongBawaan.set(0, 0, 1, 0.12); this.batasPotong = [[-2.6, 2.6], [-1.4, 1.4], [-2.4, 2.4]]; const b = { tanpaPotong: true };
    const prof = (k: number) => new THREE.LatheGeometry([[0, 0.5], [0.5, 0.52], [1.0, 0.68], [1.5, 0.92], [1.95, 0.9], [2.25, 0.55], [2.33, 0], [2.25, -0.55], [1.95, -0.9], [1.5, -0.92], [1.0, -0.68], [0.5, -0.52], [0, -0.5]].map(([x, y]) => new THREE.Vector2(Math.max(0, x - (x > 0 ? k * (x > 1.4 ? 1 : 0.4) : 0)), y - Math.sign(y) * k)), 72);
    this.jala('membran', 'Eritrosit', prof(0), { warna: '#c8323a', warna2: '#a02028', kasar: 0.35, basah: 0.7, detail: 'd_mukosa', skala: 1.2, kuat: 0.25, sss: '#ff7a78', kuatSss: 0.25, dalam: '#d85a5a' }); this.jala('membran', '', prof(0.07), { warna: '#8a1f2a', warna2: '#6a1420', kasar: 0.5, basah: 0.3, detail: 'd_mukosa', skala: 0.9, kuat: 0.3, dalam: '#4a0e18' });
    this.enz = this.jala('enzim', 'Karbonat anhidrase', gumpal([0.11, 0.08, 0.065][t], 4).scale(0.36, 0.36, 0.36), { warna: '#5fa0c8', warna2: '#3f7aa0', kasar: 0.4, basah: 0.5, sss: '#b0e0ff', ...b }); this.enz.position.set(-1.35, 0.05, 0.3);
    this.co = this.butir('co2', 'CO₂', Bentuk.co2(), { warna: WARNA.co2, kasar: 0.3, basah: 0.6, pancar: WARNA.co2, kuatPancar: 0.45, ...b }, 60); this.bi = this.butir('bikarbonat', 'Bikarbonat', kerut(new THREE.TetrahedronGeometry(1, 2), 0.02, 3, 1), { warna: '#b48af0', kasar: 0.3, basah: 0.6, pancar: '#9a6ae0', kuatPancar: 0.45, ...b }, 60); this.hp = this.butir('asam', 'H⁺', new THREE.IcosahedronGeometry(1, 2), { warna: '#b8e04a', kasar: 0.2, basah: 0.8, pancar: '#a8e02a', kuatPancar: 0.5, ...b }, 50); this.kl = this.butir('klorida', 'Cl⁻', new THREE.OctahedronGeometry(1, 1), { warna: '#4ad0a8', kasar: 0.3, basah: 0.5, pancar: '#2ab088', kuatPancar: 0.4, ...b }, 40); this.hb = this.butir('hb', 'Hemoglobin', kerut(new THREE.IcosahedronGeometry(1, 4), 0.1, 3.2, 1), { warna: '#ffffff', warna2: '#e0c0c8', kasar: 0.45, basah: 0.4, ...b }, 10); this.o = this.butir('o2', 'O₂', Bentuk.o2(), { warna: WARNA.o2, kasar: 0.3, basah: 0.6, pancar: WARNA.o2, kuatPancar: 0.5, ...b }, 44);
    const T = this.titik.bind(this); T('eritrosit', 'Eritrosit', 2.2, 0.5, 0.1); T('enzim', 'Karbonat anhidrase', -1.35, 0.3, 0.45, (p) => p.enzim > 0.2); T('co2', 'CO₂ dari sel', -2.0, 1.5, 0.2, (p) => p.co2 > 0.3 && p.paru < 0.5); T('co2Paru', 'CO₂ ke alveolus', -2.0, 1.5, 0.2, (p) => p.paru > 0.5); T('bikarb', 'Bikarbonat', 0.9, -1.5, 0.2, (p) => p.bikarb > 0.3); T('klorida', 'Cl⁻ masuk', 1.75, -1.35, 0.2, (p) => p.klorida > 0.3); T('hb', 'Hb mengikat H⁺', 0.55, 0.15, 0.45, (p) => p.hb > 0.4 && p.paru < 0.5); T('hbO2', 'Hb mengikat O₂, melepas H⁺', 0.55, 0.15, 0.45, (p) => p.paru > 0.5); T('plasma', 'Plasma', -2.6, -1.4, 0.2); T('asam', 'H⁺', -0.6, -0.1, 0.45, (p) => p.enzim > 0.4 && p.paru < 0.5); T('o2', 'O₂ dari alveolus', 0.4, 1.5, 0.2, (p) => p.paru > 0.5 && p.o2 > 0.3);
  }
  perbarui(p: Param, w: Waktu) {
    this.u.uWaktu.value = w.t; const pr = p.paru, c = new THREE.Color(), E = V(-1.35, 0.05, 0.42), v = V(); this.enz.scale.setScalar(1 + 0.03 * Math.sin(w.t * 4) * p.enzim); this.opas('enzim', p.enzim > 0.01 ? 1 : 0.0);
    const lintas = (b: Butir, id: string, m: number, uk: number, jalan: (i: number, s: number, o: THREE.Vector3) => void, laju = 0.1) => { this.opas(id, m > 0.01 ? 1 : 0); for (let i = 0; i < b.count; i++) { if (i / b.count > m) { b.mati(i); continue; } let s = (acak(i, 1) + w.t * laju) % 1; if (pr > 0.5) s = 1 - s; jalan(i, s, v); b.taruh(i, v.x + Math.sin(w.t * 1.2 + i) * 0.03, v.y + Math.cos(w.t + i) * 0.03, v.z, uk * ss(0, 0.06, s) * ss(1, 0.94, s), ...pusing(i, w.t)); } b.beres(); };
    lintas(this.co, 'co2', p.co2, 0.085, (i, s, o) => { o.set(-2.6 + acak(i, 2) * 1.8, 2.1, 0.35 + acak(i, 3) * 0.3).lerp(E, ss(0, 1, s)); }); const keluar = p.bikarb;
    lintas(this.bi, 'bikarbonat', Math.max(keluar, p.enzim * 0.35), 0.085, (i, s, o) => { const a = ss(0, 0.45, s), d = ss(0.4, 1, s) * keluar; o.copy(E).lerp(V(0.6 + acak(i, 2) * 0.9, -0.35 + acak(i, 3) * 0.2, 0.4), a).lerp(V(0.2 + acak(i, 4) * 1.6, -2.0, 0.35), d); });
    lintas(this.hp, 'asam', p.enzim, 0.06, (i, s, o) => { const k = i % 10; o.copy(E).lerp(V(-0.35 + (k % 5) * 0.42 + 0.1, k < 5 ? 0.24 : -0.14, 0.55), ss(0, 0.75, s)); });
    lintas(this.kl, 'klorida', p.klorida, 0.08, (i, s, o) => { o.set(1.4 + acak(i, 2) * 1.4, -2.0, 0.35).lerp(V(1.35 + acak(i, 3) * 0.6, -0.1 + acak(i, 4) * 0.4, 0.4), ss(0, 1, s)); });
    lintas(this.o, 'o2', p.o2, 0.09, (i, s, o) => { const k = i % 10, t = 1 - s; o.set(-0.2 + acak(i, 2) * 2.2, 2.1, 0.35).lerp(V(-0.35 + (k % 5) * 0.42, k < 5 ? 0.2 : -0.18, 0.5), ss(0, 0.9, t)); });
    for (let i = 0; i < 10; i++) { this.hb.taruh(i, -0.35 + (i % 5) * 0.42, i < 5 ? 0.14 : -0.24, 0.32, 0.155, i, w.t * 0.08, 0); this.hb.warnai(i, c.set('#8a4a8a').lerp(new THREE.Color('#e8404a'), pr * p.o2)); } this.hb.beres();
  }
}
