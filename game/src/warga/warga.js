// Kehidupan kampus: kelompok yang duduk dan mengobrol, orang yang berlalu-lalang, lalu panik saat ada serangan dan kembali tenang.
import * as THREE from 'three';
import { GERAK, muatWarga, Rombongan } from './tubuh.js';
import { acak, didalam, Petak } from './petak.js';
import { MENARA } from '../dunia/gedung/menara.js';

const { min, max, hypot, atan2, sin, cos, floor, PI, exp, abs } = Math, lur = (a) => atan2(sin(a), cos(a)), halus = (x) => { x = min(1, max(0, x)); return x * x * (3 - 2 * x); };
const O = MENARA.asal, A = MENARA.arah * PI / 180, lapangan = (x, z) => [O[0] - cos(A) * x + sin(A) * z, -(O[1] + sin(A) * x + cos(A) * z)];
const BANGUN = { tepi: 'bangunTepi', tepiNgobrol: 'bangunTepi', tepiPonsel: 'bangunTepi', sila: 'bangunSila', silaNgobrol: 'bangunSila', silaPonsel: 'bangunSila', simpuh: 'bangunSimpuh' };
const RAGAM = { tepi: ['tepi', 'tepiNgobrol', 'tepiNgobrol', 'tepiPonsel'], sila: ['sila', 'silaNgobrol', 'silaNgobrol', 'silaPonsel'], simpuh: ['simpuh'], diam: ['diam', 'ngobrol', 'ngobrol', 'ponsel'] };
const BAJU = [['#d8d3c6', '#1f2a3d', '#7b2d2c', '#3f5d49', '#2b2d31', '#8a8f93', '#b5793a', '#23507a', '#5a3a5c', '#e3ded2'], ['#c7a79c', '#8c9a84', '#b9a7bf', '#d9cdb6', '#4c5a72', '#86454a', '#2f3b3a', '#a7b4bd', '#c08a5a', '#3a2f3d']], CELANA = ['#39455f', '#2a3040', '#1f2024', '#5e5546', '#7b6f5c', '#30363a', '#4a5a78'], HIJAB = ['#b98f88', '#59697a', '#36333b', '#c9b79c', '#7a5160', '#93a08f', '#22232a', '#d6cdc2', '#6b4a3a'], KULIT = ['#c99b78', '#bd8d69', '#d4a988', '#b07f5c', '#dab596'];
const _c = new THREE.Color(), warna = (h, g = 1) => { _c.set(h); return [_c.r * g, _c.g * g, _c.b * g]; };

export class Warga {
  constructor({ scene, F, K, D, badan, sentuh }) {
    Object.assign(this, { scene, F, K, D, sentuh }); this.G = new Petak(F, K, badan); this.orang = []; this.kelompok = []; this.waktu = 0; this.bahayaAktif = []; this.ramai = 0; this.panik = 0; this.R = acak(20261223); this.tujuan = []; this.antreMedan = [];
  }
  async muat(dasar) { this.data = await muatWarga(dasar); this.gambarnya = new Rombongan(this.scene, this.data); this.susun(); return this; }
  pilih(a) { return a[floor(this.R() * a.length)]; }
  buat({ jk, x, z, hadap, dasar = 'diam', bangku = null, jalan = false }) {
    const R = this.R; jk ??= R() < .5 ? 'L' : 'P'; const lama = R(), bentuk = jk === 'L' ? floor(R() * 3) : lama < .30 ? 3 : lama < .62 ? 4 : lama < .82 ? 5 : 6, B = this.data.bentuk[bentuk]; if (B.rok && dasar === 'sila') dasar = 'simpuh'; if (!B.rok && jk === 'P' && dasar === 'sila' && R() < .45) dasar = 'simpuh';
    const pola = [0, 0, 0, 0, 1, 2, 2, 3, 4][floor(R() * 9)], w = new Float32Array([...warna(this.pilih(BAJU[jk === 'L' ? 0 : 1]), .8 + R() * .4), pola === 4 && jk === 'P' ? 3 : pola, ...warna(this.pilih(CELANA), .75 + R() * .5), jalan ? +(R() < .75) : +(R() < .25), ...warna(this.pilih(KULIT), .92 + R() * .16), 0, ...warna(this.pilih(HIJAB)), 0]);
    const o = { id: this.orang.length, bentuk, rok: B.rok, jk, w, skala: (jk === 'L' ? .97 : .96) + R() * .09, x, z, y: this.G.tinggi(x, z), hadap, st: jalan ? 'jalan' : 'santai', dasar, bangku, asal: { x, z, hadap }, kl: GERAK.diam, nk: 'diam', fase: R(), cepat: .9 + R() * .22, lebur: 0, r0: 0, ra: 0, rb: 0, mix: 0, v: 0, jejak: [], laju: (B.rok ? 3.7 : 4.3) + R() * 1.1, sisi: (R() - .5) * 1.7, t: R() * 8, acak: R(), jalan, vx: 0, vz: 0, takut: 99 };
    if (!jalan) this.mainkan(o, this.pilih(RAGAM[dasar]), { fase: R(), lebur: 0 }); else this.mainkan(o, 'jalan', { fase: R(), lebur: 0 }); this.orang.push(o); return o;
  }
  mainkan(o, nama, { fase = 0, lebur = .28, laju = 1, mundur = false } = {}) { o.r0 = o.mix > .5 ? o.rb : o.ra; o.lebur = o.lamaLebur = lebur; o.kl = GERAK[nama]; o.nk = nama; o.fase = fase; o.kali = laju * (o.kl.ulang ? o.cepat : 1); o.mundur = mundur; o.selesai = false; o.w[11] = nama.endsWith('onsel') ? 1 : 0; }

  // ---------- tempat berkumpul ----------
  susun() {
    const { K, G, R } = this, ada = [], muat = (x, z, r) => { for (const [a, b] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]]) { const i = G.indeks(x + a, z + b); if (i < 0 || !G.biaya[i] || G.jenis[i] === 5) return false; } return true; }, jauh = (x, z, d) => ada.every((q) => hypot(q[0] - x, q[1] - z) > d);
    this.bangku = []; const taruh = (jenis, x, z, hadap) => { ada.push([x, z]); const k = { x, z, jenis, orang: [] }; this.kelompok.push(k); const tambah = (q) => { const o = this.buat(q); o.kelompok = k; k.orang.push(o); return o; };
      if (jenis === 'lingkar') { const n = 3 + floor(R() * 3), r = .72 + n * .10, a0 = R() * 6.28; for (let i = 0; i < n; i++) { const a = a0 + i / n * 6.28 + (R() - .5) * .25, q = r * (.93 + R() * .16); tambah({ x: x + sin(a) * q, z: z + cos(a) * q, hadap: a + PI + (R() - .5) * .3, dasar: 'sila' }); } }
      if (jenis === 'berdiri') { const n = 2 + floor(R() * 3), r = .48 + n * .07, a0 = R() * 6.28; for (let i = 0; i < n; i++) { const a = a0 + i / n * 6.28 + (R() - .5) * .3; tambah({ x: x + sin(a) * r, z: z + cos(a) * r, hadap: a + PI + (R() - .5) * .4 }); } }
      if (jenis === 'dinding') { const n = 1 + floor(R() * 3), tx = cos(hadap), tz = -sin(hadap); for (let i = 0; i < n; i++) { const s = (i - (n - 1) / 2) * .92; tambah({ x: x + tx * s, z: z + tz * s, hadap: hadap + (R() - .5) * .5, dasar: 'sila' }); } }
      if (jenis === 'bangku') { const b = { x, z, hadap, y: G.tinggi(x, z), hilang: false, w: 1.75 }; this.bangku.push(b); const n = 1 + floor(R() * 2.6), tx = cos(hadap), tz = -sin(hadap), fx = sin(hadap), fz = cos(hadap); for (let i = 0; i < n; i++) { const s = n === 1 ? (R() - .5) * .8 : (i - (n - 1) / 2) * .56; tambah({ x: x + tx * s + fx * .17, z: z + tz * s + fz * .17, hadap: hadap + (R() - .5) * .3, dasar: 'tepi', bangku: b }); } if (R() < .4) tambah({ x: x + tx * (R() - .5) + fx * 1.35, z: z + tz * (R() - .5) + fz * 1.35, hadap: hadap + PI + (R() - .5) * .3 }); }
    };
    // Lapangan Menara: ruang luas, paling ramai
    const L = [['lingkar', -38, 24], ['lingkar', -29, 46], ['lingkar', -18, 27], ['lingkar', -9, 48], ['lingkar', 2, 32], ['lingkar', 21, 26], ['lingkar', 24, 44], ['berdiri', -34, 36], ['berdiri', -12, 38], ['berdiri', 9, 22], ['berdiri', 12, 43], ['berdiri', -22, 53], ['berdiri', 25, 34], ['lingkar', -42, 52], ['bangku', -40, 18, 1], ['bangku', -30, 18, 1], ['bangku', -16, 18, 1], ['bangku', 12, 18, 1], ['bangku', 22, 18, 1], ['bangku', -36, 56, 0], ['bangku', -14, 56, 0], ['bangku', 0, 56, 0],
      ['lingkar', -33, 30], ['lingkar', -24, 38], ['berdiri', -40, 44], ['lingkar', -4, 26], ['berdiri', -6, 34], ['lingkar', 7, 50], ['berdiri', 17, 38], ['lingkar', 16, 21], ['berdiri', -28, 25], ['lingkar', -14, 33], ['berdiri', 3, 43], ['lingkar', 26, 52], ['berdiri', 20, 54], ['bangku', 28, 40, 0], ['berdiri', -45, 30], ['lingkar', -30, 53]];
    for (const [j, x, z, s] of L) { const [a, b] = lapangan(x + (j === 'bangku' ? 0 : (R() - .5) * 4), z + (j === 'bangku' ? 0 : (R() - .5) * 3)), h = (() => { const p = lapangan(x, z), q = lapangan(x, z + (s ? 1 : -1)); return atan2(q[0] - p[0], q[1] - p[1]); })(); if (muat(a, b, 1.5)) taruh(j, a, b, h); }
    // di depan gedung, menempel dinding, dan di bawah pohon
    const calon = []; for (const g of K.gedung) { const t = g.titik, c = t.reduce((a, q) => [a[0] + q[0] / t.length, a[1] + q[1] / t.length], [0, 0]); if (!didalam(K.batas, c[0], c[1])) continue; for (let i = 0; i < t.length; i++) { const a = t[i], b = t[(i + 1) % t.length], l = hypot(b[0] - a[0], b[1] - a[1]); if (l < 5) continue; let nx = (b[1] - a[1]) / l, ny = -(b[0] - a[0]) / l; if (didalam(t, (a[0] + b[0]) / 2 + nx * .6, (a[1] + b[1]) / 2 + ny * .6)) { nx = -nx; ny = -ny; } for (let s = 2.5; s < l - 2; s += 4.5) calon.push([a[0] + (b[0] - a[0]) * s / l, a[1] + (b[1] - a[1]) * s / l, nx, ny, g.nama || g.khusus ? 1 : .45]); } }
    for (let i = calon.length - 1; i > 0; i--) { const j = floor(R() * (i + 1)); [calon[i], calon[j]] = [calon[j], calon[i]]; } let n = 0; for (const [x, y, nx, ny, p] of calon) { if (n >= 135) break; if (R() > p) continue; const j = this.pilih(['dinding', 'dinding', 'bangku', 'bangku', 'berdiri', 'berdiri', 'lingkar']), d = { dinding: 1.6, bangku: 1.9, berdiri: 3.2, lingkar: 3.4 }[j], a = x + nx * d, b = -(y + ny * d); if (!jauh(a, b, 7) || !muat(a, b, j === 'dinding' ? .2 : 1.2) || !muat(a + nx * 2.5, b - ny * 2.5, 1)) continue; const X = j === 'dinding' ? this.rapat(a, b, -nx, ny) : [a, b]; if (!X) continue; taruh(j, X[0], X[1], atan2(nx, -ny)); n++; }
    const ph = this.D.pohon.daftar.filter((q) => q.h > 5 && didalam(K.batas, q.x, q.y)); for (let i = 0, m = 0; i < ph.length * 2 && m < 60; i++) { const q = this.pilih(ph), a = R() * 6.28, j = R() < .55 ? 'lingkar' : R() < .5 ? 'bangku' : 'berdiri', d = j === 'bangku' ? 1.3 : 2, x = q.x + sin(a) * d, z = -q.y + cos(a) * d; if (!jauh(x, z, 8) || !muat(x, z, 1.3)) continue; taruh(j, x, z, a); m++; }
    // tujuan orang yang berjalan
    const T = K.gedung.filter((g) => (g.nama || g.khusus) && didalam(K.batas, g.titik[0][0], g.titik[0][1])).map((g) => g.titik.reduce((a, q) => [a[0] + q[0] / g.titik.length, a[1] + q[1] / g.titik.length], [0, 0])); const tj = this.tujuan; for (const [x, y] of T) { const i = G.dekat(x, -y, 60); if (i < 0) continue; const [a, b] = G.titik(i); if (tj.every((q) => hypot(q.x - a, q.z - b) > 34) && tj.length < 18) tj.push({ nama: 't' + tj.length, x: a, z: b }); } for (const [x, z] of [lapangan(-20, 34), lapangan(18, 36), [215, 48], [-90, -70]]) tj.push({ nama: 't' + tj.length, x, z }); this.antreMedan = tj.slice();
    const bebas = []; for (let i = 0; i < G.biaya.length; i++) if (G.biaya[i] === 1 || G.jenis[i] === 1 && G.biaya[i] === 2) bebas.push(i); const M0 = G.medanKe('t0', tj[0].x, tj[0].z); this.petakJalan = bebas.filter((i) => M0.arah[i] >= 0); for (let i = 0; i < 130; i++) { const [x, z] = G.titik(this.pilih(this.petakJalan)); this.buat({ x, z, hadap: R() * 6.28, jalan: true }); }
    this.buatBangku();
  }
  /** Geser ke arah dinding sampai punggung hampir menempel. */
  rapat(x, z, dx, dz) { const F = this.F, r = new F.RAPIER.Ray({ x, y: .5, z }, { x: dx, y: 0, z: dz }), h = F.dunia.castRay(r, 3, true); if (!h || h.timeOfImpact < .3) return null; const t = h.timeOfImpact - .38; return [x + dx * t, z + dz * t]; }
  buatBangku() {
    const kotak = (x, y, z, a, b, c, w) => { const g = new THREE.BoxGeometry(a, b, c).toNonIndexed(); g.translate(x, y, z); const n = g.attributes.position.count, k = new Float32Array(n * 3); for (let i = 0; i < n; i++) k.set(w, i * 3); g.setAttribute('color', new THREE.BufferAttribute(k, 3)); g.deleteAttribute('uv'); return g; }, kayu = [.36, .22, .13], besi = [.05, .055, .06], B = []; for (let i = 0; i < 4; i++) B.push(kotak(0, .43, -.17 + i * .11 - .01, 1.75, .035, .095, kayu.map((v) => v * (.9 + (i * 7 % 5) * .05)))); for (let i = 0; i < 3; i++) B.push(kotak(0, .60 + i * .12, -.245 - i * .025, 1.75, .095, .03, kayu.map((v) => v * (1 - i * .06)))); for (const s of [-.72, .72]) { B.push(kotak(s, .21, .14, .05, .42, .05, besi), kotak(s, .42, -.21, .05, .84, .05, besi), kotak(s, .39, -.03, .05, .04, .40, besi), kotak(s, .62, .0, .05, .04, .42, besi), kotak(s, .52, .17, .04, .22, .04, besi)); }
    const n = B.reduce((a, g) => a + g.attributes.position.count, 0), p = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3); let o = 0; for (const g of B) { p.set(g.attributes.position.array, o); N.set(g.attributes.normal.array, o); C.set(g.attributes.color.array, o); o += g.attributes.position.count * 3; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3));
    const m = this.meshBangku = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .62 }), this.bangku.length); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; this.scene.add(m); this.tulisBangku(); for (const b of this.bangku) this.padatkan(b);
  }
  padatkan(b) { const R = this.F.RAPIER; b.jenis = 'tanah'; this.F.statis(R.ColliderDesc.cuboid(b.w / 2, .22, .2).setTranslation(b.x, b.y + .22, b.z).setRotation({ x: 0, y: sin(b.hadap / 2), z: 0, w: cos(b.hadap / 2) }), b); }
  tulisBangku() { const M = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0); this.bangku.forEach((b, i) => { this.meshBangku.setMatrixAt(i, M.compose(p.set(b.x, b.y, b.z), q.setFromAxisAngle(Y, b.hadap), s.setScalar(b.hilang ? 0 : 1))); }); this.meshBangku.instanceMatrix.needsUpdate = true; }

  // ---------- panik ----------
  /** Ada serangan di (x,z). r: seberapa jauh orang ketakutan; R: jari-jari ledakan yang bisa menjatuhkan. */
  bahaya(x, z, r, R = 0) {
    this.bahayaAktif.push({ x, z, r, t: 0 }); if (this.bahayaAktif.length > 24) this.bahayaAktif.shift();
    if (R) { let kena = false; for (const b of this.bangku) if (!b.hilang && hypot(b.x - x, b.z - z) < R * .9) { b.hilang = true; this.F.cabut(b); this.saatBangkuHancur?.(b, x, z); kena = true; } if (kena) this.tulisBangku(); }
    for (const o of this.orang) { const d = hypot(o.x - x, o.z - z); if (d > r) continue; const lama = o.takut; o.takut = 0; o.bx = x; o.bz = z; if (o.tepi) { o.tepi = false; o.batas = o.batas0; o.sabar = o.sabar0; } if (R && d < R * 1.7 && o.st !== 'jatuh' && !o.naik) { this.lempar(o, x, z, (1 - d / (R * 1.7)) * 9 + 2.5); continue; } if (o.st === 'santai' || o.st === 'jalan' || o.st === 'henti' || o.st === 'kembali' || o.st === 'duduk') { if (!(o.reaksi > 0)) o.reaksi = lama < 6 ? .1 + Math.random() * .3 : .10 + d * .010 + Math.random() * .55; } else if (o.st === 'ringkuk' && d < 9) this.lari(o); }
  }
  lempar(o, x, z, v) { const l = hypot(o.x - x, o.z - z) || 1; o.vx = (o.x - x) / l * v; o.vz = (o.z - z) / l * v; o.hadap = atan2(o.vx, o.vz); this.tapak(o); o.st = 'jatuh'; o.t = 1 + Math.random() * 1.4; o.reaksi = 0; this.mainkan(o, 'jatuh', { lebur: .10 }); }
  tapak(o) { const j = o.jejak, q = j[j.length - 1]; if (!q || hypot(q[0] - o.x, q[1] - o.z) > 2.2) j.push([o.x, o.z]); if (j.length > 60) j.splice(1, 1); }
  kagetlah(o) {
    o.reaksi = 0; const d = hypot(o.x - o.bx, o.z - o.bz); o.batas = 24 + Math.random() * 24; o.sabar = 5 + Math.random() * 4; if (o.st === 'santai' && !o.jejak.length) o.jejak.push([o.asal.x, o.asal.z]); const b = o.st === 'santai' ? BANGUN[o.nk] : null;
    if (b) { o.st = 'bangun'; this.mainkan(o, b, { lebur: .12, laju: 1.45 + Math.random() * .4 }); if (o.bangku) o.maju = .34; return; } if (d > 13 && o.acak < .24) this.ringkuk(o); else this.lari(o);
  }
  /** Menyingkir dari kendaraan yang melaju dari (x,z) ke arah (fx,fz): lari sedikit ke samping, menengok, lalu kembali. */
  minggir(o, x, z, fx, fz) {
    if (o.naik || o.sembunyi || o.st === 'jatuh' || o.st === 'ringkuk' && o.takut < 1) return; const f = (o.x - x) * fx + (o.z - z) * fz, g = (o.x - x) * fz - (o.z - z) * fx, s = abs(g) < .12 ? (o.acak < .5 ? .3 : -.3) : 0; o.bx = x + fx * f - fz * s; o.bz = z + fz * f + fx * s; if (o.tepi && (o.st === 'lari' || o.st === 'bangun' || o.reaksi > 0)) return; if (o.st === 'lari') return;
    o.tepi = true; o.batas0 ??= o.batas; o.sabar0 ??= o.sabar; o.batas = 2.6 + o.acak * 1.6; o.sabar = 1.8 + o.acak * 2; o.takut = 0; if (o.st === 'toleh' || o.st === 'berdiri' || o.st === 'ringkuk') this.lari(o); else if (!(o.reaksi > 0)) o.reaksi = .02 + o.acak * .12;
  }
  lari(o) { o.st = 'lari'; o.arahT = 0; this.tapak(o); this.mainkan(o, o.acak > .55 && !o.tepi ? 'panik' : 'lari', { fase: Math.random(), lebur: .22 }); }
  ringkuk(o) { o.st = 'ringkuk'; o.v = 0; this.mainkan(o, 'turunRingkuk', { lebur: .15 }); }
  pulang(o) { if (o.tepi) { o.tepi = false; o.batas = o.batas0; o.sabar = o.sabar0; } if (o.jalan) { o.jejak.length = 0; o.st = 'jalan'; this.mainkan(o, 'jalan', { fase: Math.random(), lebur: .35 }); return; } o.st = 'kembali'; this.mainkan(o, 'jalan', { fase: Math.random(), lebur: .35 }); }

  langkah(o, dt, dx, dz, v) { const G = this.G, nx = o.x + dx * v * dt, nz = o.z + dz * v * dt; if (G.bebas(nx, nz) || !G.bebas(o.x, o.z)) { o.x = nx; o.z = nz; return true; } if (G.bebas(nx, o.z)) { o.x = nx; return true; } if (G.bebas(o.x, nz)) { o.z = nz; return true; } return false; }
  putar(o, ke, dt, k = 7) { o.hadap += lur(ke - o.hadap) * min(1, dt * k); }
  naikTurun(o, dt) { const y = this.G.tinggi(o.x, o.z); o.y += (y - o.y) * min(1, dt * 12); }

  satu(o, dt) {
    const G = this.G; o.takut += dt; if (o.reaksi > 0 && (o.reaksi -= dt) <= 0) this.kagetlah(o);
    // putar klip
    const K = o.kl; if (o.st === 'jalan' || o.st === 'kembali') o.fase += o.v * dt / (1.43 * o.skala); else if (o.st === 'lari') o.fase += o.v * dt / (3.0 * o.skala); else o.fase += dt * o.kali / K.lama; if (o.fase >= 1) { if (K.ulang) o.fase %= 1; else { o.fase = 1; o.selesai = true; } } if (o.lebur > 0) o.lebur -= dt;
    switch (o.st) {
      case 'santai': if ((o.t -= dt) < 0) { o.t = 6 + Math.random() * 9; const r = RAGAM[o.dasar]; if (r.length > 1) this.mainkan(o, r[floor(Math.random() * r.length)], { fase: 0, lebur: .6 }); } break;
      case 'bangun': if (o.maju) { o.x += sin(o.hadap) * o.maju * dt * 2.2; o.z += cos(o.hadap) * o.maju * dt * 2.2; } if (o.selesai) { o.maju = 0; hypot(o.x - o.bx, o.z - o.bz) > 13 && o.acak < .24 ? this.ringkuk(o) : this.lari(o); } break;
      case 'lari': {
        const d = hypot(o.x - o.bx, o.z - o.bz); if ((o.arahT -= dt) <= 0) { o.arahT = .28 + Math.random() * .2; let b = -9; const ax = (o.x - o.bx) / (d || 1), az = (o.z - o.bz) / (d || 1); for (let i = 0; i < 12; i++) { const a = o.hadap + i / 12 * 2 * PI, x = sin(a), z = cos(a), l = G.lapang(o.x, o.z, x, z, 7.5); let s = (x * ax + z * az) * 1.5 + cos(a - o.hadap) * .55 + l * .16 + Math.random() * .35; for (const q of this.bahayaAktif) { const e = hypot(o.x + x * 5 - q.x, o.z + z * 5 - q.z); if (e < 14) s -= (14 - e) * .12; } if (s > b) { b = s; o.arah = a; } } }
        this.putar(o, o.arah, dt, 8); o.v += (o.laju - o.v) * min(1, dt * 5); if (!this.langkah(o, dt, sin(o.hadap), cos(o.hadap), o.v)) { o.v *= .4; o.arahT = 0; } this.tapak(o); this.naikTurun(o, dt); if (d > o.batas && o.takut > .9 || o.takut > 9) { if (o.acak < .5 && o.takut < 6 && !o.tepi) this.ringkuk(o); else { o.st = 'toleh'; o.v = 0; o.t = 1 + Math.random() * 1.5; this.mainkan(o, 'toleh', { lebur: .3 }); } } break;
      }
      case 'ringkuk': if (o.selesai && o.nk === 'turunRingkuk') this.mainkan(o, 'meringkuk', { fase: Math.random(), lebur: .12 }); if (o.takut > o.sabar) { o.st = 'berdiri'; this.mainkan(o, 'bangkit', { fase: .55, lebur: .2, laju: .8 }); } break;
      case 'berdiri': if (o.selesai) { o.st = 'toleh'; o.t = .8 + Math.random() * 1.2; this.mainkan(o, 'toleh', { lebur: .25 }); } break;
      case 'toleh': this.putar(o, atan2(o.bx - o.x, o.bz - o.z), dt, 4); o.t -= dt; if (o.takut > o.sabar && o.t < 0) this.pulang(o); else if (o.takut < .3 && o.t < 0) this.lari(o); break;
      case 'jatuh': { const f = exp(-dt * 2.6); if (!this.langkah(o, dt, o.vx, o.vz, 1)) { o.vx *= -.2; o.vz *= -.2; } o.vx *= f; o.vz *= f; this.naikTurun(o, dt); if (o.selesai && o.nk === 'jatuh' && (o.t -= dt) < 0) { o.nk = 'bangkit'; this.mainkan(o, 'bangkit', { lebur: .15, laju: 1.25 }); } else if (o.selesai && o.nk === 'bangkit') { o.batas = 26 + Math.random() * 24; o.sabar = 6 + Math.random() * 4; this.lari(o); } break; }
      case 'kembali': {
        let q = o.jejak[o.jejak.length - 1], l = q ? hypot(q[0] - o.x, q[1] - o.z) : 0; while (q && o.jejak.length > 1 && l < 1.1) { o.jejak.pop(); q = o.jejak[o.jejak.length - 1]; l = hypot(q[0] - o.x, q[1] - o.z); } if (!q) q = [o.asal.x, o.asal.z]; l = hypot(q[0] - o.x, q[1] - o.z);
        const akhir = o.jejak.length <= 1; if (akhir) { const m = o.bangku && !o.bangku.hilang ? .3 : 0; q = [o.asal.x + sin(o.asal.hadap) * m, o.asal.z + cos(o.asal.hadap) * m]; l = hypot(q[0] - o.x, q[1] - o.z); } if (akhir && l < .12) { this.putar(o, o.asal.hadap, dt, 7); o.v = 0; o.fase = 0; if (abs(lur(o.asal.hadap - o.hadap)) < .12) this.dudukkan(o); break; }
        const v = akhir ? min(1.9, .5 + l * 1.4) : 1.75 + o.acak * .5; o.v += (v - o.v) * min(1, dt * 3); this.putar(o, atan2(q[0] - o.x, q[1] - o.z), dt, 9); if (akhir) { const s = min(l, o.v * dt); o.x += (q[0] - o.x) / l * s; o.z += (q[1] - o.z) / l * s; } else if (!this.langkah(o, dt, sin(o.hadap), cos(o.hadap), o.v)) { o.macet = (o.macet ?? 0) + dt; if (o.macet > .8) { o.jejak.pop(); o.macet = 0; if (!o.jejak.length) o.jejak.push([o.asal.x, o.asal.z]); } } this.naikTurun(o, dt); break;
      }
      case 'duduk': { const m = o.bangku && !o.bangku.hilang ? dt * .3 / .75 : 0; if (m) { o.x += (o.asal.x - o.x) * min(1, dt * 5); o.z += (o.asal.z - o.z) * min(1, dt * 5); } if (o.selesai) { o.x = o.asal.x; o.z = o.asal.z; o.hadap = o.asal.hadap; o.st = 'santai'; o.t = 3 + Math.random() * 6; o.mundur = false; this.mainkan(o, this.pilihRagam(o), { lebur: .3 }); } break; }
      case 'jalan': {
        if (!o.medan) { const t = this.tujuan[floor(Math.random() * this.tujuan.length)], m = this.G.medan.get(t.nama); if (!m) { o.v = 0; break; } o.medan = m; } const a = G.ikut(o.medan, o.x, o.z, 4); if (!a) { this.pindahkan(o); break; }
        if (a[2] < 2.4 || hypot(o.medan.x - o.x, o.medan.z - o.z) < 4 + o.acak * 6) { o.medan = null; o.st = 'henti'; o.v = 0; o.t = 3 + Math.random() * 11; this.mainkan(o, Math.random() < .5 ? 'ponsel' : 'diam', { lebur: .35 }); break; }
        if (this.lomba && (this.n + o.id) % 6 === 0) { const i = this.G.indeks(o.x + sin(o.hadap) * 1.2, o.z + cos(o.hadap) * 1.2); if (i >= 0 && this.dekatL[i]) { const L = this.lomba; let b = 1e9, k = 0; for (let j = 0; j < L.n; j += 2) { const d = (L.x[j] - o.x) ** 2 + (L.z[j] - o.z) ** 2; if (d < b) { b = d; k = j; } } const h = L.h[k], s = (o.x - L.x[k]) * cos(h) - (o.z - L.z[k]) * sin(h) > 0 ? 1 : -1, g = (s > 0 ? L.ki : L.ka)[k] + .8 + o.acak; const x = L.x[k] + cos(h) * s * g, z = L.z[k] - sin(h) * s * g; if (b < 9 || !this.G.bebas(x, z)) this.pindahkan(o); else this.tonton(o, b < g * g ? x : o.x, b < g * g ? z : o.z, h - s * PI / 2); break; } }
        let ke = atan2(a[0], a[1]) + max(-.5, min(.5, o.sisi * .22)); if (o.hindar) ke += o.hindar; this.putar(o, ke, dt, 3.5); const v = o.tahan > 0 ? 0 : (1.12 + o.acak * .42); o.tahan = max(0, (o.tahan ?? 0) - dt); o.v += (v - o.v) * min(1, dt * 4); if (!this.langkah(o, dt, sin(o.hadap), cos(o.hadap), o.v)) { o.hadap = atan2(a[0], a[1]); o.macet = (o.macet ?? 0) + dt; if (o.macet > 2) { o.macet = 0; this.pindahkan(o); } } else o.macet = 0; this.naikTurun(o, dt); break;
      }
      case 'henti': if ((o.t -= dt) < 0) { o.st = 'jalan'; this.mainkan(o, 'jalan', { lebur: .3 }); } break;
    }
    // baris pose
    const N = K === o.kl ? o.kl : o.kl, f = (o.mundur ? 1 - o.fase : o.fase) * (N.ulang ? N.n : N.n - 1), i = min(N.n - 1, floor(f)), j = N.ulang ? (i + 1) % N.n : min(N.n - 1, i + 1); if (o.lebur > 0) { o.ra = o.r0; o.rb = N.mulai + (f - i > .5 ? j : i); o.mix = halus(1 - o.lebur / o.lamaLebur); } else { o.ra = N.mulai + i; o.rb = N.mulai + j; o.mix = f - i; }
  }
  pilihRagam(o) { const r = RAGAM[o.dasar]; return r[floor(Math.random() * r.length)]; }
  dudukkan(o) { o.jejak.length = 0; if (o.bangku?.hilang && o.dasar === 'tepi') o.dasar = o.rok ? 'simpuh' : 'sila'; const b = BANGUN[o.dasar]; o.st = 'duduk'; if (b) this.mainkan(o, b, { mundur: true, lebur: .25, laju: .8 }); else { o.selesai = true; o.x = o.asal.x; o.z = o.asal.z; } }
  /** Pindahkan pejalan ke petak jalan lain di sekitar pemain, di luar pandangan. */
  pindahkan(o) { const c = this.kamera; for (let i = 0; i < 24; i++) { const [x, z] = this.G.titik(this.petakJalan[floor(Math.random() * this.petakJalan.length)]), d = c ? hypot(x - c.x, z - c.z) : 99; if (d < 45 || d > 130 && i < 20) continue; if (d < 95 && c && ((x - c.x) * c.fx + (z - c.z) * c.fz) / d > .55 && i < 20) continue; o.x = x; o.z = z; o.y = this.G.tinggi(x, z); o.medan = null; o.jejak.length = 0; if (o.st !== 'jalan') { o.st = 'jalan'; this.mainkan(o, 'jalan', { fase: Math.random(), lebur: 0 }); } o.v = 1.2; return; } }

  perbarui(dt, kam, orangGeng, musuh = []) {
    this.waktu += dt; if (this.antreMedan.length) { const t = this.antreMedan.shift(); this.G.medanKe(t.nama, t.x, t.z); }
    for (const q of this.bahayaAktif) q.t += dt; this.bahayaAktif = this.bahayaAktif.filter((q) => q.t < 7); if ((this.tMusuh = (this.tMusuh ?? 0) - dt) < 0) { this.tMusuh = .45; for (const m of musuh) if (!m.mati && m.jenis !== 'pemain' && m.y - this.G.tinggi(m.x, m.z) < 14) this.bahaya(m.x, m.z, 19 + (m.r ?? .5) * 3); }
    const e = kam.matrixWorld.elements, cx = kam.position.x, cy = kam.position.y, cz = kam.position.z, fx = -e[8], fy = -e[9], fz = -e[10], fl = hypot(fx, fz) || 1; this.kamera = { x: cx, z: cz, fx: fx / fl, fz: fz / fl }; const T = Math.tan(kam.fov * PI / 360) * hypot(1, kam.aspect), S = this.gambarnya; S.mulai(); let ramai = 0, panik = 0; this.n = (this.n ?? 0) + 1; const dekat = [];
    for (const o of this.orang) {
      const dx = o.x - cx, dz = o.z - cz, dy = o.y + .9 - cy, d2 = dx * dx + dz * dz; if (o.sembunyi) continue; if (d2 > 27000) { if (o.jalan && o.st === 'jalan') this.pindahkan(o); else if (o.st !== 'santai') this.satu(o, dt); continue; }
      this.satu(o, dt); const d = Math.sqrt(d2 + dy * dy); if (d2 < 900) { dekat.push(o); ramai += o.st === 'santai' || o.st === 'jalan' || o.st === 'henti' ? 1 : 0; panik += (o.st === 'lari' || o.st === 'bangun') && !o.tepi ? 1 : 0; }
      const f = dx * fx + dy * fy + dz * fz, s = d * d - f * f; if (d > 20) { const l = max(0, f) * T + 1.6; if (f < -1.5 || s > l * l) continue; } S.taruh(o, d < 13 ? 0 : d < 44 ? 1 : 2); if (d < 60) { const l = o.st === 'jatuh' ? 1.7 : o.dasar === 'diam' || o.st !== 'santai' ? .74 : 1.35; S.bercak(o.x, o.y, o.z, l, l); }
    }
    this.kendaraan?.perbarui(dt, S, kam, this.kamera, T, orangGeng, this.orang, this.data.bentuk);
    S.selesai(); this.ramai += (min(1, ramai / 26) - this.ramai) * min(1, dt * 1.5); this.panik += (min(1, panik / 9) - this.panik) * min(1, dt * 2.5);
    // saling menghindar: pejalan melirik orang di depannya, dan semua memberi jalan pada pemain
    for (let i = this.n % 3; i < dekat.length; i += 3) { const o = dekat[i]; if (o.st !== 'jalan') continue; const hx = sin(o.hadap), hz = cos(o.hadap); o.hindar = 0; for (const q of dekat) { if (q === o) continue; const dx = q.x - o.x, dz = q.z - o.z, d = hypot(dx, dz); if (d > 2.4 || dx * hx + dz * hz < .2 * d) continue; const s = dx * hz - dz * hx; o.hindar += (s > 0 ? -1 : 1) * (2.4 - d) * .42; } o.hindar = max(-1.1, min(1.1, o.hindar)); }
    for (const g of orangGeng) for (const o of dekat) { if (o.st === 'santai' && o.dasar !== 'diam') continue; const dx = o.x - g.x, dz = o.z - g.z, d = hypot(dx, dz), r = .62 * (g.skala ?? 1); if (d < r && d > .01 && abs(g.y - o.y) < 2) { const k = (r - d) * min(1, dt * 12); if (this.G.bebas(o.x + dx / d * k, o.z + dz / d * k)) { o.x += dx / d * k; o.z += dz / d * k; if (o.st === 'santai') { o.asal.x = o.x; o.asal.z = o.z; } } } }
  }
  // ---------- penonton balapan ----------
  /** Pejalan berjajar di kiri-kanan garis mulai; yang sedang melangkah ke lintasan berhenti di tepinya dan menonton. */
  penonton(L) {
    const G = this.G; this.lomba = L; this.dekatL ??= (() => { const A = new Uint8Array(G.biaya.length); for (let i = 0; i < L.n; i++) for (let a = -5; a <= 5; a += .75) for (const s of [0, 1]) { const x = L.x[i] + cos(L.h[i]) * a + sin(L.h[i]) * s, z = L.z[i] - sin(L.h[i]) * a + cos(L.h[i]) * s, k = G.indeks(x, z); if (k >= 0) A[k] = 1; } return A; })();
    const pj = this.orang.filter((o) => o.jalan && !o.naik && !o.sembunyi && o.st === 'jalan'); let n = 0; for (let d = -17; d < 22 && n < pj.length; d += 1.05) for (const s of [1, -1]) { if (n >= pj.length || Math.random() > .8) continue; const [x, z, h] = L.titik(d), g = (s > 0 ? L.ki : L.ka)[L.i(Math.round(d / L.s))] + .75 + Math.random() * 1.3, a = x + cos(h) * s * g, b = z - sin(h) * s * g; if (abs(d) < 1.2 && g < 6 || !G.bebas(a, b) && !G.bebas(a + cos(h) * s, b - sin(h) * s)) continue; this.tonton(pj[n++], a, b, h - s * PI / 2 + (Math.random() - .5) * .7); }
  }
  tonton(o, x, z, hadap) { o.x = x; o.z = z; o.y = this.G.tinggi(x, z); o.hadap = hadap; o.asal = { x, z, hadap }; o.st = 'santai'; o.menonton = true; o.v = 0; o.t = Math.random() * 5; o.jejak.length = 0; this.mainkan(o, this.pilihRagam(o), { fase: Math.random(), lebur: .3 }); }
  bubarPenonton() { this.lomba = null; for (const o of this.orang) if (o.menonton) { o.menonton = false; if (o.st === 'santai') { o.st = 'jalan'; o.medan = null; this.mainkan(o, 'jalan', { fase: Math.random(), lebur: .3 }); } } }
  /** Semua kembali seperti semula. */
  pulihkan() { this.bahayaAktif = []; for (const b of this.bangku) if (b.hilang) { b.hilang = false; this.padatkan(b); } this.tulisBangku(); for (const o of this.orang) { if (o.bangku) o.dasar = 'tepi'; if (o.st === 'santai' || o.jalan && o.st === 'jalan') continue; o.reaksi = 0; o.takut = 99; o.sabar = 0; o.t = 0; } }
}
