// Gedung yang terlihat di video parkiran dan jalan utama (IMG_4365, IMG_4539, IMG_4541).
const PUTIH = '#f2f1ec', GTG = '#a8483a';

/** FEB: dua blok bercincin. Blok selatan terlihat di video IMG_4365; blok utara memakai rupa yang sama (belum ada foto). */
export function feb(c) {
  const blok = (b, W, D, dl) => {
    const H = 9.4, R = 15.6, w = W / 2, OR = '#cf7c46';
    const sisi = (g, x0, x1) => { const n = Math.max(1, Math.round((x1 - x0) / 4.6)); g.kotak('polos', x0, x1, 0, 4.4, -.5, -.3, { warna: '#5d4a40', tanpa: 'ba' }); for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n; g.kotak('polos', x - .22, x + .22, 0, 5.4, -.3, .1, { warna: '#d9d6cf', tanpa: 'b' }); } g.kotak('polos', x0, x1, 4.4, 5.4, -.3, .3, { warna: '#8a6048', bawah: true, tanpa: 'b' }); g.muka('jendelaFeb', x0, x1, 5.4, H, 0, { ulang: [n, 1] }); };
    sisi(b, -w, w); sisi(b.sub(0, 0, -D, 180), -w, w); for (const s of [-1, 1]) sisi(b.sub(s * w, 0, -D / 2, s * 90), -D / 2, D / 2);
    const [a, e, f, g] = dl; sisi(b.sub((a + e) / 2, 0, f), (a - e) / 2, (e - a) / 2); sisi(b.sub((a + e) / 2, 0, g, 180), (a - e) / 2, (e - a) / 2); sisi(b.sub(a, 0, (f + g) / 2, 90), (f - g) / 2, (g - f) / 2); sisi(b.sub(e, 0, (f + g) / 2, -90), (f - g) / 2, (g - f) / 2);
    const o = 2.2; b.cincin('genteng', [-w - o, w + o, -D - o, o], [a + 1.6, e - 1.6, f + 1.6, g - 1.6], H - .5, R, { warna: OR, soffit: '#d8d2c6', yDalam: H - .3, padat: true }); b.datar('rumput', a, e, f, g, .1);
    b.padat(-w, w, 0, H, g, 0); b.padat(-w, w, 0, H, -D, f); b.padat(-w, a, 0, H, f, g); b.padat(e, w, 0, H, f, g);
    for (let x = -w + 12; x < w - 8; x += 11) b.tabung('logam', x, (o + g - 1.6) / 2, R - .1, R + 1.6, .03, .02, 5, { warna: '#cfcfcf' });
  };
  blok(c.bingkai(38, 35.9, 187.4), 55, 37, [-14.5, 13, -22.6, -14.6]);
  blok(c.bingkai(-8.8, 77.1, 189), 48, 38.6, [-11.5, 12.5, -20.4, -13.6]);
}

/** Gedung putih di utara lapangan (nama belum diketahui). Hanya sudut barat daya yang terlihat di video. */
export function putih(c) {
  const b = c.bingkai(94.35, 20.15, 187.4), W = 19.8, D = 24.9, H = 26, TN = '#cdbfa6', TN2 = '#a98f74';
  b.kotak('polos', -W, W, 0, H, -D, 0, { warna: '#eceded' });
  // kiri (barat): panel putih berjendela kecil diapit kolom krem
  b.muka('jendelaPutih', -W + 1.6, -W + 9.6, 0, 24, .05, { ulang: [4, 6] }); b.kotak('polos', -W - .25, -W + 1.6, 0, 26.6, -9, .3, { warna: TN }); b.kotak('polos', -W + 9.6, -W + 12.2, 0, H + 1.6, -6, .3, { warna: TN });
  b.kotak('polos', -W - .25, -W + 9.8, 22.6, 25, -9, .32, { warna: TN }); b.kotak('polos', -W - .35, -W + 9.8, 25, 26.8, -9, .45, { warna: TN2 });
  b.kotak('polos', -W + 2.6, -W + 11.6, 26.8, 29.4, -8, -.6, { warna: TN });
  const A = [[-W + 2.6, 29.4, -.6], [-W + 11.6, 29.4, -.6], [-W + 11.6, 29.4, -8], [-W + 2.6, 29.4, -8]], B = [[-W + 1, 30.7, 1], [-W + 13.2, 30.7, 1], [-W + 13.2, 30.7, -9.6], [-W + 1, 30.7, -9.6]];
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; b.segi('polos', [A[i], A[j], B[j], B[i]], { warna: TN2 }); } b.kotak('polos', -W + 1, -W + 13.2, 30.7, 30.95, -9.6, 1, { warna: TN2 });
  b.tabung('logam', -W + 7, -4.4, 30.9, 36, .06, .04, 5, { warna: '#d4d4d4' }); for (const y of [33.4, 34.6, 35.6]) b.kotak('logam', -W + 6, -W + 8, y, y + .06, -4.43, -4.37, { warna: '#d4d4d4' });
  b.muka('kacaPutih', -W + 12.2, W, 0, 24, .05, { ulang: [4.5, 6] }); b.kotak('polos', -W + 12.2, W + .2, 24, H + .8, -.4, .3, { warna: '#e2e3e3' });
  b.padat(-W, W, 0, H, -D, 0); b.padat(-W + 1, -W + 13.2, H, 30.95, -9.6, 1);
}

/** Giri Loka: fasad timur dari video IMG_4539. */
export function giriLoka(c) {
  const b = c.bingkai(-128.3, 71.75, 92.3), W = 23.9, D = 66.6, KR = '#dba878', TK = '#c98a58', MR = '#8e2f33', H = 15.2;
  const inti = (x0, x1, z0, z1) => { b.kotak('polos', x0, x1, 0, 13.4, z0, z1, { warna: '#d9cbb4', tanpa: 'a', padat: true }); };
  inti(-W + .5, W - .5, -D + 4, -5.2); inti(-W - 10.5, W + 10.5, -48, -19);
  b.kotak('beton', -W - 1, W + 1, 0, .9, -D, 1.2, { warna: '#cdb79c', padat: true });
  for (let i = 0; i < 3; i++) b.kotak('beton', -W + 2, W - 2, 0, .9 - (i + 1) * .22, 1.2 + i * .4, 1.6 + i * .4, { warna: '#d8a77f', tanpa: 'b' });
  b.cembung([[-W + 2, 0, 1], [W - 2, 0, 1], [W - 2, .9, 1], [-W + 2, .9, 1], [-W + 2, 0, 2.6], [W - 2, 0, 2.6]]);
  const fasad = (g, w, dekor) => {
    const n = Math.round(2 * w / 6); g.muka('dindingLoka', -w, w, .9, 4.7, -5.1, { ulang: [n, 1] }); g.muka('jendelaLoka', -w, w, 5.6, 9.4, -5.1, { ulang: [n, 1] }); g.muka('jendelaLoka', -w, w, 9.8, 13.2, -5.1, { ulang: [n, .9] });
    g.kotak('polos', -w, w, 4.7, 5.6, -5.2, .3, { warna: TK, bawah: true, tanpa: 'b' });                                    // lantai balkon
    for (const y of [5.95, 6.3, 6.68]) g.kotak('licin', -w, w, y, y + .07, .1, .17, { warna: '#efe6d6' });
    g.kotak('polos', -w, w, 9, 9.75, -4.6, -1.2, { warna: TK, bawah: true, tanpa: 'b' });
    for (let i = 0; i <= n; i++) { const x = -w + 2 * w * i / n; g.tabung('polos', x, -.6, .9, 12.4, .42, .42, 12, { warna: KR }); g.muka('ukiran', x + .7, x + 1.35, .9, 12, -.4); g.muka('ukiran', x + 1.35, x + .7, .9, 12, -.42); g.padat(x - .4, x + .4, .9, 12, -1, -.2); g.kotak('licin', x - .05, x + .05, 5.6, 6.7, .08, .2, { warna: '#efe6d6' }); g.kotak('polos', x - .15, x + .15, 11.4, 12.4, -5, 1.2, { warna: '#4b3a34', bawah: true }); }
  };
  fasad(b, W - .6); // timur (terfoto)
  // sabuk atap seng merah, miring keluar, mengelilingi gedung
  const L = [-W - 1.2, W + 1.2, -D - 1, 2.4], m = 1.5, y0 = 10.9, y1 = 15.6, P = (q, y, e) => [[q[0] + e, y, q[3] - e], [q[1] - e, y, q[3] - e], [q[1] - e, y, q[2] + e], [q[0] + e, y, q[2] + e]], A = P(L, y0, 0), B = P(L, y1, m);
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; b.segi('seng', [A[i], A[j], B[j], B[i]], { warna: MR }); b.segi('licin', [A[j], A[i], [B[i][0], y0 + .3, B[i][2]], [B[j][0], y0 + .3, B[j][2]]], { warna: '#3a3436' }); }
  b.kotak('polos', L[0] + m, L[1] - m, 12.4, y1 - .2, L[2] + m, L[3] - m, { warna: '#3f3634', bawah: true, tanpa: 'dbkia' });
  b.limas('seng', L[0] + m, L[1] - m, L[2] + m, L[3] - m, y1 - .02, 17.6, 20, 22, { warna: '#8a3a37' });
  for (const s of [-1, 1]) b.kotak('polos', s > 0 ? W + 1.2 : -W - 11, s > 0 ? W + 11 : -W - 1.2, 13.4, 14.2, -48.5, -18.5, { warna: '#8a3a37' });
  b.padat(L[0], L[1], y0, y1, L[2], L[3]); b.cembung([[L[0] + m, y1, L[3] - m], [L[1] - m, y1, L[3] - m], [L[1] - m, y1, L[2] + m], [L[0] + m, y1, L[2] + m], [-4, 17.6, -22], [4, 17.6, -44]]);
}

/** Giri Yasa: fasad utara dan pavilion pintu masuk dari video IMG_4539. */
export function giriYasa(c) {
  const b = c.bingkai(-114.6, 9, 7.4), W = 21, D = 32.6, hl = 3.9, H = 11.7, UG = '#87317f';
  const sisi = (g, x0, x1) => { g.muka('jendelaYasa', x0, x1, 0, H, 0, { ulang: [Math.max(1, Math.round((x1 - x0) / 4.2)), 3] }); g.muka('polos', x0, x1, H, H + 1.4, 0, { warna: PUTIH }); };
  const dl = [-10.5, 15, -22, -9.8]; sisi(b, -W, W); sisi(b.sub(0, 0, -D, 180), -W, W); for (const s of [-1, 1]) sisi(b.sub(s * W, 0, -D / 2, s * 90), -D / 2, D / 2);
  const [a, e, f, g] = dl; sisi(b.sub((a + e) / 2, 0, f), (a - e) / 2, (e - a) / 2); sisi(b.sub((a + e) / 2, 0, g, 180), (a - e) / 2, (e - a) / 2); sisi(b.sub(a, 0, (f + g) / 2, 90), (f - g) / 2, (g - f) / 2); sisi(b.sub(e, 0, (f + g) / 2, -90), (f - g) / 2, (g - f) / 2);
  b.cincin('genteng', [-W - 1.7, W + 1.7, -D - 1.7, 1.7], [-W + 2.1, W - 2.1, -D + 2.1, -2.1], H - .15, H + 1.05, { warna: '#94423a', soffit: '#d9d3c8', yDalam: H + 1.05 });
  b.cincin('genteng', [-W - .5, W + .5, -D - .5, .5], [a - .5, e + .5, f - .5, g + .5], H + 1.0, 16.4, { warna: GTG, padat: true, soffit: '#c9c3b8' }); b.datar('rumput', a, e, f, g, .1);
  b.padat(-W, W, 0, H, g, 0); b.padat(-W, W, 0, H, -D, f); b.padat(-W, a, 0, H, f, g); b.padat(e, W, 0, H, f, g);
  // pavilion pintu masuk
  const p = b.sub(-3.2, 0, 5.4), w = 6.6; p.kotak('polos', -w, w, 0, 7.8, -5.6, 0, { warna: PUTIH, padat: true });
  p.muka('pintuYasa', -2.8, 2.8, .1, 3.5, .05, { ulang: [1, 1] }); for (const s of [-1, 1]) p.muka('jendelaPutih', s * 4.6 - 1, s * 4.6 + 1, .3, 3.6, .04, { ulang: [1, .85] });
  p.kotak('polos', -w - .1, w + .1, 3.7, 4.8, -5.6, .3, { warna: UG, bawah: true }); p.muka('papanYasa', -3.4, 3.4, 3.78, 4.72, .33, { ulang: [1, 1] });
  p.muka('jendelaYasa', -w, w, 4.8, 7.8, .02, { uv: [[0, .21], [3, .21], [3, 1], [0, 1]] });
  p.limas('genteng', -w - 1.4, w + 1.4, -6, 1.4, 7.5, 8.7, 1.5, 1.5, { warna: '#94423a', soffit: '#d9d3c8' }); p.limas('genteng', -w - .1, w + .1, -5.2, .1, 8.6, 11.6, w - .3, 2.6, { warna: GTG });
  for (const s of [-1, 1]) p.kotak('polos', s * (w + .5) - .22, s * (w + .5) + .22, 0, 7.5, .5, .94, { warna: PUTIH, padat: true });
}

/** Giri Reka / Fakultas Teknik & Sains: sudut barat laut dari video IMG_4541. */
export function giriReka(c) {
  const b = c.bingkai(-27.2, 10.9, 6.9), W = 22.6, D = 22, hl = 3.7, H = hl * 4, BR = '#4d7fc4';
  const X = W - 4.2;                                    // 4,2 m ujung barat (kanan) = balkon terbuka
  b.kotak('polos', -W, X, 0, H, -D, 0, { warna: PUTIH, tanpa: 'a' });
  b.muka('jendelaReka', -W, X, 0, H, .03, { ulang: [9, 4] }); b.sub(0, 0, -D, 180).muka('jendelaReka', -X, W, 0, H, .03, { ulang: [9, 4] }); b.sub(-W, 0, -D / 2, -90).muka('jendelaReka', -D / 2, D / 2, 0, H, .03, { ulang: [5, 4] });
  const g = b.sub(X, 0, -D / 2, 90); g.muka('jendelaReka', -D / 2, D / 2, 0, H, .03, { ulang: [5, 4] });
  for (let k = 0; k < 4; k++) { const y = k * hl; if (k) b.kotak('polos', X, W, y - .25, y, -D, 0, { warna: PUTIH, bawah: true }); const p = [[X, W, -.16, .06], [X, W, -D - .06, -D + .16]]; if (k) { for (const [x0, x1, z0, z1] of p) b.kotak('polos', x0, x1, y - .25, y + 1.05, z0, z1, { warna: BR }); b.kotak('polos', W - .2, W + .04, y - .25, y + 1.05, -D, 0, { warna: BR }); } }
  for (let i = 0; i <= 4; i++) { const z = -.3 - (D - .6) * i / 4; b.kotak('polos', W - .5, W, 0, H, z - .25, z + .25, { warna: '#e9ebec', padat: true }); }
  for (let i = 0; i <= 9; i++) b.kotak('polos', -W + i * (W + X) / 9 - .2, -W + i * (W + X) / 9 + .2, 0, H, 0, .3, { warna: '#e9ebec', tanpa: 'b' });
  // tonjolan utara (tapak OSM)
  b.kotak('maket', -4.6, 5.8, 0, 9, .02, 5.4, { padat: true, warnaAtas: '#b9b4aa' });
  b.limas('genteng', -W - 1.9, W + 1.9, -D - 1.9, 1.9, H - .1, H + 1.7, 2.6, 2.6, { warna: '#a03a3a', soffit: '#cfcac0' });
  b.kotak('polos', -W + .8, W - .8, H + 1.5, H + 2.2, -D + .8, -.8, { warna: '#5a3330', tanpa: 'a' });
  b.limas('genteng', -W - .2, W + .2, -D - .2, .2, H + 2.1, 21.6, 7, D / 2 + .2, { warna: '#a03a3a', soffit: '#cfcac0', padat: true });
  b.kotak('polos', -W + 6.5, W - 6.5, 21.4, 21.9, -D / 2 - .25, -D / 2 + .25, { warna: '#7a2a2a' });
  b.padat(-W, X, 0, H, -D, 0); for (let k = 1; k < 4; k++) b.padat(X, W, k * hl - .25, k * hl, -D, 0); b.padat(-W, W, H, H + 2.1, -D, 0);
}

/** Techno Park: hanya bagian tengah fasad utara yang terlihat di ujung jalan utama (IMG_4541). */
export function techno(c) {
  const b = c.bingkai(-83.9, -131.3, 3.2), W = 25.3, D = 21, H = 12.5;
  b.kotak('maket', -W, W, 0, H, -D, 0, { padat: true, warnaAtas: '#b8ab9c' }); b.kotak('maket', -9.5, 12.8, 0, H - 1, -D - 6, -D, { padat: true, warnaAtas: '#b8ab9c' });
  const x0 = -10.5, x1 = 6.5; // rentang yang terlihat
  b.muka('kacaTechno', x0, x1, 4.4, H, .06, { ulang: [4, 2] }); b.kotak('licin', x0 - 1.7, x0, 3, H + .8, 0, .7, { warna: '#d02a35', tanpa: 'b' });
  b.muka('jendelaPodium', x0, x1, 0, 3.7, .05, { warna: '#8f9aa2' }); b.kotak('polos', x0 - 1.2, x1 + 1, 3.7, 4.4, 0, 2.6, { warna: '#f5f5f3', bawah: true, tanpa: 'b' }); for (const x of [x0 + .4, x0 + 6, x1 - 4.6, x1 - .4]) b.tabung('polos', x, 2.1, 0, 3.7, .2, .2, 10, { warna: '#eceff0', padat: true });
}

/** Bangunan kecil oranye di simpang jalan utama + penunjuk arah (IMG_4541). */
export function kiosOranye(c) {
  const b = c.bingkai(-65.6, 13.4, 47), OR = '#cf7a48';
  b.kotak('polos', -2.2, 2, .3, 3.1, -3, -.35, { warna: '#a8472c', padat: true }); b.kotak('polos', 1.95, 2.45, 0, 3.6, -3.2, .25, { warna: OR }); b.kotak('polos', -2.6, 2.45, 3.1, 3.6, -3.2, .25, { warna: OR, bawah: true });
  b.kotak('polos', -2.2, 2, 0, .8, -3.02, -.3, { warna: '#6c6d70' }); b.muka('jendelaPutih', .2, 1.6, .85, 2.6, -.32, { uv: [[.29, .42], [.69, .42], [.69, .73], [.29, .73]] }); b.kotak('polos', .1, 1.7, 2.6, 2.75, -.35, .1, { warna: OR });
  b.kotak('polos', -1.4, -.55, 0, 3.5, .2, .42, { warna: '#7d2f28', padat: true }); b.kotak('licin', -1.42, -.53, 3.05, 3.52, .19, .44, { warna: '#c9992f' }); b.kotak('licin', -1.42, -.53, 0, .35, .19, .44, { warna: '#c9992f' });
}

/** Huruf besar "FAKULTAS TEKNIK & SAINS" di depan Giri Reka (IMG_4541). */
export function hurufFTS(c) {
  const b = c.bingkai(-41.5, 21.4, 340); b.kotak('polos', -6.4, 6.4, 0, .45, -.45, .45, { warna: '#d7d3ca', padat: true }); b.kotak('rumput', -6.6, 6.6, 0, 1.5, -1.7, -.6, { warna: '#5f7a4e' });
  for (let i = 0; i < 4; i++) b.muka('hurufFTS', -6, 6, .45, 1.75, .12 - i * .06, { ulang: [1, 1], warna: i ? '#9a9ea2' : '#ffffff' });
}
