// Suzuki Baleno putih milik geng, dibentuk mengikuti foto aslinya: badan dari permukaan halus, dengan lampu, bumper dua warna, lambang, dan pelat BM.
import * as THREE from 'three';
import { lonjong, Rakitan, selubung } from './rakit.js';
import { HURUF_S, tempelPoligon, tulis } from './lambang.js';

const { abs, atan2, cos, floor, hypot, max, min, PI, sign, sin, sqrt } = Math, L = (a, b, t) => a + (b - a) * t, halus = (x) => { x = min(1, max(0, x)); return x * x * (3 - 2 * x); };
/** Kurva halus lewat titik [t, v]. Mengembalikan nilai; kemiringannya disimpan di `lereng`. */
let lereng = 0; const kurva = (P) => { const n = P.length, d = P.slice(1).map((p, i) => (p[1] - P[i][1]) / (p[0] - P[i][0])), m = P.map((_, i) => { if (!i) return d[0]; if (i === n - 1) return d[n - 2]; const a = P[i][0] - P[i - 1][0], b = P[i + 1][0] - P[i][0]; return (d[i - 1] * b + d[i] * a) / (a + b); }); return (t) => { if (t <= P[0][0]) { lereng = m[0]; return P[0][1] + m[0] * (t - P[0][0]); } if (t >= P[n - 1][0]) { lereng = m[n - 1]; return P[n - 1][1] + m[n - 1] * (t - P[n - 1][0]); } let i = 0; while (t > P[i + 1][0]) i++; const h = P[i + 1][0] - P[i][0], u = (t - P[i][0]) / h, v = u * u, w = v * u; lereng = ((6 * v - 6 * u) * P[i][1] + (6 * u - 6 * v) * P[i + 1][1]) / h + (3 * v - 4 * u + 1) * m[i] + (3 * v - 2 * u) * m[i + 1]; return (2 * w - 3 * v + 1) * P[i][1] + (w - 2 * v + u) * h * m[i] + (3 * v - 2 * w) * P[i + 1][1] + (w - v) * h * m[i + 1]; }; };

// ukuran nyata dalam meter: panjang 3,99, lebar 1,75, tinggi 1,49, jarak sumbu roda 2,52
const AS = [1.195, -1.325], RODA = .31, LEBAR = .8725;
const atas = kurva([[-2.10, .80], [-2.00, .905], [-1.905, 1.012], [-1.875, 1.045], [-1.74, 1.196], [-1.61, 1.338], [-1.52, 1.402], [-1.30, 1.444], [-1.0, 1.470], [-.65, 1.485], [-.35, 1.486], [-.05, 1.470], [.10, 1.446], [.24, 1.394], [.45, 1.284], [.70, 1.152], [.90, 1.052], [1.0, 1.012], [1.07, .996], [1.25, .966], [1.50, .918], [1.75, .858], [1.88, .812], [1.955, .764], [2.02, .67], [2.10, .50]]);
const sisi = kurva([[.10, .74], [.18, .808], [.24, .842], [.34, .858], [.48, .867], [.62, .8725], [.74, .867], [.83, .853], [.90, .834], [.96, .812], [1.0, .795], [1.05, .773], [1.15, .728], [1.25, .683], [1.35, .637], [1.45, .590], [1.55, .54]]);
const depan = kurva([[.10, 1.80], [.20, 1.900], [.26, 1.950], [.34, 1.980], [.44, 1.993], [.54, 1.995], [.64, 1.989], [.72, 1.970], [.78, 1.940], [.84, 1.87], [.92, 1.72], [1.02, 1.5]]);
const buntut = kurva([[.16, -1.82], [.27, -1.918], [.34, -1.962], [.44, -1.992], [.55, -2.0], [.64, -1.994], [.70, -1.976], [.738, -1.952], [.762, -1.930], [.80, -1.930], [.87, -1.931], [.95, -1.921], [1.0, -1.908], [1.05, -1.885], [1.15, -1.80]]);
const dasar = kurva([[-2.0, .315], [-1.85, .285], [-1.62, .245], [-1.0, .205], [0, .195], [1.0, .20], [1.6, .212], [1.85, .230], [2.0, .262]]);
const smax = (a, b, k) => { const h = max(0, k - abs(a - b)); return max(a, b) + h * h / (4 * k); };
/** Jarak bertanda (perkiraan) ke kulit badan mobil. */
function badan(x, y, z) {
  const ax = abs(x), q = min(1.3, ax / LEBAR), x2 = ax * ax, s = z > 0 ? .28 * halus((z - .15) / .5) - .17 * halus((z - 1.15) / .6) : -.10 * halus((-z - 1.2) / .4);
  const t = atas(z + s * x2) - x2 * (.10 - .035 * halus((-z - 1.35) / .3)) + (z > 1 ? .011 * (1 - halus((ax - .40 - (z - 1) * -.05) / .10)) * halus((z - 1.10) / .2) * halus((1.93 - z) / .25) : 0), dT = (y - t) / sqrt(1 + lereng * lereng), e = halus((y - .97) / .1);
  let w = sisi(y); const lw = lereng; w += (.011 * Math.exp(-(((z - AS[0]) / .40) ** 2)) + .013 * Math.exp(-(((z - AS[1]) / .42) ** 2))) * halus((.95 - y) / .25) - .012 * Math.exp(-(((y - .43) / .085) ** 2)) * halus((.62 - z) / .4) * halus((z + .72) / .4) - e * (.15 * halus((-z - .75) / 1.25) + .02 * halus((z - .2) / .7)); const dS = (ax - w) / sqrt(1 + lw * lw);
  const kd = .50 * q ** 3.4, ld = .50 * 3.4 * q ** 2.4 / LEBAR, dF = (z - depan(y) + kd) / sqrt(1 + ld * ld * .8 + min(4, lereng * lereng)), kb = .34 * q ** 4, lb = .34 * 4 * q ** 3 / LEBAR, dR = (buntut(y) + kb - z) / sqrt(1 + lb * lb * .8 + min(4, lereng * lereng));
  let f = smax(dT, dS, L(.10, .24, halus((y - 1.0) / .3))); f = smax(f, dF, .12); f = smax(f, dR, L(.05, .15, halus((y - .98) / .12))); return smax(f, dasar(z) - y, .07);
}
/** Titik kulit yang dikenai garis dari o ke arah d (d satuan), beserta normalnya. */
function tembak(ox, oy, oz, dx, dy, dz, jauh = 1.7) { let a = .02, b = jauh; for (let i = 0; i < 9; i++) { const m = (a + b) / 2; badan(ox + dx * m, oy + dy * m, oz + dz * m) > 0 ? b = m : a = m; } let fa = badan(ox + dx * a, oy + dy * a, oz + dz * a), fb = badan(ox + dx * b, oy + dy * b, oz + dz * b), s = b; for (let i = 0; i < 3; i++) { s = a - fa * (b - a) / (fb - fa || 1); const f = badan(ox + dx * s, oy + dy * s, oz + dz * s); if (f > 0) { b = s; fb = f; } else { a = s; fa = f; } } return [ox + dx * s, oy + dy * s, oz + dz * s]; }
function arah([x, y, z]) { const e = .002, a = badan(x + e, y, z) - badan(x - e, y, z), b = badan(x, y + e, z) - badan(x, y - e, z), c = badan(x, y, z + e) - badan(x, y, z - e), l = hypot(a, b, c) || 1; return [a / l, b / l, c / l]; }
const diBelakang = (x, y) => tembak(x, y, -1.15, 0, 0, -1), diDepan = (x, y) => tembak(x, y, 1.15, 0, 0, 1), diSisi = (s, y, z) => tembak(0, y, z, s, 0, 0), diAtas = (x, z) => tembak(x, .75, z, 0, 1, 0);

const jala = (b, kelas, nu, nv, titik, { balik = false, uv = null, roda, halusi = false } = {}) => { // kisi (nu+1) x (nv+1); titik(u, v) -> [posisi, normal]
  const p = [], n = [], ix = [], c = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv, [q, m] = titik(u, v); p.push(...q); n.push(...(m ?? [0, 0, 0])); if (uv) { const t = uv === true ? [u, v] : uv(u, v); c.push(t[0], t[1]); } } for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, d = a + nu + 1; balik ? ix.push(a, d, a + 1, a + 1, d, d + 1) : ix.push(a, a + 1, d, a + 1, d + 1, d); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setIndex(ix); if (halusi) g.computeVertexNormals(); b.tambah(g, kelas, { cincin: uv ? c : null, ...(roda ? { roda } : {}) }); };
const pipa = (b, k, T, r, n, m) => b.tambah(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(T.map((q) => new THREE.Vector3(...q))), n, r, m), k);

function kulit(b, nb, nz, nf) {
  const ring = []; const cincin = (o, dir) => { const R = []; for (let i = 0; i <= nf; i++) { const a = -PI / 2 + PI * i / nf, d = dir(cos(a), sin(a)), q = tembak(...o, ...d); R.push([q, arah(q)]); } return R; }; const T = 1.42, y0 = .62;
  for (let i = 0; i < nb; i++) { const e = (i + .02) / nb * PI / 2; ring.push(cincin([0, y0, -T], (c, s) => [c * sin(e), s * sin(e), -cos(e)])); } for (let i = 0; i <= nz; i++) { const z = L(-T, T, i / nz); ring.push(cincin([0, y0, z], (c, s) => [c, s, 0])); } for (let i = nb - 1; i >= 0; i--) { const e = (i + .02) / nb * PI / 2; ring.push(cincin([0, y0, T], (c, s) => [c * sin(e), s * sin(e), cos(e)])); }
  const p = [], n = [], ix = [], N = nf * 2; for (const R of ring) for (let i = 0; i < N; i++) { const kiri = i <= nf, [q, m] = R[kiri ? i : N - i], s = kiri ? 1 : -1; p.push(q[0] * s, q[1], q[2]); n.push(m[0] * s, m[1], m[2]); } for (let j = 0; j < ring.length - 1; j++) for (let i = 0; i < N; i++) { const k = (i + 1) % N, a = j * N + i, c = j * N + k, d = a + N, e = c + N; ix.push(a, c, d, c, e, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setIndex(ix); b.tambah(g, 20);
}

/** Lampu: petak yang menempel di kulit badan. sudut(u, v) dan y(u, v) menentukan letaknya, o pusat garis bidiknya. */
const lampu = (b, kelas, s, nu, nv, z0, dz, sudut, ketinggian, tebal) => jala(b, kelas, nu, nv, (u, v) => { const a = sudut(u, v), y = ketinggian(u, v), q = tembak(0, y, z0, s * sin(a), 0, dz * cos(a)), m = arah(q), t = min(1, min(u, 1 - u) * 7) * min(1, min(v, 1 - v) * 5), k = -.004 + (tebal + .004) * sqrt(t); return [[q[0] + m[0] * k, q[1] + m[1] * k, q[2] + m[2] * k], m]; }, { uv: true, balik: s * dz < 0, halusi: true });

function rodaBaleno(b, s, z, dep, tingkat) {
  const rd = [RODA, z, dep ? 2 : 1], x0 = s * .752, seg = tingkat === 0 ? 40 : tingkat === 1 ? 18 : 9, putar = (P, k, n = seg) => { const g = new THREE.LatheGeometry(P.map(([r, a]) => new THREE.Vector2(max(.0005, r), a)), n); g.rotateZ(-PI / 2); if (s < 0) g.scale(-1, 1, 1); g.translate(x0, RODA, z); if (s < 0) { const i = g.index.array; for (let a = 0; a < i.length; a += 3) { const t = i[a]; i[a] = i[a + 1]; i[a + 1] = t; } } b.tambah(g, k, { roda: rd }); };
  if (tingkat === 2) { putar([[0, .075], [.20, .080], [.21, .090]], 22); putar([[.21, .092], [.29, .092], [RODA, .06], [RODA, -.09], [.2, -.09]], 21); return; }
  putar([[.206, .092], [.222, .098], [.262, .101], [.292, .094], [.305, .078], [RODA, .058], [.3105, 0], [RODA, -.058], [.305, -.078], [.292, -.094], [.24, -.099], [.2, -.092]], 21); // ban
  putar([[.196, .040], [.203, .072], [.2065, .090], [.212, .0955], [.2185, .0945], [.221, .088]], 22); putar([[0, .012], [.196, .012], [.200, .050]], 1, tingkat ? 12 : 28); // bibir velg dan bagian dalamnya yang gelap
  if (tingkat === 0) putar([[.05, .030], [.150, .030], [.152, .024]], 3, 28);
  putar([[0, .072], [.024, .072], [.030, .066], [.052, .060], [.058, .046]], 22, tingkat ? 10 : 22); const n = 7, jari = (a0, a1) => { const R = [], K = 5; for (let i = 0; i <= K; i++) { const t = i / K, r = L(.042, .203, t), a = L(a0, a1, t ** 1.25), w = L(.0135, .0088, t) + .004 * t ** 6, xo = L(.058, .0855, t ** .8) + .004 * sin(t * PI), xi = xo - L(.022, .016, t), ca = cos(a), sa = sin(a), P = (u, x) => [x0 + s * x, RODA + sa * r + ca * u, z + ca * r - sa * u]; R.push([P(-w, xi), P(-w * .72, xo), P(w * .72, xo), P(w, xi)]); } const g = selubung(s > 0 ? R : R.map((q) => q.slice().reverse())); b.tambah(g, 22, { roda: rd }); };
  if (tingkat === 1) { for (let i = 0; i < n; i++) jari(i / n * 2 * PI, i / n * 2 * PI + .12); return; }
  for (let i = 0; i < n; i++) { const a = i / n * 2 * PI; jari(a - .20, a - .06); jari(a + .20, a + .34); } for (let i = 0; i < 4; i++) { const a = i / 4 * 2 * PI + .4, g = new THREE.CylinderGeometry(.0065, .0065, .012, 6); g.rotateZ(PI / 2); g.translate(x0 + s * .064, RODA + sin(a) * .038, z + cos(a) * .038); b.tambah(g, 1, { roda: rd }); }
}

export function baleno(tingkat) {
  const b = new Rakitan(), rinci = tingkat === 0, dekat = tingkat < 2; if (rinci) kulit(b, 13, 42, 30); else if (dekat) kulit(b, 7, 20, 15); else kulit(b, 4, 9, 8);
  for (const s of [-1, 1]) {
    for (const [i, z] of AS.entries()) {
      rodaBaleno(b, s, z, i === 0, tingkat); const n = rinci ? 26 : dekat ? 12 : 6, bibir = [[.395, .0010], [.378, .0065], [.364, .0045], [.3585, -.012], [.358, -.045]];
      jala(b, 16, n, dekat ? 4 : 2, (u, v) => { const [r, o] = bibir[Math.round(v * (dekat ? 4 : 2)) * (dekat ? 1 : 2)], a = L(-.24, PI + .24, u), y = RODA + sin(a) * r, w = z + cos(a) * r, q = diSisi(s, max(.225, y), w); return [[q[0] + s * o, y, w]]; }, { balik: s < 0, halusi: true });
      jala(b, 1, n >> 1, 2, (u, v) => { const a = L(-.7, PI + .7, u), r = v < .9 ? .366 : .02, x = [.838, .50, .50][Math.round(v * 2)]; return [[s * x, RODA + sin(a) * r, z + cos(a) * r]]; }, { balik: s > 0, halusi: true });
    }
    // lampu belakang yang membungkus sudut dan lampu depan yang meruncing ke spakbor
    const bulat = (u, v, c) => { const p = u * 2 - 1, q = v * 2 - 1; return [(p * sqrt(1 - q * q * c) + 1) / 2, (q * sqrt(1 - p * p * c) + 1) / 2]; };
    lampu(b, 25, s, rinci ? 22 : dekat ? 10 : 4, rinci ? 14 : dekat ? 6 : 3, -1.35, -1, (u, v) => { const [p, q] = bulat(u, v, .20); return L(atan2(L(.428, .512, q), .575), L(1.20, 1.31, q), p); }, (u, v) => { const [p, q] = bulat(u, v, .20); return L(.822 + .050 * p * p, 1.044 + .022 * sin(p * PI) - .035 * p ** 3, q); }, .012);
    lampu(b, 26, s, rinci ? 26 : dekat ? 12 : 5, rinci ? 12 : dekat ? 5 : 2, 1.22, 1, (u, v) => L(atan2(.415 + .03 * v, .74), 1.33, u), (u, v) => L(.648 + .010 * u + .222 * u ** 3.1, .684 + .315 * u - .119 * u * u, v), .010);
    // spion: rumah sewarna badan, kaki hitam, cermin menghadap belakang
    if (dekat) { const g = new THREE.SphereGeometry(.5, rinci ? 20 : 10, rinci ? 14 : 7), q = g.attributes.position; for (let i = 0; i < q.count; i++) { const v = [q.getX(i), q.getY(i), q.getZ(i)].map((c) => sign(c) * (abs(c) * 2) ** .60 / 2); q.setXYZ(i, v[0] * .205 * (1 + v[2] * .1), v[1] * .140 + v[0] * s * .018, max(v[2], -.28) * .125); } g.computeVertexNormals(); g.translate(s * .945, 1.050, .655); b.tambah(g, 16); b.kotak(3, s * .947, 1.050, .6185, .158, .102, .004); b.tambah(selubung([lonjong(0, 0, .042, .020, 10), lonjong(.09, .035, .034, .016, 10)]).rotateY(s * PI / 2).translate(s * .795, .985, .672), 1); }
    // gagang pintu krom di atas cekungan gelap
    if (dekat) for (const [z, y] of [[-.165, .872], [-.915, .905]]) { const q = diSisi(s, y, z), g = new THREE.SphereGeometry(.5, 14, 8), t = g.attributes.position; for (let i = 0; i < t.count; i++) { const v = [t.getX(i), t.getY(i), t.getZ(i)].map((c) => sign(c) * (abs(c) * 2) ** .7 / 2); t.setXYZ(i, v[0] * .030, v[1] * .030, v[2] * .172); } g.computeVertexNormals(); g.rotateZ(s * .12); g.translate(q[0] + s * .016, y, z); b.tambah(g, 3); }
    // lampu kabut di ceruk bumper
    if (dekat) { const q = diDepan(s * .612, .418), g = new THREE.SphereGeometry(.036, 16, 8), c = new THREE.TorusGeometry(.040, .0055, 7, 22), a = s * .42; g.scale(1, 1, .35); g.rotateY(a); g.translate(q[0], q[1], q[2] + .002); b.tambah(g, 13 + 14); c.rotateY(a); c.translate(q[0], q[1], q[2] + .004); b.tambah(c, 3); }
    // wiper kaca depan
    if (rinci) { const T = s > 0 ? [[.02, 1.015], [.30, .955], [.60, .985]] : [[-.52, .995], [-.25, .935], [.02, .915]]; pipa(b, 1, T.map(([x, z]) => { const q = diAtas(x, z); return [q[0], q[1] + .012, q[2]]; }), .0055, 14, 5); }
  }
  // sayap atap dengan lampu rem ketiga
  { const M = rinci ? 28 : dekat ? 12 : 6, R = [], B = []; for (let i = 0; i <= M; i++) { const u = i / M * 2 - 1, x = u * .585, k = abs(u) ** 3.4, d = diAtas(x, -1.37), e = diAtas(x * .97, -1.585), z2 = -1.718 + .105 * k, y2 = 1.386 - .058 * k - .012 * u * u, z1 = -1.37 - .02 * k; R.push([[x, d[1] - .010, z1], [x, d[1] + .0025, z1 - .02], [x, L(d[1], y2, .55) + .008 * (1 - k), L(z1, z2, .55)], [x, y2 + .0015, z2 + .010], [x, y2 - .003, z2 + .001], [x, y2 - .012, z2 + .003], [x, L(e[1], y2, .5) - .012, L(-1.585, z2, .5)], [x, e[1] - .010, -1.575]]); B.push(R[i].slice(5).map(([a, b, c]) => [a, b - .0018, c - .0012])); } b.tambah(selubung(R, true), 16); jala(b, 1, M, 2, (u, v) => [B[Math.round(u * M)][Math.round(v * 2)]], { halusi: true }); if (dekat) jala(b, 5, 6, 1, (u, v) => { const x = L(.125, -.125, u), y = 1.386 - .012 * (x / .585) ** 2; return [[x, L(y - .0125, y - .0015, v), -1.7185 + .0008 * v], [0, 0, -1]]; }); }
  // lis di bawah kaca belakang, wiper, lambang, dan tulisan
  if (dekat) { const T = []; for (let i = 0; i <= 14; i++) { const x = L(.575, -.575, i / 14), q = diBelakang(x, 1.028); T.push([q[0], q[1], q[2] - .003]); } pipa(b, 9, T, .0105, rinci ? 40 : 14, rinci ? 8 : 5); }
  if (rinci) { const P = [[.005, 1.066], [.10, 1.083], [.31, 1.096]].map(([x, y]) => { const q = diBelakang(x, y); return [q[0], q[1] + .014, q[2] - .014]; }); pipa(b, 1, P, .0065, 12, 6); const g = new THREE.SphereGeometry(.022, 10, 7); g.translate(P[0][0], P[0][1] - .006, P[0][2] + .004); b.tambah(g, 1); }
  if (dekat) {
    const q = diBelakang(0, .937), e = .078 / 24; for (const [o, k] of [[.004, 1], [.009, 28]]) tempelPoligon(b, k, HURUF_S, (u, v) => [-u * e * (k === 1 ? 1.12 : 1), q[1] + v * e * (k === 1 ? 1.12 : 1), diBelakang(0, .937 + v * e)[2] - o], [0, 0, -1]);
    const h = diDepan(0, .672), f = .122 / 24; for (const [o, k] of [[.010, 1], [.019, 29]]) tempelPoligon(b, k, HURUF_S, (u, v) => [u * f * (k === 1 ? 1.06 : 1), h[1] + v * f * (k === 1 ? 1.06 : 1), h[2] + o - (v * f) ** 2 * .6 - max(0, v * f) * .10], [0, 0, 1]);
    if (rinci) { const x0 = -.352; tulis(b, 28, 'BALENO', (u, v) => { const x = x0 - u, w = diBelakang(x, .957); return [x, .957 + v, w[2] - .0045]; }, [0, 0, -1], .0245, .0052, { rapat: 1.9, sempit: 1.12 }); }
  }
  // pelat nomor depan dan belakang
  const pelat = (y0, z0, m, rx) => { const c = cos(rx), s = sin(rx), T = (u, v, o) => [-m * -u, y0 + v * c - o * s * 0, z0 + m * (o + v * s)]; const P = (w, h, o, k) => jala(b, k, 1, 1, (u, v) => [T((u - .5) * w, (v - .5) * h, o), [0, 0, m]]); P(.462, .160, 0, 1); P(.430, .135, .003, 23); if (dekat) { const L_ = (u, v) => T(u, v + .017, .0045); tulis(b, 1, 'BM 7 UPN', L_, [0, 0, m], .070, .0105, { rapat: 1.7, sempit: .86 }); if (rinci) tulis(b, 1, '09.29', (u, v) => T(u, v - .046, .0045), [0, 0, m], .021, .0040, { rapat: 1.8 }); } if (dekat) b.kotak(1, 0, y0, z0 - m * .008, .462, .160, .014, -m * rx * 0); };
  pelat(.532, buntut(.532) - .012, -1, 0); pelat(.480, depan(.48) + .010, 1, 0);
  // bingkai krom gril dari lampu ke lampu
  { const T = [[.520, .716], [.455, .694], [.340, .640], [.235, .601], [.150, .588], [0, .587]], K = [...T, ...T.slice(0, -1).reverse().map(([x, y]) => [-x, y])]; pipa(b, 29, K.map(([x, y]) => { const q = diDepan(x, y), n = arah(q); return [q[0] + n[0] * .003, q[1] + n[1] * .003, q[2] + n[2] * .003]; }), .0125, rinci ? 64 : dekat ? 24 : 12, rinci ? 8 : 4); }
  // antena
  if (dekat) { const y = diAtas(0, -1.20)[1], g = new THREE.SphereGeometry(.030, 12, 7); g.scale(.75, .55, 1.25); g.translate(0, y, -1.20); b.tambah(g, 1); b.batang(1, [0, y + .008, -1.205], [0, y + .185, -1.305], .0040, .0026, 6); }
  return b.jadi();
}

const f3 = (v) => (v < 0 ? `(${v.toFixed(4)})` : v.toFixed(4));
/** Bidang kaca: samping, depan, belakang. Nilai negatif = di dalam kaca, dalam meter. */
const KACA = `
  float smx_(float a,float b,float k){ float h=max(0.,k-abs(a-b)); return max(a,b)+h*h/(4.*k); }
  float sabuk_(float z){ return mix(.966,1.022,clamp((.80-z)/1.95,0.,1.)); }
  float kacaSisi_(vec3 q){ float z=q.z,y=q.y,e=(z+.42)/.80; float d=smx_(sabuk_(z)-y,y-(1.392-.030*e*e),.03); d=smx_(d,((z-.830)*.41+(y-.985)*.72)/.8286,.03); d=smx_(d,((y-1.372)*.49-(z+1.00)*.285)/.5669,.10); return smx_(d,-1.435-z,.10); }
  float kacaDepan_(vec3 q){ float t=clamp((q.y-1.03)/.35,0.,1.),ax=abs(q.x); float d=smx_(1.034+.020*ax*ax-q.y,q.y-(1.392-.055*ax*ax),.03); return smx_(d,ax-mix(.705,.548,t),.05); }
  float kacaBelakang_(vec3 q){ float t=(q.y-1.05)/.28,ax=abs(q.x); float d=smx_(1.050+.012*ax*ax-q.y,q.y-(1.350-.05*ax*ax),.03); return smx_(d,ax-mix(.578,.492,t),.07); }`;
export const BALENO = {
  nama: 'baleno', hw: .8725, sabuk: .975, roda: AS, poros: .752, kacaDepan: [1.02, 1.0, .24, 1.394], pintu: [.775, -.285, -1.005], ekor: -1.42, H: 1.486, rendah: .075,
  kaca: `${KACA} bool kaca_(vec3 q,vec3 kl){ if(kl.x<19.5||kl.x>20.5) return false; float ax=abs(q.x); if(ax>.52&&q.z<.84&&q.z>-1.46){ float d=kacaSisi_(q); if(d<-.020) return abs(q.z+.285-(q.y-1.2)*.10)>.050&&abs(q.z+1.012-(q.y-1.2)*.16)>.026&&!(q.z>.60&&q.y<1.075-(.74-q.z)*.2&&q.z>.655); } if(q.z>.20&&q.z<1.04&&q.y>1.02) return kacaDepan_(q)<-.022; if(q.z<-1.56&&q.y>1.04) return kacaBelakang_(q)<-.022; return false; }`,
  /** Lukisan badan untuk kelas 20 dan ketiga lampunya; variabel w, kasar_, logam_, pijar_ sudah ada. */
  lukis: `else if(k==20.){ float z=q.z,y=q.y,aa=fwidth(q.x)+fwidth(q.y)+fwidth(q.z); logam_=0.; kasar_=.235; vec3 n0=normalize(vN0); float celah=0.; bool kc=kaca_(q,vKl);
      #define GR_(d) (1.-smoothstep(.0020,.0020+aa,abs(d)))*min(1.,.0052/aa)
      for(int i=0;i<2;i++){ float a=i==0?${f3(AS[0])}:${f3(AS[1])}; if(ax>.585&&length(vec2(z-a,y-${f3(RODA)}))<.3625) discard; }
      if(!gl_FrontFacing){ w=vec3(.055,.052,.049); kasar_=.85; if(kc&&vV.z>.5) discard; }
      else if(kc){ if(vV.z>.5) discard; w=vec3(.010,.012,.014); kasar_=.055; logam_=.45; }
      else {
        float dS=ax>.50&&z<.86&&z>-1.47?kacaSisi_(q):9.,dD=z>.18&&z<1.06&&y>1.?kacaDepan_(q):9.,dB=z<-1.54&&y>1.03?kacaBelakang_(q):9.;
        if(dS<.004&&abs(n0.x)>.35){ w=vec3(.012); kasar_=.28; } else if(min(dD,dB)<0.){ w=vec3(.010); kasar_=.12; }
        float sb=sabuk_(z); if(abs(n0.x)>.6&&z<.80&&z>-1.40&&y<sb+.001&&y>sb-.0135){ w=vec3(.56,.57,.59); logam_=.92; kasar_=.16; }
        // celah pintu, kap, pintu belakang, dan tutup bensin
        if(abs(n0.x)>.5&&y<sb-.012&&y>.290){ float zf=.790-.115*pow(clamp((sb-y)/.68,0.,1.),2.2),r=length(vec2(z+1.325,y-.31)); celah=max(celah,GR_(z-zf)); celah=max(celah,GR_(z+.285+(sb-y)*.045)); if(y>.665) celah=max(celah,GR_(z+1.093-(y-.665)*.06)); else if(z>-1.12) celah=max(celah,GR_(r-.4240)); if(q.x>0.){ vec2 b=abs(vec2(z+1.345,y-.885))-vec2(.052); float d=length(max(b,0.))+min(max(b.x,b.y),0.)-.020; celah=max(celah,GR_(d)); } }
        if(abs(n0.x)>.6){ float h=min(length((vec2(z+.165,y-.868))/vec2(.098,.034)),length((vec2(z+.915,y-.901))/vec2(.098,.034))); w*=mix(.50,1.,smoothstep(.62,1.,h)); }
        if(abs(n0.x)>.5&&z<.70&&z>-.915&&y<.30) celah=max(celah,GR_(y-.292));
        if(z>1.02&&n0.y>.25){ float hz=(z-1.02)/.80,h=.722-.085*hz*hz; if(z<1.70) celah=max(celah,GR_(ax-h)); }
        if(z>1.65&&ax<.50&&n0.z>.05){ float yh=.7600-.232*ax*ax; celah=max(celah,GR_(y-yh-.004)); float yb=ax<.150?.587:mix(.587,.696,clamp((ax-.150)/.305,0.,1.)); if(y>yb&&y<yh){ vec2 g=vec2(q.x*62.,y*74.); g.x+=.5*mod(floor(g.y),2.); vec2 c=abs(fract(g)-.5); float m=smoothstep(.30,.42,max(c.x*.9+c.y*.5,c.y)); float jh=smoothstep(.02,.004,aa); w=mix(vec3(.004),vec3(.026),m*jh+.35*(1.-jh)); kasar_=.6; logam_=1.; } }
        if(z>1.35&&n0.z>.05){ float d=max(abs(y-.366)-.060,ax-.52-(y-.366)*.6); if(d<0.){ w=vec3(.007)+.022*step(.62,fract(y*34.))*smoothstep(.02,.004,aa); kasar_=.55; logam_=1.; } vec2 c=vec2(ax,y); float r=max(max(.345+(ax-.50)*.10-y,y-(.492-(ax-.50)*.02)),max(.505+(y-.40)*-.35-ax,ax-.752+abs(y-.415)*.5)); if(r<0.){ w=vec3(.014); kasar_=.5; logam_=1.; } }
        // bumper belakang: sayap abu-abu tua, panel sarang lebah, mata kucing, dan difuser
        if(z<-1.35&&n0.z<-.08&&y<.80){ float yt=min(.6215,.6215-(ax-.300)*.776),yw=max(.4330,.4330+(ax-.360)*.50); if(y<yt&&y>yw){ w=vec3(.082,.085,.091)*(1.-.40*smoothstep(.035,.0,yt-y)); kasar_=.50; } else if(y<yw&&y>.416&&ax<.33) { w=vec3(.02); kasar_=.5; }
          float xl=.365+(y-.353)*.80; if(ax>xl&&ax<.700&&y>.3535&&y<.4900){ vec2 g=vec2(ax*46.,y*78.); g.x+=.5*mod(floor(g.y),2.); vec2 c=abs(fract(g)-.5); float m=smoothstep(.34,.46,max(c.x*.8+c.y*.45,c.y)); w=mix(vec3(.010),vec3(.075),mix(.3,m,smoothstep(.022,.006,aa))); kasar_=.5; logam_=.8; if(ax>.528&&y>.4430&&y<.4790){ w=vec3(.36,.010,.010); kasar_=.16; pijar_=vec3(1.,.03,.02)*.25*lampu; } }
          float yd=ax<.30?.4160:max(.3460,.4160-(ax-.30)*.55); if(y<yd){ w=vec3(.018); kasar_=.45; } if(abs(y-yd+.004)<.0045&&ax<.74){ w=vec3(.45); logam_=.6; kasar_=.3; }
          if(y>.70){ float t=ax<.385?y-.7470:length(vec2(ax-.385,max(0.,.777-y)))-.030; if(y>.777) t=ax-.415-(y-.777)*.05; if(y<.83) celah=max(celah,GR_(t)); if(ax<.062){ celah=max(celah,GR_(y-.7310)); if(y>.7310&&y<.747) w=vec3(.03); } }
          for(int i=0;i<2;i++){ float a=i==0?.235:.575; celah=max(celah,.55*(1.-smoothstep(.0,.0015+aa,abs(length(vec2(ax-a,y-.683))-.011)))*min(1.,.004/aa)); } }
        if(y<.262&&abs(n0.x)>.4||y<.248||n0.y<-.55){ w=vec3(.016); kasar_=.6; }
        w=mix(w,vec3(.010),celah*.92); } }
    else if(k==16.){ logam_=0.; kasar_=.235; if(!gl_FrontFacing) w*=.5; }
    else if(k==21.){ float r=length(vec2(q.z-vV.w,q.y-${f3(RODA)})),a=atan(q.y-${f3(RODA)},q.z-vV.w); w=vec3(.017)*(1.+.35*step(.303,r)*step(.5,fract(a*11.+q.x*9.))); if(r>.303&&fract((abs(q.x)-.665)*23.)<.13) w*=.35; kasar_=.88; logam_=0.; }
    else if(k==22.){ w=vec3(.40,.405,.42); logam_=.82; kasar_=.30; }
    else if(k==23.){ w=vec3(.80,.80,.78); kasar_=.42; logam_=0.; }
    else if(k==25.){ vec2 u=vKl.yz; float nyala=.30*lampu+1.5*vV.y; w=vec3(.34,.006,.010); kasar_=.09; logam_=.05; pijar_=vec3(1.,.022,.016)*nyala*(.90+.10*sin(u.y*60.));
      vec2 b=abs(u-vec2(.33,.50))-vec2(.215,.105); float d=length(max(b,0.))+min(max(b.x,b.y),0.)-.035; if(d<0.){ w=mix(vec3(.62),vec3(.42),smoothstep(.80,.95,fract(u.x*5.6+.35))); w*=.80+.20*step(.03,abs(u.y-.50)); logam_=.30; pijar_=vec3(1.,.16,.12)*nyala*.10; } else if(d<.022) { w=vec3(.10,.003,.004); pijar_*=.3; }
      if(u.y>.60){ float L_=0.; for(int i=0;i<9;i++){ float t=float(i)/8.,x=mix(.15,.86,t),v=.855-.34*pow(max(0.,t-.45)/.55,2.2); L_=max(L_,1.-smoothstep(.020,.040,length((u-vec2(x,v))*vec2(1.,.78)))); } pijar_+=vec3(1.,.14,.07)*L_*(2.2*lampu+4.2*vV.y); w=mix(w,vec3(.55,.02,.02),L_); }
      float tp=min(min(u.x,1.-u.x)*1.4,min(u.y,1.-u.y)); if(tp<.035){ w=vec3(.10,.002,.003); pijar_*=.25; } }
    else if(k==26.){ vec2 u=vKl.yz,p=vec2(u.x*.52,(u.y-.5)*mix(.05,.135,sin(clamp(u.x,0.,1.)*3.14159))); float tp=min(u.x*.52,min((1.-u.x)*.52,.0675-abs(p.y)-(.0675-.5*mix(.05,.135,sin(u.x*3.14159))))); kasar_=.045; logam_=.55; float dasar_=smoothstep(.10,.30,u.y); w=mix(vec3(.030,.032,.036),vec3(.46,.47,.49),dasar_*(.55+.45*smoothstep(.30,.62,u.x))); w*=.86+.14*step(.5,fract(u.x*9.+u.y*2.)); logam_=mix(.3,.85,dasar_); kasar_=.13;
      float d=length(p-vec2(.235,-.004)); if(d<.056){ w=vec3(.020); logam_=.3; kasar_=.2; } if(d<.047){ w=vec3(.42); logam_=.9; kasar_=.12; } if(d<.036){ w=vec3(.018,.022,.030); logam_=.6; kasar_=.03; pijar_=vec3(1.,.95,.86)*7.*lampu*smoothstep(.034,.004,d); }
      d=length(p-vec2(.128,-.006)); if(d<.030){ w=vec3(.50); logam_=.9; kasar_=.10; pijar_=vec3(1.,.93,.80)*1.2*lampu*smoothstep(.030,.0,d); } if(u.x>.74){ w=mix(w,vec3(.46,.27,.10),.35*smoothstep(.74,.80,u.x)*step(u.y,.72)); }
      if(u.y>.80){ w=vec3(.62); logam_=.85; pijar_=vec3(1.,.96,.90)*1.7*lampu*smoothstep(.80,.88,u.y)*smoothstep(1.,.93,u.y); } if(tp<.006){ w=vec3(.012); pijar_*=0.; kasar_=.2; } }
    else if(k==28.){ w=vec3(.075,.077,.082); logam_=.85; kasar_=.20; } else if(k==29.){ w=vec3(.33,.335,.345); logam_=.95; kasar_=.13; }
    else if(k==27.){ w=vec3(.45); kasar_=.06; logam_=.7; pijar_=vec3(1.,.93,.80)*1.8*lampu; }`,
};
