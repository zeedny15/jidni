// Menara Wimaya I & II. Ukuran dari reseksi kamera foto IMG_4341 (galat 2 px dari 1450 px) + tapak OSM.
// Sisi belakang belum ada fotonya: hanya meneruskan balkon dan dinding polos.
const KREM = '#efd6ab', KREM2 = '#e3c594', COKELAT = '#91665a', COKELAT2 = '#79534a', PUTIH = '#f6f1e4', ATAP = '#5e3f3e', LIS = '#8c4c38';
export const MENARA = { asal: [109.2, -74.1], arah: 6.86, W: 37.5, G: 18.1, mundur: 9.1, dalam: 27.4, hf: 3.73, hb: 39.18 };

export function menara(c) {
  const M = MENARA, b = c.bingkai(...M.asal, M.arah);
  for (const s of [-1, 1]) menaraSatu(b.sub(s * (M.G / 2 + M.W / 2), 0, -M.mundur), M);
  // jembatan penghubung kaca dengan rangka zigzag
  const j = b.sub(0, 0, -M.mundur - 8), x = M.G / 2 + 2.2;
  j.kotak('polos', -x, x, 40.3, 41, -2, 2, { warna: KREM2, bawah: true });
  j.kotak('kaca', -x, x, 41, 43.6, -1.8, 1.8, { warna: '#7fb3bd', tanpa: 'ki' });
  j.kotak('polos', -x, x, 43.6, 43.9, -2, 2, { warna: PUTIH });
  for (let i = 0; i < 12; i++) for (const z of [1.86, -1.86]) { const a = -x + i * x / 6, q = a + x / 6, n = i % 2; batang(j, a, n ? 43.5 : 41.1, q, n ? 41.1 : 43.5, z); }
  for (const z of [1.9, -1.9]) { j.kotak('licin', -x, x, 44.75, 44.83, z - .04, z + .04, { warna: '#c9d3d3' }); for (let i = 0; i <= 12; i++) j.kotak('licin', -x + i * x / 6 - .03, -x + i * x / 6 + .03, 43.9, 44.8, z - .03, z + .03, { warna: '#c9d3d3' }); }
  j.padat(-x, x, 40.3, 43.9, -2, 2);
  podium(b, M);
}
function batang(f, x0, y0, x1, y1, z) {
  const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy), nx = -dy / l * .11, ny = dx / l * .11, s = z > 0 ? 1 : -1;
  const p = [[x0 - nx, y0 - ny, z], [x1 - nx, y1 - ny, z], [x1 + nx, y1 + ny, z], [x0 + nx, y0 + ny, z]]; f.segi('licin', s > 0 ? p : p.reverse(), { warna: '#e8efec' });
}

function menaraSatu(f, M) {
  const w = M.W / 2, d = M.dalam, t = 1.6, dasar = 11, atas = 43.9;
  f.kotak('polos', -w + t, w - t, dasar, atas, -d + t, -t * .55, { warna: KREM });
  f.kotak('polos', -11.7, 11.7, dasar, 41.3, -t, 0, { warna: KREM, tanpa: 'b' });
  // balkon tiap lantai: pelat krem, pagar putih, jendela biru
  for (let k = 0; k < 8; k++) {
    const y = M.hb - k * M.hf, m = .22;
    const balkon = (g, x0, x1) => { // g: bingkai fasad (z=0 di garis luar), x0..x1 rentang
      g.muka('balustrade', x0, x1, y - 1.0, y, -.12); g.segi('polos', [[x0, y, -.12], [x1, y, -.12], [x1, y, -.4], [x0, y, -.4]], { warna: LIS });
      g.kotak('polos', x0 - .001, x1 + .001, y - 1.62, y - 1.0, -t, m, { warna: KREM, bawah: true, tanpa: 'b' });
      g.kotak('polos', x0, x1, y - 1.85, y - 1.62, -t, m - .3, { warna: KREM2, bawah: true, tanpa: 'b' });
    };
    const kaca = (g, x0, x1, z) => { if (k < 8) g.muka('jendelaMenara', x0, x1, y - .02, y + 2.08, z); };
    const depan = f, blk = f.sub(0, 0, -d, 180);
    for (const g of [depan, blk]) for (const s of [-1, 1]) {
      const a = s < 0 ? -w - m : 11.7, e = s < 0 ? -11.7 : w + m; balkon(g, a, e);
      kaca(g, s < 0 ? -w + t + .4 : 12.2, s < 0 ? -12.2 : w - t - .4, g === depan ? -t * .55 + .03 : -t + .03);
    }
    for (const s of [-1, 1]) { // sisi samping: balkon membungkus, ada pilar vertikal di tengah
      const g = f.sub(s * w, 0, -d / 2, s * 90), h = d / 2;
      balkon(g, -h - m, -2.2); balkon(g, 2.2, h + m); kaca(g, -h + t + .4, -2.8, -t + .03); kaca(g, 2.8, h - t - .4, -t + .03);
    }
  }
  for (const s of [-1, 1]) f.sub(s * w, 0, -d / 2, s * 90).kotak('polos', -2.2, 2.2, dasar, 41.3, -t, .1, { warna: KREM, tanpa: 'b' });
  f.sub(0, 0, -d, 180).kotak('polos', -11.7, 11.7, dasar, 41.3, -t, 0, { warna: KREM, tanpa: 'b' });
  // bingkai cokelat + kisi putih
  const F = 10, L = 6.87, yF = 42.8, yL = 39.6;
  f.kotak('polos', -F, -L - .45, dasar, yF, 0, .85, { warna: COKELAT, tanpa: 'b' }); f.kotak('polos', L + .45, F, dasar, yF, 0, .85, { warna: COKELAT, tanpa: 'b' });
  f.kotak('polos', -L - .45, L + .45, yL + .45, yF, 0, .85, { warna: COKELAT, tanpa: 'bki', bawah: true });
  f.kotak('polos', -L - .45, -L, dasar, yL + .45, 0, .6, { warna: COKELAT2, tanpa: 'b' }); f.kotak('polos', L, L + .45, dasar, yL + .45, 0, .6, { warna: COKELAT2, tanpa: 'b' });
  f.kotak('polos', -L, L, yL, yL + .45, 0, .6, { warna: COKELAT2, tanpa: 'bki', bawah: true });
  f.muka('louver', -L, L, dasar, yL, .22);
  // lambang segi lima
  const e = (sx) => [[.31, 0], [.5, 0], [.69, 0], [.81, .045], [1, .63], [.5, 1], [0, .63], [.19, .045]].map(([u, v]) => [(u - .5) * 11.3 * sx, 24.9 + v * 10.7]);
  f.papan('polos', e(1), .3, .95, { warna: '#c9a266' }); f.muka('emblem', -5.65, 5.65, 24.9, 35.6, .97, { ulang: [1, 1] });
  // lantai atas putih dengan sirip
  f.kotak('polos', -w + .9, w - .9, 41.3, atas, -d + .9, -.6, { warna: PUTIH });
  for (const g of [f.sub(0, 0, -.6), f.sub(0, 0, -d + .9, 180)]) for (let x = -w + 2; x <= w - 1.9; x += 2.52) g.kotak('polos', x - .14, x + .14, 41.5, atas, 0, .22, { warna: '#fffaf0' });
  for (const s of [-1, 1]) { const g = f.sub(s * (w - .9), 0, -d / 2, s * 90); for (let x = -d / 2 + 2; x <= d / 2 - 1.9; x += 2.35) g.kotak('polos', x - .14, x + .14, 41.5, atas, 0, .22, { warna: '#fffaf0' }); }
  f.kotak('polos', -w - .2, w + .2, 41.05, 41.45, -d - .2, .2, { warna: KREM, bawah: true });
  // lis bertingkat yang melebar ke atas
  for (const [y0, y1, m, k] of [[atas, 45.2, .5, KREM], [45.2, 46.9, 1.25, KREM], [46.9, 48.5, 2, KREM], [48.5, 49.1, 2.25, LIS]]) f.kotak('polos', -w - m, w + m, y0, y1, -d - m, m, { warna: k, bawah: true });
  // atap dua tingkat
  const m = 2.1; f.limas('genteng', -w - m, w + m, -d - m, m, 49.1, 52.6, 3.4, 3.4, { warna: ATAP });
  f.kotak('polos', -w + 1.3, w - 1.3, 52.4, 53.3, -d + 1.3, -1.3, { warna: '#3a211e', tanpa: 'a' });
  const p = d / 2 - .4; f.limas('genteng', -w + .4, w - .4, -d + .4, -.4, 53.2, 61.8, p, p, { warna: ATAP, soffit: '#3a211e' });
  f.kotak('polos', -w + p + .2, w - p - .2, 61.6, 62.1, -d / 2 - .25, -d / 2 + .25, { warna: '#3a211e' });
  f.padat(-w, w, dasar, 49.1, -d, 0); f.padat(-F, F, dasar, yF, 0, .85); f.cembung([[-w - m, 49.1, m], [w + m, 49.1, m], [w + m, 49.1, -d - m], [-w - m, 49.1, -d - m], [-w + p, 61.8, -d / 2], [w - p, 61.8, -d / 2]]);
}

function podium(b, M) {
  const L = '#9d6640', L2 = '#84543a', z0 = -M.mundur, X = 41, S = 48, D = M.dalam, la = 1.5;
  // lantai panggung + tangga depan
  b.kotak('beton', -S, S, 0, la, z0 - D, z0 + .5, { padat: true, warna: '#e8dcc0' }); b.kotak('beton', -X, X, 0, la, z0 + .5, .4, { padat: true, warna: '#e8dcc0', tanpa: 'b' });
  b.kotak('beton', -7.6, 9.6, 0, la, .4, 9.6, { warna: '#e8dcc0', padat: true, tanpa: 'b' });
  for (let i = 0; i < 5; i++) b.kotak('beton', -9.6, 9.6, 0, la - (i + 1) * .25, 9.6 + i * .4, 10 + i * .4, { warna: '#efe5cd', tanpa: 'b' });
  b.cembung([[-9.6, 0, 9.4], [9.6, 0, 9.4], [9.6, 1.5, 9.4], [-9.6, 1.5, 9.4], [-9.6, 0, 11.9], [9.6, 0, 11.9]]);
  for (const s of [-1, 1]) { for (let i = 0; i < 5; i++) b.kotak('beton', s * 27 - 9, s * 27 + 9, 0, la - (i + 1) * .25, .4 + i * .4, .8 + i * .4, { warna: '#efe5cd', tanpa: 'b' }); b.cembung([[s * 27 - 9, 0, .2], [s * 27 + 9, 0, .2], [s * 27 + 9, 1.5, .2], [s * 27 - 9, 1.5, .2], [s * 27 - 9, 0, 2.7], [s * 27 + 9, 0, 2.7]]); }
  // dinding podium: kaca gelap di bawah, panel cokelat, kaca terang bertirai di atas, pilar menempel
  const dinding = (g, x0, x1) => { g.muka('jendelaPodium', x0, x1, la, 5.8, 0); g.kotak('polos', x0, x1, 5.8, 7.1, 0, .3, { warna: '#a87350', tanpa: 'b', bawah: true }); g.kotak('polos', x0, x1, 6.15, 6.75, .3, .38, { warna: L2, tanpa: 'b' }); g.muka('jendelaTirai', x0, x1, 7.1, 11, 0); };
  dinding(b.sub(0, 0, z0 - .02), -S + .6, S - .6); dinding(b.sub(0, 0, z0 - D, 180), -S + .6, S - .6);
  for (const s of [-1, 1]) dinding(b.sub(s * (S - .6), 0, z0 - D / 2, s * 90), -D / 2, D / 2);
  b.padat(-S + .6, S - .6, la, 11, z0 - D, z0);
  // portal pintu masuk: bidang cokelat bergaris putih, lambang dan nama emas
  const T = 1, pintu = b.sub(T, 0, z0 + .3); pintu.kotak('polos', -5.6, 5.6, la, 10.7, -.3, .5, { warna: '#5d3527', tanpa: 'b' });
  for (const [x0, x1, y0, y1] of [[-4.7, -4.6, la, 6.7], [4.6, 4.7, la, 6.7], [-4.7, 4.7, 6.6, 6.7]]) pintu.kotak('licin', x0, x1, y0, y1, .5, .55, { warna: '#efe6d8', tanpa: 'b' });
  pintu.muka('papanMenara', -4.4, 4.4, 6.85, 8.35, .53, { ulang: [1, 1] }); pintu.muka('emblem', -.75, .75, 8.45, 9.9, .55, { ulang: [1, 1] }); pintu.muka('jendelaPodium', -4.55, 4.55, la, 6.55, .53);
  // kanopi berlis tiga lapis dengan plafon terang dan bingkai gelap
  const kanopi = (x0, x1, za, zb, y0, y1, belakang) => {
    const t = y1 - y0, m = (k) => [x0 - k, x1 + k, za - (belakang ? k : 0), zb + k];
    for (const [a, e, k, w] of [[0, .28, -.55, L2], [.28, .5, -.25, '#b07a54'], [.5, .72, .05, L], [.72, 1, .4, L]]) { const [p, q, r, s] = m(k); b.kotak('polos', p, q, y0 + t * a, y0 + t * e, r, s, { warna: w, bawah: true, warnaAtas: '#8d7f6b', tanpa: belakang ? '' : 'b' }); }
    b.segi('polos', [[x0 + .8, y0 - .01, za], [x1 - .8, y0 - .01, za], [x1 - .8, y0 - .01, zb - .8], [x0 + .8, y0 - .01, zb - .8]], { warna: '#dcd6cc' });
    const n = Math.max(2, Math.round((x1 - x0) / 6.6)); for (let i = 0; i < n; i++) { const c0 = x0 + (x1 - x0) * (i + .5) / n, zc = (za + zb) / 2, r = Math.min(2, (zb - za) * .3); for (const [a, e, f, g] of [[-2.1, 2.1, -r, -r + .22], [-2.1, 2.1, r - .22, r], [-2.1, -1.88, -r, r], [1.88, 2.1, -r, r]]) b.kotak('polos', c0 + a, c0 + e, y0 - .06, y0 - .012, zc + f, zc + g, { warna: '#5a4a40', bawah: true, tanpa: 'a' }); }
  };
  kanopi(-S, S, z0 - D - .4, z0 + .6, 11, 12.64, true); kanopi(-X, X, z0 + .6, 0, 11, 12.64); kanopi(T - 8.2, T + 8.2, 0, 9.16, 10.2, 12.3);
  b.padat(-S, S, 11, 12.64, z0 - D, z0 + .6); b.padat(-X, X, 11, 12.64, z0 + .6, 0); b.padat(T - 8.2, T + 8.2, 10.2, 12.3, 0, 9.16);
  const kolom = (x, z, h, r = .72) => {
    b.kotak('polos', x - r - .12, x + r + .12, la, la + 1.9, z - r - .12, z + r + .12, { warna: '#d8b48d' }); b.kotak('polos', x - r, x + r, la + 1.9, h - 1.1, z - r, z + r, { warna: L });
    for (const [a, q] of [[0, z + r], [90, 0], [-90, 0]]) { const g = b.sub(x + (a ? Math.sign(a) * r : 0), 0, a ? z : q, a); for (const [u0, u1, v0, v1] of [[-.45, -.41, la + 2.3, h - 1.6], [.41, .45, la + 2.3, h - 1.6], [-.45, .45, la + 2.3, la + 2.34], [-.45, .45, h - 1.64, h - 1.6]]) g.kotak('licin', u0, u1, v0, v1, 0, .03, { warna: '#c08a62', tanpa: 'b' }); }
    b.kotak('polos', x - r - .1, x + r + .1, h - 1.1, h - .55, z - r - .1, z + r + .1, { warna: '#b8835c' }); b.kotak('polos', x - r - .3, x + r + .3, h - .55, h, z - r - .3, z + r + .3, { warna: '#a87350' }); b.padat(x - r, x + r, la, h, z - r, z + r);
  };
  for (const x of [10.3, 16.7, 23.2, 30.2, 37]) for (const s of [-1, 1]) { kolom(T * .8 + s * x, -1.4, 11); b.kotak('polos', T * .8 + s * x - .6, T * .8 + s * x + .6, la, 11, z0, z0 + .7, { warna: L, tanpa: 'b' }); }
  for (const s of [-1, 1]) { kolom(s * 46.9, z0 - .7, 11, .65); kolom(T + s * 5.4, 7.7, 10.2, .8); kolom(T + s * 5.4, 1.2, 10.2, .66); kolom(s * 46.6, z0 - D + .9, 11); }
}
