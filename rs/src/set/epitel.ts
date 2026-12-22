import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { Kam, Param, Waktu } from '../three/inti';
import { WARNA } from '../three/bahan';
import { Bentuk, titikBola, gabung } from '../three/bentuk';
import type { Tingkat } from '../three/kualitas';
import { Butir, SetIlustrasi, V, acak, giliran, kawanan, klem, kurva, mengalir, pusing, ss, type V3 } from './alat';

const KOL = 13, BAR = 5, LB = 0.4, HX = (KOL * LB) / 2;
/** virus kecil dengan tonjolan, untuk dilihat dari jauh */
export function virusKecil() { const inti = new THREE.IcosahedronGeometry(0.62, 3); const t = titikBola(26, 1).map((n) => { const g = new THREE.CylinderGeometry(0.1, 0.05, 0.34, 6); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), n)); g.translate(n.x * 0.76, n.y * 0.76, n.z * 0.76); return g; }); return gabung([inti, ...t]); }

/** Irisan dinding jalan napas: epitel bersilia, lendir, membran basal, kapiler, dan ujung saraf. */
export class SetEpitel extends SetIlustrasi {
  awal: Param = { silia: 1, lendir: 0.35, alir: 1, rusak: 0, debu: 0, virus: 0, kuman: 0, jenisKuman: 0, saraf: 0, edema: 0, radang: 0, sitokin: 0, goblet: 0, obat: 0, obatDarah: 0, selaput: 0, toksin: 0, antibodi: 0, racunSerap: 0, kental: 0, tumbuh: 0, pecah: 0 };
  kamera: Record<string, Kam> = { blok: { p: [2.7, 2.6, 7.2], k: [0, -0.42, 0], f: 30 }, dekat: { p: [1.5, 0.95, 4.3], k: [0.1, 0.12, 0.3], f: 28 }, atas: { p: [0.6, 4.2, 3.6], k: [0, 0.1, 0], f: 28 }, bawah: { p: [1.7, 0.2, 5.0], k: [0, -0.95, 0.2], f: 28 }, samping: { p: [0.2, 0.7, 6.6], k: [0, -0.2, 0], f: 28 } };
  private sel!: Butir; private inti!: Butir; private silia!: Butir; private gob!: Butir; private lend!: THREE.Mesh; private perJ = 0; private uE = { uSilia: { value: 1 }, uTebal: { value: 0.3 }, uKental: { value: 0 }, uAlir: { value: 0 }, uRata: { value: 0 } };
  private debu!: Butir; private virus!: Butir; private batang!: Butir; private rantai!: Butir; private eri!: Butir; private leu!: Butir; private sito!: Butir; private ob!: Butir; private tok!: Butir; private ab!: Butir; private kap!: THREE.Mesh; private srf!: THREE.Mesh; private denyut!: Butir; private lama = -1; private lamaTb = -1; private selap!: THREE.Mesh; private matSel!: ReturnType<SetIlustrasi['bahan']>; private jalurSrf = kurva([[-0.9, 0.02, 0.5], [-0.85, -0.5, 0.62], [-0.5, -1.05, 0.72], [0.4, -1.5, 0.7], [1.4, -1.72, 0.6], [2.6, -1.8, 0.5]]);
  private ada: boolean[] = []; private pos: V3[] = []; private kapK = kurva([[-2.6, -1.42, 0.35], [-1.3, -1.3, 0.42], [0, -1.4, 0.4], [1.3, -1.28, 0.44], [2.6, -1.4, 0.36]]);
  async muat(t: Tingkat) {
    this.tingkat = t; const n = KOL * BAR; for (let i = 0; i < n; i++) { const k = i % KOL, b = Math.floor(i / KOL); this.pos.push([-HX + (k + 0.5) * LB + (b % 2 ? 0.05 : -0.05), 0, -0.8 + b * 0.4]); this.ada.push(!((k + b * 3) % 5 === 2)); }
    const geo = new RoundedBoxGeometry(0.392, 0.92, 0.392, 6, 0.15).translate(0, -0.46, 0);
    this.sel = this.butir('epitel', 'Sel epitel bersilia', geo, { warna: '#d98a80', warna2: '#bf655f', kasar: 0.42, basah: 0.6, detail: 'd_mukosa', skala: 2.4, kuat: 0.3, sss: '#ff7a68', kuatSss: 0.32, vs: 'transformed.xz *= 1. - .1*(1.-smoothstep(-.92,-.1,position.y)); float benihS = dot(instanceMatrix[3].xz, vec2(3.7,5.1)); transformed += .022*sin(position.yzx*7. + benihS);' }, n); this.matSel = this.sel.material as never;
    this.inti = this.butir('epitel', '', new THREE.SphereGeometry(1, 20, 14).scale(0.105, 0.17, 0.05), { warna: '#7a2f55', warna2: '#5c1f42', kasar: 0.4, basah: 0.5, sss: '#b04a80', kuatSss: 0.3 }, KOL);
    this.gob = this.butir('goblet', 'Sel goblet', new THREE.LatheGeometry([[0, -0.92], [0.08, -0.9], [0.11, -0.6], [0.2, -0.34], [0.2, -0.08], [0.11, 0.0], [0, 0.03]].map(([x, y]) => new THREE.Vector2(x, y)), 22), { warna: '#c9bd55', warna2: '#a3943a', kasar: 0.3, basah: 0.8, detail: 'd_mukosa', skala: 3.2, kuat: 0.7, sss: '#f2eb9a', kuatSss: 0.4 }, n);
    this.perJ = [14, 24, 34][t]; const sg = new THREE.CylinderGeometry(0.0075, 0.011, 0.3, 5, 6).translate(0, 0.15, 0);
    this.silia = this.butir('silia', 'Silia', sg, { warna: '#ffd9c8', kasar: 0.45, basah: 0.4, sss: '#ffb49a', kuatSss: 0.4, uniform: this.uE, vsAwal: 'uniform float uSilia,uRata;', vs: 'float hS = position.y/.3; vec3 oS = instanceMatrix[3].xyz; float gS = sin(uWaktu*7. - oS.x*2.6 + oS.z*.7); float aS = uSilia*(gS*.13 + .03*gS*gS) ; transformed.x += aS*hS*hS*1.3 + uRata*.2*hS*hS; transformed.y -= abs(aS)*hS*hS*.45 + uRata*.17*hS*hS; transformed.z += uRata*.08*sin(oS.x*40.)*hS;' }, n * this.perJ);
    // lendir: lempeng yang permukaannya bergelombang dan ikut tersapu
    const lg = new THREE.BoxGeometry(5.3, 1, 2.02, 70, 1, 24).translate(0, 0.5, 0);
    this.lend = this.jala('lendir', 'Lendir', lg, { warna: '#a9b13c', warna2: '#8d952c', kasar: 0.08, basah: 1, detail: 'd_mukosa', skala: 1.1, kuat: 0.25, sss: '#dbe36a', kuatSss: 0.25, opasitas: 0.6, uniform: this.uE, vsAwal: 'uniform float uTebal,uAlir,uKental;', vs: 'float gL = sin(position.x*2.1 - uAlir*1.1)*cos(position.z*2.6+position.x*.7 - uAlir*.4); float gm = sin(position.x*4.3+position.z*3.1 - uAlir*2.)*.4; transformed.y = .27 + position.y*(uTebal*(.75+.3*gL+.12*gm*uKental)) - (1.-position.y)*.03*gL;' }); this.lend.renderOrder = 4;
    // jaringan di bawah epitel
    const bw = new RoundedBoxGeometry(5.24, 1.06, 2.0, 3, 0.05); bw.translate(0, -1.47, 0);
    this.jala('basal', 'Membran basal', new RoundedBoxGeometry(5.26, 0.045, 2.02, 2, 0.02).translate(0, -0.945, 0), { warna: '#d3a58c', warna2: '#b98570', detail: 'd_mukosa', skala: 2.2, kuat: 0.35, kasar: 0.6, basah: 0.2 });
    this.jala('jaringan', 'Jaringan ikat', bw, { warna: '#c98478', warna2: '#a95f5c', kasar: 0.55, basah: 0.4, detail: 'd_mukosa', skala: 1.6, kuat: 0.6, sss: '#ff8a70', kuatSss: 0.2, opasitas: 0.34, xray: 0 }, { luar: true }).renderOrder = 5;
    this.kap = this.jala('kapiler', 'Kapiler', new THREE.TubeGeometry(this.kapK, 60, 0.2, 18), { warna: '#c8454a', warna2: '#a52a3a', kasar: 0.35, basah: 0.6, sss: '#ff5a5a', kuatSss: 0.3, opasitas: 0.45, uniform: { uBuka: { value: 0 } }, vsAwal: 'uniform float uBuka;', vs: 'transformed += normal*uBuka*.085;' }); this.kap.renderOrder = 3;
    this.eri = this.butir('kapiler', '', Bentuk.eritrosit(), { warna: WARNA.eritOksi, kasar: 0.35, basah: 0.6, sss: '#ff5a50', kuatSss: 0.25 }, [18, 26, 34][t]);
    this.srf = this.jala('saraf', 'Ujung saraf batuk', gabung([new THREE.TubeGeometry(this.jalurSrf, 60, 0.026, 8), new THREE.TubeGeometry(kurva([[-0.5, -1.05, 0.72], [-0.2, -0.6, 0.66], [-0.1, 0.0, 0.5]]), 24, 0.016, 8), new THREE.TubeGeometry(kurva([[0.0, -1.32, 0.72], [0.6, -0.8, 0.7], [0.7, 0.0, 0.5]]), 24, 0.016, 8)]), { warna: '#f2d469', kasar: 0.35, basah: 0.5, sss: '#ffe48a', pancar: '#ffcf3a', kuatPancar: 0.15 });
    this.denyut = this.butir('saraf', '', new THREE.IcosahedronGeometry(1, 2), { warna: '#fff2b0', pancar: '#ffe05a', kuatPancar: 2.2 }, 8);
    this.debu = this.butir('debu', 'Debu', Bentuk.debu(), { warna: '#6d6258', warna2: '#4a423b', kasar: 0.85, basah: 0.05 }, 34);
    this.virus = this.butir('virus', 'Virus', virusKecil(), { warna: '#7c4fb0', warna2: '#5b3590', kasar: 0.45, basah: 0.4, sss: '#b48ae0' }, 46);
    this.batang = this.butir('kuman', 'Kuman', Bentuk.batang(), { warna: '#5f9a6a', warna2: '#3f7a50', kasar: 0.45, basah: 0.45, sss: '#9ad8a0' }, 40); this.rantai = this.butir('kuman', '', Bentuk.rantai(), { warna: '#4f8fa0', warna2: '#35707f', kasar: 0.45, basah: 0.45, sss: '#8fd0de' }, 34);
    this.leu = this.butir('leukosit', 'Sel radang', Bentuk.leukosit(), { warna: '#d9c3cf', warna2: '#a883a8', kasar: 0.45, basah: 0.5, detail: 'd_mukosa', skala: 1.4, kuat: 0.5, sss: '#e8b8d8' }, 16);
    this.sito = this.butir('sitokin', 'Sitokin dan mediator radang', Bentuk.sitokin(), { warna: '#e2384a', kasar: 0.35, basah: 0.5, pancar: '#e2384a', kuatPancar: 0.5 }, 60);
    this.ob = this.butir('obat', 'Obat', Bentuk.obat(), { warna: '#ffffff', kasar: 0.25, basah: 0.8, pancar: '#ffffff', kuatPancar: 1.4 }, 40);
    this.tok = this.butir('toksin', 'Toksin', Bentuk.toksin(), { warna: '#e58a1f', warna2: '#c0590f', kasar: 0.4, basah: 0.5, pancar: '#e58a1f', kuatPancar: 0.35 }, 50);
    this.ab = this.butir('antibodi', 'Antibodi', Bentuk.antibodi(), { warna: '#f2ead0', kasar: 0.4, basah: 0.4, pancar: '#fff0c0', kuatPancar: 0.3 }, 26);
    const sl = new THREE.BoxGeometry(4.6, 1, 1.9, 60, 1, 22).translate(0, 0.5, 0); this.selap = this.jala('selaput', 'Selaput (pseudomembran)', sl, { warna: '#b9b2a6', warna2: '#8e867b', kasar: 0.7, basah: 0.35, detail: 'd_otot', skala: 1.4, kuat: 0.9, uniform: { uS: { value: 0 } }, vsAwal: 'uniform float uS;', vs: 'float tS = (1.-smoothstep(1.7,2.3,abs(position.x) + .25*sin(position.z*5.))); float bS = sin(position.x*3.7)*cos(position.z*4.1); transformed.y = -.06 + position.y*(.12+.26*tS+.07*bS)*uS;' });
    this.batasPotong = [[-2.6, 2.7], [-2, 1.2], [-1, 1.1]];
    const T = this.titik.bind(this); T('silia', 'Silia', 0.62, 0.24, 0.8, (p) => p.silia > 0.15 && p.rusak < 0.95); T('siliaMati', 'Silia rusak', -0.9, 0.05, 0.8); T('epitel', 'Sel epitel', 1.42, -0.5, 1.0); T('goblet', 'Sel goblet', -1.38, -0.2, 1.0); T('basal', 'Membran basal', -2.0, -0.95, 1.01); T('kapiler', 'Kapiler', 1.6, -1.3, 0.62); T('saraf', 'Ujung saraf batuk', -0.88, -0.35, 0.85, (p) => p.saraf > 0.1);
    this.tanda('lendir', 'Lendir', (o, p) => { o.set(-1.7, 0.27 + this.uE.uTebal.value * 0.7, 1.0); return p.lendir > 0.03; }); this.tanda('debu', 'Debu', (o, p) => { this.diLendir(3, o, 0); return p.debu > 0.1; }); this.tanda('virus', 'Virus', (o, p) => { this.diLendir(5, o, 1); return p.virus > 0.15; }); this.tanda('kuman', 'Kuman', (o, p) => { this.diKuman(3, o); return p.kuman > 0.1; });
    T('edema', 'Jaringan bengkak', 2.3, -1.6, 1.0, (p) => p.edema > 0.2); T('sitokin', 'Mediator radang', 0.3, -0.98, 1.0, (p) => p.sitokin > 0.2); T('selLepas', 'Sel epitel lepas', 0.45, 0.62, 0.7, (p) => p.rusak > 0.35); T('selaput', 'Selaput: fibrin, sel mati, kuman', 0.7, 0.25, 0.95, (p) => p.selaput > 0.3); T('leukosit', 'Neutrofil', -0.2, -1.05, 1.0, (p) => p.radang > 0.3); T('eksudat', 'Eksudat (nanah)', 0.2, 0.55, 0.9, (p) => p.radang > 0.6); this.tanda('toksin', 'Toksin', (o, p) => { o.set(0.6, -0.1, 0.95); return p.toksin > 0.2; }); T('obat', 'Obat', -0.4, 0.8, 0.9, (p) => p.obat > 0.2 || p.obatDarah > 0.2); T('dindingLuka', 'Membran basal terbuka', -0.5, -0.92, 0.95, (p) => p.rusak > 0.5); T('leher', 'Menuju faring', 2.4, 0.5, 0.6);
  }
  private diLendir(i: number, o: THREE.Vector3, j: number) { const x = ((acak(i, 60 + j) * 5.2 + this.uE.uAlir.value * 0.22) % 5.2 + 5.2) % 5.2 - 2.6; return o.set(x, 0.3 + this.uE.uTebal.value * (0.35 + 0.5 * acak(i, 61 + j)), (acak(i, 62 + j) - 0.5) * 1.8); }
  private diKuman(i: number, o: THREE.Vector3) { const c = this.pos[(i * 7) % this.pos.length]; return o.set(c[0] + (acak(i, 5) - 0.5) * 0.3, 0.2 + acak(i, 6) * 0.14, c[2] + (acak(i, 7) - 0.5) * 0.3); }
  /** angkat sel ke-i: 0 utuh, 1 lepas penuh */
  private lepasSel(i: number, r: number) { return ss(0, 0.32, r - acak(i, 3) * 0.68); }
  private susunSel(r: number, tb: number) {
    const v = V(); for (let i = 0; i < this.pos.length; i++) {
      const [x, , z] = this.pos[i], l = this.lepasSel(i, r) * (1 - tb), g = !this.ada[i]; const y = l * (0.55 + acak(i, 4) * 0.25), s = 1 - l * 0.45; v.set(x + l * (acak(i, 8) - 0.5) * 0.5, y, z + l * (acak(i, 9) - 0.5) * 0.2);
      const rx = l * (acak(i, 10) - 0.5) * 2.4, rz = l * (acak(i, 11) - 0.5) * 2.8, u = l > 0.98 && acak(i, 12) < 0.45 ? 0 : s;
      if (g) { this.gob.taruh(i, x, 0, z, 1); this.sel.mati(i); } else { this.sel.taruh(i, v.x, v.y, v.z, u, rx, 0, rz); this.gob.mati(i); }
      if (i >= KOL * (BAR - 1)) { const k = i - KOL * (BAR - 1); if (g || l > 0.05) this.inti.mati(k); else this.inti.taruh(k, x, -0.55, z + 0.186, 1); }
      for (let j = 0; j < this.perJ; j++) { const q = i * this.perJ + j; if (g || l > 0.02) { this.silia.mati(q); continue; } const a = j * 2.4, rr = 0.165 * Math.sqrt((j + 0.5) / this.perJ); this.silia.taruh(q, x + Math.cos(a) * rr, -0.02, z + Math.sin(a) * rr, 0.85 + acak(q, 1) * 0.3); }
    }
    for (const b of [this.sel, this.gob, this.inti, this.silia]) b.beres();
  }
  perbarui(p: Param, w: Waktu) {
    this.u.uWaktu.value = w.t; const E = this.uE; E.uSilia.value = p.silia; E.uRata.value = 1 - klem(p.silia * 1.6); E.uTebal.value = 0.02 + p.lendir * 0.75; E.uKental.value = p.kental; E.uAlir.value = w.alir;
    if (Math.abs(p.rusak - this.lama) > 1e-4 || Math.abs(p.tumbuh - this.lamaTb) > 1e-4) { this.susunSel(p.rusak, p.tumbuh); this.lama = p.rusak; this.lamaTb = p.tumbuh; }
    this.matSel.color.set('#d98a80').lerp(new THREE.Color('#c22f3c'), klem(p.radang * 0.45 + p.edema * 0.2)); this.opas('lendir', p.lendir > 0.02 ? 1 : 0);
    const mk = this.lend.material as THREE.MeshPhysicalMaterial; mk.color.set('#a9b13c').lerp(new THREE.Color('#8f8420'), p.kental); this.opas('silia', 1);
    ((this.kap.material as unknown as { uni: Record<string, THREE.IUniform> }).uni.uBuka).value = klem(p.radang + p.edema) ; mengalir(this.eri, this.kapK, 1, w.t * 0.035, 0.1, 0.09, w.t);
    // bengkak: jaringan ikat menebal dan mendorong epitel ke atas
    const b = p.edema * 0.22; for (const id of ['epitel', 'goblet', 'silia', 'basal', 'lendir']) this.bagian.find((x) => x.id === id)!.objek.forEach((o) => { o.position.y = b - (id === 'lendir' ? p.rusak * (1 - p.tumbuh) * 0.32 : 0); }); const jr = this.bagian.find((x) => x.id === 'jaringan')!.objek[0]; jr.scale.y = 1 + b * 0.72; jr.position.y = 2.0 * (jr.scale.y - 1);
    const v = V(); this.opas('debu', p.debu > 0.01 ? 1 : 0); for (let i = 0; i < this.debu.count; i++) { const m = giliran(p.debu, i); if (m < 0.01) { this.debu.mati(i); continue; } this.diLendir(i, v, 0); this.debu.taruh(i, v.x, v.y + (1 - m) * 1.5, v.z, 0.065 + acak(i, 2) * 0.03, ...pusing(i, w.t * (1 - m))); } this.debu.beres();
    // virus: melayang turun, menempel, lalu masuk ke sel
    this.opas('virus', p.virus > 0.01 ? 1 : 0); for (let i = 0; i < this.virus.count; i++) { const m = giliran(p.virus, i); if (m < 0.01) { this.virus.mati(i); continue; } const c = this.pos[(i * 11) % this.pos.length]; v.set(c[0] + (acak(i, 1) - 0.5) * 0.35, 0.3 + 1.5 * (1 - m) + acak(i, 2) * 0.35 + b, c[2] + (acak(i, 3) - 0.5) * 0.35); this.virus.taruh(i, v.x + Math.sin(w.t + i) * 0.03, v.y + Math.sin(w.t * 1.3 + i * 2) * 0.03, v.z, 0.075, ...pusing(i, w.t)); } this.virus.beres();
    this.opas('kuman', p.kuman > 0.01 ? 1 : 0); const rt = p.jenisKuman > 0.5; for (const [bt, ya] of [[this.batang, !rt], [this.rantai, rt]] as const) { for (let i = 0; i < bt.count; i++) { const m = giliran(p.kuman, i); if (!ya || m < 0.01) { bt.mati(i); continue; } this.diKuman(i, v); const pc = giliran(p.pecah, i), u = 0.085 * (1 - pc); if (u < 0.004) { bt.mati(i); continue; } bt.taruh(i, v.x, v.y + (1 - m) * 1.4 + b, v.z, u, acak(i, 1) * 0.6 + Math.sin(w.t * 1.5 + i) * 0.1, acak(i, 2) * 6, 1.2 + acak(i, 3) * 0.7); } bt.beres(); }
    // leukosit keluar dari kapiler menuju permukaan
    this.opas('leukosit', p.radang > 0.02 ? 1 : 0); for (let i = 0; i < this.leu.count; i++) { const m = giliran(p.radang, i, 0.5); if (m < 0.02) { this.leu.mati(i); continue; } const x = acak(i, 1) * 4.6 - 2.3, naik = i % 2 ? 0.45 + acak(i, 2) * 0.25 : -1.05 + acak(i, 2) * 0.3; this.leu.taruh(i, x + Math.sin(w.t * 0.5 + i) * 0.05, -1.4 + (naik + 1.4) * m, i % 2 ? (acak(i, 3) - 0.3) * 1.2 : 0.96, 0.13, i, w.t * 0.2 + i, 0); } this.leu.beres();
    this.opas('sitokin', p.sitokin > 0.01 ? 1 : 0); for (let i = 0; i < this.sito.count; i++) { if (i / this.sito.count > p.sitokin) { this.sito.mati(i); continue; } const s = (w.t * 0.16 + acak(i, 1)) % 1; const x0 = acak(i, 2) * 4.8 - 2.4; this.sito.taruh(i, x0 + (s * 0.4), -0.7 - s * 0.62, 0.98 - s * 0.35, 0.045 * Math.sin(s * Math.PI) + 0.012, ...pusing(i, w.t)); } this.sito.beres();
    this.opas('obat', p.obat > 0.01 || p.obatDarah > 0.01 ? 1 : 0); if (p.obatDarah > 0.01) mengalirObat(this.ob, this.kapK, p.obatDarah, w.t); else kawanan(this.ob, p.obat, (i, o) => o.set(acak(i, 1) * 4.6 - 2.3, 2.2, acak(i, 2) * 1.6 - 0.8), (i, o) => { this.diKuman(i, o); o.y += 0.05 + b; }, 0.065, w.t);
    this.opas('toksin', p.toksin > 0.01 ? 1 : 0); kawanan(this.tok, p.toksin, (i, o) => { this.diKuman(i, o); }, (i, o) => o.set(acak(i, 1) * 4.4 - 2.2, i % 3 ? -0.2 - acak(i, 2) * 0.6 : -1.35, i % 3 ? 1.0 : 0.6), 0.06, w.t, { goyang: 0.03 });
    this.opas('antibodi', p.antibodi > 0.01 ? 1 : 0); kawanan(this.ab, p.antibodi, (i, o) => o.set(acak(i, 1) * 4 - 2, -1.4, 0.7), (i, o) => { this.diKuman(i, o); o.y += 0.12 + b; }, 0.09, w.t);
    this.opas('selaput', p.selaput > 0.01 ? 1 : 0); ((this.selap.material as unknown as { uni: Record<string, THREE.IUniform> }).uni.uS).value = p.selaput; this.selap.position.y = b;
    const ms = this.srf.material as THREE.MeshPhysicalMaterial; this.opas('saraf', p.saraf > 0.01 ? 1 : 0); ms.emissiveIntensity = 0.12 + p.saraf * 0.35; for (let i = 0; i < 8; i++) { const s = (w.t * 0.45 + i / 8) % 1; this.jalurSrf.getPointAt(s, v); this.denyut.taruh(i, v.x, v.y, v.z, p.saraf > 0.4 ? 0.045 : 0); } this.denyut.beres();
  }
}
function mengalirObat(bt: Butir, k: THREE.Curve<THREE.Vector3>, m: number, t: number) { const v = V(); for (let i = 0; i < bt.count; i++) { if (i / bt.count > m) { bt.mati(i); continue; } const s = (i / bt.count + t * 0.05) % 1; k.getPointAt(s, v); const luar = acak(i, 3) < 0.6 * ss(0.3, 1, m) ? acak(i, 4) : 0; bt.taruh(i, v.x + (acak(i, 1) - 0.5) * 0.1, v.y + (acak(i, 2) - 0.5) * 0.16 + luar * 0.75, v.z + 0.12 + luar * 0.4, 0.05, ...pusing(i, t)); } bt.beres(); }
