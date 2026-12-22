// Gedung yang belum ada foto fasadnya: tapak asli + tinggi terukur + warna atap dari satelit.
// Gedung kampus dibiarkan berdinding polos (tanpa fasad karangan). Rumah di luar kampus memakai jendela umum.
import { Cetak } from './cetak.js';

const { cos, sin, abs, min, max, PI, round, floor } = Math, terang = ([r, g, b], k = 1.12) => '#' + [r, g, b].map((v) => min(255, round(v * k)).toString(16).padStart(2, '0')).join('');
const LUAR = ['#d9cfbd', '#cfc8bb', '#e0d6c4', '#c7c9c4', '#dccfae', '#d3b9a0', '#c9d2cf'], GENTENG = ['#a6553c', '#96503f', '#b8623f', '#8a4a3c', '#a96a4c'];
/** Kotak pembatas berputar terkecil: [pusat x, y, sudut, panjang u, panjang v]. */
export function kotakPutar(t) { let b = null; for (let d = 0; d < 90; d += 1) { const a = d * PI / 180, c = cos(a), s = sin(a), u = t.map(([x, y]) => x * c + y * s), v = t.map(([x, y]) => -x * s + y * c), U = max(...u) - min(...u), W = max(...v) - min(...v); if (!b || U * W < b[5]) { const p = (max(...u) + min(...u)) / 2, q = (max(...v) + min(...v)) / 2; b = [p * c - q * s, p * s + q * c, d, U, W, U * W]; } } return b; }
export function massa(bahan, K, sudah, UK = 170) {
  const sel = new Map(), ambil = (x, y, t) => { const k = `${t}${floor(x / UK)},${floor(y / UK)}`; if (!sel.has(k)) { const c = new Cetak(bahan); c.isi = []; sel.set(k, c); } return sel.get(k); };
  for (const g of K.gedung) {
    if (sudah.has(g.id)) continue; const m = g.titik.reduce((a, q) => [a[0] + q[0] / g.titik.length, a[1] + q[1] / g.titik.length], [0, 0]), c = ambil(m[0], m[1], g.dalam ? 'd' : 'l'), b = c.bingkai(0, 0, 180), P = (q) => q.map(([x, y]) => [x, -y]);
    const awal = new Map([...c.ember].map(([k, e]) => [k, e.i.length])), j0 = c.jala.i.length, c0 = c.cembungFisika.length, [cx, cy, d, U, W, L] = kotakPutar(g.titik), luas = g.luas ?? L, limas = !g.lubang && luas / L > .88 && min(U, W) < 30 && g.tinggi < 21, lt = max(1, round(g.tinggi / 3.4)), r = limas ? min(3.6, min(U, W) * .24) : 0, H = limas ? max(2.6, g.tinggi - r * .55) : g.tinggi;
    const atap = g.dalam ? (g.atap ? terang(g.atap) : '#a59a90') : limas ? GENTENG[g.id % 5] : g.atap ? terang(g.atap) : '#a89b90', w = g.dalam ? '#e6e3dc' : LUAR[g.id % 7];
    b.prisma(g.dalam ? 'garisLantai' : 'jendelaRumah', P(g.titik), 0, H, { warna: w, warnaAtas: atap, atas: 'polos', lubang: g.lubang?.map(P), jala: true, tanpaAtap: limas, v0: 0 });
    if (limas) { const f = c.bingkai(cx, cy, 90 - d), o = g.dalam ? 1.1 : .7, x = W / 2 + o, z = U / 2 + o, s = min(x, z); f.limas('genteng', -x, x, -z, z, H - .08, H + r + .5, x > z ? s * .8 : s, x > z ? s : s * .8, { warna: atap, soffit: '#cfc9bd', padat: true }); } else b.prisma('polos', P(g.titik), H, H + .55, { warna: g.dalam ? '#d6d3cb' : w, tanpaAtap: true, lubang: g.lubang?.map(P) });
    c.isi.push({ g, jala: [j0, c.jala.i.length], cembung: [c0, c.cembungFisika.length], rentang: [...c.ember].map(([k, e]) => [k, awal.get(k) ?? 0, e.i.length]).filter(([, a, e]) => e > a) });
  }
  return [...sel.values()];
}
