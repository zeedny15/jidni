// Gedung tanpa foto: hanya tapak asli + tinggi terukur + warna atap dari satelit. Tidak ada fasad karangan.
import { Cetak } from './cetak.js';

const terang = ([r, g, b], k = 1.12) => '#' + [r, g, b].map((v) => Math.min(255, Math.round(v * k)).toString(16).padStart(2, '0')).join('');
const LUAR = ['#d6cfc2', '#cdc8bf', '#dcd5c9', '#c9c5be', '#d9d2c0'];
export function massa(bahan, K, UK = 170) {
  const sel = new Map();
  const ambil = (x, y, t) => { const k = `${t}${Math.floor(x / UK)},${Math.floor(y / UK)}`; if (!sel.has(k)) sel.set(k, new Cetak(bahan)); return sel.get(k); };
  for (const g of K.gedung) {
    if (g.khusus) continue;
    const m = g.titik.reduce((a, q) => [a[0] + q[0] / g.titik.length, a[1] + q[1] / g.titik.length], [0, 0]), c = ambil(m[0], m[1], g.dalam ? 'd' : 'l'), b = c.bingkai(0, 0, 180), P = (q) => q.map(([x, y]) => [x, -y]);
    const atap = g.atap ? terang(g.atap) : g.dalam ? '#c4b8ab' : '#b9a798';
    b.prisma('maket', P(g.titik), 0, g.tinggi, { warna: g.dalam ? '#e3e6ea' : LUAR[g.id % 5], warnaAtas: atap, atas: 'polos', lubang: g.lubang?.map(P), jala: true });
    if (g.dalam && g.tinggi > 6) b.prisma('polos', P(g.titik), g.tinggi, g.tinggi + .5, { warna: '#cfd3d8', tanpaAtap: true, lubang: g.lubang?.map(P) });
  }
  return [...sel.values()];
}
