// Lintasan balap: putaran sekitar 770 m di jalan kampus yang asli, dihaluskan, diukur kelonggarannya, dan diberi laju aman di tiap titik.
const { hypot, max, min, sqrt, atan2, sin, cos, abs, floor, PI } = Math, LANGKAH = 2;
/** Ruas jalan dari kampus.json: [nomor, titik awal, titik akhir] dalam urutan tempuh. */
const RUTE = [[89, [-58, 33], [180, -1]], [80, [180, -1], [165, -125]], [52, [165, -125], [-36, -124]], [57, [-36, -124], [-80, -122]], [69, [-80, -122], [-60, 17]], [83, [-60, 17], [-58, 33]]];
const lur = (a) => atan2(sin(a), cos(a));

export class Lintasan {
  /** G: petak jalan kaki (warga/petak.js), dipakai untuk mengukur lebar yang benar-benar kosong. mulai: [x, z] garis mulai. */
  constructor(K, G, mulai = [-20, -27]) {
    const dekat = (t, q) => { let b = 0, d = 1e9; t.forEach((p, i) => { const l = hypot(p[0] - q[0], p[1] - q[1]); if (l < d) { d = l; b = i; } }); return b; }; let T = [];
    for (const [n, a, b] of RUTE) { const t = K.jalan[n].titik, i = dekat(t, a), j = dekat(t, b), r = i <= j ? t.slice(i, j + 1) : t.slice(j, i + 1).reverse(); T.push(...(T.length ? r.slice(1) : r).map((p) => [p[0], -p[1]])); } if (hypot(T[0][0] - T.at(-1)[0], T[0][1] - T.at(-1)[1]) < .5) T.pop();
    // cuplik tiap meter, lalu haluskan supaya tikungannya bisa dilalui
    const rapat = (P, s) => { const Q = [], n = P.length; let sisa = 0; for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n], l = hypot(b[0] - a[0], b[1] - a[1]); for (let d = sisa; d < l; d += s) Q.push([a[0] + (b[0] - a[0]) * d / l, a[1] + (b[1] - a[1]) * d / l]); sisa = (sisa - l) % s; if (sisa < 0) sisa += s; } return Q; };
    let Q = rapat(T, 1); for (let u = 0; u < 3; u++) { const n = Q.length, w = 4; Q = Q.map((_, i) => { let x = 0, z = 0; for (let k = -w; k <= w; k++) { const q = Q[(i + k + n) % n]; x += q[0]; z += q[1]; } return [x / (2 * w + 1), z / (2 * w + 1)]; }); }
    let L = 0; for (let i = 0; i < Q.length; i++) { const a = Q[i], b = Q[(i + 1) % Q.length]; L += hypot(b[0] - a[0], b[1] - a[1]); } const n = this.n = floor(L / LANGKAH); this.s = L / n; this.panjang = L; Q = rapat(Q, this.s).slice(0, n); while (Q.length < n) Q.push(Q.at(-1)); const m = dekat(Q, mulai); Q = [...Q.slice(m), ...Q.slice(0, m)]; // titik 0 = garis mulai
    this.x = Float32Array.from(Q, (q) => q[0]); this.z = Float32Array.from(Q, (q) => q[1]); this.h = new Float32Array(n); this.k = new Float32Array(n); this.v = new Float32Array(n); this.ki = new Float32Array(n); this.ka = new Float32Array(n);
    for (let i = 0; i < n; i++) { const a = this.i(i - 1), b = this.i(i + 1); this.h[i] = atan2(this.x[b] - this.x[a], this.z[b] - this.z[a]); } for (let i = 0; i < n; i++) this.k[i] = lur(this.h[this.i(i + 1)] - this.h[this.i(i - 1)]) / (2 * this.s);
    // kelonggaran ke kiri (+) dan kanan (-) garis tengah
    for (let i = 0; i < n; i++) for (const [A, sg] of [[this.ki, 1], [this.ka, -1]]) { let g = 0; while (g < 3.4 && G.bebas(this.x[i] + cos(this.h[i]) * sg * (g + .5), this.z[i] - sin(this.h[i]) * sg * (g + .5))) g += .25; A[i] = g; }
    // laju aman: dibatasi tikungan, lalu diratakan mundur sesuai kemampuan mengerem
    for (let i = 0; i < n; i++) { let k = 0; for (let j = -1; j <= 1; j++) k += abs(this.k[this.i(i + j)]) / 3; this.v[i] = min(24, sqrt(9.2 / max(k, .001))); } for (let u = 0; u < 2; u++) for (let i = n - 1; i >= 0; i--) this.v[i] = min(this.v[i], sqrt(this.v[this.i(i + 1)] ** 2 + 2 * 7 * this.s));
  }
  i(i) { return ((i % this.n) + this.n) % this.n; }
  /** Titik pada jarak d dari garis mulai, digeser g meter ke kiri (dibatasi lebar jalan). Mengembalikan [x, z, arah]. */
  titik(d, g = 0, o = []) { const f = d / this.s, i = this.i(floor(f)), j = this.i(i + 1), t = f - floor(f), h = this.h[i] + lur(this.h[j] - this.h[i]) * t, w = max(-(this.ka[i] * (1 - t) + this.ka[j] * t), min(this.ki[i] * (1 - t) + this.ki[j] * t, g)); o[0] = this.x[i] + (this.x[j] - this.x[i]) * t + cos(h) * w; o[1] = this.z[i] + (this.z[j] - this.z[i]) * t - sin(h) * w; o[2] = h; return o; }
  /** Laju aman terendah antara d dan d + jauh. */
  aman(d) { return this.v[this.i(floor(d / this.s))]; }
  /** Kemajuan baru dari kedudukan (x,z), dicari di sekitar kemajuan lama d. Mengembalikan [d, jarak ke garis tengah, sisi]. */
  maju(d, x, z, o = [], belakang = 5, depan = 16) { const f = floor(d / this.s); let b = f, m = 1e9; for (let k = f - belakang; k <= f + depan; k++) { const i = this.i(k), l = (this.x[i] - x) ** 2 + (this.z[i] - z) ** 2; if (l < m) { m = l; b = k; } } const i = this.i(b), h = this.h[i], dx = x - this.x[i], dz = z - this.z[i]; o[0] = b * this.s + jepit(dx * sin(h) + dz * cos(h), -this.s, this.s); o[1] = sqrt(m); o[2] = dx * cos(h) - dz * sin(h); return o; }
  /** Garis untuk minimap, dalam koordinat peta. */
  garis() { return this.g ??= Array.from({ length: floor(this.n / 3) }, (_, i) => [this.x[i * 3], -this.z[i * 3]]); }
}
const jepit = (x, a, b) => min(b, max(a, x)); void PI;
