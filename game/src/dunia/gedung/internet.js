// Gedung yang dimodelkan dari foto publik di internet (situs resmi UPN "Veteran" Jawa Timur dan tur virtualnya).
// Tapak dan tinggi tetap dari data peta. Lebar bidang dibaca dari foto, jadi ketelitiannya sekitar setengah meter sampai satu meter.
const PUTIH = '#f3f2ed', ORANYE = '#e2703a', { PI, sin, cos, sign, max, round } = Math;
/** Kerangka di tengah sisi depan sebuah tapak persegi: pusat, sudut sumbu (derajat), kedalaman. +x lokal = barat bila menghadap utara. */
const depan = (c, x, y, d, D) => { const a = d * PI / 180; return c.bingkai(x + cos(a) * D / 2, y + sin(a) * D / 2, 90 - d); };
const keliling = (b, W, D, f) => { f(b, W / 2); f(b.sub(0, 0, -D, 180), W / 2); for (const s of [-1, 1]) f(b.sub(s * W / 2, 0, -D / 2, s * 90), D / 2); };
const lis = (b, W, D, y0, y1, m, warna) => b.kotak('polos', -W / 2 - m, W / 2 + m, y0, y1, -D - m, m, { warna, bawah: true });

/** Gerbang utama di utara Giri Loka. Letaknya dari tiga tapak kecil setinggi 9-11 m di data peta (pilar gerbang). */
export function gerbangUtama(c) {
  const b = c.bingkai(-155.5, 159, -4), BATU = '#cfcabd', KEP = '#e6e0cf', TUA = '#5b4a40', TUA2 = '#6d594c', EMAS = '#c9962e';
  const pilar = (x0, x1, h, z = 1.1) => { b.kotak('licin', x0 - .06, x1 + .06, 0, 1.15, -z - .06, z + .06, { warna: '#232224' }); b.kotak('batu', x0, x1, 1.15, h - 1.15, -z, z, { warna: BATU }); [[.0, .35, .12], [.35, .62, .26], [.62, 1.15, .16]].forEach(([a, e, m]) => b.kotak('polos', x0 - m, x1 + m, h - 1.15 + a, h - 1.15 + e, -z - m, z + m, { warna: KEP, bawah: true })); b.padat(x0, x1, 0, h, -z, z); b.kotak('licin', (x0 + x1) / 2 - .1, (x0 + x1) / 2 + .1, 3.3, 3.75, z, z + .14, { warna: '#2b2422' }); };
  for (const s of [-1, 1]) {
    const S = (a, e) => s > 0 ? [a, e] : [-e, -a]; pilar(...S(.98, 2.68), 10.3, 1.35); pilar(...S(10.8, 12.4), 9.4); pilar(...S(13.95, 15.55), 9.2);
    // balok beratap gelap yang sedikit melengkung
    const n = 8; for (let i = 0; i < n; i++) { const xa = 2.68 + i * 8.12 / n, xb = xa + 8.12 / n, y = 7.0 - .55 * ((i + .5) / n) ** 2, [p, q] = S(xa, xb); b.kotak('polos', p, q, y, y + 1.15, -.95, .95, { warna: TUA2, bawah: true }); b.kotak('atapGerbang', p, q, y + 1.15, y + 2.35, -1.3, 1.3, { warna: TUA, bawah: true }); b.kotak('polos', p, q, y + 2.35, y + 2.6, -.7, .7, { warna: '#4c3d35' }); if (i % 2) b.kotak('polos', ...S(xa - .16, xa + .16), y + 2.3, y + 2.78, -1.36, 1.36, { warna: '#43352e' }); }
    b.padat(...S(2.68, 10.8), 6.6, 9.4, -1.1, 1.1);
    const [p, q] = S(10.5, 15.85); b.limas('atapGerbang', p, q, -1.7, 1.7, 9.3, 10.3, .8, 1.1, { warna: TUA, soffit: '#d9d2c2' });
    // panel kisi emas dengan lambang, di antara dua pilar luar
    const [u, v] = S(12.4, 13.95), m = (u + v) / 2; b.kotak('polos', u, v, 1.1, 7.9, -.18, .02, { warna: '#a08d73' }); for (let i = 0; i <= 4; i++) { b.kotak('licin', u + i * 1.55 / 4 - .03, u + i * 1.55 / 4 + .03, 1.4, 7.7, .04, .1, { warna: EMAS }); } for (let y = 1.5; y < 7.8; y += .78) b.kotak('licin', u, v, y, y + .05, .04, .1, { warna: EMAS }); b.muka('emblem', m - .72, m + .72, 5.6, 7.05, .14, { ulang: [1, 1] });
    // pagar besi
    b.muka('pagarBesi', ...S(2.7, 10.8), .05, 2.35, .3); b.sub(0, 0, 0, 180).muka('pagarBesi', ...(s > 0 ? [-10.8, -2.7] : [2.7, 10.8]), .05, 2.35, -.29); b.muka('pagarBesi', ...S(15.55, 19), .05, 2.35, .3); b.padat(...S(15.55, 19), 0, 2.35, .2, .4);
    // huruf besar di atas bak tanaman bata
    const h = b.sub(s * 26.6, 0, 5.4, s * -9); h.kotak('bata', -10, 10, 0, .75, -1.1, .55, { padat: true, warnaAtas: '#5d5136' }); h.datar('rumput', -9.8, 9.8, -.95, .4, .77); for (let i = 0; i < 5; i++) h.muka(s < 0 ? 'hurufVeteran' : 'hurufBela', -9.6, 9.6, .75, 2.75, .32 - i * .07, { ulang: [1, 1], warna: i ? '#a6aaae' : '#ffffff' });
    // tiang bendera: merah putih, lalu bendera fakultas
    const W = s < 0 ? ['#d8d8d8', '#e9c9c9', '#efefef', '#c9cdd4', '#ececec', 'mp', 'mp'] : ['mp', 'mp', '#2f56b0', '#e3b81f', '#8e2030', '#e08a1e', '#2f8a4a']; W.forEach((w, i) => { const x = -8.4 + i * 2.8, H = w === 'mp' ? 6.2 : 4.6; h.tabung('licin', x, -2.6, 0, H, .045, .03, 7, { warna: '#e9e9e6' }); if (w === 'mp') { h.kotak('kain', x + .05, x + 1.35, H - .5, H - .05, -2.61, -2.59, { warna: '#c5202c' }); h.kotak('kain', x + .05, x + 1.35, H - .95, H - .5, -2.61, -2.59, { warna: '#f4f3ee' }); } else h.kotak('kain', x + .05, x + 1.1, H - .85, H - .1, -2.61, -2.59, { warna: w }); });
  }
  // menara tengah: kaca, blok cokelat, mahkota segitiga berundak warna emas
  b.muka('kacaGerbang', -.98, .98, 1.4, 7.7, .55); b.sub(0, 0, 0, 180).muka('kacaGerbang', -.98, .98, 1.4, 7.7, .55); b.kotak('licin', -.98, .98, 0, 1.4, -.5, .5, { warna: '#2a4fae' }); b.padat(-1, 1, 0, 10, -.5, .5);
  b.kotak('atapGerbang', -1.35, 1.35, 7.7, 11.3, -1.1, 1.1, { warna: '#6b4636', bawah: true }); b.kotak('polos', -1.6, 1.6, 11.3, 11.62, -1.35, 1.35, { warna: '#7c5240', bawah: true });
  [[1.15, 11.62], [.88, 12.02], [.6, 12.42]].forEach(([r, y]) => { for (const z of [-.75, .75]) b.kotak('licin', -r, r, y, y + .13, z - .06, z + .06, { warna: EMAS, bawah: true }); for (const t of [-1, 1]) b.kotak('licin', t * r - .06, t * r + .06, y, y + .4, -.8, .8, { warna: EMAS, bawah: true }); });
  for (const z of [-.75, .75]) for (const t of [-1, 1]) b.papan('licin', t > 0 ? [[.62, 12.4], [.78, 12.4], [.09, 13.35], [-.06, 13.35]] : [[-.78, 12.4], [-.62, 12.4], [.06, 13.35], [-.09, 13.35]], z - .06, z + .06, { warna: EMAS });
  // pulau tengah berkerb, plaza merah setengah lingkaran, dan jalan masuk
  const pulau = Array.from({ length: 16 }, (_, i) => [cos(i / 8 * PI) * 3.4, sin(i / 8 * PI) * 3.6 + 1.6]); b.prisma('beton', pulau, 0, .2, { warna: '#cfc8b8', warnaAtas: '#5b6a3a', jala: true }); pulau.forEach((q, i) => { const w = pulau[(i + 1) % 16], a = [(q[0] + w[0]) / 2, (q[1] + w[1]) / 2], l = Math.hypot(w[0] - q[0], w[1] - q[1]) / 2, arah = Math.atan2(a[0], a[1] - 1.6) * 180 / PI; b.sub(a[0], 0, a[1], arah).muka('kerb', -l, l, 0, .22, .02, { ulang: [l * 2, 1] }); });
  const plaza = [[-21, 1.5], [21, 1.5], ...Array.from({ length: 13 }, (_, i) => { const a = i / 12 * PI; return [cos(a) * 21, 3 + sin(a) * 14]; })]; b.alas('pavingMerah', plaza, .085); for (const r of [6, 10]) for (let i = 0; i < 24; i++) { const a = i / 24 * PI * 2, e = (i + 1) / 24 * PI * 2, p = (q, k) => [cos(q) * (r + k), 9.5 + sin(q) * (r + k) * .62]; b.alas('pavingAbu', [p(a, 0), p(e, 0), p(e, .55), p(a, .55)], .1); }
  b.alas('aspal', [[-11, 1.6], [11, 1.6], [12, -30], [8, -40], [-47, -44], [-47, -35], [-17, -31], [-12, -22]].map(([x, z]) => [x, z]), .055);
}

/** Kampus II Ilmu Komputer (gedung oranye di timur Techno Park). */
export function fik2(c) {
  const W = 46.6, D = 26.8, b = depan(c, -18, -147.9, 87, D), hl = 3.35, H = hl * 4; b.kotak('polos', -W / 2 + .5, W / 2 - .5, 0, H, -D + .5, -.5, { warna: '#8b8f92', padat: true });
  keliling(b, W, D, (g, w) => { const n = round(2 * w / 4.4); for (let k = 0; k < 4; k++) { const y = k * hl; g.kotak('polos', -w, w, y, y + 1.15, -.55, 0, { warna: '#d9482b', bawah: true, tanpa: 'b' }); g.kotak('polos', -w, w, y + 1.15, y + 1.27, -.55, .1, { warna: '#efe9e0', bawah: true, tanpa: 'b' }); g.muka('jendelaPita', -w, w, y + 1.2, y + hl, -.36, { ulang: [n, 1] }); } for (let i = 0; i <= n; i++) g.kotak('polos', -w + i * 2 * w / n - .16, -w + i * 2 * w / n + .16, 0, H, -.5, .02, { warna: '#c74126', tanpa: 'b' }); });
  // unsur tangga putih bersilang di tengah muka utara
  const t = b.sub(3.3, 0, 0); t.kotak('polos', -2.3, 2.3, 0, H + .8, -.5, .5, { warna: '#e9ebec', tanpa: 'b', padat: true }); for (let k = 0; k < 4; k++) { const y = k * hl + .5; t.muka('kaca', -1.7, 1.7, y, y + 2.5, .52, { warna: '#8ea3ad' }); t.papan('polos', k % 2 ? [[-2.2, y + 2.1], [-2.2, y + 1.7], [2.2, y + .2], [2.2, y + .6]] : [[-2.2, y + .6], [-2.2, y + .2], [2.2, y + 1.7], [2.2, y + 2.1]], .5, .72, { warna: '#fbfbf9' }); }
  b.limas('genteng', -W / 2 - 1.6, W / 2 + 1.6, -D - 1.6, 1.6, H - .1, 18.4, 13.5, D / 2 + 1.6, { warna: ORANYE, soffit: '#d9d4ca', padat: true });
}
/** FISIP II: blok panjang beratap logam abu, pagar selasar merah muda dan krem, ujung kuning. */
export function fisip2(c) {
  const W = 81, D = 14.4, b = depan(c, 52.8, -148.4, 87, D), hl = 3.5, H = hl * 4; b.kotak('polos', -W / 2, W / 2, 0, H, -D, -2, { warna: '#d8d2c8', padat: true });
  for (const [g, w] of [[b, W / 2], [b.sub(0, 0, -D, 180), W / 2]]) { const n = 18; g.muka('jendelaSelasar', -w, w, 0, H, g === b ? -1.98 : .02, { ulang: [n, 4] }); if (g !== b) continue; for (let k = 1; k <= 4; k++) { const y = k * hl; g.kotak('polos', -w, w, y - .28, y, -2, 0, { warna: '#e8e3d8', bawah: true, tanpa: 'b' }); if (k < 4) { g.kotak('polos', -w, w, y, y + 1.05, -.16, 0, { warna: k % 2 ? '#d9a3ac' : '#e7dcc0' }); } } for (let i = 0; i <= n; i++) g.kotak('polos', -w + i * 2 * w / n - .17, -w + i * 2 * w / n + .17, 0, H, -.36, -.02, { warna: '#efeae0' }); g.padat(-w, w, 0, 0.1, -2, 0); }
  for (const s of [-1, 1]) b.sub(s * W / 2, 0, -D / 2, s * 90).kotak('polos', -D / 2, D / 2, 0, H + .5, -.3, .15, { warna: '#e6cb55' });
  b.kotak('polos', 13, 34, 0, H - 1, -D - 3.6, -D, { warna: '#d8d2c8', padat: true, warnaAtas: '#9b9da0' });
  atapPelana(b, W, D, H, H + 1.9, 1.1, '#a9adb1', 'seng');
}
function atapPelana(b, W, D, y0, y1, m, warna, bahan = 'genteng') { // pelana memanjang sumbu x
  const x = W / 2 + m, z0 = m, z1 = -D - m, zm = -D / 2; b.segi(bahan, [[-x, y0, z0], [x, y0, z0], [x, y1, zm], [-x, y1, zm]], { warna }); b.segi(bahan, [[x, y0, z1], [-x, y0, z1], [-x, y1, zm], [x, y1, zm]], { warna }); b.segi('polos', [[-x, y0 - .02, z1], [x, y0 - .02, z1], [x, y0 - .02, z0], [-x, y0 - .02, z0]], { warna: '#cfcac0' }); for (const s of [-1, 1]) { const p = [[s * W / 2, y0, 0], [s * W / 2, y0, -D], [s * W / 2, y1 - .1, zm]]; b.segi('polos', s > 0 ? p : p.reverse(), { warna: '#ddd8cc' }); } b.cembung([[-x, y0, z0], [x, y0, z0], [x, y0, z1], [-x, y0, z1], [-x, y1, zm], [x, y1, zm]]);
}
/** Ilmu Komputer I / Giri Santika: dinding putih, atap oranye. */
export function fik1(c) {
  const W = 46.5, D = 14, b = depan(c, -39.1, -93.7, 83, D), H = 10.6; b.kotak('polos', -W / 2, W / 2, 0, H, -D, 0, { warna: PUTIH, padat: true, tanpa: 'a' }); keliling(b, W, D, (g, w) => { const n = max(1, round(2 * w / 4)); g.muka('jendelaKimia', -w, w, 0, H, .03, { ulang: [n, 3], warna: '#ffffff' }); for (let k = 1; k < 3; k++) g.kotak('polos', -w, w, k * H / 3 - .15, k * H / 3 + .1, 0, .35, { warna: PUTIH, bawah: true, tanpa: 'b' }); });
  b.limas('genteng', -W / 2 - 1.5, W / 2 + 1.5, -D - 1.5, 1.5, H - .1, 14.9, 4, D / 2 + 1.5, { warna: ORANYE, soffit: '#ddd8ce', padat: true });
}
/** Teknik Kimia: dua blok panjang dengan paviliun kecil di sisi timur dan barat. */
export function teknikKimia(c) {
  const blok = (x, y, W, D, H, R) => { const b = depan(c, x, y, 83.4, D); b.kotak('polos', -W / 2, W / 2, 0, H, -D, 0, { warna: PUTIH, padat: true, tanpa: 'a' }); keliling(b, W, D, (g, w) => { const n = max(1, round(2 * w / 4)), l = round(H / 3.4); g.muka('jendelaKimia', -w, w, 0, H, .03, { ulang: [n, l] }); for (let k = 1; k < l; k++) g.kotak('polos', -w, w, k * H / l - .5, k * H / l + .12, 0, .16, { warna: '#7fa3c7', tanpa: 'b', bawah: true }); }); b.limas('genteng', -W / 2 - 1.5, W / 2 + 1.5, -D - 1.5, 1.5, H - .1, R, W > 20 ? 5 : D / 2 + 1.5, D / 2 + 1.5, { warna: '#a8503f', soffit: '#d9d3c8', padat: true }); };
  blok(-33.8, -43, 46.3, 17.3, 9.8, 14.2); blok(-36.9, -70.3, 47.3, 17.4, 9.8, 14.2); blok(-62.8, -52.9, 8.8, 9.7, 6.4, 9.2); blok(-7.6, -60.5, 9, 9.8, 6.4, 9.2);
}
/** Fakultas Hukum: serambi bundar di timur, sayap putih berlis merah, atap oranye di sisi selatan. */
export function hukum(c) {
  const W = 34.9, D = 45.6, b = c.bingkai(-104, -95.4, 97), H = 11.6, M = '#9c2335'; b.kotak('polos', -W / 2, W / 2, 0, H, -D, 0, { warna: PUTIH, padat: true, warnaAtas: '#d6d3cb' });
  keliling(b, W, D, (g, w) => { const n = max(1, round(2 * w / 4.2)); g.muka('jendelaHukum', -w, w, 0, H, .03, { ulang: [n, 3] }); g.kotak('polos', -w - .3, w + .3, 7.9, 9.2, 0, .45, { warna: M, bawah: true, tanpa: 'b' }); g.kotak('polos', -w, w, H, H + .9, -.3, .05, { warna: PUTIH }); for (let i = 0; i <= n; i++) g.kotak('polos', -w + i * 2 * w / n - .25, -w + i * 2 * w / n + .25, 0, 7.9, 0, .28, { warna: '#e9e8e3', tanpa: 'b' }); });
  // atap oranye pada paruh selatan (kanan bila dilihat dari timur = utara, jadi kiri = selatan)
  b.limas('genteng', -W / 2 - 1.2, 1.5, -D - 1.2, 1.2, H + .2, 16.2, 9.7, 9, { warna: ORANYE, soffit: '#d9d3c8', padat: true });
  // serambi bundar
  const p = b.sub(-1.2, 0, .6), R = 7.2, n = 28, u = (i, r) => { const a = (-.5 + i / n) * PI * 1.12; return [sin(a) * r, cos(a) * r * .86]; };
  for (let i = 0; i < n; i++) { const [xa, za] = u(i, R), [xb, zb] = u(i + 1, R), seg = (nm, y0, y1, r, o) => { const A = u(i, r), B = u(i + 1, r); p.segi(nm, [[A[0], y0, A[1]], [B[0], y0, B[1]], [B[0], y1, B[1]], [A[0], y1, A[1]]], o); }, cincin = (y, r0, r1, warna, atas) => { const A = u(i, r0), B = u(i + 1, r0), C = u(i + 1, r1), E = u(i, r1); p.segi('polos', atas ? [[A[0], y, A[1]], [B[0], y, B[1]], [C[0], y, C[1]], [E[0], y, E[1]]].reverse().map((q) => q) : [[A[0], y, A[1]], [B[0], y, B[1]], [C[0], y, C[1]], [E[0], y, E[1]]], { warna }); };
    seg('kaca', .3, 7.4, R - 1.7, { warna: '#5f7480' }); seg('polos', 7.4, 8, R - .1, { warna: PUTIH }); seg('merahLis', 8, 9.7, R + .28, { warna: M }); seg('polos', 9.7, 10.2, R + .1, { warna: PUTIH }); seg(i % 4 === 0 ? 'polos' : 'kaca', 10.2, 13, R - .25, { warna: i % 4 === 0 ? PUTIH : '#9fb8c4' }); seg('polos', 13, 14.3, R + .15, { warna: PUTIH }); cincin(8, R - 1.7, R + .28, '#d9d4ca'); cincin(13, R - .25, R + .15, '#d9d4ca');
    if (i >= 5 && i < n - 5) { const k0 = (i - 5) / (n - 10), k1 = (i - 4) / (n - 10), A = u(i, R + .33), B = u(i + 1, R + .33); p.segi('hurufHukum', [[A[0], 8.15, A[1]], [B[0], 8.15, B[1]], [B[0], 9.55, B[1]], [A[0], 9.55, A[1]]], { uv: [[k0, 0], [k1, 0], [k1, 1], [k0, 1]] }); } }
  p.alas('polos', Array.from({ length: n + 1 }, (_, i) => u(i, R + .15)), 14.3, { warna: '#e2dfd8' }); p.alas('beton', Array.from({ length: n + 1 }, (_, i) => u(i, R + 1.4)), .3, { warna: '#d8cfbf' }); p.cembung(Array.from({ length: 11 }, (_, i) => u(i * 2.8, R - 1.7)).flatMap(([x, z]) => [[x, 0, z], [x, 14.3, z]]));
  for (const i of [2, 7, 11, 17, 21, 26]) { const [x, z] = u(i, R - .35); p.tabung('polos', x, z, .3, 7.6, .46, .42, 14, { warna: '#eceae5', padat: true }); p.tabung('polos', x, z, 7.1, 7.45, .62, .62, 14, { warna: PUTIH }); }
}
/** Blok kuliah besar di utara Fakultas Hukum: atap limas oranye, muka utara abu kebiruan berkolom putih. */
export function blokHukum(c) {
  const W = 41.5, D = 27.9, b = depan(c, -120.5, -55, 83, D), hl = 3.55, H = hl * 5; b.kotak('polos', -W / 2, W / 2, 0, H, -D, 0, { warna: '#aeb7bd', padat: true, tanpa: 'a' });
  keliling(b, W, D, (g, w) => { const n = max(2, round(2 * w / 5.2)); g.muka('jendelaBlok', -w, w, 0, H, .03, { ulang: [n, 5] }); for (let i = 0; i <= n; i++) g.kotak('polos', -w + i * 2 * w / n - .35, -w + i * 2 * w / n + .35, 0, H, 0, .55, { warna: '#eef0f1', tanpa: 'b' }); });
  const t = b.sub(-W / 2, 0, -D * .42, -90); t.kotak('polos', -5, 5, 0, H + .6, 0, 1.9, { warna: '#e7eaec', padat: true, tanpa: 'b' }); t.muka('kaca', -4.2, 4.2, .4, H - .4, 1.93, { warna: '#4d5f6b' }); for (let y = 1.6; y < H - .5; y += 1.15) t.kotak('polos', -4.4, 4.4, y, y + .16, 1.93, 2.35, { warna: '#f3f4f4', bawah: true, tanpa: 'b' });
  b.limas('genteng', -W / 2 - 1.8, W / 2 + 1.8, -D - 1.8, 1.8, H - .1, 23.4, 11, D / 2 + 1.8, { warna: '#dd6a33', soffit: '#d6d2c8', padat: true });
}
/** Techno Park: dua bingkai merah mengapit bidang biru, kanopi krem. */
export function technoPark(c) {
  const b = c.bingkai(-83.9, -131.3, 3.2), W = 25.3, D = 21, H = 12.5, BI = '#2f79b8', BI2 = '#58aede', ME = '#cf2a28';
  b.kotak('polos', -W, W, 0, H, -D, 0, { padat: true, warna: '#c9d3da', warnaAtas: '#a9adb0' }); b.kotak('polos', -9.5, 12.8, 0, H - 1, -D - 6, -D, { padat: true, warna: '#c9d3da', warnaAtas: '#a9adb0' }); b.limas('seng', -W * .52, W * .52, -D + 2, -2.5, H, H + 2.4, 2, 8, { warna: '#b4b8bb' });
  for (const s of [-1, 1]) b.kotak('acp', s > 0 ? 16.2 : -W - .05, s > 0 ? W + .05 : -15.4, 0, H + .5, -.2, .25, { warna: BI, tanpa: 'b' }); for (const s of [-1, 1]) b.sub(s * W, 0, -D / 2, s * 90).kotak('acp', -D / 2, D / 2, 0, H + .5, 0, .1, { warna: BI, tanpa: 'b' }); b.sub(0, 0, -D, 180).muka('jendelaPutih', -W, W, 0, H, .03, { ulang: [18, 3] });
  for (const x0 of [-15.4, 5.6]) { // bingkai merah
    const x1 = x0 + 10.6, z = 1.35; b.kotak('acp', x0, x0 + 1.25, 0, 13.7, -.2, z, { warna: ME, tanpa: 'b' }); b.kotak('acp', x1 - 1.6, x1, 0, 13.7, -.2, z, { warna: ME, tanpa: 'b' }); b.kotak('acp', x0 + 1.25, x1 - 1.6, 11.3, 13.7, -.2, z, { warna: ME, tanpa: 'bki', bawah: true }); b.kotak('acp', x0 + 1.25, x1 - 1.6, 3.35, 4, -.2, z, { warna: ME, tanpa: 'bki', bawah: true }); b.padat(x0, x1, 0, 13.7, 0, z);
    const a = x0 + 1.25, e = x1 - 1.6, m = (a + e) / 2; for (const [p, q] of [[a, m - .22], [m + .22, e]]) { b.muka('kacaTP', p, q, 4, 7.45, .55, { ulang: [2.5, 2] }); b.muka('kacaTP', p, q, 7.85, 11.3, .55, { ulang: [2.5, 2] }); b.muka('kacaTP', p, q, .5, 3.35, .55, { ulang: [2.5, 1.5] }); } b.kotak('polos', m - .22, m + .22, 0, 11.3, .3, .72, { warna: BI2, tanpa: 'b' }); b.kotak('polos', a, e, 7.45, 7.85, .3, .7, { warna: BI2, tanpa: 'b' }); b.kotak('polos', a, e, 0, .5, .3, .8, { warna: '#d9d6cf', tanpa: 'b' });
  }
  // bidang tengah biru muda
  const a = -4.8, e = 5.6, m = .4; b.kotak('acp', a, e, 11.1, 12.9, -.2, .3, { warna: BI2, tanpa: 'b' }); b.kotak('acp', a, e, 6.6, 8.1, -.2, .3, { warna: BI2, tanpa: 'b' }); b.kotak('acp', m - .25, m + .25, 3.4, 12, .05, .34, { warna: BI2, tanpa: 'b' }); for (const [p, q] of [[a + .4, m - .25], [m + .25, e - .4]]) { b.muka('kacaTP', p, q, 8.1, 11.1, .2, { ulang: [2.5, 2] }); b.muka('kacaTP', p, q, 3.8, 6.6, .2, { ulang: [2.5, 2] }); } b.muka('kacaTP', a, e, .1, 3.8, .2, { ulang: [5, 1.5], warna: '#5b666c' }); b.muka('hurufTechno', m - 2.4, m + 2.4, 6.95, 7.85, .36, { ulang: [1, 1] });
  // kanopi dan karpet merah
  b.kotak('polos', m - 8.6, m + 8.6, 4.1, 4.65, .3, 7.4, { warna: '#efe6cf', bawah: true }); b.kotak('polos', m - 8.2, m + 8.2, 3.85, 4.1, .3, 7, { warna: '#d8cdb3', bawah: true }); b.padat(m - 8.6, m + 8.6, 3.85, 4.65, .3, 7.4); for (const x of [-7.2, 0, 7.2]) { b.kotak('polos', m + x - .45, m + x + .45, .3, 3.9, 5.6, 6.5, { warna: '#f1ead9', padat: true }); b.kotak('licin', m + x - .5, m + x + .5, .3, 1.1, 5.55, 6.55, { warna: '#3a3330' }); }
  b.kotak('beton', m - 9, m + 9, 0, .3, 0, 8, { warna: '#cfc7b8', padat: true }); b.kotak('kain', m - 1.7, m + 1.7, .3, .32, 0, 8, { warna: '#a81f22', tanpa: 'b' }); for (const s of [-1, 1]) b.kotak('bata', s > 0 ? m + 9.4 : m - 16, s > 0 ? m + 16 : m - 9.4, 0, .6, 4.4, 5.4, { warna: '#8f8a84', padat: true, warnaAtas: '#4d5a31' });
}
/** Asrama putri (Rusunawa): dinding krem, pita biru batu, balkon berpola wajik, atap merah tua ganda. */
export function asrama(c) {
  const W = 61.6, D = 19.3, b = depan(c, -240.8, -133.6, 86, D), hl = 3, H = hl * 5, n = 14, BT = '#66788a'; b.kotak('polos', -W / 2, W / 2, 0, H, -D, 0, { warna: '#e9e0c6', padat: true, warnaAtas: '#b9b4a8' });
  for (const g of [b, b.sub(0, 0, -D, 180)]) { g.muka('jendelaAsrama', -W / 2, W / 2, 0, H, .03, { ulang: [n, 5] }); for (let k = 1; k < 5; k++) for (let i = 0; i < n; i += 1) { if (i % 2) continue; const x = -W / 2 + (i + .5) * W / n, y = k * hl; if (g === b && (i === 6)) continue; g.kotak('polos', x - 1.55, x + 1.55, y - .22, y, 0, 1.15, { warna: '#d8d0b8', bawah: true, tanpa: 'b' }); g.kotak('polos', x - 1.55, x + 1.55, y, y + 1.12, 1.05, 1.15, { warna: '#efe8d2' }); g.muka('balkonWajik', x - 1.55, x + 1.55, y - .1, y + 1.15, 1.17, { ulang: [1, 1] }); for (const s of [-1, 1]) g.kotak('polos', x + s * 1.5 - .05, x + s * 1.5 + .05, y, y + 1.12, 0, 1.1, { warna: '#e4dcc4', tanpa: 'b' }); } }
  for (const s of [-1, 1]) b.sub(s * W / 2, 0, -D / 2, s * 90).muka('jendelaAsrama', -D / 2, D / 2, 0, H, .03, { ulang: [4, 5] });
  for (const z of [1.1, -D / 2 - .6]) atapPelana(b.sub(0, 0, z - 1.1), W, D / 2 - .5, H, H + 2.3, .9, '#8d2f3a', 'seng'); b.kotak('polos', -4, 4, H, H + 2.6, -D / 2 - 2, -D / 2 + 2, { warna: '#d9d6cd' });
  const p = b.sub(-W / 2 + 6.5 * W / n, 0, 0); p.kotak('polos', -3.4, 3.4, 3.2, 3.5, 0, 4.6, { warna: '#cfc7b0', bawah: true }); p.limas('genteng', -3.9, 3.9, -.2, 5.1, 3.5, 5, 2, 2.6, { warna: '#a5584a' }); for (const s of [-1, 1]) p.kotak('polos', s * 3 - .2, s * 3 + .2, 0, 3.3, 4, 4.4, { warna: BT, padat: true }); for (let k = 2; k < 5; k++) { p.kotak('polos', -2.2, 2.2, k * hl - .25, k * hl, 0, 1.7, { warna: '#d8d0b8', bawah: true, tanpa: 'b' }); p.kotak('polos', -2.2, 2.2, k * hl, k * hl + 1.1, 1.58, 1.7, { warna: '#f1ebd8' }); }
}
/** Los panjang beratap seng putih di tepi barat lapangan lama (terlihat dari udara). */
export function losPutih(c) { const W = 35.1, D = 17, b = depan(c, 43.2, -83, -7, D); b.kotak('polos', -W / 2, W / 2, 0, 5.4, -D, 0, { warna: '#d9dadb', padat: true, tanpa: 'a' }); for (const s of [0, 1]) atapPelana(b.sub(0, 0, -s * D / 2), W, D / 2, 5.4, 7.6, .4, '#e6e8ea', 'seng'); }
