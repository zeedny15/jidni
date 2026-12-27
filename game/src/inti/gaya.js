// Gaya berfoto: data sikap badan, tangan, dan jari untuk tiap gaya, lalu susunan berkelompoknya.
// Ruang badan: +x kiri, +y atas, +z depan. Ditulis untuk tangan kanan; "balik" mencerminkannya.
// Tangan: a, b = arah lengan atas dan bawah; W, J = titik pergelangan dan arah siku (tubuh acuan, bahu setinggi 1,42 m);
// F = arah jari, N = arah telapak, j = tekukan [jempol, telunjuk, tengah, manis, kelingking] dalam derajat, s = renggang telunjuk dan tengah.
const SAKU = { W: [-.205, .955, .085], J: [-.92, .05, -.45], F: [.10, -1, .16], N: [.95, 0, -.25], j: [20, 26, 28, 30, 32] };
const TURUN = { a: [-.17, -.985, .02], b: [-.10, -.97, .20], F: [-.02, -1, .10], N: [.95, 0, .1], j: [14, 16, 20, 24, 28] };
const PINGGANG = { W: [-.235, 1.045, .055], J: [-1, .05, -.42], F: [.62, -.42, .66], N: [.70, 0, -.70], j: [4, 18, 22, 26, 30] };
const kiri = (t) => { const x = (v) => v && [-v[0], v[1], v[2]]; return { ...t, a: x(t.a), b: x(t.b), W: x(t.W), J: x(t.J), F: x(t.F), N: x(t.N) }; };
/** Kaki: [x, z, arah telapak]. pg: geser pinggul [x, turun, z]; badan: derajat [pinggul, pinggang, dada] tiap sumbu x, y, z; kp: miring kepala. */
const TEGAK = { L: [.105, .035, 13], R: [-.115, -.03, -16] }, LEBAR = { L: [.175, .03, 18], R: [-.175, -.01, -20] };

export const GAYA = {
  damai: { kaki: TEGAK, pg: [.018, .010, 0], badan: { y: [-3, 1, 4], z: [-1.5, 1, 1] }, kp: -5, R: { a: [-.50, -.74, .42], b: [.12, .93, .34], F: [.04, 1, .04], N: [.10, .02, 1], j: [70, 3, 4, 104, 106], s: 9 }, L: kiri(SAKU) },
  duaDamai: { kaki: LEBAR, pg: [0, .016, 0], badan: { x: [0, 1, 3] }, kp: 4, R: { a: [-.60, -.68, .40], b: [.02, .94, .34], F: [-.10, 1, .04], N: [.10, .02, 1], j: [70, 3, 4, 104, 106], s: 9 }, L: kiri({ a: [-.60, -.68, .40], b: [.02, .94, .34], F: [-.10, 1, .04], N: [.10, .02, 1], j: [70, 3, 4, 104, 106], s: 9 }) },
  metal: { kaki: TEGAK, pg: [-.020, .010, 0], badan: { y: [4, 0, -4], z: [2, -1, -1] }, kp: 6, R: { a: [-.72, -.42, .46], b: [.10, .97, .18], F: [-.02, 1, .06], N: [.12, .02, 1], j: [66, 2, 104, 104, 4] }, L: kiri(PINGGANG) },
  jempol: { kaki: TEGAK, pg: [.016, .008, 0], badan: { y: [-5, -1, 2], z: [-1, 0, 1] }, kp: -3, R: { a: [-.26, -.90, .30], b: [.10, .46, .88], F: [.34, .02, .94], N: [.94, 0, -.34], j: [-26, 98, 102, 104, 106] }, L: kiri(SAKU) },
  silang: { kaki: LEBAR, pg: [0, .014, 0], badan: { x: [0, -2, -3] }, kp: 0, R: { W: [.085, 1.175, .235], J: [-.72, -.68, .12], F: [.90, .20, -.30], N: [-.18, -.12, -1], j: [16, 22, 24, 26, 28] }, L: kiri({ W: [.080, 1.215, .200], J: [-.72, -.68, .12], F: [.92, .06, -.18], N: [-.10, -.30, -1], j: [30, 40, 44, 48, 50] }) },
  saku: { kaki: TEGAK, pg: [.022, .010, 0], badan: { y: [6, 0, -3], z: [-2, 1, 1] }, kp: 3, R: SAKU, L: kiri(SAKU) },
  kepal: { kaki: LEBAR, pg: [0, .012, 0], badan: { x: [0, -2, -3], y: [0, 0, -5] }, kp: -3, R: { a: [-.34, .93, .16], b: [.10, .99, .06], F: [.06, 1, 0], N: [.1, 0, 1], j: [62, 100, 102, 104, 106] }, L: kiri(PINGGANG) },
  dadah: { kaki: TEGAK, pg: [-.018, .008, 0], badan: { y: [3, 0, -2], z: [1, 0, -1] }, kp: 5, ayun: 1, R: { a: [-.80, -.38, .40], b: [-.10, .97, .22], F: [-.12, 1, .04], N: [.06, 0, 1], j: [-6, 3, 4, 6, 9], s: 5 }, L: kiri(TURUN) },
  tunjuk: { kaki: LEBAR, pg: [0, .02, 0], badan: { y: [9, 2, 5], x: [0, 2, 3] }, kp: -5, R: { a: [-.10, -.30, .95], b: [.16, .12, .98], F: [.10, .04, 1], N: [.98, 0, -.10], j: [-20, 3, 98, 102, 104] }, L: kiri(SAKU) },
  pinggang: { kaki: LEBAR, pg: [.01, .012, 0], badan: { x: [0, -2, -2] }, kp: 0, R: PINGGANG, L: kiri(PINGGANG) },
  santai: { kaki: TEGAK, pg: [.020, .010, 0], badan: { y: [-4, 0, 3], z: [-1.6, 1, .6] }, kp: 3, R: TURUN, L: kiri(TURUN) },
  // berjongkok mengusap kucing; tangan kanannya diarahkan terpisah ke punggung kucing
  elus: { duduk: [0, .345, -.150], kaki: { L: [.165, .150, 18], R: [-.165, .105, -20] }, lutut: [.42, .55, .85], badan: { x: [22, 18, 10], y: [0, 3, 6] }, kp: -5, L: { lutut: [-.02, .03, .19], J: [.8, -.3, -.4], F: [-.30, -.72, .62], N: [-.3, -.6, -.7], j: [10, 24, 28, 32, 36] } },
  // barisan depan
  jongkok: { duduk: [0, .345, -.150], kaki: { L: [.175, .135, 20], R: [-.175, .125, -22] }, lutut: [.40, .55, .85], badan: { x: [16, 12, 6] }, kp: -4, R: { lutut: [.02, .055, .165], J: [-.8, -.3, -.4], F: [.10, .96, .26], N: [.10, -.1, 1], j: [70, 3, 4, 104, 106], s: 9 }, L: { lutut: [-.02, .03, .19], J: [.8, -.3, -.4], F: [-.30, -.72, .62], N: [-.3, -.6, -.7], j: [10, 24, 28, 32, 36] } },
  jongkokJempol: { duduk: [0, .345, -.150], kaki: { L: [.170, .120, 20], R: [-.180, .135, -22] }, lutut: [.40, .55, .85], badan: { x: [15, 11, 6], y: [0, 0, 5] }, kp: 5, R: { lutut: [.05, .075, .185], J: [-.8, -.3, -.4], F: [.60, .02, .80], N: [.80, 0, -.6], j: [-26, 98, 102, 104, 106] }, L: { lutut: [-.02, .03, .19], J: [.8, -.3, -.4], F: [-.30, -.72, .62], N: [-.3, -.6, -.7], j: [10, 24, 28, 32, 36] } },
  berlutut: { duduk: [0, .535, -.02], kaki: { L: [.145, .345, 6], R: [-.125, -.400, -4, 58, .165] }, lutut: [.16, .95, .35], lututR: [-.12, -.25, 1], badan: { x: [3, 5, 4], y: [-4, 0, 0] }, kp: 3, L: { lutut: [-.06, .085, .07], J: [.75, .1, -.65], F: [-.75, -.25, .62], N: [0, -1, -.2], j: [8, 16, 18, 20, 22] }, R: { a: [-.30, -.92, .10], b: [.20, -.72, .60], W: null, F: [.35, -.75, .55], N: [.4, -.55, -.75], j: [10, 18, 20, 22, 24] } },
  // melompat bersama
  lompatA: { naik: .52, sendi: { L: [14, 92, -26], R: [-6, 104, -30] }, badan: { x: [-4, -4, -6] }, kp: 0, R: { a: [-.52, .82, .16], b: [-.22, .96, .10], F: [-.12, 1, .02], N: [.1, 0, 1], j: [-4, 5, 6, 8, 10], s: 5 }, L: kiri({ a: [-.52, .82, .16], b: [-.22, .96, .10], F: [-.12, 1, .02], N: [.1, 0, 1], j: [-4, 5, 6, 8, 10], s: 5 }) },
  lompatB: { naik: .60, sendi: { L: [58, 74, -16], R: [-22, 96, -34] }, badan: { x: [2, 0, -4], y: [0, 0, -8] }, kp: -5, R: { a: [-.20, .96, .14], b: [.04, 1, .04], F: [.02, 1, 0], N: [.1, 0, 1], j: [62, 100, 102, 104, 106] }, L: kiri({ a: [-.85, -.30, .20], b: [-.60, .72, .30], F: [-.40, .9, .1], N: [.2, 0, 1], j: [0, 10, 12, 16, 20] }) },
  lompatC: { naik: .47, sendi: { L: [40, 20, -34], R: [40, 24, -34], buka: 34 }, badan: { x: [4, 4, 0] }, kp: 4, R: { a: [-.90, .34, .16], b: [-.70, .70, .12], F: [-.5, .86, .05], N: [.1, 0, 1], j: [70, 3, 4, 104, 106], s: 9 }, L: kiri({ a: [-.90, .34, .16], b: [-.70, .70, .12], F: [-.5, .86, .05], N: [.1, 0, 1], j: [70, 3, 4, 104, 106], s: 9 }) },
  // memegang senjata
  bahuSenjata: { kaki: LEBAR, pg: [0, .014, 0], badan: { x: [0, -1, -2], y: [-10, -3, -4] }, kp: 0, senjata: 1, R: { a: [-.42, -.84, .34], b: [.05, .92, .40], F: [.10, .30, .95], N: [.95, 0, -.10], j: [40, 74, 76, 78, 80] }, L: kiri(PINGGANG) },
  acungSenjata: { kaki: LEBAR, pg: [0, .02, 0], badan: { x: [0, -2, -4], y: [0, 0, -8] }, kp: -3, senjata: 1, R: { a: [-.46, .86, .20], b: [-.02, .99, .14], F: [.10, .20, .97], N: [.97, 0, -.05], j: [40, 74, 76, 78, 80] }, L: kiri(PINGGANG) },
  bawaBom: { kaki: LEBAR, pg: [0, .02, 0], badan: { x: [0, -1, -2], y: [0, 0, -6] }, kp: 0, R: { a: [-.36, -.86, .36], b: [-.10, .42, .90], F: [-.05, .34, .94], N: [.04, .93, -.34], j: [4, 30, 32, 34, 38] }, L: kiri(PINGGANG) },
};
GAYA.duaDamai.L.j = GAYA.duaDamai.R.j;
/** Hanya lengan kanan, untuk yang dibonceng. */
GAYA.boncengDamai = { tangan: true, R: { a: [-.62, -.66, .38], b: [-.06, .95, .30], F: [-.12, 1, .04], N: [.10, .02, 1], j: [70, 3, 4, 104, 106], s: 9 } };

/** Cerminkan gaya: tangan dan kaki bertukar sisi. */
const KACA = new Map(); export function cermin(g) {
  if (KACA.has(g)) return KACA.get(g); const k = (v) => v && [-v[0], v[1], -(v[2] ?? 0), ...v.slice(3)], q = { ...g, R: g.L && kiri(g.L), L: g.R && kiri(g.R), kp: -(g.kp ?? 0) }; if (g.kaki) q.kaki = { L: k(g.kaki.R), R: k(g.kaki.L) }; if (q.kaki) { q.kaki.L[1] = g.kaki.R[1]; q.kaki.R[1] = g.kaki.L[1]; q.kaki.L[2] = -g.kaki.R[2]; q.kaki.R[2] = -g.kaki.L[2]; }
  if (g.pg) q.pg = [-g.pg[0], g.pg[1], g.pg[2]]; if (g.sendi) q.sendi = { ...g.sendi, L: g.sendi.R, R: g.sendi.L }; if (g.badan) q.badan = { x: g.badan.x, y: g.badan.y?.map((v) => -v), z: g.badan.z?.map((v) => -v) }; if (g.lututR) { q.lututL = [-g.lututR[0], g.lututR[1], g.lututR[2]]; q.lututR = null; } for (const s of ['L', 'R']) { const a = g[s === 'L' ? 'R' : 'L']; if (a?.lutut) q[s] = { ...q[s], lutut: [-a.lutut[0], a.lutut[1], a.lutut[2]] }; } KACA.set(g, q); return q;
}

// gaya pribadi tiap tokoh saat berdiri bebas
const SENDIRI = { P1: 'silang', P2: 'jempol', P3: 'damai', P4: 'metal', P5: 'saku', P6: 'tunjuk', P7: 'kepal', P8: 'pinggang' };
/** Tempat berdiri tiap orang: x ke kanan layar, z ke arah kamera, h putaran badan (derajat, positif menghadap ke kanan layar), g gaya, c cermin. */
const S = (x, z, g, h = 0, c = false, L = {}) => ({ x, z, g, h, c, ...L });
export const SUSUNAN = [
  { id: 'bebas', nama: 'Gaya bebas', susun: (n) => { const D = [S(0, .64, 'jongkok', 0), S(-.76, .56, 'berlutut', 9), S(.76, .56, 'jongkokJempol', -9, true)], B = [S(-.38, -.30, null, 3), S(.38, -.30, null, -3), S(-1.22, -.16, null, 9), S(1.22, -.16, null, -9)]; return n < 4 ? [S(0, .1, null), S(-.66, 0, null, 5), S(.66, 0, null, -5)] : [B[0], B[1], D[0], D[1], D[2], B[2], B[3], S(0, -.88, null)]; } },
  { id: 'rangkul', nama: 'Rangkulan', susun: (n) => { const u = [0, -1, 1, -2, 2, -3, 3, -4].slice(0, n), kr = Math.min(...u), kn = Math.max(...u); return u.map((i) => S(i * .435, (i % 2 ? -.06 : .05) + i * i * .030, 'santai', -i * 5, i > 0, { u: i, rangkul: i % 2 ? [false, false] : [i > kr, i < kn], luar: i === kr || i === kn })); } },
  { id: 'keren', nama: 'Keren', susun: (n) => [S(0, .75, 'silang'), S(-.72, .30, 'saku', 14), S(.72, .30, 'pinggang', -14), S(-1.36, -.18, 'silang', 20), S(1.36, -.18, 'saku', -20, true), S(-.40, -.62, 'pinggang', 6), S(.40, -.62, 'silang', -6), S(1.06, -.80, 'pinggang', -12)].slice(0, n) },
  { id: 'lompat', nama: 'Lompat', susun: (n) => [S(0, .45, 'lompatA', 0, false, { t: .08 }), S(-.95, .10, 'lompatB', 8, false, { t: -.05 }), S(.95, .10, 'lompatC', -8, false, { t: .02 }), S(-1.80, -.10, 'lompatC', 12, true, { t: .06 }), S(1.80, -.10, 'lompatB', -12, true, { t: -.08 }), S(-.52, -.80, 'lompatA', 4, true, { t: .16 }), S(.52, -.80, 'lompatB', -4, true, { t: .12 }), S(1.40, -.95, 'lompatA', -10, false, { t: -.02 })].slice(0, n) },
  { id: 'senjata', nama: 'Siap tempur', senjata: true, susun: (n) => [S(0, .70, 'x'), S(-.92, .28, 'x', 10), S(.92, .28, 'x', -10), S(-1.75, -.15, 'x', 18), S(1.75, -.15, 'x', -18), S(-.52, -.70, 'x', 5), S(.52, -.70, 'x', -5), S(1.38, -.90, 'x', -12)].slice(0, n) },
  { id: 'selfie', nama: 'Selfie', selfie: true, susun: (n, tegak) => (tegak ? [S(-.10, .50, 'selfie', 4), S(.24, .10, 'damai', -8, true), S(-.32, -.18, 'damai', 8), S(.12, -.52, 'duaDamai', 0), S(.54, -.66, 'metal', -10, true), S(-.62, -.90, 'jempol', 10), S(-.20, -1.20, 'kepal', 0), S(.26, -1.50, 'damai', -4, true)] : [S(-.31, .46, 'selfie', 12), S(.03, .20, 'damai', 0), S(.50, .16, 'damai', -14, true), S(-.96, -.12, 'jempol', 22), S(.98, .02, 'metal', -22, true), S(.30, -.32, 'duaDamai', -6), S(1.00, -.44, 'kepal', -18, true), S(-.60, -.56, 'damai', 12)]).slice(0, n) },
];
/** Gaya untuk tokoh id di tempat s. */
export const gayaUntuk = (id, s) => { const g = GAYA[s.g ?? SENDIRI[id]] ?? GAYA.santai; return s.c ? cermin(g) : g; };
/** Sikap memegang senjata andalan. Pembidik memakai sikap bidik biasa, sedikit menyamping supaya senjatanya kelihatan. */
export const TEMPUR = { roket: { pose: 'roket', h: 38 }, palu: { g: 'bahuSenjata' }, busur: { pose: 'busur', h: 52 }, bom: { g: 'bawaBom', bom: true }, laser: { g: 'silang', mata: true }, blaster: { pose: 'blaster', h: 30 }, pedang: { g: 'acungSenjata' } };
