// Rektorat (foto IMG_4335, IMG_4336), GKB (IMG_4365, IMG_4538), Research Center (IMG_4365).
const PUTIH = '#f4f3ee';

/** Rektorat: atap limas cincin merah bata, tulisan UPN di lereng selatan. */
export function rektorat(c) {
  const b = c.bingkai(150.4, 9.65, 187.1), w = 26.2, D = 45.7, H = 7.6, R = 13.6, BATA = '#a5432c';
  // sisi luar: lantai dasar + lantai atas berjendela panjang
  const sisi = (g, x0, x1) => { const n = Math.round((x1 - x0) / 4); g.muka('lantaiRektorat', x0, x1, .25, 3.65, 0, { ulang: [n, 1] }); g.kotak('polos', x0, x1, 3.65, 4, 0, .9, { warna: '#7c2f22', bawah: true, tanpa: 'b' }); g.muka('jendelaRektorat', x0, x1, 4, H, 0, { ulang: [n, 1] }); for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n; g.kotak('polos', x - .18, x + .18, .25, H, 0, .32, { warna: PUTIH, tanpa: 'b' }); } };
  b.kotak('beton', -w - .8, w + .8, 0, .25, -D - .8, .8, { warna: '#cfc6b6' });
  sisi(b, -w, w); sisi(b.sub(0, 0, -D, 180), -w, w); for (const s of [-1, 1]) sisi(b.sub(s * w, 0, -D / 2, s * 90), -D / 2, D / 2);
  for (const [x, z] of [[-w, 0], [w, 0], [-w, -D], [w, -D]]) b.kotak('polos', x - .9, x + .9, 0, H, z - .9, z + .9, { warna: '#7c2f22' });
  // halaman dalam
  const d = [-w + 14.6, w - 14.6, -D + 16, -11.8]; for (const [g, a] of [[b.sub(0, 0, d[2]), d[1]], [b.sub(0, 0, d[3], 180), d[1]]]) sisi(g, -a, a);
  const dz = (d[2] + d[3]) / 2, dh = (d[3] - d[2]) / 2; for (const s of [-1, 1]) sisi(b.sub(s * d[0], 0, dz, s * 90), -dh, dh);
  b.datar('rumput', d[0], d[1], d[2], d[3], .28);
  const o = 1.9; b.cincin('genteng', [-w - o, w + o, -D - o, o], [d[0] + 1.4, d[1] - 1.4, d[2] + 1.4, d[3] - 1.4], H, R, { warna: BATA, soffit: '#e6e1d6', padat: true });
  b.kotak('polos', -w - o, w + o, H - .3, H + .02, o - .12, o, { warna: '#6e2c1f', bawah: true });
  // tulisan UPN pada lereng selatan (tengah), mengikuti kemiringan atap
  const zm = (o + d[3] - 1.4) / 2, L = o - zm, t = (k) => [H + (R - H) * k, o - L * k], [ya, za] = t(.16), [yb, zb] = t(.86);
  b.segi('tulisUPN', [[-9.5, ya + .1, za + .1], [11.5, ya + .1, za + .1], [11.5, yb + .1, zb + .1], [-9.5, yb + .1, zb + .1]], { uv: [[0, .1], [1, .1], [1, .9], [0, .9]] });
  for (let i = -3; i <= 3; i++) b.tabung('logam', i * 5.4, zm, R - .1, R + 1.7, .035, .02, 5, { warna: '#d8d8d8' });
  // ruang masuk utara (OSM): massa sederhana, belum ada foto
  b.kotak('maket', -7, 4.6, 0, 6, -D - 9.5, -D, { padat: true, warnaAtas: '#b9b4aa' });
  // tabrakan: empat sayap
  b.padat(-w, w, 0, H, d[3], 0); b.padat(-w, w, 0, H, -D, d[2]); b.padat(-w, d[0], 0, H, d[2], d[3]); b.padat(d[1], w, 0, H, d[2], d[3]);
}

/** Gedung Kuliah Bersama. Sisi timur & barat dari video; sisi utara meniru irama selatan. */
export function gkb(c) {
  const b = c.bingkai(-10, 56.5, 187).sub(0, 0, 19), W = 17, D = 38, hl = 4.2, H = hl * 8, CK = '#8a6d5f', CK2 = '#9a8070', KR = '#c9bf94';
  // badan
  b.kotak('polos', -W + 1.2, W - 1.2, 0, H, -D + 1.2, -1.2, { warna: PUTIH, tanpa: 'a' });
  const sudut = (g, x0, [p, q, r] = [1.5, 3, 1.5]) => { // petak sudut putih diapit dua kolom cokelat
    g.kotak('polos', x0, x0 + p, 0, H, -1.4, .25, { warna: CK, tanpa: 'b' }); g.kotak('polos', x0 + p + q, x0 + p + q + r, 0, H, -1.4, .25, { warna: CK, tanpa: 'b' }); g.muka('panelGkb', x0 + p, x0 + p + q, 0, H, 0, { ulang: [.75, 8] });
  };
  const kisi = (g, x, l) => { g.kotak('polos', x, x + l, 0, H, -1.4, .1, { warna: KR, tanpa: 'b' }); g.muka('louverKrem', x + .15, x + l * .8, 0, H, .12); };
  const lebar = { ts: D / 2, us: W };
  // timur, kiri = selatan. Letak tiap bidang diukur dari video IMG_4365 (kamera direkonstruksi, ketelitian sekitar 0,5 m).
  const T = b.sub(W, 0, -D / 2, 90), h = lebar.ts;
  sudut(T, -h, [2.3, 2.9, 2]); sudut(T, 11.5, [2.6, 2.8, 2.1]); T.muka('jendelaGkb', -11.8, -8.5, 0, H, -.9, { ulang: [.87, 8] }); T.muka('jendelaGkb', 2.4, 7.9, 0, H, -.9, { ulang: [1.05, 8] }); T.muka('panelGkb', 7.9, 11.5, 0, H, -.9, { ulang: [.9, 8] });
  kisi(T, -8.6, 2.8); kisi(T, -.2, 2.7); T.muka('kaca', -5.8, -.2, 0, H, -.35, { warna: '#a9c8d2' });
  // barat: jendela biru + kisi krem + kaca biru di sudut (video IMG_4538)
  const B = b.sub(-W, 0, -D / 2, -90); sudut(B, -h); B.muka('kaca', h - 4.5, h, 0, H, -.2, { warna: '#6a9cbf' }); kisi(B, h - 7.2, 2.4); kisi(B, -h + 6.4, 2.4); B.muka('jendelaGkbBarat', -h + 8.8, h - 7.2, 0, H, -.7, { ulang: [6, 8] });
  // selatan & utara: kolom kisi krem berderet
  for (const g of [b, b.sub(0, 0, -D, 180)]) { sudut(g, W - 6); g.muka('panelGkb', -W, W - 6, 0, H, -1.15, { ulang: [6, 8] }); for (const x of [-15.9, -6.5, -.9, 7.6]) kisi(g, x, 2.6); for (let k = 1; k <= 8; k++) g.kotak('polos', -W, W - 6, k * hl - .35, k * hl, -1.2, -.35, { warna: PUTIH, tanpa: 'b', bawah: true }); }
  // dua pita cokelat mengapit pita kaca biru; sudut menonjol
  const pita = (y0, y1, m, w) => { b.kotak('polos', -W - m, W + m, y0, y1, -D - m, m, { warna: w, bawah: true, warnaAtas: '#b8b2a6' }); for (const [x, z] of [[-W, 0], [W, 0], [-W, -D], [W, -D]]) { const sx = Math.sign(x), sz = z === 0 ? 1 : -1, x0 = sx > 0 ? W - 6.4 : -W - m - 1.1, x1 = sx > 0 ? W + m + 1.1 : -W + 6.4, z0 = sz > 0 ? -6.4 : -D - m - 1.1, z1 = sz > 0 ? m + 1.1 : -D + 6.4; b.kotak('polos', x0, x1, y0 + .06, y1 + .06, z0, z1, { warna: w, bawah: true, warnaAtas: '#b8b2a6' }); } };
  pita(6.6, 8, .5, CK2); pita(H, H + 1.1, .9, CK2); b.kotak('kaca', -W - .2, W + .2, H + 1.1, H + 3.3, -D - .2, .2, { warna: '#93b7c6', tanpa: 'a' });
  for (const sx of [-1, 1]) for (const sz of [0, 1]) { const x = sx * (W - 2.6), z = sz ? -D + 2.6 : -2.6; b.kotak('kaca', x - 3.4, x + 3.4, H + 1.15, H + 3.35, z - 3.4, z + 3.4, { warna: '#93b7c6', tanpa: 'a' }); }
  pita(H + 3.3, H + 5, .9, CK2);
  for (const sx of [-1, 1]) for (const sz of [0, 1]) { const x = sx * (W - 3.4), z = sz ? -D + 3.4 : -3.4; b.kotak('polos', x - 2.4, x + 2.4, H + 5, H + 6.9, z - 2.4, z + 2.4, { warna: '#b59a80' }); }
  // tabung putih + atap limas gelap bertepi melengkung
  const m = 5.2, y = H + 5; b.kotak('polos', -W + m, W - m, y, y + 4.6, -D + m, -m, { warna: '#fbfaf6' });
  b.limas('genteng', -W + m - 1.4, W - m + 1.4, -D + m - 1.4, -m + 1.4, y + 4.6, y + 6.6, 4, 4, { warna: '#5b4848', soffit: PUTIH });
  const n = W - m + 1.4 - 4; b.limas('genteng', -n, n, -D + m + 2.6, -m - 2.6, y + 6.6, y + 14, n - .8, n - .8, { warna: '#5b4848' });
  for (const z of [-D / 2 - 5, -D / 2 + 5]) { b.kotak('polos', -.5, .5, y + 13.6, y + 14.7, z - .5, z + .5, { warna: PUTIH }); b.tabung('logam', 0, z, y + 14.7, y + 18, .05, .03, 5, { warna: '#e8e8e8' }); }
  // huruf logam di atap barat: hanya bagian "JAWA TIMUR" yang terbaca di video
  B.muka('hurufGkb', 2.2, 15.2, H + 5.1, H + 8.2, -.2, { ulang: [1, 1] });
  b.padat(-W, W, 0, y, -D, 0); b.padat(-W + m, W - m, y, y + 4.6, -D + m, -m); b.cembung([[-W + m, y + 4.6, -m], [W - m, y + 4.6, -m], [W - m, y + 4.6, -D + m], [-W + m, y + 4.6, -D + m], [0, y + 14, -D / 2 - 7], [0, y + 14, -D / 2 + 7]]);
}

/** Research Center: abu-abu, sisi timur & selatan dari video IMG_4365. Sisi barat/utara belum ada foto. */
export function riset(c) {
  const b = c.bingkai(22.9, -17.8, 96.9).sub(0, 0, 12.4), W = 21.75, D = 24.8, hl = 4.4, H = hl * 7, AB = '#97999d', AB2 = '#85878b', AB3 = '#a9abae';
  b.kotak('polos', -W, W, 0, H, -D, 0, { warna: AB, tanpa: 'a' });
  // sisi timur, dari kiri (selatan): 10 m polos, lalu petak jendela dan pilar tegak
  const x0 = -W + 10.2, petak = [[0, 5.4], [8.2, 5.4], [16.4, 5.4], [24.6, 5.4]];
  for (const [dx, l] of petak) { const a = x0 + dx; b.muka('jendelaRiset', a, a + l, 0, H, .06, { ulang: [1, 7] }); for (const x of [a - .22, a + l]) b.kotak('polos', x, x + .22, 0, H, 0, .75, { warna: AB2, tanpa: 'b' }); }
  for (let k = 1; k <= 7; k++) b.kotak('polos', x0 - .2, W, k * hl - .22, k * hl, 0, .7, { warna: AB2, tanpa: 'b', bawah: true });
  // sisi utara (video: jendela + kanopi tipis tiap lantai) dan sisi lain polos
  const U = b.sub(W, 0, -D / 2, 90); U.muka('jendelaRiset', D / 2 * -1 + 1, D / 2 * -1 + 6.4, 0, H, .06, { ulang: [1, 7] }); for (let k = 1; k <= 7; k++) U.kotak('polos', -D / 2, -D / 2 + 8, k * hl - .2, k * hl, 0, 1.5, { warna: AB2, tanpa: 'b', bawah: true });
  // tepi atap menjorok miring
  const topi = (x0, x1, z0, z1, y, m, t) => { const A = [[x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]], B = [[x0 - m, y + t, z1 + m], [x1 + m, y + t, z1 + m], [x1 + m, y + t, z0 - m], [x0 - m, y + t, z0 - m]]; for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; b.segi('polos', [A[i], A[j], B[j], B[i]], { warna: AB3 }); } b.kotak('polos', x0 - m, x1 + m, y + t, y + t + .35, z0 - m, z1 + m, { warna: AB3 }); };
  topi(-W, W - 1.2, -D, 0, H - .4, 1.7, 1.5); topi(-W - 1.2, W + 1.2, -D + 3, -3, H - 1.9, 1.2, 1.3);
  b.kotak('polos', -W - 2.4, -W - .2, 0, H - 1.9, -D + 4, -4, { warna: AB3 });          // tonjolan lift/tangga sisi selatan
  b.kotak('polos', -W + 1, -W + 5.4, H + 1.4, H + 6, -9, -4.4, { warna: '#d5d6d6' });     // kotak lift putih
  b.kotak('polos', -W + 7.2, W - 2, H + 1.4, H + 2.9, -D + 2, -2, { warna: '#d9d9d7' });
  b.limas('genteng', -W + 6.2, W - 1, -D + 1, -1, H + 2.9, H + 9.6, 11, 11.4, { warna: '#8a4a45', soffit: '#c9c9c7' });
  for (const x of [-W + 17.4, W - 12.2]) b.kotak('polos', x - .4, x + .4, H + 9.4, H + 10.3, -D / 2 - .4, -D / 2 + .4, { warna: '#d8d8d6' });
  b.tabung('logam', 2, -D / 2, H + 9.6, H + 14.5, .05, .03, 5, { warna: '#e8e8e8' });
  b.padat(-W - 1.2, W, 0, H + 1.4, -D, 0); b.cembung([[-W + 6.2, H + 1.4, -1], [W - 1, H + 1.4, -1], [W - 1, H + 1.4, -D + 1], [-W + 6.2, H + 1.4, -D + 1], [-W + 17.4, H + 9.6, -D / 2], [W - 12, H + 9.6, -D / 2]]);
}
