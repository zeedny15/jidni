// Tanah, jalan, sungai, lapangan, parkiran, dan perabot luar ruang.
import { MENARA } from './gedung/menara.js';

const lokal = (q) => q.map(([x, y]) => [x, -y]);                 // peta → kerangka dunia (arah 180: x timur, z selatan)
const jarakSeg = (px, py, [ax, ay], [bx, by]) => { const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(px - ax - t * dx, py - ay - t * dy); };

export function tanah(c, K) {
  const b = c.bingkai(0, 0, 180);
  b.datar('rumput', -4000, 4000, -4000, 4000, -.06, { warna: '#cfc6b2' });
  b.alas('beton', lokal(K.batas), 0, { warna: '#cfc9bd' });
  for (const h of K.hijau) b.alas('rumput', lokal(h.luar), .03, { lubang: h.lubang.map(lokal) });
  for (const p of K.parkir) b.alas('aspal', lokal(p), .045);
  // jalan
  for (const j of K.jalan) {
    const bahan = j.kelas === 'path' ? 'beton' : 'aspal', w = j.lebar / 2, y = j.kelas === 'tertiary' ? .07 : .05, t = j.titik;
    for (let i = 0; i < t.length - 1; i++) {
      const [ax, ay] = t[i], [bx, by] = t[i + 1], l = Math.hypot(bx - ax, by - ay); if (l < .05) continue; const nx = -(by - ay) / l * w, ny = (bx - ax) / l * w;
      b.alas(bahan, lokal([[ax + nx, ay + ny], [ax - nx, ay - ny], [bx - nx, by - ny], [bx + nx, by + ny]]), y);
    }
    for (const [x, yy] of t) b.alas(bahan, lokal(Array.from({ length: 12 }, (_, k) => [x + Math.cos(k / 6 * Math.PI) * w, yy + Math.sin(k / 6 * Math.PI) * w])), y);
    if (j.kelas === 'tertiary') garisPutus(b, t, y + .03);
  }
  // sungai Kali Kebon Agung (lebar ± 10,5 m dari panjang jembatan OSM) + tanggul
  for (const s of K.sungai) {
    const w = s.kelas === 'river' ? 5.2 : 1.6, t = s.titik;
    for (let i = 0; i < t.length - 1; i++) {
      const [ax, ay] = t[i], [bx, by] = t[i + 1], l = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / l, uy = (by - ay) / l;
      b.alas('air', lokal([[ax - uy * w, ay + ux * w], [ax + uy * w, ay - ux * w], [bx + uy * w, by - ux * w], [bx - uy * w, by + ux * w]]), .02);
      b.alas('air', lokal(Array.from({ length: 10 }, (_, k) => [ax + Math.cos(k / 5 * Math.PI) * w, ay + Math.sin(k / 5 * Math.PI) * w])), .02);
      const f = c.bingkai(ax, ay, 90 - Math.atan2(uy, ux) * 180 / Math.PI);  // +z searah aliran
      for (let d = 0; d < l; d += 3) for (const sisi of [-1, 1]) {
        const mx = ax + ux * (d + 1.5) + sisi * uy * w, my = ay + uy * (d + 1.5) - sisi * ux * w;
        if (K.jalan.some((j) => j.titik.some((q, k) => k && jarakSeg(mx, my, j.titik[k - 1], q) < j.lebar / 2 + 1.6))) continue;
        f.kotak('beton', sisi * w - .2, sisi * w + .2, 0, .55, d, Math.min(l, d + 3), { warna: '#b9b4a8', padat: true });
      }
    }
  }
  for (const p of K.kolam) { b.alas('air', lokal(p), .06); p.forEach((a, i) => { const e = p[(i + 1) % p.length], l = Math.hypot(e[0] - a[0], e[1] - a[1]); if (l < .3) return; const f = c.bingkai((a[0] + e[0]) / 2, (a[1] + e[1]) / 2, Math.atan2(-(e[1] - a[1]), e[0] - a[0]) * -180 / Math.PI + (0)); f.kotak('beton', -l / 2 - .8, l / 2 + .8, 0, .42, -.8, .8, { warna: '#c98468', padat: true }); }); }
  for (const p of K.renang) { b.alas('beton', lokal(p), .05, { warna: '#e9eef0' }); const m = p.reduce((a, q) => [a[0] + q[0] / p.length, a[1] + q[1] / p.length], [0, 0]); b.alas('airKolam', lokal(p.map(([x, y]) => [m[0] + (x - m[0]) * .9, m[1] + (y - m[1]) * .9])), .08); }
  for (const p of K.lapangan) { // lapangan tenis (OSM: pitch)
    b.alas('marka', lokal(p), .06, { warna: '#4d7f62' }); const m = p.reduce((a, q) => [a[0] + q[0] / p.length, a[1] + q[1] / p.length], [0, 0]);
    const s = (k, l) => p.map(([x, y]) => [m[0] + (x - m[0]) * k, m[1] + (y - m[1]) * l]); const g = (q) => q.forEach((a, i) => pita(b, a, q[(i + 1) % q.length], .06, .08, '#f2f2ee')); g(s(.72, .72));
  }
  // garis batas kampus (bukan model pagar: foto pagar belum ada)
  K.batas.forEach((a, i) => pita(b, a, K.batas[(i + 1) % K.batas.length], .12, .1, '#d9a441'));
}
function pita(b, [ax, ay], [bx, by], w, y, warna) { const l = Math.hypot(bx - ax, by - ay); if (l < .1) return; const nx = -(by - ay) / l * w, ny = (bx - ax) / l * w; b.alas('marka', lokal([[ax + nx, ay + ny], [ax - nx, ay - ny], [bx - nx, by - ny], [bx + nx, by + ny]]), y, { warna }); }
function garisPutus(b, t, y) { for (let i = 0; i < t.length - 1; i++) { const [a, d] = [t[i], t[i + 1]], l = Math.hypot(d[0] - a[0], d[1] - a[1]), p = (k) => [a[0] + (d[0] - a[0]) * k / l, a[1] + (d[1] - a[1]) * k / l]; for (let s = 1; s + 3 < l; s += 8) pita(b, p(s), p(s + 3), .08, y, '#efeee8'); } }

/** Lapangan upacara di depan Menara Wimaya (IMG_4341, IMG_4335, IMG_4365). */
export function plaza(c, K) {
  const w0 = c.bingkai(0, 0, 180), b = c.bingkai(...MENARA.asal, MENARA.arah); w0.alas('pavingAbu', lokal(K.plaza), .05);
  const X0 = -49, X1 = 32, Z0 = 13.5, Z1 = 60, R = 6, sudut = [[X0 + R, Z0 + R, 180], [X1 - R, Z0 + R, 270], [X1 - R, Z1 - R, 0], [X0 + R, Z1 - R, 90]];
  const tepi = (m) => sudut.flatMap(([x, z, a]) => Array.from({ length: 7 }, (_, k) => { const q = (a + k * 15) * Math.PI / 180; return [x + Math.cos(q) * (R - m), z + Math.sin(q) * (R - m)]; }));
  const luar = tepi(0), t = .14; b.prisma('beton', luar, 0, t, { warna: '#aeaba4', jala: true }); b.alas('pavingGelap', tepi(.35), t + .005, { uvLokal: true });
  // panel merah bergaris abu gelap seperti di video, dengan lajur abu terang di tengah
  const P = 9, x0 = X0 + 4.4, nx = 8, z0 = Z0 + 4.4, nz = 4, lx = (X1 - X0 - 8.8 - (nx - 1) * 1.6) / nx, lz = (Z1 - Z0 - 8.8 - (nz - 1) * 1.6) / nz;
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) b.datar((i + j) % 4 === 3 || j === 1 && i % 2 ? 'pavingAbu' : 'pavingMerah', x0 + i * (lx + 1.6), x0 + i * (lx + 1.6) + lx, z0 + j * (lz + 1.6), z0 + j * (lz + 1.6) + lz, t + .035);
  // patok hitam bertopi putih di tepi pulau
  const patok = (x, z) => { b.tabung('licin', x, z, t, 1.02, .085, .085, 8, { warna: '#1d1d1f' }); b.tabung('licin', x, z, 1.02, 1.2, .087, .087, 8, { warna: '#f1f0ea', tutup: true }); };
  for (let x = X0 + 6; x <= X1 - 5; x += 5) { patok(x, Z0 + 2.2); patok(x, Z1 - 2.2); } for (let z = Z0 + 7; z <= Z1 - 6; z += 5) { patok(X0 + 2.2, z); patok(X1 - 2.2, z); }
  // tiang bendera: posisi & tinggi (17 m) dari dua foto
  const [x, z] = [-2.2, 15]; b.kotak('beton', x - 1.6, x + 1.6, t, .5, z - 1.4, z + 1.4, { warna: '#e9e7e0', padat: true }); b.tabung('polos', x, z, .5, 17.2, .15, .08, 12, { warna: '#f4f4f2' }); b.tabung('licin', x, z, 17.2, 17.45, .13, .02, 8, { warna: '#e5e5e5' }); b.padat(x - .15, x + .15, .5, 17, z - .15, z + .15);
}

/** Parkiran di antara Giri Loka dan jalan utama (IMG_4538, IMG_4539). Mengembalikan titik pohon median. */
export function parkiran(c) {
  const b = c.bingkai(-91.3, 67.3, 183.1), pohon = [], semak = [], T = 40; // x kanan = timur, z = selatan
  for (const x of [-22.6, -7, 8.6, 24.2]) {
    const w = 1.25, z0 = -T, z1 = T - 3;
    b.prisma('beton', [[x - w, z0 + 1], [x - w * .4, z0], [x + w * .4, z0], [x + w, z0 + 1], [x + w, z1], [x - w, z1]], 0, .2, { warna: '#9b8f77', jala: true });
    b.datar('rumput', x - w + .2, x + w - .2, z0 + 1.2, z1 - .2, .21, { warna: '#c4b48c' });
    for (const s of [-1, 1]) { const f = b.sub(x + s * (w + .02), 0, (z0 + z1) / 2 + .5, s * 90), l = (z1 - z0 - 1) / 2; f.muka('kerb', -l, l, 0, .22, .1, { ulang: [l * 2, 1] }); f.segi('kerb', [[-l, .22, .1], [l, .22, .1], [l, .22, -.08], [-l, .22, -.08]], { uv: [[0, 0], [l * 2, 0], [l * 2, 1], [0, 1]] }); }
    for (let z = z0 + 3, i = 0; z < z1 - 1; z += 6.2, i++) { const [mx, , mz] = b.w(x, 0, z); pohon.push([mx, -mz, i % 4 === 0 ? 8.6 : 5.2 + (i * 37 % 10) * .22]); const [sx, , sz] = b.w(x + .2, 0, z + 2.8); if (i % 2) semak.push([sx, -sz, 1.5]); }
    // garis petak parkir, kedua sisi median
    for (const s of [-1, 1]) { if (Math.abs(x + s * 4) > 28) continue; for (let z = z0 + 4; z <= z1 - 2; z += 2.5) b.datar('marka', x + s * 3.8 - 2.4, x + s * 3.8 + 2.4, z - .06, z + .06, .075, { warna: '#eceae2' }); }
  }
  // panah arah di lajur
  for (const [x, s] of [[.8, 1], [16.4, -1], [-14.8, -1]]) for (const z of [-24, 14]) { b.datar('marka', x - .12, x + .12, z - 1.4, z + 1.4, .075, { warna: '#eceae2' }); const p = [[x - .5, z + s * 1.2], [x + .5, z + s * 1.2], [x, z + s * 2.5]]; b.alas('marka', p, .075, { warna: '#eceae2' }); }
  // lampu dua lengan di median, papan P biru, polisi tidur, kerucut
  for (const x of [-7, 8.6]) for (const z of [-30, -6, 18]) lampuGanda(b, x, z);
  const P = b.sub(8.6, 0, -T + 2.2); P.tabung('licin', .5, 0, .2, 2.9, .04, .04, 6, { warna: '#26282b' }); P.kotak('licin', .2, .8, 2.3, 3, -.03, .03, { warna: '#1f4fa0' });
  b.datar('polisiTidur', -14, -8.4, -T - 3.2, -T - 2.8, .08, { uv: [[0, 0], [5, 0], [5, 1], [0, 1]] });
  for (let i = 0; i < 5; i++) kerucut(b, 2.2 + i * 1.3, -T + 1);
  // tiang bendera putih beralas limas di dekat Giri Yasa/Giri Loka (letak perkiraan dari video)
  const [x, z] = [-22.6, 15]; b.limas('polos', x - 1, x + 1, z - 1, z + 1, .2, 1.5, .6, .6, { warna: '#f4f4f2' }); b.tabung('polos', x, z, 1.5, 17, .12, .06, 10, { warna: '#f6f6f4' }); b.padat(x - .8, x + .8, 0, 1.5, z - .8, z + .8);
  return { pohon, semak };
}
function lampuGanda(b, x, z) { b.tabung('logam', x, z, .2, 8, .09, .06, 8, { warna: '#cfd3d4' }); for (const s of [-1, 1]) { b.segi('logam', s > 0 ? [[x, 7.85, z + .04], [x + 2, 8.5, z + .04], [x + 2, 8.6, z + .04], [x, 8, z + .04]] : [[x - 2, 8.5, z + .04], [x, 7.85, z + .04], [x, 8, z + .04], [x - 2, 8.6, z + .04]], { warna: '#cfd3d4' }); b.kotak('logam', x + s * 2.3 - .42, x + s * 2.3 + .42, 8.5, 8.64, z - .16, z + .16, { warna: '#dfe3e4', bawah: true }); } b.padat(x - .1, x + .1, 0, 8, z - .1, z + .1); }
function kerucut(b, x, z) { b.kotak('licin', x - .2, x + .2, .05, .1, z - .2, z + .2, { warna: '#2a2a2c' }); b.tabung('licin', x, z, .1, .38, .15, .1, 9, { warna: '#e2571f' }); b.tabung('licin', x, z, .38, .52, .1, .075, 9, { warna: '#f4f1ea' }); b.tabung('licin', x, z, .52, .75, .075, .03, 9, { warna: '#e2571f' }); }

/** Jalan utama: kerb, median kecil, kerucut, lampu, polisi tidur (IMG_4541). */
export function jalanUtama(c) {
  const b = c.bingkai(-58.5, 24, 188); // z = ke selatan menuju Techno Park
  for (const z of [22, 52, 82, 112]) for (const s of [-1, 1]) { const x = s * 4.1 - 1; b.tabung('logam', x, z, 0, 7, .08, .05, 8, { warna: '#cfd3d4' }); b.kotak('logam', x - (s > 0 ? 1.6 : 0), x + (s > 0 ? 0 : 1.6), 6.9, 6.98, z - .04, z + .04, { warna: '#cfd3d4' }); b.kotak('logam', x - s * 1.8 - .35, x - s * 1.8 + .35, 6.86, 7, z - .13, z + .13, { warna: '#e2e5e6', bawah: true }); }
  for (const z of [66, 69, 72, 75]) kerucut(b, -.6, z);
  b.datar('polisiTidur', -3, 2, 14, 14.4, .085, { uv: [[0, 0], [6, 0], [6, 1], [0, 1]] });
  const r = b.sub(3.2, 0, 2); r.tabung('licin', 0, 0, 0, 2.5, .04, .04, 6, { warna: '#d6d8d8' }); r.sub(0, 2.75, 0, 180).segi('licin', [[0, -.45, .05], [.45, 0, .05], [0, .45, .05], [-.45, 0, .05]], { warna: '#e9a81d' }); r.sub(0, 2.75, 0).segi('licin', [[0, -.45, .05], [.45, 0, .05], [0, .45, .05], [-.45, 0, .05]], { warna: '#e9a81d' });
}

/** Penanda gerbang dan halte: patok netral saja, karena foto gerbang belum ada. */
export function gerbang(c, K) {
  for (const g of K.gerbang.filter((q) => q.kampus && q.x > -140)) { const b = c.bingkai(g.x, g.y, 7); for (const s of [-1, 1]) b.kotak('maket', s * 3.6 - .25, s * 3.6 + .25, 0, 2.4, -.25, .25, { padat: true }); }
}

/**
 * Pohon yang terlihat di foto/video tetapi tidak tertangkap raster kanopi. Posisi antar pohon diperkirakan:
 * deret lebat di dua sisi jalan utama (IMG_4541) dan deret di tepi barat lapangan (IMG_4365).
 */
export function pohonFoto(K) {
  const hasil = [], deret = ([ax, ay], [bx, by], jarak, geser, h) => { const l = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / l, uy = (by - ay) / l, n = Math.floor(l / jarak); for (let i = 0; i <= n; i++) { const g = ((i * 7919) % 13 / 13 - .5), d = i * jarak + g * jarak * .35, q = geser + g * 1.3; hasil.push([ax + ux * d - uy * q, ay + uy * d + ux * q, h * (.9 + ((i * 104729) % 17) / 17 * .22), 'rimbun', 1.02]); } };
  const A = [-61.5, 6], B = [-79, -114]; deret(A, B, 6.2, -7.2, 12.5); deret(A, B, 7.4, 7.4, 11.5); deret([-63, -4], [-79, -112], 9, -12.5, 11);
  deret([60, -44], [65, 1], 4.4, 0, 9.5); deret([57, -40], [61, 2], 5.2, 0, 10.5); deret([66, 6], [70, 24], 5, 0, 9); hasil.push([-36.5, 24.5, 6.5, 'rimbun', 1]);
  const jarak = (t, x, y, tutup) => { let d = 1e9; for (let i = 0; i < t.length - (tutup ? 0 : 1); i++) d = Math.min(d, jarakSeg(x, y, t[i], t[(i + 1) % t.length])); return d; }, didalam = (t, x, y) => { let q = false; for (let i = 0, j = t.length - 1; i < t.length; j = i++) if (t[i][1] > y !== t[j][1] > y && x < (t[j][0] - t[i][0]) * (y - t[i][1]) / (t[j][1] - t[i][1]) + t[i][0]) q = !q; return q; };
  return hasil.filter(([x, y]) => !K.gedung.some((g) => didalam(g.titik, x, y) || jarak(g.titik, x, y, true) < 1.6) && !K.jalan.some((j) => jarak(j.titik, x, y) < j.lebar / 2 + .7) && !didalam(K.plaza, x, y));
}
