// Karakter berangka: memuat GLB dan menggerakkannya lewat kurva sendi manusia (jalan, lari, lompat, terbang, menyerang).
// Semua tulang sejajar sumbu dunia pada pose dasar: +x kiri badan, +y atas, +z depan.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';

const { sin, cos, exp, max, min, abs, PI } = Math, D = PI / 180, pemuat = new GLTFLoader();
// tekstur di dalam GLB dimuat lewat <img>, bukan fetch(blob:), karena sebagian halaman hosting memblokir fetch ke blob
pemuat.register((q) => { q.textureLoader = new THREE.TextureLoader(q.options.manager); return { name: 'tekstur-img' }; });
// rambut hitam: pantulan umum dikecilkan supaya helainya tidak tampak abu-abu
const kusam = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.specularColor*=.5; material.specularColorBlended*=.5; material.specularF90*=.25;'); };
export const ORANG = ['P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'P7'];
export async function muatOrang(id, dasar = './orang/') {
  const g = await pemuat.loadAsync(`${dasar}${id}.glb`), a = g.scene;
  a.traverse((o) => {
    if (!o.isMesh) return; const m = o.material; o.castShadow = !['lensa', 'mata', 'bingkai'].includes(o.name); o.receiveShadow = true; o.frustumCulled = false;
    if (m.map) m.map.anisotropy = 8; m.envMapIntensity = 1;
    if (o.name === 'rambut' || o.name === 'helai') { m.alphaToCoverage = true; m.envMapIntensity = .8; m.roughness = .62; m.onBeforeCompile = kusam; } if (o.name === 'lensa') { o.renderOrder = 5; m.depthWrite = false; m.envMapIntensity = 2.2; } if (o.name === 'mata') m.envMapIntensity = .7;
  });
  return { id, adegan: a, tinggi: 1.7 };
}

const G = (x, m, s) => { let d = x - m; d -= Math.round(d); return exp(-d * d / (2 * s * s)); }, lerp = (a, b, t) => a + (b - a) * t, jepit = (x, a = 0, b = 1) => min(b, max(a, x)), halus = (x) => { x = jepit(x); return x * x * (3 - 2 * x); };
// sudut (derajat) terhadap fase langkah 0..1, 0 = tumit menyentuh tanah
const JALAN = { paha: (f) => 8 + 22 * cos(2 * PI * f) - 3 * cos(4 * PI * f), lutut: (f) => 5 + 13 * G(f, .13, .07) + 58 * G(f, .73, .095), kaki: (f) => -6 * G(f, .06, .05) + 11 * G(f, .42, .12) - 19 * G(f, .63, .06) };
const LARI = { paha: (f) => 19 + 37 * cos(2 * PI * (f + .06)) - 5 * cos(4 * PI * f), lutut: (f) => 16 + 26 * G(f, .12, .08) + 92 * G(f, .62, .13), kaki: (f) => 14 * G(f, .16, .08) - 26 * G(f, .38, .08) };
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), q3 = new THREE.Quaternion(), e1 = new THREE.Euler(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3();

export class Orang {
  constructor(data) {
    this.id = data.id; this.akar = new THREE.Group(); this.badan = clone(data.adegan); this.akar.add(this.badan); this.t = {}; this.badan.traverse((o) => { if (o.isBone) this.t[o.name] = o; });
    const t = this.t, w = (n) => { let p = new THREE.Vector3(), o = t[n]; while (o?.isBone) { p.add(o.position); o = o.parent; } return p; };
    this.pinggul0 = t.hips.position.clone(); this.arah = {}; for (const s of 'LR') { this.arah['arm' + s] = w('fore' + s).sub(w('arm' + s)).normalize(); this.arah['fore' + s] = w('hand' + s).sub(w('fore' + s)).normalize(); const H = w('hand' + s), n = w('f2a' + s).sub(H).cross(w('f5a' + s).sub(H)).normalize(); if (n.y > 0) n.negate();
      for (let i = 1; i < 6; i++) { const f = w(`f${i}b${s}`).sub(w(`f${i}a${s}`)).normalize(), ke = i === 1 ? w('f3b' + s).sub(w('f1b' + s)).normalize().addScaledVector(n, .45) : n; this.arah[`f${i}${s}`] = new THREE.Vector3().crossVectors(f, ke).normalize(); } }
    const a = w('thighL'), b = w('shinL'), c = w('footL'), d = w('toeL'); this.paha = a.y - b.y; this.betis = b.y - c.y; this.tapak = c.y - d.y; this.ujung = d.z - c.z; this.mata = w('head').add(new THREE.Vector3(0, .085, .1));
    this.fase = Math.random(); this.waktu = Math.random() * 10; this.b = { gerak: 0, lari: 0, udara: 0, terbang: 0, laju: 0, laser: 0, miring: 0, jatuh: 0 }; this.aksi = null; this.aksiT = 0; this.kepala = { x: 0, y: 0 }; this.adaKepala = { x: 0, y: 0 };
  }
  mulaiAksi(nama) { this.aksi = nama; this.aksiT = 0; }
  putar(n, x, y = 0, z = 0) { this.t[n].quaternion.setFromEuler(e1.set(x * D, y * D, z * D, 'YXZ')); }
  /** Lengan lewat arah: atas dan bawah lengan dalam ruang badan. */
  lengan(s, au, al, w = 1) {
    const A = this.t['arm' + s], F = this.t['fore' + s]; q1.setFromUnitVectors(this.arah['arm' + s], v3.copy(au).normalize()); q2.setFromUnitVectors(this.arah['fore' + s], v3.copy(al).normalize()); q2.premultiply(q3.copy(q1).invert());
    if (w >= 1) { A.quaternion.copy(q1); F.quaternion.copy(q2); } else { A.quaternion.slerp(q1, w); F.quaternion.slerp(q2, w); }
  }
  jari(s, k, jempol = k) { for (let i = 1; i < 6; i++) { const u = (i === 1 ? 14 + jempol * .5 : k + i * 2) * D, ax = this.arah[`f${i}${s}`]; this.t[`f${i}a${s}`].quaternion.setFromAxisAngle(ax, u * .9); this.t[`f${i}b${s}`].quaternion.setFromAxisAngle(ax, u * 1.15); } }
  /** s: laju (m/s), udara, terbang, vy, laser, kepala {x,y} sudut pandang relatif badan */
  perbarui(dt, s) {
    const b = this.b, t = this.t, ke = (k, v, r) => { b[k] += (v - b[k]) * min(1, dt * r); }, T = (this.waktu += dt), diam = s.laju < .15;
    ke('laju', s.laju, 10); ke('gerak', diam || s.udara || s.terbang ? 0 : jepit(s.laju / 1.6), 9); ke('lari', jepit((s.laju - 2.6) / 4.4), 7); ke('udara', s.udara && !s.terbang ? 1 : 0, 12); ke('terbang', s.terbang ? 1 : 0, 6); ke('laser', s.laser ? 1 : 0, 14); ke('jatuh', jepit(-(s.vy ?? 0) / 10), 8); ke('miring', s.terbang ? jepit(s.laju / 26) : 0, 3.5);
    this.fase = (this.fase + dt * s.laju / (.95 + .3 * s.laju)) % 1; const f = this.fase, g = b.gerak, l = b.lari, nafas = sin(T * 1.7);
    const kaki = [f, (f + .5) % 1], sud = kaki.map((x) => ({ p: lerp(JALAN.paha(x), LARI.paha(x), l) * g, l: lerp(JALAN.lutut(x), LARI.lutut(x), l) * g + 3 * (1 - g), k: lerp(JALAN.kaki(x), LARI.kaki(x), l) * g }));
    // lompat dan jatuh
    const u = b.udara, j = b.jatuh; [[28, 62, -22], [-8, 34, -28]].forEach(([p, lu, k], i) => { const q = sud[i]; q.p = lerp(q.p, lerp(p, i ? 6 : 22, j), u); q.l = lerp(q.l, lerp(lu, 28, j), u); q.k = lerp(q.k, k, u); });
    // terbang: melayang tegak -> meluncur telungkup
    const tb = b.terbang, m = halus(b.miring), ay = sin(T * 1.3) * 4; [[14 + ay, 34, -30], [-2 - ay, 16, -34]].forEach(([p, lu, k], i) => { const q = sud[i]; q.p = lerp(q.p, lerp(p, i ? -4 + ay * .4 : 2 - ay * .4, m), tb); q.l = lerp(q.l, lerp(lu, i ? 5 : 12, m), tb); q.k = lerp(q.k, lerp(k, -48, m), tb); });
    sud.forEach((q, i) => { const S = 'LR'[i], sg = i ? -1 : 1; this.putar('thigh' + S, -q.p, 0, sg * lerp(-4.2, -6, g)); this.putar('shin' + S, q.l); this.putar('foot' + S, -q.k + (1 - max(tb, u)) * (q.p - q.l) * (g < .5 ? 1 : 0) * (1 - g), 0, sg * lerp(4, 5, g)); this.putar('toe' + S, -max(0, G(kaki[i], .56, .07) * 24 * g * (1 - l * .5))); });
    // pinggul turun supaya telapak yang menapak tetap di tanah
    const capai = sud.map((q) => this.paha * cos(q.p * D) + this.betis * cos((q.p - q.l) * D) + max(this.tapak, this.tapak * cos((q.p - q.l + q.k) * D) - this.ujung * sin((q.p - q.l + q.k) * D))), penuh = this.paha + this.betis + this.tapak, turun = penuh - max(...capai), tapak = 1 - max(u, tb); t.hips.position.copy(this.pinggul0); t.hips.position.y += -turun * tapak + l * g * .05 * abs(sin(2 * PI * f + .5)) + tb * (1 - m) * sin(T * 1.3) * .05; t.hips.position.x += sin(2 * PI * f) * -.018 * g * (1 - l);
    const ayun = cos(2 * PI * f), con = lerp(1.5, 11, l) * g; this.putar('hips', m * tb * 76 + con * .4, ayun * lerp(5, 8, l) * g, sin(2 * PI * f) * 2.5 * g); this.putar('spine', con * .35 - m * tb * 4 + u * 5, -ayun * 4 * g, 0); this.putar('chest', con * .25 + nafas * .7 - m * tb * 8 + b.laser * 5, -ayun * lerp(5, 9, l) * g, 0);
    // kepala melihat ke arah bidikan
    const h = s.kepala ?? { x: 0, y: 0 }; this.kepala.x += (jepit(h.x, -1.1, 1.1) - this.kepala.x) * min(1, dt * 14); this.kepala.y += (jepit(h.y, -1.35, 1.35) - this.kepala.y) * min(1, dt * 14); const kx = this.kepala.x / D - con - m * tb * 64 - b.laser * 5, ky = this.kepala.y / D; this.putar('neck', kx * .4, ky * .4); this.putar('head', kx * .6, ky * .6);
    // lengan
    ['L', 'R'].forEach((S, i) => {
      const sg = i ? -1 : 1, a = (i ? 1 : -1) * ayun, ang = lerp(a * 21 * g + 4, a * 40 * g + 6, l), siku = lerp(12 + 9 * g + max(0, a) * 14 * g, 88 + a * 14, l * g), pu = ang * D, pf = (ang + siku) * D, lb = lerp(.17, .24, l);
      v1.set(sg * lb, -cos(pu), sin(pu)); v2.set(sg * (lb * .55 - l * g * .28), -cos(pf), sin(pf)); this.lengan(S, v1, v2);
      if (u > .02) this.lengan(S, v1.set(sg * (.75 + j * .5), -.45 + j * .7, .25), v2.set(sg * (.5 + j * .5), .1 + j * .5, .7), u);
      if (tb > .02) { const dp = i === 1; this.lengan(S, v1.set(sg * lerp(.5, dp ? .16 : .3, m), lerp(-.85, dp ? .97 : -.95, m), lerp(.1, dp ? .1 : -.16, m)), v2.set(sg * lerp(.45, dp ? .02 : .14, m), lerp(-.75, dp ? 1 : -.98, m), lerp(.45, dp ? .06 : -.1, m)), tb); }
      if (b.laser > .02 && !(tb > .5 && m > .5)) this.lengan(S, v1.set(sg * .5, -.82, -.34), v2.set(sg * .42, -.78, .42), b.laser * .85);
      this.jari(S, lerp(lerp(22, 34, g), 82, max(l * g, b.laser, tb * m * (i ? 1 : .2))), 20); this.putar('shoulder' + S, 0, 0, sg * (u * 8 + l * g * 2)); this.putar('hand' + S, 0, 0, 0);
    });
    this.gerakAksi(dt); this.akar.updateMatrixWorld(true);
  }
  gerakAksi(dt) {
    if (!this.aksi) return; const k = (this.aksiT += dt);
    if (this.aksi === 'lempar') { // ancang-ancang 0-.22, lepas .30, ikut gerak sampai .7
      const w = halus(k / .12) * (1 - halus((k - .5) / .25)), a = halus((k - .16) / .16); this.lengan('R', v1.set(lerp(-.75, -.2, a), lerp(.35, .25, a), lerp(-.6, .95, a)), v2.set(lerp(-.25, .05, a), lerp(.95, -.25, a), lerp(-.35, 1, a)), w); this.t.chest.quaternion.multiply(q1.setFromEuler(e1.set(lerp(-6, 14, a) * D * w, lerp(-28, 24, a) * D * w, 0))); this.jari('R', lerp(60, 8, a)); if (k > .8) this.aksi = null;
    } else if (this.aksi === 'pukul') { const kiri = this.pukulKiri, S = kiri ? 'L' : 'R', sg = kiri ? 1 : -1, w = halus(k / .07) * (1 - halus((k - .24) / .16)), a = halus((k - .05) / .09); this.lengan(S, v1.set(sg * lerp(.5, .1, a), lerp(-.6, .02, a), lerp(-.6, 1, a)), v2.set(sg * lerp(.1, -.08, a), lerp(-.1, .05, a), 1), w); this.t.chest.quaternion.multiply(q1.setFromAxisAngle(Y, sg * lerp(18, -26, a) * D * w)); this.jari(S, 85); if (k > .42) { this.aksi = null; this.pukulKiri = !kiri; } }
  }
  /** Posisi kedua mata di dunia. */
  posisiMata(kiri, kanan) { const h = this.t.head; kiri.set(.032, .075, .098).applyMatrix4(h.matrixWorld); kanan.set(-.032, .075, .098).applyMatrix4(h.matrixWorld); }
}
