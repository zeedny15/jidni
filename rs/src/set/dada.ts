import * as THREE from 'three';
import { SetAdegan, acak, gelombangNapas, halus, klem, type Kam, type Param, type Waktu } from '../three/inti';
import { WARNA, kedalaman, uniBahan, type OpsiBahan, type Bahan } from '../three/bahan';
import { JENIS, medanDada } from '../three/medan';
import { json, kembalikanGeo, pinjamGeo, tekstur, type Geo } from '../three/pemuat';
import { Bentuk, Butir, pusing } from '../three/bentuk';
import type { Tingkat } from '../three/kualitas';

type V3 = [number, number, number];
interface Jalur { simpul: [number, number, number, number][]; induk: number[]; ujung: number[] }
const D = JENIS, v = new THREE.Vector3(), w2 = new THREE.Vector3();

/** Dada manusia: paru, jalan napas, iga, diafragma, jantung, pembuluh. Semua bentuk dari model anatomi. */
const WL = new THREE.Color();
export class SetDada extends SetAdegan {
  latar = 'terang' as const; jenis = 'Model anatomi' as const;
  awal: Param = {
    napas: 1, laju: 1, kembang: 0, kolapsKa: 0, kolapsKi: 0, cairKa: 0, cairKi: 0, geser: 0,
    paru: 1, iga: 0, otot: 0, diafragma: 1, jantung: 1, pembuluh: 1, saluran: 1, rawan: 1, kulit: 0, tulang: 0, kepala: 0,
    udara: 0, co2: 0, bagiUdara: 0.5, bendung: 0, pompa: 1, detak: 1.1, rebah: 0, benda: -1, isiMulut: 0, jarum: 0, nanah: 0, lesi: 0, jenisLesi: 0, lesiMerah: 0, tb: 0, warnaParu: 0, bocor: 0, tahan: 0, hentak: 0, cacatNapasKa: 0,
  };
  kamera: Record<string, Kam> = {
    depan: { p: [0.5, 0.6, 7.6], k: [0.03, 0.12, 0], f: 30 }, beranda: { p: [1.5, 0.95, 8.6], k: [0.03, 0.42, 0], f: 30 }, serong: { p: [4.2, 1.2, 6.2], k: [0, 0.05, 0], f: 30 }, samping: { p: [7.4, 0.5, 0.6], k: [0, 0, 0], f: 30 },
    belakang: { p: [-1.6, 0.9, -7.4], k: [0, 0, 0], f: 30 }, karina: { p: [0.35, 0.85, 3.6], k: [0, 0.38, 0], f: 30 }, basal: { p: [0.6, -0.3, 6.2], k: [0, -0.42, 0], f: 30 }, apeks: { p: [2.1, 1.4, 4.1], k: [0.62, 0.45, 0], f: 28 },
    lateralKa: { p: [-6.4, 0.5, 3.0], k: [-0.15, 0.1, 0], f: 30 }, kanan: { p: [-1.6, 0.5, 5.0], k: [-0.4, 0.1, 0], f: 30 }, kiri: { p: [1.9, 0.4, 5.2], k: [0.5, 0.0, 0], f: 30 }, jantung: { p: [1.0, 0.3, 4.4], k: [0.12, -0.1, 0.1], f: 28 }, dekatBronkusKanan: { p: [-1.4, 0.7, 2.7], k: [-0.28, 0.3, -0.05], f: 30 },
    bawahDiafragma: { p: [2.2, -1.9, 6.6], k: [0, -0.35, 0], f: 30 }, tusuk: { p: [2.35, 0.7, -5.1], k: [1.2, -0.38, -0.6], f: 25 }, penuh: { p: [0.6, 1.0, 11.5], k: [0, 0.95, 0], f: 30 }, rebah: { p: [7.5, 2.6, 5.4], k: [0, 0, 0], f: 30 },
  };
  private geo: string[] = []; private lod = 1; private jalur!: Jalur; private lintasan: { ujung: number; titik: THREE.Vector3[]; panjang: number[]; total: number }[] = [];
  private udara!: Butir; private karbon!: Butir; private jantungG = new THREE.Group(); private vena!: Bahan; private cair!: { ka: Bahan; ki: Bahan };
  private kacang!: THREE.Mesh; private cairMulut!: Butir; private jarumG = new THREE.Group(); private tetes!: Butir; private dg = new THREE.Group(); private tb: { paru: THREE.Mesh[]; lesi: THREE.Mesh[] } = { paru: [], lesi: [] };
  private kepalaG = new THREE.Group(); siapKepala = false;

  private async ambil(n: string, lod = this.lod): Promise<Geo> { this.geo.push(`${n}|${lod}`); const g = await pinjamGeo(n, lod); Object.values(g).forEach((b) => { b.userData.pinjam = true; }); return g; }
  private jaring(g: THREE.BufferGeometry, o: OpsiBahan, bayang = true) {
    const m = new THREE.Mesh(g, this.bahan(o)); m.frustumCulled = false;
    if (this.tingkat === 2 && bayang) { m.castShadow = m.receiveShadow = true; m.customDepthMaterial = kedalaman(this.u, o.medan ?? 5); } return m;
  }
  async muat(tingkat: Tingkat) {
    this.tingkat = tingkat; this.lod = 2 - tingkat;
    const [g, j, jalur] = await Promise.all([this.ambil('dada'), this.ambil('jantung'), json<Jalur>('model/jalur.json')]); this.jalur = jalur;
    this.akar.add(this.dg); const induk = this.dg, peta = tingkat === 1 ? 'n_paru_2k' : 'n_paru_1k';
    const paru = (['paru_ka_atas', 'paru_ka_tengah', 'paru_ka_bawah', 'paru_ki_atas', 'paru_ki_bawah'] as const).map((n) => this.jaring(g[n], { warna: WARNA.paru, warna2: WARNA.paru2, kasar: 0.42, basah: 0.55, detail: 'd_paru', skala: 2.5, kuat: 0.2, campur: 0.72, sss: '#d8382f', kuatSss: 0.16, medan: D.paru, dalam: '#c4605f', bercak: true, petaUv: peta, kuatUv: 0.9 }));
    if (tingkat === 2) { // tekstur 4K menyusul setelah adegan tampil, supaya unduhan awal kecil
      let batal = false; const w = setTimeout(() => void tekstur('n_paru_4k').then((t) => { if (!batal) paru.forEach((m) => { uniBahan(m.material as Bahan).uPetaUv.value = t; }); }).catch(() => {}), 2500); this.lepas.push(() => { batal = true; clearTimeout(w); });
    }
    this.tambah('paru_ka', 'Paru kanan', paru.slice(0, 3), { induk, luar: true }); this.tambah('paru_ki', 'Paru kiri', paru.slice(3), { induk, luar: true });
    const lendir = this.jaring(g.mukosa_napas, { warna: '#e6aaa0', warna2: '#cf7f7c', kasar: 0.4, basah: 0.5, detail: 'd_mukosa', skala: 3, kuat: 0.25, sss: '#e0574a', kuatSss: 0.25, medan: D.saluran, dalam: '#b9545a' });
    this.tambah('saluran', 'Trakea dan bronkus', lendir, { induk });
    const rw = (n: string, medan: number) => this.jaring(g[n], { warna: WARNA.rawan, warna2: WARNA.rawan2, kasar: 0.36, basah: 0.5, detail: 'd_tulang', skala: 2.2, kuat: 0.16, sss: '#9fd0e6', kuatSss: 0.3, medan });
    this.tambah('rawan', 'Tulang rawan', [rw('rawan_trakea', D.saluran), rw('rawan_bronkus', D.saluran)], { induk });
    this.tambah('laring', 'Laring', [rw('rawan_tiroid', D.tetap), rw('rawan_krikoid', D.tetap), rw('rawan_aritenoid', D.tetap), this.jaring(g.epiglotis, { warna: '#e0b0a0', warna2: '#cf8d80', kasar: 0.4, basah: 0.5, detail: 'd_mukosa', skala: 4, kuat: 0.2, medan: D.tetap })], { induk });
    const tl = (n: string) => this.jaring(g[n], { warna: WARNA.tulang, warna2: WARNA.tulang2, kasar: 0.62, basah: 0.12, detail: 'd_tulang', skala: 1.8, kuat: 0.35, sss: '#c98a5a', kuatSss: 0.12, medan: D.dinding, dalam: '#c79c7c' });
    this.tambah('iga_ka', 'Iga kanan', tl('iga_ka'), { induk, luar: true }); this.tambah('iga_ki', 'Iga kiri', tl('iga_ki'), { induk, luar: true });
    this.tambah('sternum', 'Sternum dan rawan iga', [tl('sternum'), this.jaring(g.rawan_iga, { warna: '#cfdcdd', warna2: '#a9c0c8', kasar: 0.45, basah: 0.3, detail: 'd_tulang', skala: 1.8, kuat: 0.2, medan: D.dinding, dalam: '#b9ccd2' })], { induk, luar: true });
    this.tambah('tulang', 'Tulang belakang dan bahu', [tl('vertebra'), this.jaring(g.diskus, { warna: '#c9d6d6', kasar: 0.5, medan: D.dinding }), tl('gelang_bahu')], { induk, luar: true });
    const ot = (n: string, medan: number, sk: V3) => this.jaring(g[n], { warna: WARNA.otot, warna2: WARNA.otot2, kasar: 0.5, basah: 0.35, detail: 'd_otot', skala: sk, kuat: 0.5, sss: '#d8453c', kuatSss: 0.18, medan, dalam: '#7d2a2c' });
    this.tambah('otot', 'Otot interkostal', [ot('interkostal_eksterna', D.dinding, [2.2, 2.2, 2.2]), ot('interkostal_interna', D.dinding, [2.2, 2.2, 2.2])], { induk, luar: true });
    this.tambah('diafragma', 'Diafragma', ot('diafragma', D.diafragma, [0.9, 1.6, 1.6]), { induk });
    // jantung dan pembuluh
    const jt = (n: string, warna: string, w2_: string, medan: number = D.tengah) => this.jaring(j[n], { warna, warna2: w2_, kasar: 0.38, basah: 0.6, detail: 'd_otot', skala: 2, kuat: 0.3, sss: '#d8322c', kuatSss: 0.18, medan, dalam: '#7a1f22' });
    this.jantungG.add(...['ventrikel_kiri', 'ventrikel_kanan', 'atrium_kiri', 'atrium_kanan', 'septum'].map((n) => jt(n, n.startsWith('atrium') ? '#96433f' : '#8a2f2d', '#a8553d')));
    this.tambah('jantung', 'Jantung', this.jantungG, { induk });
    const vp = this.jaring(j.vena_pulmonalis, { warna: '#c62f33', warna2: '#a51a24', kasar: 0.35, basah: 0.6, medan: D.tengah }); this.vena = vp.material as Bahan;
    this.tambah('pembuluh', 'Pembuluh besar', [jt('aorta', '#c8383a', '#a3242c'), vp, jt('arteri_pulmonalis', '#5f4a86', '#4a3769'), jt('vena_kava', '#4f4a86', '#3d3667')], { induk });
    // cairan pleura: rongga pleura asli dipotong pada ketinggian cairan
    const pl = await this.ambil('pleura');
    const buatCair = (n: string, sisi: number) => {
      const uni = { uTinggi: { value: -9 }, uSisi: { value: sisi }, uTegak: { value: new THREE.Vector3(0, 1, 0) } };
      const m = this.jaring(pl[n], { warna: '#d9a441', warna2: '#c98d2e', kasar: 0.12, basah: 1, sss: '#f2c46a', kuatSss: 0.5, medan: D.dinding, opasitas: 0.62, uniform: uni, fsAwal: 'uniform float uTinggi; uniform vec3 uTegak;', fsWarna: 'float hJ = dot(vPo,uTegak) - .16*smoothstep(.55,1.25,abs(vPo.x)); if(hJ > uTinggi) discard; if(!gl_FrontFacing) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.98,.80,.42), .6);' }, false);
      m.renderOrder = 3; return m;
    };
    const cKa = buatCair('rongga_ka', -1), cKi = buatCair('rongga_ki', 1); this.cair = { ka: cKa.material as Bahan, ki: cKi.material as Bahan };
    this.tambah('cairan', 'Cairan pleura', [cKa, cKi], { induk });
    this.siapkanJalur(); this.siapkanIlustrasi();
    this.label();
  }
  /** Kulit dan kepala dimuat terpisah supaya unduhan awal kecil. */
  async muatKepala() {
    if (this.siapKepala) return; this.siapKepala = true;
    const [k, t] = await Promise.all([this.ambil('kulit', Math.max(1, this.lod)), this.ambil('tenggorok', 2)]);
    const kulit = this.jaring(k.kulit, { warna: '#e2b08f', warna2: '#c98d70', kasar: 0.6, basah: 0.1, sss: '#f0a07c', kuatSss: 0.5, medan: D.dinding, xray: 1, opasitas: 0.42 }, false); kulit.renderOrder = 6; this.tambah('kulit', 'Kulit', kulit, { induk: this.dg, luar: true });
    const mk = (n: string, o: Partial<OpsiBahan> = {}) => this.jaring(t[n], { warna: WARNA.mukosa, warna2: WARNA.mukosa2, kasar: 0.4, basah: 0.5, detail: 'd_mukosa', skala: 3, kuat: 0.25, sss: '#e0574a', kuatSss: 0.25, ...o }, false);
    this.kepalaG.add(mk('nasofaring'), mk('orofaring'), mk('laringofaring'), mk('mukosa_hidung'), mk('lidah', { warna: '#c96a66' }), mk('palatum_mole'), mk('uvula'), mk('tonsil_kiri', { warna: '#c4524f' }), mk('tonsil_kanan', { warna: '#c4524f' }));
    this.tambah('faring', 'Hidung, mulut, dan faring', this.kepalaG, { induk: this.dg });
  }
  /** Model paru pasien TB dari CT asli, tiga waktu. */
  async muatTb() {
    if (this.tb.paru.length) return; const t = await this.ambil('tb');
    for (const k of [1, 2, 3]) {
      const p = this.jaring(t[`paru_${k}`], { warna: '#d9a8a0', warna2: '#b97b78', kasar: 0.5, basah: 0.4, detail: 'd_paru', skala: 1.5, kuat: 0.3, medan: D.paru, xray: 1, opasitas: 0.55 }, false), b = this.jaring(t[`bronkus_${k}`], { warna: '#e6b3a8', warna2: '#cf8f86', kasar: 0.4, basah: 0.5, medan: D.saluran }, false);
      const i = this.jaring(t[`infiltrat_${k}`], { warna: '#c9b26a', warna2: '#b3424a', kasar: 0.5, basah: 0.4, detail: 'd_mukosa', skala: 2.4, kuat: 0.5, sss: '#d3263a', kuatSss: 0.4, medan: D.paru }, false), f = this.jaring(t[`fokus_${k}`], { warna: '#8c1f2c', warna2: '#5c1420', kasar: 0.4, basah: 0.6, medan: D.paru }, false);
      p.renderOrder = 4; this.tb.paru.push(p, b); this.tb.lesi.push(i, f); this.tambah(`tb${k}`, `Paru pasien TB, CT ke-${k}`, [p, b, i, f], { induk: this.dg, opas: 0 });
    }
  }
  private siapkanJalur() {
    const { simpul, induk, ujung } = this.jalur;
    // sambungkan ke atas sampai laring supaya udara masuk dari atas
    for (const u of ujung) {
      const t: THREE.Vector3[] = []; for (let i = u; i >= 0; i = induk[i]) t.push(new THREE.Vector3(simpul[i][0], simpul[i][1], simpul[i][2]));
      t.push(new THREE.Vector3(-0.01, 1.9, 0.42)); t.reverse(); if (t.length < 24) continue;
      const pj = [0]; for (let i = 1; i < t.length; i++) pj.push(pj[i - 1] + t[i].distanceTo(t[i - 1])); this.lintasan.push({ ujung: u, titik: t, panjang: pj, total: pj[pj.length - 1] });
    }
  }
  /** titik di lintasan ke-i pada bagian s (0 laring, 1 ujung bronkus) */
  diLintasan(i: number, s: number, o: THREE.Vector3) {
    const l = this.lintasan[i % this.lintasan.length], d = klem(s) * l.total; let k = 1; while (k < l.panjang.length - 1 && l.panjang[k] < d) k++;
    return o.copy(l.titik[k - 1]).lerp(l.titik[k], (d - l.panjang[k - 1]) / Math.max(1e-5, l.panjang[k] - l.panjang[k - 1]));
  }
  private indeksUjung(f: (t: THREE.Vector3) => number) { let b = 0, m = -1e9; this.lintasan.forEach((l, i) => { const s = f(l.titik[l.titik.length - 1]); if (s > m) { m = s; b = i; } }); return b; }
  private jalurKacang = 0; private lepasan: { rebah: number[]; duduk: number[] } = { rebah: [], duduk: [] }; private titikTusuk = new THREE.Vector3(1.114, -0.465, -0.616);
  private siapkanIlustrasi() {
    const N = this.tingkat === 2 ? 520 : this.tingkat === 1 ? 340 : 200, bo2 = this.bahan({ warna: WARNA.o2, kasar: 0.3, basah: 0.6, pancar: WARNA.o2, kuatPancar: 0.35 }), bco = this.bahan({ warna: WARNA.co2, kasar: 0.3, basah: 0.6, pancar: WARNA.co2, kuatPancar: 0.35 });
    this.udara = new Butir(Bentuk.o2(), bo2, N); this.karbon = new Butir(Bentuk.co2(), bco, N); this.tambah('udara', 'Udara', [this.udara, this.karbon], { induk: this.dg });
    // kacang (benda asing): ilustrasi, bukan organ
    const kg = new THREE.LatheGeometry(Array.from({ length: 24 }, (_, i) => { const a = (i / 23) * Math.PI; return new THREE.Vector2(Math.sin(a) * (0.62 + 0.14 * Math.cos(2 * a)) * 0.9, -Math.cos(a) * 1.05); }), 28); kg.scale(0.085, 0.085, 0.085); kg.computeVertexNormals();
    this.kacang = new THREE.Mesh(kg, this.bahan({ warna: '#c98f4e', warna2: '#8f5c2a', kasar: 0.7, basah: 0.2, detail: 'd_tulang', skala: 14, kuat: 0.6 })); this.tambah('benda', 'Benda asing (kacang)', this.kacang, { induk: this.dg });
    this.jalurKacang = this.indeksUjung((t) => (t.x < 0 && t.y < -0.3 && t.z > -0.7 ? -t.y - Math.abs(t.x + 0.5) : -9));
    // isi mulut yang turun mengikuti gravitasi
    this.cairMulut = new Butir(new THREE.IcosahedronGeometry(1, 2), this.bahan({ warna: '#a9b04a', warna2: '#8b8f35', kasar: 0.2, basah: 0.9, sss: '#d9e07a', kuatSss: 0.4 }), 160); this.tambah('isi', 'Isi mulut', this.cairMulut, { induk: this.dg });
    const urut = (f: (t: THREE.Vector3) => number) => this.lintasan.map((l, i) => [f(l.titik[l.titik.length - 1]), i]).sort((a, b) => b[0] - a[0]).slice(0, 9).map((x) => x[1]);
    this.lepasan = { duduk: urut((t) => -t.y + (t.x < 0 ? 0.25 : 0) + (t.z < -0.4 ? 0.1 : 0)), rebah: urut((t) => -t.z * 1.4 + (t.y > -0.1 && t.y < 0.75 ? 0.5 : 0) + (t.x < 0 ? 0.2 : 0)) };
    // jarum torakosentesis
    const baja = this.bahan({ warna: '#dfe4e8', kasar: 0.2, basah: 0.6, logam: 0.9 }); const b1 = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 1.5, 14).translate(0, 0.75, 0), baja), b2 = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.06, 0.34, 20).translate(0, 1.6, 0), this.bahan({ warna: '#8fc4e8', kasar: 0.3, basah: 0.5 })), b3 = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.9, 28, 1, true).translate(0, 2.2, 0), this.bahan({ warna: '#eef6fb', kasar: 0.1, basah: 1, opasitas: 0.35 }));
    this.jarumG.add(b1, b2, b3); this.tambah('jarum', 'Jarum torakosentesis', this.jarumG, { induk: this.dg });
    this.tetes = new Butir(new THREE.IcosahedronGeometry(1, 2), this.bahan({ warna: '#e0b04c', kasar: 0.1, basah: 1, sss: '#f2c46a' }), 40); this.tambah('tetes', 'Cairan yang keluar', this.tetes, { induk: this.dg });
  }
  private label() {
    const di = (x: number, y: number, z: number, jenis: number, syarat?: (p: Param) => boolean) => (o: THREE.Vector3, p: Param) => { medanDada(o.set(x, y, z), jenis, this.u); this.dg.localToWorld(o); return syarat ? syarat(p) : true; };
    const j = (id: string, teks: string, f: (o: THREE.Vector3, p: Param, w: Waktu) => void | boolean) => { this.jangkar[id] = { teks, di: f }; };
    j('faring', 'Faring', di(0.05, 2.25, 0.4, D.tetap)); j('laring', 'Laring', di(0.13, 1.62, 0.55, D.tetap)); j('trakea', 'Trakea', di(0.02, 0.95, 0.36, D.saluran)); j('karina', 'Karina', di(-0.03, 0.42, -0.02, D.saluran));
    j('bronkus', 'Bronkus', di(-0.3, 0.36, 0.0, D.saluran)); j('bronkusKa', 'Bronkus kanan: lebih lebar, pendek, tegak', di(-0.24, 0.37, 0.02, D.saluran)); j('bronkusKi', 'Bronkus kiri', di(0.28, 0.24, -0.02, D.saluran));
    j('bronkiolus', 'Bronkiolus', di(-0.72, -0.06, 0.45, D.paru)); j('alveolus', 'Alveolus', di(0.98, -0.42, 0.42, D.paru)); j('pleura', 'Pleura', di(1.14, 0.18, 0.42, D.paru)); j('pembuluh', 'Pembuluh paru', di(0.33, 0.27, 0.2, D.tengah));
    j('paruKa', 'Paru kanan', di(-0.8, 0.35, 0.72, D.paru)); j('paruKi', 'Paru kiri', di(0.85, 0.35, 0.72, D.paru)); j('jantung', 'Jantung', di(0.35, -0.35, 0.8, D.tengah)); j('diafragma', 'Diafragma', di(0.22, -0.5, 0.66, D.diafragma)); j('diafragmaKi', 'Diafragma', di(0.72, -0.72, 0.5, D.diafragma));
    j('iga', 'Iga', di(-1.2, -0.45, 0.25, D.dinding)); j('interkostal', 'Interkostal eksterna', di(-1.12, 0.12, 0.35, D.dinding)); j('sternum', 'Sternum', di(0, 0.2, 1.02, D.dinding)); j('apeks', 'Apeks paru', di(0.55, 0.98, 0.02, D.paru)); j('apeksKa', 'Apeks paru', di(-0.55, 0.98, 0.02, D.paru)); j('hilus', 'Kelenjar hilus', di(0.36, 0.24, 0.05, D.paru));
    j('lobusBawahKa', 'Lobus bawah kanan', di(-0.85, -0.45, 0.2, D.paru)); j('venaPulmonalis', 'Vena pulmonalis', di(0.36, 0.05, -0.12, D.tengah)); j('atriumKiri', 'Atrium kiri', di(0.05, 0.0, -0.1, D.tengah)); j('ventrikelKiri', 'Ventrikel kiri', di(0.62, -0.45, 0.55, D.tengah));
    j('nanah', 'Nanah di rongga pleura', (o) => { o.set(1.18, Math.max(-0.9, this.tinggiCair(this.pakai.cairKi) - 0.25), 0.35); medanDada(o, D.dinding, this.u); this.dg.localToWorld(o); return this.pakai.cairKi > 0.05; }); j('cairan', 'Cairan pleura', (o) => { const ki = this.pakai.cairKi > this.pakai.cairKa, c = ki ? this.pakai.cairKi : this.pakai.cairKa; o.set(ki ? 1.18 : -1.1, Math.max(-0.9, this.tinggiCair(c) - 0.25), 0.35); medanDada(o, D.dinding, this.u); this.dg.localToWorld(o); return c > 0.05; });
    j('mediastinum', 'Mediastinum', di(0.08, 0.62, 0.42, D.tengah)); j('benda', 'Benda asing', (o) => { this.dg.localToWorld(o.copy(this.kacang.position)); return this.pakai.benda >= 0; });
    j('jarum', 'Jarum masuk di tepi atas iga', (o) => { this.dg.localToWorld(o.copy(this.titikTusuk)); return this.pakai.jarum > 0.3; }); j('lesiTb', 'Infiltrat TB', di(0.85, 0.45, -0.1, D.paru)); j('posterior', 'Paru belakang', di(-0.7, 0.0, -0.75, D.paru)); j('o2', 'O₂', (o, p) => { this.diLintasan(3, 0.42, o); medanDada(o, D.saluran, this.u); this.dg.localToWorld(o); return p.udara > 0.1; }); j('udaraTerjebak', 'Udara terjebak', di(-0.85, -0.25, 0.6, D.paru)); j('kava', 'Vena kava', di(-0.3, 0.6, 0.12, D.tengah)); j('hidung', 'Hidung', di(0.02, 2.78, 1.0, D.tetap)); j('siasar', 'Titik lekat', di(0, 0, 0, D.tengah));
  }
  private pakai: Param = this.awal;
  private tinggiCair(c: number) { return -1.15 + c * 1.95; }
  /** daerah meradang di paru: [x,y,z,r] */
  static LESI: Record<string, { t: [number, number, number, number]; w: V3 }[]> = {
    lobar: [{ t: [-0.95, -0.4, -0.2, 0.85], w: [0.56, 0.12, 0.14] }, { t: [-0.85, -0.8, -0.2, 0.62], w: [0.6, 0.16, 0.15] }],
    luas: [{ t: [-0.8, -0.5, 0.1, 0.8], w: [0.64, 0.22, 0.24] }, { t: [0.9, -0.5, 0.1, 0.8], w: [0.64, 0.22, 0.24] }, { t: [-0.6, 0.35, 0.25, 0.6], w: [0.64, 0.22, 0.24] }, { t: [0.7, 0.4, 0.25, 0.6], w: [0.64, 0.22, 0.24] }],
    hilus: [{ t: [-0.42, 0.1, 0.42, 0.62], w: [0.72, 0.34, 0.4] }, { t: [0.55, 0.1, 0.42, 0.62], w: [0.72, 0.34, 0.4] }],
    apeks: [{ t: [0.55, 0.8, 0.0, 0.34], w: [0.72, 0.62, 0.36] }],
    segmen: [{ t: [-0.62, 0.35, -0.6, 0.42], w: [0.62, 0.5, 0.22] }, { t: [-0.6, -0.55, -0.6, 0.42], w: [0.62, 0.5, 0.22] }],
  };
  perbarui(p: Param, w: Waktu) {
    this.pakai = p; const u = this.u; u.uWaktu.value = w.t;
    let n = gelombangNapas(w.fase) * p.napas; if (p.tahan > 0) n = n * (1 - p.tahan) + p.tahan * p.napas * 0.5;
    if (p.hentak > 0) { const h = Math.pow(Math.max(0, Math.sin(w.tl * 3.1)), 6); n -= h * 1.1 * p.hentak; }
    u.uNapas.value.set(n, p.kembang, p.geser, p.cacatNapasKa); u.uKolaps.value.set(p.kolapsKa, p.kolapsKi, p.cairKa, p.cairKi);
    // sikap tubuh: 0 tegak, 1 telentang, -1 tengkurap
    this.dg.rotation.set(-p.rebah * Math.PI * 0.5, 0, 0);
    for (const [id, k] of [['paru_ka', 'paru'], ['paru_ki', 'paru'], ['iga_ka', 'iga'], ['iga_ki', 'iga'], ['sternum', 'iga'], ['tulang', 'tulang'], ['otot', 'otot'], ['diafragma', 'diafragma'], ['jantung', 'jantung'], ['pembuluh', 'pembuluh'], ['saluran', 'saluran'], ['rawan', 'rawan'], ['laring', 'rawan'], ['kulit', 'kulit'], ['faring', 'kepala']] as const) this.opas(id, p[k]);
    if ((p.kulit > 0 || p.kepala > 0) && !this.siapKepala) void this.muatKepala();
    if (p.tb > 0 && !this.tb.paru.length) void this.muatTb();
    // lesi
    const jenis = ['lobar', 'luas', 'hilus', 'apeks', 'segmen'] as const, dft = SetDada.LESI[jenis[klem(Math.round(p.jenisLesi ?? 0), 0, 4)]];
    for (let i = 0; i < 8; i++) { const d = dft[i]; if (d) { u.uBercak.value[i].set(...d.t); const c = WL.setRGB(d.w[0], d.w[1], d.w[2], THREE.SRGBColorSpace); u.uBercakW.value[i].set(c.r, c.g, c.b, p.lesi); } else u.uBercakW.value[i].w = 0; }
    // jantung berdenyut
    const dn = Math.pow(Math.max(0, Math.sin(w.t * Math.PI * p.detak)), 3) * p.pompa; const pj = this.jantungG, sx = 1 - dn * 0.055 + p.bendung * 0.03, sy = 1 - dn * 0.035 + p.bendung * 0.03; pj.scale.set(sx, sy, sx); pj.position.set(0.2 * (1 - sx), -0.35 * (1 - sy), 0.35 * (1 - sx));
    this.vena.color.set(WARNA.arteri).lerp(new THREE.Color('#7a1030'), p.bendung * 0.6); this.vena.emissive.set('#ff3040'); this.vena.emissiveIntensity = p.bendung * 0.25;
    // cairan pleura mengikuti gravitasi, juga saat berbaring
    const g = v.set(0, 1, 0).applyAxisAngle(w2.set(1, 0, 0), p.rebah * Math.PI * 0.5);
    for (const [b, c] of [[this.cair.ka, p.cairKa], [this.cair.ki, p.cairKi]] as const) { const x = (b as unknown as { uni: Record<string, THREE.IUniform> }).uni; (x.uTegak.value as THREE.Vector3).copy(g); x.uTinggi.value = c > 0.004 ? this.tinggiCair(c) * Math.max(0.35, Math.abs(Math.cos(p.rebah * 1.57))) : -9; }
    this.cair.ki.color.setRGB(...(p.nanah > 0.5 ? [0.72, 0.68, 0.36] : [0.851, 0.643, 0.255]) as [number, number, number], THREE.SRGBColorSpace); this.opas('cairan', p.cairKa > 0.004 || p.cairKi > 0.004 ? 1 : 0);
    this.gerakUdara(p, w); this.gerakIsi(p, w);
    this.opas('tb1', klem(1 - Math.abs(p.tb - 1)) * (p.tb > 0 ? 1 : 0)); this.opas('tb2', klem(1 - Math.abs(p.tb - 2))); this.opas('tb3', klem(1 - Math.abs(p.tb - 3)));
  }
  private gerakUdara(p: Param, w: Waktu) {
    const N = this.udara.count, ada = p.udara > 0.01, f = ((w.fase % 1) + 1) % 1, masuk = f < 0.42; this.opas('udara', ada ? 1 : 0); if (!ada) return;
    const s0 = masuk ? halus(f / 0.42) : 1 - halus((f - 0.42) / 0.58);
    for (let i = 0; i < N; i++) {
      if (i / N > p.udara) { this.udara.mati(i); this.karbon.mati(i); continue; }
      const jl = Math.floor(acak(i, 7) * this.lintasan.length), a = acak(i, 9); let s = s0 * 1.25 - a * 0.42 + 0.02; // rombongan udara maju lalu mundur
      const l = this.lintasan[jl], ujungX = l.titik[l.titik.length - 1].x, kol = ujungX < 0 ? p.kolapsKa : p.kolapsKi; if (kol > 0.5) s = Math.min(s, 0.45);
      if (s <= 0.01) { this.udara.mati(i); this.karbon.mati(i); continue; }
      this.diLintasan(jl, Math.min(1, s), v); const r = 0.045 * (1 - s * 0.7); v.x += (acak(i, 1) - 0.5) * r; v.y += (acak(i, 2) - 0.5) * r; v.z += (acak(i, 3) - 0.5) * r;
      medanDada(v, D.saluran, this.u); const uk = 0.014, co = !masuk && acak(i, 5) < 0.55 + p.co2;
      if (co) { this.karbon.taruh(i, v.x, v.y, v.z, uk, ...pusing(i, w.t)); this.udara.mati(i); } else { this.udara.taruh(i, v.x, v.y, v.z, uk, ...pusing(i, w.t)); this.karbon.mati(i); }
    }
    this.udara.beres(); this.karbon.beres();
  }
  private gerakIsi(p: Param, w: Waktu) {
    // kacang di bronkus kanan
    this.opas('benda', p.benda >= 0 ? 1 : 0);
    if (p.benda >= 0) { const s = p.benda * 0.5; this.diLintasan(this.jalurKacang, s, v); this.diLintasan(this.jalurKacang, s + 0.03, w2); medanDada(v, D.saluran, this.u); medanDada(w2, D.saluran, this.u); this.kacang.position.copy(v); this.kacang.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), w2.sub(v).normalize()); }
    const m = p.isiMulut; this.opas('isi', m > 0.01 ? 1 : 0);
    if (m > 0.01) {
      const dft = p.rebah > 0.5 ? this.lepasan.rebah : this.lepasan.duduk;
      for (let i = 0; i < 160; i++) { const s = klem(m * 1.6 - acak(i, 1) * 0.6); if (s <= 0) { this.cairMulut.mati(i); continue; } this.diLintasan(dft[i % dft.length], s, v); const r = s >= 1 ? 0.14 : 0.03; v.x += (acak(i, 2) - 0.5) * r; v.y += (acak(i, 3) - 0.5) * r; v.z += (acak(i, 4) - 0.5) * r; medanDada(v, D.saluran, this.u); this.cairMulut.taruh(i, v.x, v.y, v.z, 0.02 + acak(i, 5) * 0.022); }
      this.cairMulut.beres();
    }
    const jr = p.jarum; this.opas('jarum', jr > 0.01 ? 1 : 0); this.opas('tetes', jr > 0.95 && p.alir > 0.01 ? 1 : 0);
    if (jr > 0.01) { const arah = w2.set(0.82, 0.12, -0.56).normalize(); medanDada(v.copy(this.titikTusuk), D.dinding, this.u); v.addScaledVector(arah, 1.3 * (1 - jr) - 0.26 * jr); this.jarumG.position.copy(v); this.jarumG.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), arah);
      if (jr > 0.95) { for (let i = 0; i < 40; i++) { const s = (w.t * 0.5 + i / 40) % 1; const q = arah.clone().multiplyScalar(s * 2.3).add(v); this.tetes.taruh(i, q.x + (acak(i) - 0.5) * 0.02, q.y, q.z, i / 40 < (p.alir ?? 0) ? 0.02 : 0); } this.tetes.beres(); } }
  }
  buang() { super.buang(); this.geo.forEach((k) => { const [n, l] = k.split('|'); kembalikanGeo(n, Number(l)); }); this.geo = []; }
}
