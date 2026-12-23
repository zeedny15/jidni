import * as THREE from 'three';
import { SetAdegan, acak, gelombangNapas, klem, type Kam, type Param, type Waktu } from '../three/inti';
import { WARNA, uniBahan, type OpsiBahan } from '../three/bahan';
import { Bentuk, Butir, pusing } from '../three/bentuk';
import type { Tingkat } from '../three/kualitas';
import { ikutButir } from './alat';

/**
 * Potongan bronkus atau bronkiolus. Dinding dihitung di GPU dari beberapa jari-jari lapisan,
 * jadi otot mengerut, dinding bengkak, dan lendir menumpuk memakai satu rumus yang sama.
 * lapis: 0 permukaan lendir, 1 permukaan epitel, 2 dasar epitel, 3 dalam otot, 4 luar otot, 5 luar dinding
 */
const RUMUS = /* glsl */ `
uniform vec4 uA; // kontraksi, bengkak, lendir, sumbat
uniform vec4 uB; // napas 0..1, kolaps ekspirasi, remodeling, rontok
uniform vec4 uC; // ukuran, benda, kaku, lebar
float jariJari(float lapis, float th, float x){
  float kon = uA.x*(.92+.08*sin(x*5.));
  float ot = mix(.86,.56,kon) * (1. + .05*uB.x*(1.-uC.z)) * uC.w;
  float tutup = uB.y*(1.-uB.x)*exp(-pow((x+.15)*1.5,2.)); ot *= 1. - .62*tutup;
  float tebal = .075 + .05*kon + .075*uB.z;
  if(lapis > 4.5) return ot + mix(.17,.13,kon) + .012*sin(th*5.+x*3.);
  if(lapis > 3.5) return ot;
  float r3 = ot - tebal; if(lapis > 2.5) return r3;
  float lip = .5+.5*cos(th*9.+sin(x*1.9)*.55); lip = mix(lip, .5+.5*cos(th*14.-x*.8), .25);
  float tm = .075 + .17*uA.y*(.85+.15*sin(th*3.+x*2.)) + .03*uB.z; float af = (.022 + .10*kon)*(1.-.35*uA.y) ;
  float r2 = max(.09, r3 - tm - af*lip); if(lapis > 1.5) return r2;
  float gug = smoothstep(.35,.75,.5+.5*sin(th*7.+x*6.)*cos(x*9.-th*3.)); float r1 = r2 - .035*(1.-uB.w*gug); if(lapis > .5) return r1;
  float gel = .55+.45*sin(th*4.+x*4.5)*sin(x*3.1+1.3); float lm = uA.z*(.05+.17*gel); float sb = uA.w*exp(-pow((x-.12)*2.6,2.));
  return max(.0, mix(r1 - lm - .004, .0, clamp(sb*1.15,0.,1.)));
}
vec3 titikTabung(float r, float th, float x){ return vec3(x*uC.x*1.9, r*cos(th)*uC.x, r*sin(th)*uC.x); }`;

const M = Math, exp = M.exp, sin = M.sin, cos = M.cos, ss = (a: number, b: number, x: number) => { const t = klem((x - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a: number, b: number, t: number) => a + (b - a) * t;
const BUKA = 1.02, TH0 = M.PI * 0.36 + BUKA, TH1 = M.PI * 0.36 + M.PI * 2 - BUKA; // celah menghadap kamera

export class SetBronkus extends SetAdegan {
  latar = 'gelap' as const; jenis = 'Ilustrasi, tidak sesuai skala' as const;
  awal: Param = { napas: 1, laju: 1, kontraksi: 0, bengkak: 0, lendir: 0.12, sumbat: 0, kolapsEksp: 0, remodel: 0, rontok: 0, eos: 0, merah: 0, udara: 0.7, jebak: 0, obat: 0, obat2: 0, tali: 0, taliPutus: 0, benda: 0, sembuh: 0, kuman: 0, saraf: 0, dahak: 0, sel: 0 };
  kamera: Record<string, Kam> = {
    potong: { p: [4.7, 2.5, 5.0], k: [0.05, -0.05, 0], f: 28 }, dekat: { p: [3.0, 1.4, 2.7], k: [0.5, 0, 0.1], f: 28 }, ujung: { p: [5.4, 1.0, 2.0], k: [0.5, 0, 0], f: 26 }, samping: { p: [0.5, 2.3, 6.2], k: [0, 0, 0], f: 28 }, dinding: { p: [2.7, 1.9, 1.9], k: [1.1, 0.42, 0.42], f: 26 },
  };
  private uA = { value: new THREE.Vector4() }; private uB = { value: new THREE.Vector4() }; private uC = { value: new THREE.Vector4(1, 0, 0, 1) };
  private eos!: Butir; private o2!: Butir; private co2!: Butir; private obat!: Butir; private obat2!: Butir; private tali!: Butir; private gelung!: Butir; private kuman!: Butir; private saraf!: THREE.Mesh; private benda!: THREE.Mesh; private rongsok!: Butir; private matLapis: Record<string, ReturnType<SetAdegan['bahan']>> = {}; private lebar = 1; private kaku = 0;
  constructor(private kecil = false) { super(); if (kecil) { this.awal = { ...this.awal, tali: 1 }; } }

  /** padanan JS dari RUMUS, untuk label dan partikel */
  r(l: number, th: number, x: number) {
    const A = this.uA.value, B = this.uB.value, kon = A.x * (0.92 + 0.08 * sin(x * 5)); let ot = mix(0.86, 0.56, kon) * (1 + 0.05 * B.x * (1 - this.kaku)) * this.lebar; ot *= 1 - 0.62 * B.y * (1 - B.x) * exp(-(((x + 0.15) * 1.5) ** 2));
    if (l > 4.5) return ot + mix(0.17, 0.13, kon) + 0.012 * sin(th * 5 + x * 3); if (l > 3.5) return ot; const r3 = ot - (0.075 + 0.05 * kon + 0.075 * B.z); if (l > 2.5) return r3;
    let lip = 0.5 + 0.5 * cos(th * 9 + sin(x * 1.9) * 0.55); lip = mix(lip, 0.5 + 0.5 * cos(th * 14 - x * 0.8), 0.25); const tm = 0.075 + 0.17 * A.y * (0.85 + 0.15 * sin(th * 3 + x * 2)) + 0.03 * B.z, af = (0.022 + 0.1 * kon) * (1 - 0.35 * A.y), r2 = M.max(0.09, r3 - tm - af * lip); if (l > 1.5) return r2;
    const r1 = r2 - 0.035 * (1 - B.w * ss(0.35, 0.75, 0.5 + 0.5 * sin(th * 7 + x * 6) * cos(x * 9 - th * 3))); if (l > 0.5) return r1;
    const gel = 0.55 + 0.45 * sin(th * 4 + x * 4.5) * sin(x * 3.1 + 1.3); return M.max(0, mix(r1 - A.z * (0.05 + 0.17 * gel) - 0.004, 0, klem(A.w * exp(-(((x - 0.12) * 2.6) ** 2)) * 1.15)));
  }
  titik(l: number, th: number, x: number, o: THREE.Vector3) { const r = this.r(l, th, x); return o.set(x * 1.9, r * cos(th), r * sin(th)); }

  /** kepingan dinding antara dua lapis: permukaan dalam, luar, ujung, dan bidang irisan */
  private keping(l0: number, l1: number, o: OpsiBahan, x0 = -1, x1 = 1, th0 = TH0, th1 = TH1, nt = 96, nx = 26, bulat = 0) {
    const T: number[] = [], L: number[] = [], N: number[] = [], I: number[] = [], P: number[] = []; const tb = (th: number, x: number, l: number, n: number, d: number) => { T.push(th, x); L.push(l, d); N.push(n); P.push(0, 0, 0); return T.length / 2 - 1; };
    const lembar = (a: number, b: number, f: (i: number, j: number) => number, balik: boolean) => { const k: number[] = []; for (let i = 0; i <= a; i++) for (let j = 0; j <= b; j++) k.push(f(i / a, j / b)); for (let i = 0; i < a; i++) for (let j = 0; j < b; j++) { const p = k[i * (b + 1) + j], q = k[(i + 1) * (b + 1) + j], r = k[(i + 1) * (b + 1) + j + 1], s = k[i * (b + 1) + j + 1]; if (balik) I.push(p, r, q, p, s, r); else I.push(p, q, r, p, r, s); } };
    const th = (u: number) => th0 + (th1 - th0) * u, xx = (v: number) => x0 + (x1 - x0) * v, db = (v: number) => bulat * (1 - M.sqrt(M.max(0, 1 - (2 * v - 1) ** 2)));
    lembar(nt, nx, (u, v) => tb(th(u), xx(v), l0, -1, db(v)), true); lembar(nt, nx, (u, v) => tb(th(u), xx(v), l1, 1, -db(v)), false);
    for (const [x, n] of [[x0, -2], [x1, 2]] as const) lembar(nt, 2, (u, v) => tb(th(u), x, l0 + (l1 - l0) * 0 + v * 100, n, x === x0 ? db(0) : db(1)), n > 0);
    for (const [t, n] of [[th0, -3], [th1, 3]] as const) lembar(nx, 2, (u, v) => tb(t, xx(u), l0 + v * 100, n, db(u)), n < 0);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aT', new THREE.Float32BufferAttribute(T, 2)); g.setAttribute('aL', new THREE.Float32BufferAttribute(L, 2)); g.setAttribute('aN', new THREE.Float32BufferAttribute(N, 1)); g.setIndex(I);
    const awal = `attribute vec2 aT, aL; attribute float aN; ${RUMUS} const float L0 = ${l0.toFixed(1)}, L1 = ${l1.toFixed(1)};
      float jariV(float th, float x){ float l = aL.x, a = 0.; if(abs(aN) > 1.5){ a = clamp((l - L0)/100.,0.,1.); return mix(jariJari(L0,th,x)+aL.y, jariJari(L1,th,x)-aL.y, a); } return jariJari(l,th,x) + aL.y; }`;
    const m = new THREE.Mesh(g, this.bahan({ ...o, uniform: { uA: this.uA, uB: this.uB, uC: this.uC, ...o.uniform }, vsAwal: awal, vs: 'transformed = pJ;' })); m.frustumCulled = false;
    const mat = m.material as THREE.Material & { onBeforeCompile: (s: THREE.WebGLProgramParametersWithUniforms, r: THREE.WebGLRenderer) => void }; const dulu = mat.onBeforeCompile;
    mat.onBeforeCompile = (s, r) => { dulu(s, r); s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', `
      float rJ = jariV(aT.x,aT.y); vec3 pJ = titikTabung(rJ,aT.x,aT.y); vec3 er = vec3(0.,cos(aT.x),sin(aT.x)), et = vec3(0.,-sin(aT.x),cos(aT.x)); vec3 objectNormal;
      if(abs(aN) < 1.5){ float e = .02; float dt = (jariV(aT.x+e,aT.y)-jariV(aT.x-e,aT.y))/(2.*e), dx = (jariV(aT.x,aT.y+e)-jariV(aT.x,aT.y-e))/(2.*e*1.9); objectNormal = normalize(er - et*dt/max(rJ,.05) - vec3(1.,0.,0.)*dx)*sign(aN); }
      else if(abs(aN) < 2.5) objectNormal = vec3(sign(aN),0.,0.); else objectNormal = et*sign(aN);`).replace('vNo = objectNormal; vPo = position;', 'vNo = vec3(0.,0.,1.); vPo = abs(aN) < 1.5 ? vec3(aT.y*1.9, aT.x*.8, 0.) : abs(aN) < 2.5 ? vec3(pJ.zy, 0.) : vec3(pJ.x, rJ, 0.);'); };
    const kunci = mat.customProgramCacheKey.bind(mat); mat.customProgramCacheKey = () => kunci() + 'tabung'; return m;
  }
  async muat(t: Tingkat) {
    this.tingkat = t; const nt = [56, 80, 112][t], nx = [16, 22, 30][t], K = this.kecil;
    this.uC.value.set(1, 0, K ? 0 : 0.6, 1); this.kaku = K ? 0 : 0.6;
    const ep = this.keping(1, 2, { warna: '#eeb0a4', warna2: '#d98880', kasar: 0.38, basah: 0.7, detail: 'd_mukosa', skala: 2.6, kuat: 0.35, sss: '#ff7a68', kuatSss: 0.3 }, -1, 1, TH0, TH1, nt, nx);
    const sm = this.keping(2, 3, { warna: '#e39a90', warna2: '#c9736d', kasar: 0.5, basah: 0.5, detail: 'd_mukosa', skala: 3.2, kuat: 0.4, sss: '#e0473f', kuatSss: 0.25 }, -1, 0.97, TH0, TH1, nt, nx);
    this.tambah('epitel', 'Epitel', ep); this.tambah('mukosa', 'Lapisan bawah epitel', sm); this.matLapis = { ep: ep.material as never, sm: sm.material as never };
    const otot: THREE.Mesh[] = [], nb = 11; for (let i = 0; i < nb; i++) { const a = -1 + (i / nb) * 1.9, b = a + 1.9 / nb - 0.016; otot.push(this.keping(3, 4, { warna: '#b4433f', warna2: '#7d2428', kasar: 0.42, basah: 0.55, detail: 'd_otot', skala: [1.2, 1.2, 1.2], kuat: 0.55, sss: '#ff4a3a', kuatSss: 0.18 }, a, b, TH0, TH1, nt, 6, 0.022)); }
    this.tambah('otot', 'Otot polos', otot);
    this.tambah('luar', K ? 'Jaringan luar' : 'Dinding luar', this.keping(4, 5, { warna: K ? '#e8c3b4' : '#ecd0bf', warna2: '#d9a898', kasar: 0.6, basah: 0.25, detail: 'd_mukosa', skala: 1.7, kuat: 0.45, sss: '#e08a70', kuatSss: 0.2 }, -1, 0.72, TH0, TH1, nt, nx), { luar: true });
    if (!K) { const rw: THREE.Mesh[] = []; for (let i = 0; i < 9; i++) { const th = TH0 + 0.12 + (i % 3) * 1.42 + (i > 2 && i < 6 ? 0.35 : 0), x = -0.92 + Math.floor(i / 3) * 0.54; rw.push(this.keping(4.6, 6, { warna: WARNA.rawan, warna2: WARNA.rawan2, kasar: 0.35, basah: 0.6, detail: 'd_tulang', skala: 2, kuat: 0.12, sss: '#a8dcf2', kuatSss: 0.35 }, x, x + 0.4, th, th + 1.05, 20, 8, 0.05)); } this.tambah('rawan', 'Tulang rawan', rw, { luar: true }); }
    const ld = this.keping(0, 1, { warna: '#c3cb58', warna2: '#a3ab3c', kasar: 0.12, basah: 1, detail: 'd_mukosa', skala: 1.6, kuat: 0.3, sss: '#e6ef80', kuatSss: 0.4, opasitas: 0.86, fsAwal: 'uniform vec4 uA;', fsWarna: 'float glJ = .5+.5*sin(vPo.y*5.+vPo.x*4.5)*sin(vPo.x*3.1+1.3) + (cJ-.5)*.35; if(glJ > .1+uA.z*1.45+uA.w*2.) discard;' }, -0.99, 0.985, TH0 + 0.01, TH1 - 0.01, nt, nx); ld.renderOrder = 2; this.tambah('lendir', 'Lendir', ld);
    // butir-butir
    const b = (g: THREE.BufferGeometry, o: OpsiBahan, n: number) => new Butir(g, this.bahan(o), n), nU = [70, 110, 160][t];
    this.o2 = b(Bentuk.o2(), { warna: WARNA.o2, kasar: 0.3, basah: 0.7, pancar: WARNA.o2, kuatPancar: 0.5 }, nU); this.co2 = b(Bentuk.co2(), { warna: WARNA.co2, kasar: 0.3, basah: 0.7, pancar: WARNA.co2, kuatPancar: 0.45 }, nU); this.tambah('udara', 'Udara', [this.o2, this.co2]);
    this.eos = b(Bentuk.leukosit(), { warna: '#f08a78', warna2: '#d2455a', kasar: 0.45, basah: 0.5, detail: 'd_mukosa', skala: 3, kuat: 0.6, sss: '#ff6a5a' }, 46); this.tambah('eos', 'Sel radang (eosinofil)', this.eos);
    this.rongsok = b(Bentuk.debu(), { warna: '#d9a59a', warna2: '#b98a70', kasar: 0.6, basah: 0.4 }, 60); this.tambah('sel', 'Sel mati', this.rongsok);
    this.obat = b(Bentuk.obat(), { warna: '#ffffff', kasar: 0.25, basah: 0.8, pancar: '#ffffff', kuatPancar: 1.5 }, 60); this.obat2 = b(Bentuk.obatB(), { warna: '#ffffff', kasar: 0.25, basah: 0.8, pancar: '#fff3da', kuatPancar: 1.4 }, 60); this.tambah('obat', 'Obat', [this.obat, this.obat2]);
    this.kuman = b(Bentuk.batang(), { warna: '#6f8f4e', warna2: '#4f6d38', kasar: 0.5, basah: 0.4 }, 40); this.tambah('kuman', 'Kuman', this.kuman);
    this.tali = b(new THREE.CylinderGeometry(0.012, 0.02, 1, 8).translate(0, 0.5, 0), { warna: '#efc9b8', warna2: '#d9a08f', kasar: 0.5, basah: 0.4, sss: '#ff9a80' }, 54); this.gelung = b(new THREE.SphereGeometry(1, 24, 18), { warna: '#dd9c90', warna2: '#b8696a', kasar: 0.35, basah: 0.6, detail: 'd_mukosa', skala: 1.5, kuat: 0.35, sss: '#ff9a88', kuatSss: 0.3 }, 54); this.tambah('tali', 'Dinding alveolus (penyangga)', [this.tali, this.gelung]);
    // saraf di dinding
    const kur = new THREE.CatmullRomCurve3([[-1.95, 1.35, -0.3], [-1.2, 1.12, -0.1], [-0.4, 1.14, 0.1], [0.4, 1.02, 0.16], [1.1, 0.9, 0.22]].map((p) => new THREE.Vector3(...(p as [number, number, number])))); this.saraf = new THREE.Mesh(new THREE.TubeGeometry(kur, 60, 0.028, 10), this.bahan({ warna: '#f4d66a', kasar: 0.4, basah: 0.5, sss: '#ffe98a', pancar: '#ffd84a', kuatPancar: 0.2 })); this.tambah('saraf', 'Saraf vagus', this.saraf);
    const kg = new THREE.LatheGeometry(Array.from({ length: 28 }, (_, i) => { const a = (i / 27) * M.PI; return new THREE.Vector2(sin(a) * (0.62 + 0.14 * cos(2 * a)) * 0.9, -cos(a) * 1.05); }), 32); kg.scale(0.6, 0.6, 0.6).rotateZ(M.PI / 2 - 0.15); kg.computeVertexNormals(); this.benda = new THREE.Mesh(kg, this.bahan({ warna: '#c98f4e', warna2: '#8f5c2a', kasar: 0.75, basah: 0.15, detail: 'd_tulang', skala: 2.4, kuat: 0.7 })); this.tambah('benda', 'Benda asing', this.benda);
    this.batasPotong = [[-1.9, 1.95], [-1, 1.1], [-1, 1.1]];
    const j = (id: string, teks: string, l: number, th: number, x: number, sy?: (p: Param) => boolean) => { this.jangkar[id] = { teks, di: (o, p) => { this.titik(l, th, x, o); return sy ? sy(p) : true; } }; };
    // titik di tengah tebal lapisan, bukan di batasnya
    const jt = (id: string, teks: string, l0: number, l1: number, th: number, x: number) => { this.jangkar[id] = { teks, di: (o) => { const r = (this.r(l0, th, x) + this.r(l1, th, x)) / 2; o.set(x * 1.9, r * cos(th), r * sin(th)); return true; } }; };
    jt('otot', 'Otot polos', 3, 4, TH0 + 0.35, 0.86); j('epitel', 'Epitel', 1, TH1 - 0.5, 0.35); jt('mukosa', 'Dinding bengkak', 2, 3, TH1 - 0.02, 0.55); jt('dinding', 'Lapisan bawah epitel', 2, 3, TH1 - 0.02, 0.55); j('lendir', 'Lendir', 0, TH1 - 1.0, 0.05, (p) => p.lendir > 0.05); j('luar', 'Dinding luar', 5, TH0 + 0.5, 0.2); j('rawan', 'Tulang rawan', 5, TH0 + 0.6, -0.45); j('basal', 'Membran basal menebal', 2.05, TH1 - 0.02, -0.3);
    this.jangkar.lumen = { teks: 'Lumen', di: (o) => { o.set(1.75, 0, 0); } }; this.jangkar.eos = { teks: 'Eosinofil', di: (o, p) => { this.eosDi(1, o); return p.eos > 0.2; } }; this.jangkar.radangSel = { teks: 'Sel radang', di: this.jangkar.eos.di }; this.jangkar.udaraTerjebak = { teks: 'Udara terjebak', di: (o) => { o.set(-1.35, 0, 0.12); } }; this.jangkar.sumbatan = { teks: 'Sumbatan lendir dan sel mati', di: (o, p) => { o.set(0.3, 0.05, 0.2); return p.sumbat > 0.3; } }; this.jangkar.saraf = { teks: 'Saraf vagus', di: (o, p) => { o.set(-0.4, 1.14, 0.1); return p.saraf > 0.2; } };
    this.jangkar.tali = { teks: 'Dinding alveolus menahan bronkiolus', di: (o, p) => { o.set(-0.2, this.r(5, 0.2, 0) + 0.3, 0.2); return p.tali > 0.3; } }; this.jangkar.benda = { teks: 'Benda asing', di: (o, p) => { o.set(0.1, 0.1, 0.35); return p.benda > 0.3; } }; this.jangkar.celah = { teks: 'Celah udara', di: (o) => { o.set(0.1, 0.52 * this.lebar, 0.2); } }; this.jangkar.obat = { teks: 'Obat', di: (o, p) => { this.obatDi(2, 0, p, 0, o); return p.obat > 0.2 || p.obat2 > 0.2; } }; this.jangkar.kuman = { teks: 'Kuman', di: ikutButir(this.kuman, (o, p) => { this.titik(1, TH1 - 1.4, -0.2, o); return p.kuman > 0.2; }) }; this.jangkar.selMati = { teks: 'Sel epitel lepas', di: (o, p) => { this.titik(0, TH1 - 1.2, 0.1, o); return p.sel > 0.2; } };
  }
  private eosDi(i: number, o: THREE.Vector3) { const sisi = i % 3, x = acak(i, 2) * 1.7 - 0.85, a = 0.25 + acak(i, 3) * 0.5; if (sisi < 2) { const th = sisi ? TH0 : TH1, r = mix(this.r(2, th, x), this.r(3, th, x), a); o.set(x * 1.9, r * cos(th), r * sin(th)); } else { const th = TH0 + acak(i, 5) * (TH1 - TH0), r = mix(this.r(2, th, 0.96), this.r(3, th, 0.96), a); o.set(0.965 * 1.9, r * cos(th), r * sin(th)); } return o; }
  /** obat terlihat di bidang irisan (menuju otot) dan di permukaan lumen */
  private obatDi(i: number, jns: number, p: Param, t: number, o: THREE.Vector3) { const m = jns ? p.obat2 : p.obat, s = klem(m * 1.9 - acak(i, 11 + jns) * 0.9), iris = i % 5 < 3, th = iris ? (i % 2 ? TH0 - 0.05 : TH1 + 0.05) : TH0 + 0.1 + acak(i, 12 + jns) * (TH1 - TH0 - 0.2), xa = acak(i, 13 + jns) * 1.6 - 0.75, sm = s * s * (3 - 2 * s), x = mix(1.55, xa, M.min(1, sm * 1.5)), dalam = iris ? (jns ? 2.6 : 3.6) : 0, r = mix(acak(i, 14) * 0.18, iris && !jns ? (this.r(3, th, x) + this.r(4, th, x)) / 2 : iris ? (this.r(2, th, x) + this.r(3, th, x)) / 2 : this.r(dalam, th, x) - 0.03, klem(sm * 2 - 1)); return o.set(x * 1.9, r * cos(th) + sin(t * 2 + i) * 0.01, r * sin(th)); }
  perbarui(p: Param, w: Waktu) {
    const n = klem(gelombangNapas(w.fase) * p.napas + (1 - p.napas) * 0.5), v = new THREE.Vector3(); this.u.uWaktu.value = w.t; const katup = p.benda;
    this.lebar = 1 + katup * (0.07 * n - 0.12 * (1 - n)); this.uC.value.w = this.lebar;
    this.uA.value.set(p.kontraksi, p.bengkak, p.lendir, p.sumbat); this.uB.value.set(n, p.kolapsEksp, p.remodel, p.rontok);
    // radang memerahkan mukosa
    for (const k of ['ep', 'sm'] as const) { const m = this.matLapis[k], x = uniBahan(m); m.color.set(k === 'ep' ? '#eeb0a4' : '#e39a90').lerp(new THREE.Color('#c92f3c'), p.merah * (k === 'ep' ? 0.45 : 0.62)); (x.uWarna2.value as THREE.Color).set(k === 'ep' ? '#d98880' : '#c9736d').lerp(new THREE.Color('#96182a'), p.merah * 0.6); }
    // udara: rombongan maju saat tarik napas, mundur saat hembus. Bila terjebak, sebagian tidak bisa keluar.
    const N = this.o2.count, f = ((w.fase % 1) + 1) % 1, masuk = f < 0.42, buka = klem((this.r(0, 1.2 + M.PI, 0.1) - 0.02) / 0.35);
    for (let i = 0; i < N; i++) {
      const a = acak(i, 1), tertahan = acak(i, 6) < p.jebak * 0.85; let x: number;
      if (i / N > p.udara) { this.o2.mati(i); this.co2.mati(i); continue; }
      const laj = w.fase * 1.0 + a, s = laj - M.floor(laj); // satu putaran per napas
      if (masuk || !tertahan) x = masuk ? 1.25 - ((f / 0.42) * 1.5 + a * 1.1) % 2.4 : -1.15 + (((f - 0.42) / 0.58) * 1.5 + a * 1.1) % 2.4; else x = -0.95 + a * 0.5 + 0.03 * sin(w.t * 3 + i);
      if (!masuk && !tertahan && buka < 0.12 && x > -0.1) x = -0.9 + a * 0.6;
      if (p.sumbat > 0.9 && x < 0.35 && x > -0.45) { this.o2.mati(i); this.co2.mati(i); continue; }
      const th = acak(i, 2) * 6.28 + s * 0.7, rm = M.max(0, this.r(0, 2.8, klem(x, -1, 1)) - 0.06); let r = rm * M.sqrt(acak(i, 3)) * 0.85; if (katup > 0.3 && M.abs(x) < 0.5) r = 0.5 * this.lebar;
      if (rm < 0.03 || (katup > 0.3 && !masuk && M.abs(x) < 0.45)) { this.o2.mati(i); this.co2.mati(i); continue; }
      const uk = 0.036; if (!masuk && acak(i, 8) < 0.6) { this.co2.taruh(i, x * 1.9, r * cos(th), r * sin(th), uk, ...pusing(i, w.t)); this.o2.mati(i); } else { this.o2.taruh(i, x * 1.9, r * cos(th), r * sin(th), uk, ...pusing(i, w.t)); this.co2.mati(i); }
    }
    this.o2.beres(); this.co2.beres();
    this.opas('eos', p.eos > 0.01 ? 1 : 0); for (let i = 0; i < this.eos.count; i++) { const s = klem(p.eos * 1.5 - acak(i, 9) * 0.5); this.eosDi(i, v); if (s < 0.02) this.eos.mati(i); else this.eos.taruh(i, v.x, v.y, v.z, 0.062 * s, i, i * 2, w.t * 0.1); } this.eos.beres();
    this.opas('sel', p.sel > 0.01 ? 1 : 0); for (let i = 0; i < this.rongsok.count; i++) { const s = klem(p.sel * 1.4 - acak(i, 4) * 0.4); if (s < 0.02) { this.rongsok.mati(i); continue; } const x = p.sumbat > 0.3 ? 0.12 + (acak(i, 1) - 0.5) * 0.8 : acak(i, 1) * 1.7 - 0.85, th = TH0 + acak(i, 2) * (TH1 - TH0), r1 = this.r(1, th, x), r = mix(r1 - 0.03, r1 * acak(i, 3), 0.35 + p.sumbat * 0.65); this.rongsok.taruh(i, x * 1.9, r * cos(th), r * sin(th), 0.055 * s, i, i, i); } this.rongsok.beres();
    for (const [b, m, jn] of [[this.obat, p.obat, 0], [this.obat2, p.obat2, 1]] as const) { for (let i = 0; i < b.count; i++) { if (m < 0.01) { b.mati(i); continue; } this.obatDi(i, jn, p, w.t, v); b.taruh(i, v.x, v.y, v.z, klem(m * 6) * 0.056, ...pusing(i, w.t)); } b.beres(); } this.opas('obat', p.obat > 0.01 || p.obat2 > 0.01 ? 1 : 0);
    this.opas('kuman', p.kuman > 0.01 ? 1 : 0); for (let i = 0; i < this.kuman.count; i++) { if (acak(i, 3) > p.kuman) { this.kuman.mati(i); continue; } const x = acak(i, 1) * 1.7 - 0.85, th = TH0 + acak(i, 2) * (TH1 - TH0); this.titik(0, th, x, v); this.kuman.taruh(i, v.x, v.y, v.z, 0.05, i, i * 3 + sin(w.t + i) * 0.2, i); } this.kuman.beres();
    this.opas('tali', p.tali > 0.01 ? 1 : 0); for (let i = 0; i < this.tali.count; i++) { const th = TH0 + 0.1 + ((i % 9) / 8) * (TH1 - TH0 - 0.2), x = -0.9 + M.floor(i / 9) * 0.29, r0 = this.r(5, th, x) - 0.03, R = 1.3, putus = acak(i, 7) < p.taliPutus, pj = putus ? 0.14 + acak(i, 8) * 0.12 : R - r0; const mr = (acak(i, 9) - 0.5) * 0.5; this.tali.hadap(i, x * 1.9, r0 * cos(th), r0 * sin(th), putus ? 0.8 : 1 - 0.0, mr, cos(th + mr * 0.4), sin(th + mr * 0.4), pj * p.tali); const gR = (putus ? 0.36 : 0.23) * p.tali, gr = R + 0.17 + (putus ? 0.1 : 0); if (putus && i % 3) this.gelung.mati(i); else this.gelung.taruh(i, x * 1.9 + mr * 0.6, gr * cos(th + mr * 0.4), gr * sin(th + mr * 0.4), gR, 0, i, 0); } this.tali.beres(); this.gelung.beres();
    this.opas('saraf', p.saraf); (this.saraf.material as THREE.MeshPhysicalMaterial).emissiveIntensity = 0.2 + p.saraf * (0.5 + 0.5 * sin(w.t * 6)) * 0.8;
    this.opas('benda', p.benda > 0.01 ? 1 : 0); this.benda.scale.setScalar(0.94 * klem(p.benda)); this.benda.position.set(0.1, -0.03, 0);
    this.opas('lendir', p.lendir > 0.02 || p.sumbat > 0.02 ? 1 : 0);
  }
}
export class SetBronkiolus extends SetBronkus { constructor() { super(true); } }
