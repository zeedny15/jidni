// Karakter berangka: memuat GLB dan menggerakkannya lewat kurva sendi manusia (jalan, lari, lompat, terbang, menyerang).
// Semua tulang sejajar sumbu dunia pada pose dasar: +x kiri badan, +y atas, +z depan.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';

const { sin, cos, exp, max, min, abs, PI } = Math, D = PI / 180, pemuat = new GLTFLoader();
// tekstur di dalam GLB dimuat lewat <img>, bukan fetch(blob:), karena sebagian halaman hosting memblokir fetch ke blob
pemuat.register((q) => { q.textureLoader = new THREE.TextureLoader(q.options.manager); return { name: 'tekstur-img' }; });
// rambut hitam: pantulan umum dikecilkan supaya helainya tidak tampak abu-abu
// Kulit: rona jingga matahari senja diredam (terangnya tetap), supaya warna wajah di foto tidak bergeser.
const rona = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.directDiffuse*=vec3(.78,1.12,1.95);'); };
const kusam = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.specularColor*=.5; material.specularColorBlended*=.5; material.specularF90*=.25;'); };
export const ORANG = ['P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'P7', 'P8'];
/** Kulit, rambut, dan kain yang gambarnya persis sama dipakai bersama oleh semua teman, tidak disimpan satu salinan per orang. */
const samaPersis = new Map();
async function gabungKembar(g) {
  const p = g.parser, ganti = new Map(); for (const [t, q] of p.associations) {
    if (!t.isTexture || q.textures === undefined) continue; const d = p.json.textures[q.textures], sumber = d.extensions?.EXT_texture_webp?.source ?? d.source, b = new Uint8Array(await p.getDependency('bufferView', p.json.images[sumber].bufferView)); let h = 2166136261; for (let i = 0; i < b.length; i++) h = Math.imul(h ^ b[i], 16777619);
    const k = [h >>> 0, b.length, t.colorSpace, t.channel, t.flipY].join(); if (samaPersis.has(k)) ganti.set(t, samaPersis.get(k)); else samaPersis.set(k, t);
  }
  g.scene.traverse((o) => { if (o.isMesh) for (const [n, v] of Object.entries(o.material)) if (ganti.has(v)) o.material[n] = ganti.get(v); });
}
/** Titik tepat di depan tiap bola mata, dalam ruang tulang kepala: [kiri, kanan]. Diukur dari model karena letak mata tiap orang berbeda. */
function ukurMata(a) {
  let o = null; a.traverse((q) => { if (q.isSkinnedMesh && q.name === 'mata') o = q; }); const i = o ? o.skeleton.bones.findIndex((b) => b.name === 'head') : -1; if (i < 0) return null;
  const M = o.skeleton.boneInverses[i].clone().multiply(o.bindMatrix), P = o.geometry.attributes.position, v = new THREE.Vector3(), K = [new THREE.Box3(), new THREE.Box3()]; for (let n = 0; n < P.count; n++) { v.fromBufferAttribute(P, n).applyMatrix4(M); K[v.x > 0 ? 0 : 1].expandByPoint(v); }
  return K.map((k) => { const t = k.getCenter(new THREE.Vector3()); t.z = k.max.z + .008; return t; });
}
export async function muatOrang(id, dasar = './orang/') {
  const g = await pemuat.loadAsync(`${dasar}${id}.glb`), a = g.scene; await gabungKembar(g);
  a.traverse((o) => {
    if (!o.isMesh) return; const m = o.material; o.castShadow = !['lensa', 'mata', 'bingkai'].includes(o.name); o.receiveShadow = true; o.frustumCulled = false;
    if (m.map) m.map.anisotropy = 8; m.envMapIntensity = 1;
    if (o.name === 'rambut' || o.name === 'helai') { m.alphaToCoverage = true; m.envMapIntensity = .8; m.roughness = .62; m.onBeforeCompile = kusam; } if (o.name === 'lensa') { o.renderOrder = 5; m.depthWrite = false; m.envMapIntensity = 2.2; } if (o.name === 'mata') m.envMapIntensity = .7; if (o.name === 'kepala' || o.name === 'kulit') m.onBeforeCompile = rona;
  });
  return { id, adegan: a, tinggi: 1.7, mata: ukurMata(a) };
}

const G = (x, m, s) => { let d = x - m; d -= Math.round(d); return exp(-d * d / (2 * s * s)); }, lerp = (a, b, t) => a + (b - a) * t, jepit = (x, a = 0, b = 1) => min(b, max(a, x)), halus = (x) => { x = jepit(x); return x * x * (3 - 2 * x); };
// sudut (derajat) terhadap fase langkah 0..1, 0 = tumit menyentuh tanah
const JALAN = { paha: (f) => 8 + 22 * cos(2 * PI * f) - 3 * cos(4 * PI * f), lutut: (f) => 5 + 13 * G(f, .13, .07) + 58 * G(f, .73, .095), kaki: (f) => -6 * G(f, .06, .05) + 11 * G(f, .42, .12) - 19 * G(f, .63, .06) };
const LARI = { paha: (f) => 19 + 37 * cos(2 * PI * (f + .06)) - 5 * cos(4 * PI * f), lutut: (f) => 16 + 26 * G(f, .12, .08) + 92 * G(f, .62, .13), kaki: (f) => 14 * G(f, .16, .08) - 26 * G(f, .38, .08) };
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), q3 = new THREE.Quaternion(), e1 = new THREE.Euler(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3();
const q4 = new THREE.Quaternion(), q5 = new THREE.Quaternion(), q6 = new THREE.Quaternion(), w1 = new THREE.Vector3(), w2 = new THREE.Vector3(), w3 = new THREE.Vector3(), w4 = new THREE.Vector3(), w5 = new THREE.Vector3(), w6 = new THREE.Vector3(), w7 = new THREE.Vector3(), d1 = new THREE.Vector3(), d2 = new THREE.Vector3(), m1 = new THREE.Matrix4(), m2 = new THREE.Matrix4();
/** Dua ruas menjangkau titik T dari pangkalnya. J: arah lutut atau siku. Hasil di d1 dan d2; w5 = arah lutut yang tegak lurus jangkauan. */
function jangkau(T, a, b, J) {
  const l = min(T.length(), (a + b) * .998), f = w4.copy(T).normalize(), c = jepit((a * a + l * l - b * b) / (2 * a * l || 1), -1, 1), n = Math.sqrt(1 - c * c); w5.copy(J).addScaledVector(f, -f.dot(J)); if (w5.lengthSq() < 1e-6) w5.set(0, 0, 1).addScaledVector(f, -f.z); w5.normalize();
  d1.copy(f).multiplyScalar(c).addScaledVector(w5, n); d2.copy(f).multiplyScalar(l).addScaledVector(d1, -a).normalize();
}
/** Kerangka ruas: y berlawanan arah ruas, x engsel sendi. */
const bingkai = (d, h, q) => { w1.copy(d).negate(); w2.copy(h).addScaledVector(w1, -w1.dot(h)).normalize(); w3.crossVectors(w2, w1); return q.setFromRotationMatrix(m2.makeBasis(w2, w1, w3)); };

// ayunan pedang: arah lengan atas awal dan akhir, lengan bawah awal dan akhir, putaran dada awal dan akhir (derajat)
const TEBAS = {
  tebas0: { lama: .42, t0: .10, dt: .13, h: [60, 20], p: [[-.75, .55, -.25], [.45, -.45, .75], [-.35, .85, -.45], [.75, -.45, .50], [-6, -34], [12, 32]] },
  tebas1: { lama: .40, t0: .08, dt: .13, h: [-10, 60], p: [[.55, -.05, .75], [-.95, -.05, .15], [.95, .15, .10], [-.75, .05, .65], [4, 36], [6, -38]] },
  tebas2: { lama: .58, t0: .20, dt: .12, h: [70, 78], p: [[-.25, 1, -.10], [-.10, -.50, .88], [.10, .55, -.85], [.05, -.55, .85], [-18, -8], [34, 4]] },
};
export class Orang {
  constructor(data) {
    this.id = data.id; this.titikMata = data.mata ?? [new THREE.Vector3(.032, .038, .064), new THREE.Vector3(-.032, .038, .064)]; this.akar = new THREE.Group(); this.badan = clone(data.adegan); this.akar.add(this.badan); this.t = {}; this.badan.traverse((o) => { if (o.isBone) this.t[o.name] = o; });
    const t = this.t, w = (n) => { let p = new THREE.Vector3(), o = t[n]; while (o?.isBone) { p.add(o.position); o = o.parent; } return p; };
    this.pinggul0 = t.hips.position.clone(); this.arah = {}; for (const s of 'LR') { this.arah['arm' + s] = w('fore' + s).sub(w('arm' + s)).normalize(); this.arah['fore' + s] = w('hand' + s).sub(w('fore' + s)).normalize(); const H = w('hand' + s), n = w('f2a' + s).sub(H).cross(w('f5a' + s).sub(H)).normalize(); if (n.y > 0) n.negate(); this.telapak ??= {}; { const f = this.arah['fore' + s], u = s === 'R' ? new THREE.Vector3().crossVectors(f, n) : new THREE.Vector3().crossVectors(n, f); this.telapak[s] = { f: f.clone(), n: n.clone(), u: u.normalize() }; }
      for (let i = 1; i < 6; i++) { const f = w(`f${i}b${s}`).sub(w(`f${i}a${s}`)).normalize(), ke = i === 1 ? w('f3b' + s).sub(w('f1b' + s)).normalize().addScaledVector(n, .45) : n; this.arah[`f${i}${s}`] = new THREE.Vector3().crossVectors(f, ke).normalize(); } }
    const a = w('thighL'), b = w('shinL'), c = w('footL'), d = w('toeL'); this.paha = a.y - b.y; this.betis = b.y - c.y; this.tapak = c.y - d.y; this.ujung = d.z - c.z; this.mata = w('head').add(new THREE.Vector3(0, .085, .1));
    this.kakiDasar = {}; for (const s of 'LR') { const p = w('shin' + s).sub(w('thigh' + s)), q = w('foot' + s).sub(w('shin' + s)); this.kakiDasar[s] = { a: p.length(), b: q.length(), p: bingkai(p.normalize(), X, new THREE.Quaternion()).invert(), q: bingkai(q.normalize(), X, new THREE.Quaternion()).invert() }; } this.bahu = { L: w('armL'), R: w('armR') }; this.lenganPanjang = t.foreL.position.length(); this.hastaPanjang = t.handL.position.length();
    this.fase = Math.random(); this.waktu = Math.random() * 10; this.b = { gerak: 0, lari: 0, udara: 0, terbang: 0, laju: 0, laser: 0, miring: 0, jatuh: 0, bidik: 0, pingsan: 0, genggam: 0, duduk: 0 }; this.tempat = null; this.pose = null; this.aksi = null; this.aksiT = 0; this.kepala = { x: 0, y: 0 }; this.adaKepala = { x: 0, y: 0 };
  }
  mulaiAksi(nama) { if (nama === 'kena' && this.aksi) return; this.aksi = nama; this.aksiT = 0; }
  /** Pasang benda di tangan: sumbu y mengikuti ibu jari, sumbu z mengikuti arah lengan bawah. miring memutar gagang ke depan. */
  pegang(benda, S = 'R', miring = 0) { const { f, n, u } = this.telapak[S], y = u.clone().applyAxisAngle(v1.crossVectors(u, f).normalize(), miring), z = f.clone().addScaledVector(y, -f.dot(y)).normalize(), x = new THREE.Vector3().crossVectors(y, z); benda.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); benda.position.copy(f).multiplyScalar(.088).addScaledVector(n, .028); this.t['hand' + S].add(benda); }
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
    ke('laju', s.laju, 10); ke('gerak', diam || s.udara || s.terbang ? 0 : jepit(s.laju / 1.6), 9); ke('lari', jepit((s.laju - 2.6) / 4.4), 7); ke('udara', s.udara && !s.terbang ? 1 : 0, 12); ke('terbang', s.terbang ? 1 : 0, 6); ke('laser', s.laser ? 1 : 0, 14); ke('jatuh', jepit(-(s.vy ?? 0) / 10), 8); ke('miring', s.terbang ? jepit(s.laju / 26) : 0, 3.5); ke('bidik', s.pose && s.bidik ? 1 : 0, 13); ke('pingsan', s.pingsan ? 1 : 0, 6); ke('genggam', s.senjata ? 1 : 0, 9); if (s.pose) this.pose = s.pose; this.pitch = (this.pitch ?? 0) + ((s.pitch ?? 0) - (this.pitch ?? 0)) * min(1, dt * 16); this.tarik = s.tarik ?? 0; if (s.sentak) this.sentak = 1; this.sentak = max(0, (this.sentak ?? 0) - dt * 9);
    this.fase = (this.fase + dt * s.laju / (.95 + .3 * s.laju)) % 1; const f = this.fase, g = b.gerak, l = b.lari, nafas = sin(T * 1.7);
    const kaki = [f, (f + .5) % 1], sud = kaki.map((x) => ({ p: lerp(JALAN.paha(x), LARI.paha(x), l) * g, l: lerp(JALAN.lutut(x), LARI.lutut(x), l) * g + 3 * (1 - g), k: lerp(JALAN.kaki(x), LARI.kaki(x), l) * g }));
    // lompat dan jatuh
    const u = b.udara, j = b.jatuh; [[28, 62, -22], [-8, 34, -28]].forEach(([p, lu, k], i) => { const q = sud[i]; q.p = lerp(q.p, lerp(p, i ? 6 : 22, j), u); q.l = lerp(q.l, lerp(lu, 28, j), u); q.k = lerp(q.k, k, u); });
    // terbang: melayang tegak -> meluncur telungkup
    const tb = b.terbang, m = halus(b.miring), ay = sin(T * 1.3) * 4; [[14 + ay, 34, -30], [-2 - ay, 16, -34]].forEach(([p, lu, k], i) => { const q = sud[i]; q.p = lerp(q.p, lerp(p, i ? -4 + ay * .4 : 2 - ay * .4, m), tb); q.l = lerp(q.l, lerp(lu, i ? 5 : 12, m), tb); q.k = lerp(q.k, lerp(k, -48, m), tb); });
    const pg = b.pingsan; if (pg > .01) [[84, 94, 10], [2, 96, -34]].forEach(([p, lu, k], i) => { const q = sud[i]; q.p = lerp(q.p, p, pg); q.l = lerp(q.l, lu, pg); q.k = lerp(q.k, k, pg); });
    sud.forEach((q, i) => { const S = 'LR'[i], sg = i ? -1 : 1; this.putar('thigh' + S, -q.p, 0, sg * lerp(-4.2, -6, g)); this.putar('shin' + S, q.l); this.putar('foot' + S, -q.k + (1 - max(tb, u, pg)) * (q.p - q.l) * (g < .5 ? 1 : 0) * (1 - g), 0, sg * lerp(4, 5, g)); this.putar('toe' + S, -max(0, G(kaki[i], .56, .07) * 24 * g * (1 - l * .5))); });
    // pinggul turun supaya telapak yang menapak tetap di tanah
    const capai = sud.map((q) => this.paha * cos(q.p * D) + this.betis * cos((q.p - q.l) * D) + max(this.tapak, this.tapak * cos((q.p - q.l + q.k) * D) - this.ujung * sin((q.p - q.l + q.k) * D))), penuh = this.paha + this.betis + this.tapak, turun = penuh - max(...capai), tapak = 1 - max(u, tb); t.hips.position.copy(this.pinggul0); t.hips.position.y += -turun * tapak + l * g * .05 * abs(sin(2 * PI * f + .5)) + tb * (1 - m) * sin(T * 1.3) * .05; t.hips.position.x += sin(2 * PI * f) * -.018 * g * (1 - l);
    const ayun = cos(2 * PI * f), con = lerp(1.5, 11, l) * g + pg * 34; this.putar('hips', m * tb * 76 + con * .4, ayun * lerp(5, 8, l) * g, sin(2 * PI * f) * 2.5 * g); this.putar('spine', con * .35 - m * tb * 4 + u * 5, -ayun * 4 * g, 0); this.putar('chest', con * .25 + nafas * .7 - m * tb * 8 + b.laser * 5, -ayun * lerp(5, 9, l) * g, 0);
    // kepala melihat ke arah bidikan
    const h = s.kepala ?? { x: 0, y: 0 }; this.kepala.x += (jepit(h.x, -1.1, 1.1) - this.kepala.x) * min(1, dt * 14); this.kepala.y += (jepit(h.y, -1.35, 1.35) - this.kepala.y) * min(1, dt * 14); const kx = this.kepala.x / D * (1 - pg) + pg * 40 - con - m * tb * 64 - b.laser * 5, ky = this.kepala.y / D; this.putar('neck', kx * .4, ky * .4); this.putar('head', kx * .6, ky * .6);
    // lengan
    ['L', 'R'].forEach((S, i) => {
      const sg = i ? -1 : 1, a = (i ? 1 : -1) * ayun, ang = lerp(a * 21 * g + 4, a * 40 * g + 6, l), siku = lerp(12 + 9 * g + max(0, a) * 14 * g, 88 + a * 14, l * g), pu = ang * D, pf = (ang + siku) * D, lb = lerp(.17, .24, l);
      v1.set(sg * lb, -cos(pu), sin(pu)); v2.set(sg * (lb * .55 - l * g * .28), -cos(pf), sin(pf)); this.lengan(S, v1, v2);
      if (u > .02) this.lengan(S, v1.set(sg * (.75 + j * .5), -.45 + j * .7, .25), v2.set(sg * (.5 + j * .5), .1 + j * .5, .7), u);
      if (tb > .02) { const dp = i === 1; this.lengan(S, v1.set(sg * lerp(.5, dp ? .16 : .3, m), lerp(-.85, dp ? .97 : -.95, m), lerp(.1, dp ? .1 : -.16, m)), v2.set(sg * lerp(.45, dp ? .02 : .14, m), lerp(-.75, dp ? 1 : -.98, m), lerp(.45, dp ? .06 : -.1, m)), tb); }
      if (b.laser > .02 && !(tb > .5 && m > .5)) this.lengan(S, v1.set(sg * .5, -.82, -.34), v2.set(sg * .42, -.78, .42), b.laser * .85);
      const pegangS = i ? b.genggam : this.pose === 'busur' || this.pose === 'blaster' && b.bidik > .5 ? b.genggam : 0; this.jari(S, lerp(lerp(lerp(22, 34, g), 82, max(l * g, b.laser, tb * m * (i ? 1 : .2))), 74, pegangS), lerp(20, 44, pegangS)); this.putar('shoulder' + S, 0, 0, sg * (u * 8 + l * g * 2)); this.putar('hand' + S, 0, 0, 0);
      if (b.bidik > .02) this.poseBidik(S, sg, b.bidik); if (pg > .02) this.lengan(S, i ? v1.set(-.30, -.80, .52) : v1.set(.30, -.62, .70), i ? v2.set(.05, -1, .22) : v2.set(-.05, -.25, .95), pg); const pt = max(pegangS, 0) * (1 - pg); if (pt > .02) this.t['hand' + S].quaternion.setFromAxisAngle(this.arah['fore' + S], -sg * 72 * D * pt);
    });
    if (s.duduk) { this.tempat = s.duduk; b.duduk = s.duduk.w; } else if (b.duduk > 0) { b.duduk = max(0, b.duduk - dt * 5); if (!b.duduk) this.tempat = null; } if (b.duduk > .004 && this.tempat) this.poseDuduk(this.tempat, halus(b.duduk));
    if (s.foto?.w > .004) this.poseFoto(s.foto, halus(s.foto.w)); this.gerakAksi(dt); this.akar.updateMatrixWorld(true);
  }
  /** Kaki menjangkau pergelangan di titik A (ruang akar) dengan telapak menunduk tp derajat. Pinggul harus sudah diatur dan matriksnya diperbarui ke m1. */
  injak(S, A, J, tp, w, ty = 0) {
    const t = this.t, K = this.kakiDasar[S], T = v1.copy(A).applyMatrix4(m1).sub(t['thigh' + S].position); q6.copy(t.hips.quaternion).invert(); jangkau(T, K.a, K.b, v2.copy(J).applyQuaternion(q6)); const h = v2.crossVectors(w5, w4).normalize(); // engsel lutut
    const Qp = bingkai(d1, h, q4).multiply(K.p), Qb = bingkai(d2, h, q5).multiply(K.q); t['thigh' + S].quaternion.slerp(Qp, w); q3.copy(Qp).invert().multiply(Qb); t['shin' + S].quaternion.slerp(q3, w); q3.copy(Qb).invert().multiply(q6).multiply(q1.setFromEuler(e1.set(tp * D, ty * D, 0, 'YXZ'))); t['foot' + S].quaternion.slerp(q3, w); t['toe' + S].quaternion.slerp(q3.identity(), w);
  }
  /** Tangan menjangkau pergelangan di titik W (ruang akar). J: arah siku. putar: telungkup derajat. */
  raih(S, W, J, putar, jari, w) {
    const t = this.t, b = t['shoulder' + S], sg = S === 'L' ? 1 : -1; b.updateWorldMatrix(true, false); m2.copy(b.matrixWorld).invert().multiply(this.akar.matrixWorld); const T = v1.copy(W).applyMatrix4(m2).sub(t['arm' + S].position); jangkau(T, this.lenganPanjang, this.hastaPanjang, v2.copy(J).transformDirection(m2)); this.lengan(S, v1.copy(d1), v2.copy(d2), w);
    if (putar) { const f = this.arah['fore' + S]; q1.setFromAxisAngle(f, sg * putar * .45 * D * w); t['fore' + S].quaternion.multiply(q1); t['hand' + S].quaternion.slerp(q2.setFromAxisAngle(f, sg * putar * .55 * D), w); } if (jari !== undefined && w > .5) this.jari(S, jari, jari * .6);
  }
  /** Duduk di motor atau mobil. Semua titik dalam ruang kendaraan, yang juga menjadi ruang akar. */
  poseDuduk(d, w) {
    const t = this.t, K = d.k, c = K.c, L = c[0] + c[1] + c[2], x0 = K.h[0], atur = (n, x, y = 0, z = 0) => t[n].quaternion.slerp(q1.setFromEuler(e1.set(x * D, y * D, z * D, 'YXZ')), w), diam = d.henti ?? 0, goyang = sin(this.waktu * 2.1 + this.fase * 6) * .5;
    t.hips.position.lerp(v1.set(x0, K.h[1], K.h[2]), w); atur('hips', c[0], 0, (d.rebah ?? 0) * .3); atur('spine', c[1], 0, (d.rebah ?? 0) * .4); atur('chest', c[2] + sin(this.waktu * 1.7) * .7 + goyang * (1 - diam), 0, (d.rebah ?? 0) * .3); const kx = this.kepala.x / D - L, ky = this.kepala.y / D; atur('neck', kx * .45, ky * .4, -(d.tegak ?? 0) * .5); atur('head', kx * .55, ky * .6, -(d.tegak ?? 0) * .5);
    t.hips.updateWorldMatrix(true, false); m1.copy(t.hips.matrixWorld).invert().multiply(this.akar.matrixWorld);
    for (const S of 'LR') { const sg = S === 'L' ? 1 : -1, k = K.kk, n = K.tapak ? diam : 0, A = w1.set(x0 + sg * lerp(k[0], .30, n), lerp(k[1], .098, n), lerp(k[2], K.h[2] + .26, n)); this.injak(S, v3.copy(A), w2.set(sg * K.lt[0], K.lt[1], K.lt[2]), lerp(K.tp, 4, n), w); }
    for (const S of 'LR') { const sg = S === 'L' ? 1 : -1, g = K.tg; atur('shoulder' + S, 0, 0, 0); let W; if (K.setir) { const a = (S === 'L' ? 28 : 152) * D + (d.stir ?? 0) * .9, R = K.setir; W = v3.set(R.x + cos(a) * R.r, R.y + sin(a) * R.r * cos(R.miring) - .015, R.z + sin(a) * R.r * sin(R.miring) - .055); } else { const a = K.stang ? (d.belok ?? 0) * .8 : 0, x = sg * g[0], z = g[2] - (K.stang ?? 0); W = v3.set(x0 + cos(a) * x + sin(a) * z, g[1], -sin(a) * x + cos(a) * z + (K.stang ?? 0)); if (K.pegang && d.laju !== undefined) { const q = K.pegang, e = d.laju; W.set(lerp(W.x, x0 + sg * q[0], e), lerp(W.y, q[1], e), lerp(W.z, q[2], e)); } } this.raih(S, w6.copy(W), w7.set(sg * K.sk[0], K.sk[1], K.sk[2]), K.pr, K.jr, w); }
  }
  /** Kelima jari diatur sendiri-sendiri: jempol, telunjuk, tengah, manis, kelingking (derajat tekuk); renggang membuka telunjuk dan tengah. */
  jari5(S, k, w, renggang = 0) {
    const sg = S === 'L' ? 1 : -1; for (let i = 1; i < 6; i++) { const u = (i === 1 ? 14 + k[0] * .5 : k[i - 1]) * D, ax = this.arah[`f${i}${S}`]; q1.setFromAxisAngle(ax, u * .9); if (renggang && i > 1) q1.premultiply(q2.setFromAxisAngle(this.telapak[S].n, sg * [1, -.55, -1.1, -1.7][i - 2] * renggang * D)); this.t[`f${i}a${S}`].quaternion.slerp(q1, w); this.t[`f${i}b${S}`].quaternion.slerp(q1.setFromAxisAngle(ax, u * 1.15), w); }
  }
  /** Arahkan telapak: F arah jari, N arah telapak, dalam ruang dada. Separuh puntirannya ditanggung lengan bawah supaya pergelangan tetap wajar. */
  telapakKe(S, F, N, w) {
    const t = this.t, { f, n } = this.telapak[S], A = t['fore' + S].quaternion; w1.copy(n).addScaledVector(f, -n.dot(f)).normalize(); w2.crossVectors(f, w1); m1.makeBasis(f, w1, w2).transpose(); w3.copy(F).normalize(); w6.copy(N).addScaledVector(w3, -N.dot(w3)).normalize(); w7.crossVectors(w3, w6); m2.makeBasis(w3, w6, w7).multiply(m1); q5.setFromRotationMatrix(m2);
    q4.copy(t['arm' + S].quaternion).multiply(A).invert().multiply(q5); let p = 2 * Math.atan2(q4.x * f.x + q4.y * f.y + q4.z * f.z, q4.w); if (p > PI) p -= 2 * PI; if (p < -PI) p += 2 * PI; A.multiply(q6.setFromAxisAngle(f, p * .55 * w)); t['hand' + S].quaternion.slerp(q6.setFromAxisAngle(f, -p * .55).multiply(q4), w);
  }
  /** Sikap berfoto dari gaya.js. d: { g, naik, W: { L, R } jangkauan khusus (ruang akar) }. */
  poseFoto(d, w) {
    const t = this.t, g = d.g, B = g.badan ?? {}, x = B.x ?? [0, 0, 0], y = B.y ?? [0, 0, 0], z = B.z ?? [0, 0, 0], N3 = ['hips', 'spine', 'chest'], atur = (n, a, b, c) => t[n].quaternion.slerp(q1.setFromEuler(e1.set(a * D, b * D, c * D, 'YXZ')), w), nafas = sin(this.waktu * 1.7) * .8, P = this.pinggul0, sk = this.lenganPanjang / .28;
    if (!g.tangan) { if (g.duduk) v1.set(g.duduk[0], g.duduk[1] * P.y / .95, g.duduk[2]); else v1.set(P.x + (g.pg?.[0] ?? 0), P.y - (g.pg?.[1] ?? 0) + (g.naik ? g.naik + (d.t ?? 0) : 0), P.z + (g.pg?.[2] ?? 0)); t.hips.position.lerp(v1, w);
    N3.forEach((n, i) => atur(n, x[i] + (i === 2 ? nafas : 0), y[i], z[i])); const kx = this.kepala.x / D - x[0] - x[1] - x[2], ky = this.kepala.y / D - y[0] - y[1] - y[2], kz = (g.kp ?? 0) - z[0] - z[1] - z[2]; atur('neck', kx * .42, ky * .42, kz * .4); atur('head', kx * .58, ky * .58, kz * .6);
    t.hips.updateWorldMatrix(true, true); m1.copy(t.hips.matrixWorld).invert().multiply(this.akar.matrixWorld);
    for (const S of 'LR') { const sg = S === 'L' ? 1 : -1; if (g.sendi) { const [p, l, k] = g.sendi[S]; atur('thigh' + S, -p, 0, sg * (g.sendi.buka ?? 5)); atur('shin' + S, l, 0, 0); atur('foot' + S, -k, 0, 0); continue; } if (!g.kaki) continue; const K = g.kaki[S], J = g['lutut' + S] ?? (g.lutut ? [sg * g.lutut[0], g.lutut[1], g.lutut[2]] : [sin(K[2] * D) * .8, .1, 1]); m1.copy(t.hips.matrixWorld).invert().multiply(this.akar.matrixWorld); this.injak(S, v3.set(K[0], K[4] ?? .098, K[1]), w2.set(...J), K[3] ?? 0, w, K[2]); } }
    t.hips.updateWorldMatrix(false, true);
    for (const S of 'LR') {
      const h = g[S], sg = S === 'L' ? 1 : -1, W = d.W?.[S]; if (!h && !W) continue; atur('shoulder' + S, 0, 0, sg * (W?.naik ?? 0)); const F = w1.set(0, 0, 0), Nn = w2.set(0, 0, 0); let ruang = false;
      if (W) { this.raih(S, d1.copy(W.p), d2.set(...W.J), 0, undefined, w); F.set(...W.F); Nn.set(...W.N); ruang = true; } else if (h.lutut) { t['shin' + S].getWorldPosition(v1); this.akar.worldToLocal(v1); v1.x += h.lutut[0]; v1.y += h.lutut[1]; v1.z += h.lutut[2]; this.raih(S, d1.copy(v1), d2.set(...h.J), 0, undefined, w); F.set(...h.F); Nn.set(...h.N); ruang = true; }
      else { if (h.W) { const b = this.bahu[S]; v1.set(h.W[0] - sg * .17, h.W[1] - 1.42, h.W[2]).multiplyScalar(sk); void b; jangkau(v1, this.lenganPanjang, this.hastaPanjang, v2.set(...h.J)); v1.copy(d1); v2.copy(d2); } else { v1.set(...h.a); v2.set(...h.b); if (g.ayun && S === (g.R.s ? 'R' : 'L')) v2.x += sin(this.waktu * 5.4) * .16; } this.lengan(S, v1, v2, w); F.set(...h.F); Nn.set(...h.N); }
      if (ruang) { const b = t['shoulder' + S]; b.updateWorldMatrix(true, false); m2.copy(b.matrixWorld).invert().multiply(this.akar.matrixWorld); F.transformDirection(m2); Nn.transformDirection(m2); }
      this.telapakKe(S, v1.copy(F), v2.copy(Nn), w); const j = W?.j ?? h.j; if (j) this.jari5(S, j, w, W ? 0 : h.s ?? 0);
    }
  }
  /** Pose membidik tiap senjata; pitch mengikuti arah pandang. */
  poseBidik(S, sg, w) {
    const c = cos(this.pitch), n = sin(this.pitch), R = (v, x, y, z) => v.set(x, y * c + z * n, z * c - y * n), k = this.sentak ?? 0, R_ = S === 'R';
    if (this.pose === 'blaster') R_ ? this.lengan(S, R(v1, -.30, -.62 + k * .05, .52), R(v2, .16, .10 + k * .16, 1), w) : this.lengan(S, R(v1, .18, -.58, .70), R(v2, -.52, .14, .84), w);
    else if (this.pose === 'busur') R_ ? this.lengan(S, R(v1, lerp(-.35, -.95, this.tarik), lerp(-.55, .02, this.tarik), lerp(.75, .10, this.tarik)), R(v2, lerp(.45, .72, this.tarik), .10, lerp(.88, .62, this.tarik)), w) : this.lengan(S, R(v1, .20, -.03, 1), R(v2, .02, .01, 1), w);
    else if (this.pose === 'roket') R_ ? this.lengan(S, R(v1, -.42, -.72 + k * .1, .40), R(v2, .10, .86, .52), w) : this.lengan(S, R(v1, .10, -.34, .92), R(v2, -.62, .58, .52), w);
  }
  gerakAksi(dt) {
    if (!this.aksi) return; const k = (this.aksiT += dt);
    if (this.aksi === 'lempar') { // ancang-ancang 0-.22, lepas .30, ikut gerak sampai .7
      const w = halus(k / .12) * (1 - halus((k - .5) / .25)), a = halus((k - .16) / .16); this.lengan('R', v1.set(lerp(-.75, -.2, a), lerp(.35, .25, a), lerp(-.6, .95, a)), v2.set(lerp(-.25, .05, a), lerp(.95, -.25, a), lerp(-.35, 1, a)), w); this.t.chest.quaternion.multiply(q1.setFromEuler(e1.set(lerp(-6, 14, a) * D * w, lerp(-28, 24, a) * D * w, 0))); this.jari('R', lerp(60, 8, a)); if (k > .8) this.aksi = null;
    } else if (TEBAS[this.aksi]) { // tiga ayunan pedang: menyilang turun, mendatar balik, tebasan berat dari atas
      const G = TEBAS[this.aksi], L_ = G.lama, w = halus(k / .06) * (1 - halus((k - L_ * .72) / (L_ * .28))), a = halus((k - G.t0) / G.dt), [u0, u1, f0, f1, c0, c1] = G.p, m = (v, p, q, t) => v.set(lerp(p[0], q[0], t), lerp(p[1], q[1], t), lerp(p[2], q[2], t)); this.lengan('R', m(v1, u0, u1, a), m(v2, f0, f1, a), w); this.lengan('L', v1.set(.55, -.55, -.35 + a * .5), v2.set(.35, -.1, .8), w * .8); this.t.chest.quaternion.multiply(q1.setFromEuler(e1.set(lerp(c0[0], c1[0], a) * D * w, lerp(c0[1], c1[1], a) * D * w, 0))); this.t.handR.quaternion.setFromAxisAngle(this.arah.foreR, lerp(G.h[0], G.h[1], a) * D); if (k > L_) this.aksi = null;
    } else if (this.aksi === 'hantam') { const w = halus(k / .08) * (1 - halus((k - .62) / .22)), a = halus((k - .24) / .12); for (const S of 'RL') { const sg = S === 'R' ? -1 : 1; this.lengan(S, v1.set(sg * .16, lerp(1, -.42, a), lerp(-.12, .9, a)), v2.set(sg * -.22, lerp(.75, -.75, a), lerp(-.75, .62, a)), w); } this.t.chest.quaternion.multiply(q1.setFromAxisAngle(X, lerp(-16, 40, a) * D * w)); this.t.spine.quaternion.multiply(q1.setFromAxisAngle(X, lerp(-6, 22, a) * D * w)); if (k > .84) this.aksi = null;
    } else if (this.aksi === 'dorong') { const w = halus(k / .12) * (1 - halus((k - (this.lamaDorong ?? .5)) / .22)), c = cos(this.pitch ?? 0), n = sin(this.pitch ?? 0); for (const S of 'RL') { const sg = S === 'R' ? -1 : 1; this.lengan(S, v1.set(sg * .24, -.20 * c + n, c + .20 * n), v2.set(sg * -.10, .08 * c + n, c), w); this.jari(S, lerp(30, 6, w), 4); this.t['hand' + S].quaternion.setFromAxisAngle(X, -62 * D * w); } if (k > (this.lamaDorong ?? .5) + .24) this.aksi = null;
    } else if (this.aksi === 'angkat') { const L_ = this.lamaAngkat ?? 1.1, w = halus(k / .18) * (1 - halus((k - L_) / .25)); for (const S of 'RL') { const sg = S === 'R' ? -1 : 1; this.lengan(S, v1.set(sg * .55, .82, .12), v2.set(sg * -.05, 1, .10), w); this.jari(S, 10, 6); } this.t.chest.quaternion.multiply(q1.setFromAxisAngle(X, -10 * D * w)); if (k > L_ + .28) this.aksi = null;
    } else if (this.aksi === 'silang') { const w = halus(k / .10) * (1 - halus((k - .38) / .22)); for (const S of 'RL') { const sg = S === 'R' ? -1 : 1; this.lengan(S, v1.set(sg * .35, -.45, .82), v2.set(sg * -.80, .62, .30), w); this.jari(S, 84); } if (k > .62) this.aksi = null;
    } else if (this.aksi === 'kena') { const w = sin(min(1, k / .26) * PI); this.t.chest.quaternion.multiply(q1.setFromEuler(e1.set(-13 * D * w, 9 * D * w, 0))); this.t.neck.quaternion.multiply(q1.setFromAxisAngle(X, 9 * D * w)); if (k > .27) this.aksi = null;
    } else if (this.aksi === 'pukul') { const kiri = this.pukulKiri, S = kiri ? 'L' : 'R', sg = kiri ? 1 : -1, w = halus(k / .07) * (1 - halus((k - .24) / .16)), a = halus((k - .05) / .09); this.lengan(S, v1.set(sg * lerp(.5, .1, a), lerp(-.6, .02, a), lerp(-.6, 1, a)), v2.set(sg * lerp(.1, -.08, a), lerp(-.1, .05, a), 1), w); this.t.chest.quaternion.multiply(q1.setFromAxisAngle(Y, sg * lerp(18, -26, a) * D * w)); this.jari(S, 85); if (k > .42) { this.aksi = null; this.pukulKiri = !kiri; } }
  }
  /** Zirah: cangkang logam yang mengikuti baju dan sepatu, ditambah pelat kaku. Kepala dan wajah tidak ditutup. */
  zirah(k, warna) {
    if (!this.zr) { if (k <= 0) return; this.zr = buatZirah(this, warna); } const u = this.zr.u; u.uNaik.value = k * 2.1 - .1; u.uT.value = this.waktu; const ada = k > 0; this.zr.cangkang.forEach((o) => { o.visible = ada; }); this.zr.pelat.forEach(([o, y]) => { const n = jepit((k * 2 - y) * 5); o.visible = n > 0; o.scale.setScalar(max(.001, n)); });
  }
  /** Posisi kedua mata di dunia. */
  posisiMata(kiri, kanan) { const h = this.t.head; h.updateWorldMatrix(true, false); kiri.copy(this.titikMata[0]).applyMatrix4(h.matrixWorld); kanan.copy(this.titikMata[1]).applyMatrix4(h.matrixWorld); }
}

function buatZirah(o, w) {
  const u = { uNaik: { value: 0 }, uT: { value: 0 }, uW: { value: new THREE.Color(...w) }, uTebal: { value: .011 } }, cangkang = [], pelat = [], K = new THREE.Color(...w).lerp(new THREE.Color('#5a5d63'), .35).multiplyScalar(.62);
  const mat = new THREE.MeshStandardMaterial({ color: '#4a4e56', metalness: .92, roughness: .30, envMapIntensity: 1.35, side: THREE.DoubleSide }); mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u, { uK: { value: K } }); s.vertexShader = 'uniform float uTebal; varying vec3 vO,vNo;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vO=position; vNo=normal; { float q=(position.y+abs(position.x)*.75)/.135; float g=abs(fract(q)-.5)*2.; transformed+=normal*uTebal*(.55+.75*smoothstep(1.,.55,g)); }');
    s.fragmentShader = 'uniform float uNaik,uT; uniform vec3 uW,uK; varying vec3 vO,vNo; float g_a,g_p;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      { if(vO.y>uNaik) discard; float q=(vO.y+abs(vO.x)*.75)/.135,i=floor(q+.5); float g=abs(fract(q+.5)-.5)*.135; float s=abs(abs(vO.x)-.052)+step(.0,-vNo.z)*0.; float sisi=vO.y>.98?s:1.; float al=1.-smoothstep(.0022,.0040,min(g,sisi)); float cat=step(mod(i,3.),.5); diffuseColor.rgb=mix(diffuseColor.rgb,uK,cat*.92); diffuseColor.rgb*=1.-al*.86; g_a=(1.-smoothstep(.0008,.0026,g))*step(abs(mod(i,3.)-1.),.5); g_p=smoothstep(uNaik-.07,uNaik,vO.y)*step(uNaik,1.95); }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance+=uW*(g_a*(2.6+.8*sin(uT*4.-vO.y*9.))+g_p*7.);');
  }; mat.customProgramCacheKey = () => 'zirah'; o.badan.traverse((q) => { if (q.isSkinnedMesh && (q.name === 'baju' || q.name === 'sepatu')) cangkang.push(q); });
  const asal = cangkang.splice(0).map((q) => { const c = new THREE.SkinnedMesh(q.geometry, mat); c.bind(q.skeleton, q.bindMatrix); c.frustumCulled = false; c.castShadow = c.receiveShadow = true; q.parent.add(c); cangkang.push(c); return q; });
  // pelat kaku: reaktor dada, bahu, lengan bawah, lutut, dan pendorong punggung
  const dunia = (n) => { const p = new THREE.Vector3(); let q = o.t[n]; while (q?.isBone) { p.add(q === o.t.hips ? o.pinggul0 : q.position); q = q.parent; } return p; }, dada = dunia('chest'), P = asal.find((q) => q.name === 'baju')?.geometry.attributes.position, yD = dada.y + .16; let zD = .12, zB = -.12; if (P) for (let i = 0; i < P.count; i++) if (abs(P.getX(i)) < .05 && abs(P.getY(i) - yD) < .05) { zD = max(zD, P.getZ(i)); zB = min(zB, P.getZ(i)); }
  const logam = new THREE.MeshStandardMaterial({ color: '#6b7078', metalness: .95, roughness: .26, envMapIntensity: 1.3 }), cat = new THREE.MeshStandardMaterial({ color: K, metalness: .8, roughness: .30, envMapIntensity: 1.3 }), nyala = new THREE.MeshStandardMaterial({ color: '#000', emissive: new THREE.Color(...w), emissiveIntensity: 6 });
  const pasang = (tulang, x, y, z, bagian, tinggi) => { const g = new THREE.Group(); g.position.set(x, y, z); bagian.forEach(([geo, m, p = [0, 0, 0], r = [0, 0, 0], sk]) => { const q = new THREE.Mesh(geo, m); q.position.set(...p); q.rotation.set(...r); if (sk) q.scale.set(...sk); q.castShadow = true; g.add(q); }); o.t[tulang].add(g); pelat.push([g, tinggi]); return g; };
  pasang('chest', 0, .16, zD - dada.z + .008, [[new THREE.TorusGeometry(.044, .011, 10, 30), logam], [new THREE.SphereGeometry(.036, 20, 14), nyala, [0, 0, -.004], [0, 0, 0], [1, 1, .4]], [new THREE.CylinderGeometry(.058, .066, .014, 6), cat, [0, 0, -.010], [PI / 2, 0, 0]]], yD);
  for (const sg of [1, -1]) pasang('chest', sg * .085, .17, zB - dada.z - .022, [[new THREE.CylinderGeometry(.034, .044, .17, 16), logam], [new THREE.CylinderGeometry(.036, .036, .02, 16), cat, [0, .06, 0]], [new THREE.CylinderGeometry(.028, .028, .008, 16), nyala, [0, -.087, 0]]], yD);
  for (const S of 'LR') { const sg = S === 'L' ? 1 : -1, H = dunia('fore' + S), J = dunia('hand' + S), d = J.clone().sub(H), l = d.length(), q = new THREE.Quaternion().setFromUnitVectors(Y, d.normalize());
    pasang('arm' + S, sg * .012, .018, 0, [[new THREE.SphereGeometry(.086, 24, 14, 0, PI * 2, 0, PI * .52), cat, [0, 0, 0], [0, 0, -sg * .55], [1, .92, 1.12]], [new THREE.TorusGeometry(.086, .008, 8, 28), logam, [0, 0, 0], [PI / 2, sg * .55, 0], [1, 1.12, 1]], [new THREE.BoxGeometry(.012, .05, .10), nyala, [sg * .052, .048, 0], [0, 0, -sg * .8], [.5, .5, .8]]], dunia('arm' + S).y);
    const g = pasang('fore' + S, 0, 0, 0, [[new THREE.CylinderGeometry(.046, .056, l * .62, 18, 1), logam, [0, l * .56, 0]], [new THREE.CylinderGeometry(.050, .050, .018, 18), nyala, [0, l * .80, 0]], [new THREE.CylinderGeometry(.053, .060, l * .22, 8), cat, [0, l * .38, 0]]], H.y); g.quaternion.copy(q);
    pasang('shin' + S, 0, .012, .052, [[new THREE.SphereGeometry(.066, 20, 12), cat, [0, 0, 0], [0, 0, 0], [.92, 1.18, .55]], [new THREE.BoxGeometry(.05, .008, .01), nyala, [0, -.02, .036]]], dunia('shin' + S).y); }
  return { u, cangkang, pelat };
}
