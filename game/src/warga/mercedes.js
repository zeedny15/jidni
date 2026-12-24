// Sedan Mercedes-Benz hitam doff milik geng, dibentuk mengikuti foto aslinya: gril bilah tegak berbingkai krom, bintang di gril dan di kap, lis krom jendela, velg jari kembar gelap, dan sepasang ujung knalpot.
import * as THREE from 'three';
import { Rakitan, selubung } from './rakit.js';
import { tulis } from './lambang.js';
import { halus, jala, kurva, L, lereng, pahat, pipa, smax } from './pahat.js';

const { abs, atan2, cos, exp, max, min, PI, sign, sin, sqrt } = Math;
// ukuran nyata dalam meter: panjang 4,92, lebar 1,85, tinggi 1,47, jarak sumbu roda 2,94
const AS = [1.620, -1.319], RODA = .334, LEBAR = .926;
const atas = kurva([[-2.56, .84], [-2.46, .975], [-2.40, 1.032], [-2.34, 1.052], [-2.20, 1.058], [-2.0, 1.072], [-1.84, 1.094], [-1.72, 1.130], [-1.55, 1.205], [-1.35, 1.292], [-1.15, 1.364], [-.95, 1.414], [-.70, 1.450], [-.40, 1.467], [-.10, 1.466], [.10, 1.450], [.27, 1.414], [.45, 1.344], [.70, 1.218], [.90, 1.110], [1.02, 1.050], [1.10, 1.024], [1.25, 1.006], [1.50, .978], [1.80, .934], [2.05, .880], [2.20, .832], [2.30, .782], [2.38, .71], [2.48, .56]]);
const sisi = kurva([[.10, .78], [.16, .848], [.23, .884], [.34, .905], [.48, .917], [.62, .9245], [.72, .926], [.80, .919], [.88, .902], [.94, .880], [.99, .852], [1.04, .822], [1.15, .765], [1.25, .714], [1.35, .662], [1.45, .606], [1.55, .55]]);
const depan = kurva([[.12, 2.26], [.19, 2.35], [.26, 2.405], [.34, 2.432], [.44, 2.450], [.54, 2.458], [.64, 2.452], [.72, 2.432], [.78, 2.398], [.84, 2.33], [.90, 2.20], [1.0, 1.95]]);
const buntut = kurva([[.14, -2.22], [.23, -2.34], [.32, -2.415], [.44, -2.450], [.54, -2.460], [.62, -2.452], [.68, -2.425], [.74, -2.408], [.86, -2.402], [.94, -2.408], [1.0, -2.408], [1.04, -2.385], [1.08, -2.32], [1.16, -2.1]]);
const dasar = kurva([[-2.46, .30], [-2.2, .245], [-1.9, .205], [-1.0, .178], [0, .168], [1.0, .172], [1.9, .178], [2.2, .190], [2.46, .225]]);
/** Jarak bertanda (perkiraan) ke kulit badan mobil. */
function badan(x, y, z) {
  const ax = abs(x), q = min(1.3, ax / LEBAR), x2 = ax * ax, s = z > 0 ? .30 * halus((z - .12) / .5) - .20 * halus((z - 1.15) / .6) : -.12 * halus((-z - 1.0) / .5) + .10 * halus((-z - 1.75) / .3);
  const kubah = z > 1 ? .012 * (1 - halus((ax - .27 - (2.35 - z) * .16) / .09)) * halus((z - 1.12) / .25) * halus((2.36 - z) / .25) : 0, t = atas(z + s * x2) - x2 * (.095 - .040 * halus((-z - 1.65) / .3)) + kubah, dT = (y - t) / sqrt(1 + lereng * lereng), e = halus((y - .985) / .12);
  let w = sisi(y); const lw = lereng, tengah = halus((1.75 - z) / .5) * halus((z + 2.0) / .5);
  w += (.010 * exp(-(((z - AS[0]) / .42) ** 2)) + .012 * exp(-(((z - AS[1]) / .46) ** 2))) * halus((.98 - y) / .25) - .009 * exp(-(((y - .775 - z * .012) / .045) ** 2)) * tengah - .013 * exp(-(((y - .37) / .085) ** 2)) * halus((1.02 - z) / .4) * halus((z + .72) / .4) - e * (.135 * halus((-z - .55) / 1.25) + .02 * halus((z - .2) / .7)); const dS = (ax - w) / sqrt(1 + lw * lw);
  const kd = .62 * q ** 3.2, ld = .62 * 3.2 * q ** 2.2 / LEBAR, dF = (z - depan(y) + kd) / sqrt(1 + ld * ld * .8 + min(4, lereng * lereng)), kb = .36 * q ** 3.8, lb = .36 * 3.8 * q ** 2.8 / LEBAR, dR = (buntut(y) + kb - z) / sqrt(1 + lb * lb * .8 + min(4, lereng * lereng));
  let f = smax(dT, dS, L(.10, .24, halus((y - 1.02) / .3))); f = smax(f, dF, .11); f = smax(f, dR, .05); return smax(f, dasar(z) - y, .07);
}
const { arah, diBelakang, diDepan, diSisi, diAtas, kulit, lampu } = pahat(badan, { T: 1.78, bidik: 1.55 });

/** Bintang tiga sudut di dalam cincin. p pusatnya, m arah hadap (+1 depan, -1 belakang), r jari-jari, miring condongnya. */
function bintang(b, k, [x, y, z], m, r, rinci, { miring = 0, cincin = .085, tegak = false } = {}) {
  const c = cos(miring), s = sin(miring), T = ([u, v, o]) => [x + u * m, y + v * c - o * s, z + m * (o * c + v * s)], p = [], ix = []; for (const muka of tegak ? [1, -1] : [1]) for (let i = 0; i < 3; i++) { const a = PI / 2 + i * 2 * PI / 3, U = (e, q, o = 0) => [cos(e) * q * r, sin(e) * q * r, o * r], t = U(a, .93), h = U(0, 0, .20 * muka), l = U(a + PI / 3, .155), n = U(a - PI / 3, .155); for (const [A, B, C] of muka > 0 ? [[h, n, t], [h, t, l]] : [[h, t, n], [h, l, t]]) { const o = p.length / 3; p.push(...T(A), ...T(B), ...T(C)); ix.push(o, o + 1, o + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); b.tambah(g, k); const t = new THREE.TorusGeometry(r * (1 - cincin * .5), r * cincin, rinci ? 8 : 5, rinci ? 40 : 16); if (miring) t.rotateX(-miring * m); t.translate(x, y, z); b.tambah(t, k);
}

function velg(b, s, z, dep, tingkat) {
  const rd = [RODA, z, dep ? 2 : 1], x0 = s * .800, seg = tingkat === 0 ? 44 : tingkat === 1 ? 20 : 9, putar = (P, k, n = seg) => { const g = new THREE.LatheGeometry(P.map(([r, a]) => new THREE.Vector2(max(.0005, r), a)), n); g.rotateZ(-PI / 2); if (s < 0) g.scale(-1, 1, 1); g.translate(x0, RODA, z); if (s < 0) { const i = g.index.array; for (let a = 0; a < i.length; a += 3) { const t = i[a]; i[a] = i[a + 1]; i[a + 1] = t; } } b.tambah(g, k, { roda: rd }); };
  if (tingkat === 2) { putar([[0, .080], [.23, .085], [.24, .100]], 22); putar([[.24, .104], [.31, .104], [RODA, .07], [RODA, -.11], [.22, -.11]], 21); return; }
  putar([[.238, .104], [.252, .111], [.288, .113], [.315, .106], [.329, .088], [RODA, .066], [.3345, 0], [RODA, -.066], [.329, -.088], [.315, -.106], [.27, -.112], [.23, -.104]], 21); putar([[.226, .050], [.234, .084], [.2375, .102], [.243, .1075], [.2495, .1065], [.252, .100]], 22); putar([[0, .010], [.226, .010], [.231, .060]], 1, tingkat ? 12 : 30);
  if (tingkat === 0) { putar([[.05, .034], [.172, .034], [.174, .026]], 3, 30); const g = new THREE.BoxGeometry(.05, .085, .15); g.translate(x0 + s * .036, RODA + .02, z + (dep ? -.135 : .135)); b.tambah(g, 1); }
  putar([[0, .074], [.030, .074], [.037, .068], [.060, .062], [.068, .046]], 22, tingkat ? 10 : 24);
  // lima pasang jari berbentuk Y; sisi atasnya dipoles di dekat pusat
  const jari = (a0, a1, w0, w1, kelas, r0, r1, naik) => { const R = [], K = 5; for (let i = 0; i <= K; i++) { const t = i / K, r = L(r0, r1, t), f = (r - .045) / .189, a = L(a0, a1, max(0, f) ** 1.15), w = L(w0, w1, t), xo = L(.060, .0965, max(0, f) ** .8) + .004 * sin(min(1, f) * PI) + naik, xi = xo - (naik ? .004 : L(.026, .018, t)), ca = cos(a), sa = sin(a), P = (u, x) => [x0 + s * x, RODA + sa * r + ca * u, z + ca * r - sa * u]; R.push([P(-w, xi), P(-w * .66, xo), P(w * .66, xo), P(w, xi)]); } b.tambah(selubung(s > 0 ? R : R.map((q) => q.slice().reverse())), kelas, { roda: rd }); };
  for (let i = 0; i < 5; i++) { const a = i / 5 * 2 * PI + PI / 2; for (const m of [-1, 1]) { jari(a + m * .10, a + m * .345, .0145, .0115, 22, .045, .234, 0); if (tingkat === 0) { jari(a + m * .10, a + m * .345, .0085, .0060, 24, .070, .168, .0012); jari(a + m * .215, a + m * .05, .008, .0065, 22, .150, .234, -.010); } } }
  if (tingkat === 0) { const g = new THREE.CylinderGeometry(.031, .031, .004, 22); g.rotateZ(PI / 2); g.translate(x0 + s * .0755, RODA, z); b.tambah(g, 29, { roda: rd }); for (let i = 0; i < 3; i++) { const a = PI / 2 + i * 2 * PI / 3; b.tambah(selubung([[.0, .0052], [.027, .0008]].map(([r, w]) => [[-w, .0772], [w, .0772], [w, .0785], [-w, .0785]].map(([u, x]) => [x0 + s * x, RODA + sin(a) * r + cos(a) * u, z + cos(a) * r - sin(a) * u]))), 28, { roda: rd }); } for (let i = 0; i < 5; i++) { const a = i / 5 * 2 * PI + PI / 2 + PI / 5, c = new THREE.CylinderGeometry(.007, .007, .012, 6); c.rotateZ(PI / 2); c.translate(x0 + s * .064, RODA + sin(a) * .050, z + cos(a) * .050); b.tambah(c, 1, { roda: rd }); } }
}

export function mercedes(tingkat) {
  const b = new Rakitan(), rinci = tingkat === 0, dekat = tingkat < 2; if (rinci) kulit(b, 14, 50, 30); else if (dekat) kulit(b, 7, 24, 15); else kulit(b, 4, 11, 8);
  for (const s of [-1, 1]) {
    for (const [i, z] of AS.entries()) {
      velg(b, s, z, i === 0, tingkat); const n = rinci ? 28 : dekat ? 12 : 6, bibir = [[.412, .0010], [.397, .0055], [.385, .0040], [.3795, -.012], [.379, -.045]];
      jala(b, 16, n, dekat ? 4 : 2, (u, v) => { const [r, o] = bibir[Math.round(v * (dekat ? 4 : 2)) * (dekat ? 1 : 2)], a = L(-.27, PI + .27, u), y = RODA + sin(a) * r, w = z + cos(a) * r, q = diSisi(s, max(.215, y), w); return [[q[0] + s * o, y, w]]; }, { balik: s < 0, halusi: true });
      jala(b, 1, n >> 1, 2, (u, v) => { const a = L(-.7, PI + .7, u), r = v < .9 ? .386 : .02, x = [.880, .52, .52][Math.round(v * 2)]; return [[s * x, RODA + sin(a) * r, z + cos(a) * r]]; }, { balik: s > 0, halusi: true });
    }
    const bulat = (u, v, c) => { const p = u * 2 - 1, q = v * 2 - 1; return [(p * sqrt(1 - q * q * c) + 1) / 2, (q * sqrt(1 - p * p * c) + 1) / 2]; };
    // lampu belakang: ujung dalamnya condong, tepi bawahnya naik ke samping
    lampu(b, 25, s, rinci ? 24 : dekat ? 10 : 4, rinci ? 14 : dekat ? 6 : 3, -1.60, -1, (u, v) => { const [p, q] = bulat(u, v, .16); return L(atan2(L(.475, .560, q), .775), L(1.085, 1.155, q), p); }, (u, v) => { const [p, q] = bulat(u, v, .16); return L(.706 + .092 * p, .918 - .022 * p - .030 * p * p, q); }, .010);
    // lampu depan: menyempit ke arah gril
    lampu(b, 26, s, rinci ? 28 : dekat ? 12 : 5, rinci ? 14 : dekat ? 5 : 2, 1.60, 1, (u, v) => L(atan2(.470 + .02 * v, .795), 1.19 - .10 * (1 - v), u), (u, v) => L(.668 - .035 * sin(u * PI) - .004 * u, .728 + .148 * u - .062 * u * u, v), .009);
    // spion: rumah hitam doff, kaki hitam mengilap, cermin menghadap belakang
    if (dekat) { const g = new THREE.SphereGeometry(.5, rinci ? 22 : 10, rinci ? 14 : 7), q = g.attributes.position; for (let i = 0; i < q.count; i++) { const v = [q.getX(i), q.getY(i), q.getZ(i)].map((c) => sign(c) * (abs(c) * 2) ** .62 / 2), l = v[0] * s; q.setXYZ(i, v[0] * .225, v[1] * (.138 - l * .030) + l * .020, max(v[2], -.27) * .130 - l * .030); } g.computeVertexNormals(); g.translate(s * 1.005, 1.022, .700); b.tambah(g, 16); b.kotak(3, s * 1.005, 1.024, .6625, .172, .098, .004, 0, s * -.13); b.tambah(selubung([[.0, 0, 0], [.045, .012, .008], [.10, .030, .012]].map(([d, h, w]) => [[-.040, -.014], [.040, -.014], [.030, .014], [-.030, .014]].map(([a, c]) => [s * (.845 + d), .950 + h + c, .735 + a * (1 - w)])).map((q) => (s > 0 ? q : q.slice().reverse()))), 29); }
    // gagang pintu krom
    if (dekat) for (const [z, y] of [[.060, .842], [-1.010, .866]]) { const q = diSisi(s, y, z), g = new THREE.SphereGeometry(.5, 16, 8), t = g.attributes.position; for (let i = 0; i < t.count; i++) { const v = [t.getX(i), t.getY(i), t.getZ(i)].map((c) => sign(c) * (abs(c) * 2) ** .68 / 2); t.setXYZ(i, v[0] * .030 * (1 - v[2] * v[2] * 1.2), v[1] * .028, v[2] * .205); } g.computeVertexNormals(); g.rotateZ(s * .10); g.translate(q[0] + s * .017, y, z); b.tambah(g, 28); }
    // lis krom di ambang pintu, di atas lubang udara bumper, dan ujung knalpot
    if (dekat) { const T = []; for (let i = 0; i <= 12; i++) { const z = L(1.135, -.840, i / 12), q = diSisi(s, .232, z); T.push([q[0] + s * .002, .232, z]); } pipa(b, 28, T, .0085, rinci ? 30 : 10, rinci ? 6 : 4); }
    if (dekat) { const T = [[.345, .352], [.45, .384], [.57, .416], [.68, .436], [.775, .444]].map(([x, y]) => { const q = diDepan(s * x, y), n = arah(q); return [q[0] + n[0] * .002, q[1] + n[1] * .002, q[2] + n[2] * .002]; }); pipa(b, 28, T, .0070, rinci ? 24 : 8, rinci ? 6 : 4); }
    { const T = [[.405, .318], [.425, .285], [.53, .276], [.640, .290], [.665, .322], [.645, .342], [.53, .338], [.425, .336]], M = (o) => T.map(([x, y]) => { const q = diBelakang(s * x, max(y, .27)); return [s * L(.535, x, o), L(.308, y, o), q[2] - .012 + (1 - o) * .02]; }); if (dekat) { const K = M(1), g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(K.map((q) => new THREE.Vector3(...q)), true), rinci ? 40 : 16, .0085, rinci ? 7 : 4, true); b.tambah(g, 28); } const D = M(.99), G = new THREE.BufferGeometry(), c = [s * .535, .308, D[0][2] + .03]; G.setAttribute('position', new THREE.Float32BufferAttribute([...c, ...D.flat()], 3)); G.setIndex(D.flatMap((_, i) => (s > 0 ? [0, i + 1, (i + 1) % D.length + 1] : [0, (i + 1) % D.length + 1, i + 1]))); G.computeVertexNormals(); b.tambah(G, 1); }
    if (rinci) { const T = s > 0 ? [[.03, 1.055], [.34, 1.005], [.66, .985]] : [[-.60, 1.020], [-.30, .990], [.03, .960]]; pipa(b, 1, T.map(([x, z]) => { const q = diAtas(x, z); return [q[0], q[1] + .012, q[2]]; }), .0055, 14, 5); }
  }
  // bingkai krom gril, bilah tegak, bintang besar, dan bintang di atas kap
  { const T = [[.02, .770], [.22, .770], [.395, .766], [.438, .748], [.436, .705], [.402, .640], [.345, .588], [.265, .556], [.150, .541], [.02, .538]], K = [...T, ...T.slice().reverse().map(([x, y]) => [-x, y])], C = new THREE.CatmullRomCurve3(K.map(([x, y]) => { const q = diDepan(x, y), n = arah(q); return new THREE.Vector3(q[0] + n[0] * .004, q[1] + n[1] * .004, q[2] + n[2] * .004); }), true, 'catmullrom', .35); b.tambah(new THREE.TubeGeometry(C, rinci ? 90 : dekat ? 36 : 16, .0115, rinci ? 8 : 4, true), 28); }
  if (rinci) for (let i = -9; i <= 9; i++) { const x = i * .0435; if (abs(x) < .07) continue; const y0 = max(.546, .546 + (abs(x) - .16) * .20 + max(0, abs(x) - .30) * .55), R = []; for (let j = 0; j <= 4; j++) { const y = L(y0, .762, j / 4), q = diDepan(x, y); R.push([[x + .0085, y, q[2] - .010], [x + .0045, y, q[2] + .010], [x - .0045, y, q[2] + .010], [x - .0085, y, q[2] - .010]]); } b.tambah(selubung(R), 27); }
  { const q = diDepan(0, .652); if (dekat) { const g = new THREE.CylinderGeometry(.092, .096, .016, rinci ? 40 : 16); g.rotateX(PI / 2 - .04); g.translate(0, .652, q[2] + .006); b.tambah(g, 29); } bintang(b, 28, [0, .652, q[2] + .017], 1, .091, rinci, { cincin: .075, miring: -.04 }); }
  if (dekat) { const q = diAtas(0, 2.215); b.batang(28, [0, q[1] - .004, 2.215], [0, q[1] + .010, 2.213], .017, .010, 12); bintang(b, 28, [0, q[1] + .045, 2.208], 1, .035, rinci, { cincin: .07, miring: .10, tegak: true }); }
  // bibir krom bumper depan
  if (dekat) { const T = []; for (let i = 0; i <= 16; i++) { const x = L(.50, -.50, i / 16), y = .218 + .020 * (x / .5) ** 4, q = diDepan(x, y), n = arah(q); T.push([q[0] + n[0] * .004, q[1] + n[1] * .004, q[2] + n[2] * .004]); } pipa(b, 28, T, .0085, rinci ? 40 : 14, rinci ? 6 : 4); }
  // lis krom di tutup bagasi dan bintangnya
  { const T = []; for (let i = 0; i <= 16; i++) { const x = L(.555, -.555, i / 16), q = diBelakang(x, .912 + .010 * (1 - (x / .555) ** 2)); T.push([q[0], q[1], q[2] - .003]); } const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(T.map((q) => new THREE.Vector3(...q))), rinci ? 44 : dekat ? 16 : 6, .0125, rinci ? 8 : 4); b.tambah(g, 28); if (dekat) bintang(b, 28, [0, .976, diBelakang(0, .976)[2] - .005], -1, .041, rinci, { cincin: .07 }); }
  // pelat nomor
  const pelat = (y0, z0, m) => { const T = (u, v, o) => [m * u, y0 + v, z0 + m * o], P = (w, h, o, k) => jala(b, k, 1, 1, (u, v) => [T((u - .5) * w, (v - .5) * h, o), [0, 0, m]]); P(.462, .160, 0, 1); P(.430, .135, .003, 23); if (dekat) { tulis(b, 1, 'L 7 UPN', (u, v) => T(u, v + .017, .0045), [0, 0, m], .070, .0105, { rapat: 1.9, sempit: .90 }); if (rinci) tulis(b, 1, '09.29', (u, v) => T(u, v - .046, .0045), [0, 0, m], .021, .0040, { rapat: 1.8 }); b.kotak(1, 0, y0, z0 - m * .010, .462, .160, .018); } };
  pelat(.792, buntut(.79) - .010, -1); pelat(.428, depan(.44) + .016, 1);
  // sirip antena di atap
  if (dekat) { const R = [[-1.02, .004, .030], [-1.06, .020, .028], [-1.12, .046, .018], [-1.16, .054, .010], [-1.185, .030, .008], [-1.19, .004, .006]].map(([z, h, w]) => { const y = diAtas(0, z)[1] - .006; return [[-w, y, z], [-w * .4, y + h, z], [w * .4, y + h, z], [w, y, z]].reverse(); }); b.tambah(selubung(R), 16); }
  return b.jadi();
}

const f3 = (v) => (v < 0 ? `(${v.toFixed(4)})` : v.toFixed(4));
/** Bidang kaca: samping, depan, belakang. Nilai negatif = di dalam kaca, dalam meter. */
const KACA = `
  float smx_(float a,float b,float k){ float h=max(0.,k-abs(a-b)); return max(a,b)+h*h/(4.*k); }
  float sabuk_(float z){ return mix(.948,.992,clamp((.98-z)/2.33,0.,1.)); }
  float tepiX_(float y,float z){ return .832-.514*(y-1.)-.045-.055*smoothstep(1.18,1.36,y)-.075*clamp((-z-.70)/.6,0.,1.); }
  float kacaSisi_(vec3 q){ float z=q.z,y=q.y,e=max(0.,z+.45),t=1.376-.115*e*e-.045*e*e*e*e,m=.23*e+.18*e*e*e; float d=smx_(sabuk_(z)-y,(y-t)/sqrt(1.+m*m),.02); return smx_(d,(z+1.19)*-.902+(y-1.30)*.432,.15); }
  float kacaDepan_(vec3 q){ float t=clamp((q.y-1.05)/.35,0.,1.),ax=abs(q.x); float d=smx_(1.052+.030*ax*ax-q.y,q.y-(1.408-.055*ax*ax),.03); return smx_(d,ax-mix(.725,.560,t),.05); }
  float kacaBelakang_(vec3 q){ float t=(q.y-1.12)/.25,ax=abs(q.x); float d=smx_(1.126+.012*ax*ax-q.y,q.y-(1.372-.06*ax*ax),.03); return smx_(d,ax-mix(.575,.478,t),.08); }`;
export const MERCEDES = {
  nama: 'mercedes', hw: .926, sabuk: .965, roda: AS, poros: .800, kacaDepan: [1.06, 1.04, .26, 1.414], pintu: [1.0, -.225, -.92], ekor: -1.55, H: 1.467, rendah: .090,
  kaca: `${KACA} bool kaca_(vec3 q,vec3 kl){ if(kl.x<19.5||kl.x>20.5) return false; float ax=abs(q.x); if(ax>tepiX_(q.y,q.z)&&q.z<1.02&&q.z>-1.40){ if(kacaSisi_(q)<-.018) return abs(q.z+.225-(q.y-1.2)*.05)>.055&&abs(q.z+.930-(q.y-1.2)*.04)>.013&&q.z<.770; return false; } if(q.z>.16&&q.z<1.12&&q.y>1.03) return kacaDepan_(q)<-.022; if(q.z<-1.02&&q.y>1.10) return kacaBelakang_(q)<-.022; return false; }`,
  /** Lukisan badan untuk kelas 20 dan ketiga lampunya; variabel w, kasar_, logam_, pijar_ sudah ada. */
  lukis: `else if(k==20.){ float z=q.z,y=q.y,aa=fwidth(q.x)+fwidth(q.y)+fwidth(q.z); logam_=.10; kasar_=.50; vec3 n0=normalize(vN0); float celah=0.; bool kc=kaca_(q,vKl);
      #define GR_(d) (1.-smoothstep(.0020,.0020+aa,abs(d)))*min(1.,.0052/aa)
      for(int i=0;i<2;i++){ float a=i==0?${f3(AS[0])}:${f3(AS[1])}; if(ax>.62&&length(vec2(z-a,y-${f3(RODA)}))<.3820) discard; }
      if(!gl_FrontFacing){ w=vec3(.030,.029,.028); kasar_=.85; logam_=0.; if(kc&&vV.z>.5) discard; }
      else if(kc){ if(vV.z>.5) discard; w=vec3(.007,.008,.009); kasar_=.050; logam_=.40; }
      else { bool sisi_=ax>tepiX_(y,z)-.01&&z<1.06&&z>-1.44; float dS=sisi_?kacaSisi_(q):9.,dD=!sisi_&&z>.14&&z<1.14&&y>1.02?kacaDepan_(q):9.,dB=!sisi_&&z<-1.0&&y>1.09?kacaBelakang_(q):9.;
        if(dS<.0165&&abs(n0.x)>.30){ if(dS>-.0005){ w=vec3(.60,.61,.63); logam_=.95; kasar_=.13; } else { w=vec3(.010); kasar_=.16; logam_=0.; } } else if(min(dD,dB)<0.){ w=vec3(.008); kasar_=.10; logam_=0.; }
        float sb=sabuk_(z);
        // celah pintu, kap mesin, dan tutup bagasi
        if(abs(n0.x)>.5&&y<sb-.018&&y>.262){ float zf=1.000-.085*pow(clamp((sb-y)/.70,0.,1.),2.0),r=length(vec2(z+1.319,y-.334)); celah=max(celah,GR_(z-zf)); celah=max(celah,GR_(z+.150+(sb-y)*.030)); if(y>.700) celah=max(celah,GR_(z+1.310-(y-.70)*.02-pow(clamp((sb-y)/.29,0.,1.),1.6)*.215)); else if(z>-1.16) celah=max(celah,GR_(r-.4400)); if(q.x<0.){ vec2 b=abs(vec2(z+1.60,y-.850))-vec2(.058,.050); float d=length(max(b,0.))+min(max(b.x,b.y),0.)-.022; celah=max(celah,GR_(d)); } if(z<zf&&z>-.90&&y<.275) celah=max(celah,GR_(y-.266)); }
        if(abs(n0.x)>.6){ float h=min(length((vec2(z-.060,y-.838))/vec2(.108,.034)),length((vec2(z+1.010,y-.862))/vec2(.108,.034))); w*=mix(.55,1.,smoothstep(.62,1.,h)); }
        if(z>1.06&&n0.y>.22){ float hz=(z-1.06)/1.18,h=.770-.105*hz*hz; if(z<2.16) celah=max(celah,GR_(ax-h)); }
        if(z>2.0&&y>.74&&ax<.56) celah=max(celah,GR_(y-.8010+.050*ax*ax));
        // lubang gril dan lubang udara bumper bersarang lebah
        if(z>2.0&&ax<.45&&n0.z>.05){ float yb=ax<.15?.541:ax<.265?mix(.541,.556,(ax-.15)/.115):ax<.345?mix(.556,.588,(ax-.265)/.08):ax<.402?mix(.588,.640,(ax-.345)/.057):mix(.640,.72,clamp((ax-.402)/.036,0.,1.)); if(y>yb&&y<.769){ float j=abs(fract(q.x/.0435+.5)-.5),m=smoothstep(.02,.004,aa); w=mix(vec3(.006),vec3(.045),(1.-smoothstep(.10,.22,j))*(1.-m*.6)); kasar_=.45; logam_=.3; celah=0.; } }
        if(z>1.6&&n0.z>.04){ float a=mix(.345,.444,smoothstep(.33,.78,ax)),b=mix(.300,.318,smoothstep(.33,.80,ax)); if(ax>.335&&ax<.800&&y<a&&y>b){ vec2 g=vec2(ax*52.,y*78.); g.x+=.5*mod(floor(g.y),2.); vec2 c=abs(fract(g)-.5); float m=smoothstep(.32,.44,max(c.x*.9+c.y*.5,c.y)); w=mix(vec3(.004),vec3(.030),mix(.35,m,smoothstep(.02,.005,aa))); kasar_=.55; logam_=0.; } if(ax<.30&&y>.268&&y<.330){ w=vec3(.007)+.018*step(.62,fract(y*46.))*smoothstep(.02,.004,aa); kasar_=.55; } }
        // belakang: tutup bagasi, cekungan pelat, mata kucing, dan difuser
        if(z<-1.9&&n0.z<-.05){ float t=ax<.44?y-.6240:length(vec2(ax-.44,max(0.,.664-y)))-.040; if(y>.664) t=ax-.480-(y-.664)*.10; if(y<.90) celah=max(celah,GR_(t)); if(y>.94) celah=max(celah,GR_(ax-.590-(y-.94)*.35)); if(ax<.46&&y<.890&&y>.655) { float d=max(ax-.40-(y-.655)*.12,max(.665-y,y-.888)); w*=mix(.62,1.,smoothstep(-.030,.0,d)); }
          if(ax>.480&&ax<.745&&abs(y-.5120)<.0125){ w=vec3(.34,.008,.009); kasar_=.15; pijar_=vec3(1.,.03,.02)*.22*lampu; } float yd=mix(.352,.392,smoothstep(.70,.30,ax)); if(y<yd){ w=vec3(.012); kasar_=.42; } if(abs(y-yd)<.0035&&ax<.78) celah=max(celah,.8);
          for(int i=0;i<2;i++){ float a=i==0?.215:.560; celah=max(celah,.5*(1.-smoothstep(.0,.0015+aa,abs(length(vec2(ax-a,y-.575))-.011)))*min(1.,.004/aa)); } }
        if(y<.225&&abs(n0.x)>.4||y<.205||n0.y<-.55){ w=vec3(.012); kasar_=.6; logam_=0.; }
        w=mix(w,vec3(.003),celah*.92); } }
    else if(k==16.){ logam_=.10; kasar_=.50; if(!gl_FrontFacing) w*=.5; }
    else if(k==21.){ float r=length(vec2(q.z-vV.w,q.y-${f3(RODA)})),a=atan(q.y-${f3(RODA)},q.z-vV.w); w=vec3(.017)*(1.+.35*step(.326,r)*step(.5,fract(a*11.+q.x*9.))); if(r>.326&&fract((abs(q.x)-.70)*21.)<.13) w*=.35; kasar_=.88; logam_=0.; }
    else if(k==22.){ w=vec3(.052,.049,.046); logam_=.72; kasar_=.36; }
    else if(k==24.){ w=vec3(.50,.495,.485); logam_=.90; kasar_=.24; }
    else if(k==23.){ w=vec3(.80,.80,.78); kasar_=.42; logam_=0.; }
    else if(k==25.){ vec2 u=vKl.yz; float nyala=.30*lampu+1.5*vV.y; w=vec3(.30,.005,.009); kasar_=.08; logam_=.05; pijar_=vec3(1.,.022,.016)*nyala*(.86+.14*sin(u.y*95.)); float yb=.115+.10*u.x,yw=yb+.105*smoothstep(.0,.20,u.x)*smoothstep(1.02,.72,u.x);
      if(u.y>yb&&u.y<yw){ w=vec3(.66)*(.86+.14*step(.5,fract(u.x*22.))); logam_=.35; pijar_=vec3(1.,.14,.10)*nyala*.08; } else if(abs(u.y-yb)<.012||abs(u.y-yw)<.012){ w=vec3(.10,.003,.004); pijar_*=.3; }
      float g=0.; for(int i=0;i<3;i++){ float v=.44+.165*float(i)+.055*u.x*u.x; g=max(g,(1.-smoothstep(.014,.030,abs(u.y-v)))*smoothstep(.07,.12,u.x)*smoothstep(.95,.88,u.x)); } pijar_+=vec3(1.,.10,.05)*g*(1.9*lampu+3.6*vV.y); w=mix(w,vec3(.52,.02,.02),g); float tp=min(min(u.x,1.-u.x)*1.4,min(u.y,1.-u.y)); if(tp<.035){ w=vec3(.09,.002,.003); pijar_*=.25; } }
    else if(k==26.){ vec2 u=vKl.yz; float hh=mix(.060,.155,u.x),tp=min(min(u.x,1.-u.x)*.50,min(u.y,1.-u.y)*hh); kasar_=.05; logam_=.55; w=mix(vec3(.030,.032,.036),vec3(.42,.43,.45),smoothstep(.15,.55,u.y)*(.45+.55*smoothstep(.10,.50,u.x))); w*=.84+.16*step(.5,fract(u.x*11.+u.y*2.5)); logam_=.8; kasar_=.14; vec2 p=vec2((u.x-.60)*.50,(u.y-.42)*hh); float d=length(p); if(d<.046){ w=vec3(.018); logam_=.3; kasar_=.2; } if(d<.040){ w=vec3(.45); logam_=.9; kasar_=.12; } if(d<.030){ w=vec3(.016,.020,.028); logam_=.6; kasar_=.03; pijar_=vec3(1.,.96,.90)*7.*lampu*smoothstep(.029,.004,d); }
      // dua alis lampu siang
      float a1=.86-.05*u.x-.30*pow(max(0.,.22-u.x)/.22,2.),a2=.60+.10*u.x-.34*pow(clamp((u.x-.18)/.34,0.,1.),1.5); float e=1.-smoothstep(.026,.052,abs(u.y-a1)); e*=smoothstep(.05,.10,u.x)*smoothstep(.96,.88,u.x); float g=(1.-smoothstep(.035,.065,abs(u.y-a2)))*smoothstep(.10,.15,u.x)*smoothstep(.50,.44,u.x); e=max(e,g); w=mix(w,vec3(.72),e); logam_*=1.-e*.8; pijar_+=vec3(1.,.97,.93)*2.0*lampu*e; if(tp<.0055){ w=vec3(.010); pijar_*=0.; kasar_=.2; } }
    else if(k==27.){ w=vec3(.030,.031,.033); logam_=.55; kasar_=.26; } else if(k==28.){ w=vec3(.62,.63,.65); logam_=.96; kasar_=.11; } else if(k==29.){ w=vec3(.008,.009,.012); logam_=.10; kasar_=.08; }`,
};
