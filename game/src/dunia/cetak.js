// Pencetak geometri: mengumpulkan segi/kotak/atap per bahan lalu menggabungkannya jadi sedikit mesh.
// Satuan meter. Peta: x = timur, y = utara. Three.js: x = timur, y = atas, z = -utara.
import * as THREE from 'three';

const _w = new THREE.Color();
const warnaLinear = new Map();
function linear(hex) {
  let v = warnaLinear.get(hex);
  if (!v) { _w.set(hex); v = [_w.r, _w.g, _w.b]; warnaLinear.set(hex, v); }
  return v;
}

export class Cetak {
  constructor(bahan) {
    this.bahan = bahan; this.ember = new Map();
    this.kotakFisika = []; this.cembungFisika = []; this.jala = { p: [], i: [] };
  }
  wadah(nama) {
    let e = this.ember.get(nama);
    if (!e) { if (!this.bahan[nama]) throw new Error('Bahan tidak dikenal: ' + nama); e = { p: [], n: [], u: [], c: [], i: [] }; this.ember.set(nama, e); }
    return e;
  }
  /** Kerangka lokal di titik peta (x,y). `arah` = arah hadap fasad dalam derajat kompas. Lokal: +x kanan, +y atas, +z keluar. */
  bingkai(x, y, arah = 180, dasar = 0) {
    const b = arah * Math.PI / 180;
    return new Bingkai(this, x, dasar, -y, Math.sin(b), -Math.cos(b));
  }
  bangun(induk, { bayang = true, nama = '' } = {}) {
    for (const [k, e] of this.ember) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(e.p, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(e.n, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(e.u, 2));
      g.setAttribute('color', new THREE.Float32BufferAttribute(e.c, 3));
      g.setIndex(e.p.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(e.i, 1) : new THREE.Uint16BufferAttribute(e.i, 1));
      const m = new THREE.Mesh(g, this.bahan[k].mat);
      m.name = `${nama}:${k}`; m.matrixAutoUpdate = false;
      m.castShadow = bayang && !this.bahan[k].tanpaBayang; m.receiveShadow = true;
      induk.add(m);
    }
    return this;
  }
}

export class Bingkai {
  constructor(c, ox, oy, oz, fx, fz) { this.c = c; this.ox = ox; this.oy = oy; this.oz = oz; this.fx = fx; this.fz = fz; this.rx = fz; this.rz = -fx; }
  w(x, y, z) { return [this.ox + x * this.rx + z * this.fx, this.oy + y, this.oz + x * this.rz + z * this.fz]; }
  /** Kerangka turunan; putar 90 = menghadap ke kanan, 180 = belakang, -90 = kiri. */
  sub(x, y, z, putar = 0) {
    const [ox, oy, oz] = this.w(x, y, z), a = putar * Math.PI / 180, s = Math.sin(a), k = Math.cos(a);
    return new Bingkai(this.c, ox, oy, oz, this.fx * k + this.rx * s, this.fz * k + this.rz * s);
  }
  /** Segi banyak cembung (berlawanan jarum jam dilihat dari depan). o.uv: daftar uv; default dihitung per meter. */
  segi(nama, titik, o = {}) {
    const e = this.c.wadah(nama), [mu, mv] = this.c.bahan[nama].meter, P = titik.map((t) => this.w(...t));
    const a = P[0], b = P[1], d = P[P.length - 1];
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const lu = Math.hypot(ux, uy, uz) || 1, ex = ux / lu, ey = uy / lu, ez = uz / lu;            // sumbu u
    const gx = ny * ez - nz * ey, gy = nz * ex - nx * ez, gz = nx * ey - ny * ex;                // sumbu v
    const c = linear(o.warna ?? '#ffffff'), s = e.p.length / 3, u0 = o.u0 ?? 0, v0 = o.v0 ?? 0;
    P.forEach((q, i) => {
      e.p.push(q[0], q[1], q[2]); e.n.push(nx, ny, nz); e.c.push(c[0], c[1], c[2]);
      if (o.uv) e.u.push(o.uv[i][0], o.uv[i][1]);
      else { const X = q[0] - a[0], Y = q[1] - a[1], Z = q[2] - a[2]; e.u.push((X * ex + Y * ey + Z * ez + u0) / mu, (X * gx + Y * gy + Z * gz + v0) / mv); }
    });
    for (let i = 1; i < P.length - 1; i++) e.i.push(s, s + i, s + i + 1);
    return this;
  }
  /** Bidang tegak menghadap +z. o.ulang = [kolom, baris] tekstur. */
  muka(nama, x0, x1, y0, y1, z = 0, o = {}) {
    const r = o.ulang; return this.segi(nama, [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], r ? { ...o, uv: [[0, 0], [r[0], 0], [r[0], r[1]], [0, r[1]]] } : o);
  }
  datar(nama, x0, x1, z0, z1, y, o = {}) { return this.segi(nama, [[x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]], o); }
  kotak(nama, x0, x1, y0, y1, z0, z1, o = {}) {
    const t = o.tanpa ?? '';
    if (!t.includes('d')) this.muka(nama, x0, x1, y0, y1, z1, o);
    if (!t.includes('b')) this.segi(nama, [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], o);
    if (!t.includes('k')) this.segi(nama, [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], o);
    if (!t.includes('i')) this.segi(nama, [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], o);
    if (!t.includes('a')) this.segi(o.atas ?? nama, [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], { ...o, warna: o.warnaAtas ?? o.warna });
    if (o.bawah) this.segi(nama, [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], o);
    if (o.padat) this.padat(x0, x1, y0, y1, z0, z1);
    return this;
  }
  /** Atap limas/perisai: alas (x0..x1, z0..z1) di y0, puncak di y1 dengan susutan sx dan sz. */
  limas(nama, x0, x1, z0, z1, y0, y1, sx, sz, o = {}) {
    const a = x0 + sx, b = x1 - sx, c = z0 + sz, d = z1 - sz, tajam = d - c < 1e-3, lancip = b - a < 1e-3;
    const k = (p) => p.filter((q, i) => i === 0 || Math.hypot(...q.map((v, j) => v - p[i - 1][j])) > 1e-3);
    this.segi(nama, k([[x0, y0, z1], [x1, y0, z1], [b, y1, d], [a, y1, d]]), o);
    this.segi(nama, k([[x1, y0, z0], [x0, y0, z0], [a, y1, c], [b, y1, c]]), o);
    this.segi(nama, k([[x1, y0, z1], [x1, y0, z0], [b, y1, c], [b, y1, d]]), o);
    this.segi(nama, k([[x0, y0, z0], [x0, y0, z1], [a, y1, d], [a, y1, c]]), o);
    if (!tajam && !lancip) this.datar(o.puncak ?? nama, a, b, c, d, y1, o);
    if (o.soffit) this.segi('polos', [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], { warna: o.soffit });
    if (o.padat) this.cembung([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [a, y1, c], [b, y1, c], [b, y1, d], [a, y1, d]]);
    return this;
  }
  /** Atap cincin (gedung dengan halaman dalam): L = [x0,x1,z0,z1] luar, D = dalam. */
  cincin(nama, L, D, y0, y1, o = {}) {
    const m = L.map((v, i) => (v + D[i]) / 2), q = ([a, b, c, d], y) => [[a, y, d], [b, y, d], [b, y, c], [a, y, c]];
    const A = q(L, y0), M = q(m, y1), I = q(D, o.yDalam ?? y0);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4; this.segi(nama, [A[i], A[j], M[j], M[i]], o); this.segi(nama, [I[j], I[i], M[i], M[j]], o);
      if (o.soffit) this.segi('polos', [A[j], A[i], I[i], I[j]], { warna: o.soffit });
      if (o.padat) this.cembung([A[i], A[j], M[j], M[i], I[i], I[j]]);
    }
    return this;
  }
  tabung(nama, x, z, y0, y1, r0, r1 = r0, n = 10, o = {}) {
    const e = this.c.wadah(nama), c = linear(o.warna ?? '#ffffff'), s = e.p.length / 3, [mu, mv] = this.c.bahan[nama].meter;
    for (let i = 0; i <= n; i++) {
      const a = i / n * Math.PI * 2, sx = Math.sin(a), cz = Math.cos(a), nn = [sx * this.rx + cz * this.fx, 0, sx * this.rz + cz * this.fz];
      for (const [y, r] of [[y0, r0], [y1, r1]]) { e.p.push(...this.w(x + sx * r, y, z + cz * r)); e.n.push(...nn); e.c.push(...c); e.u.push(a * r0 / mu, y / mv); }
      if (i < n) { const k = s + i * 2; e.i.push(k, k + 2, k + 3, k, k + 3, k + 1); }
    }
    if (o.tutup) { const p = []; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; p.push([x + Math.sin(a) * r1, y1, z + Math.cos(a) * r1]); } this.segi(nama, p, o); }
    if (o.padat) this.padat(x - r0 * .85, x + r0 * .85, y0, y1, z - r0 * .85, z + r0 * .85);
    return this;
  }
  /** Prisma tegak dari poligon lokal [[x,z],...]. */
  prisma(nama, poli, y0, y1, o = {}) {
    let p = poli; if (THREE.ShapeUtils.area(p.map(([x, z]) => ({ x, y: -z }))) < 0) p = [...p].reverse();
    const lubang = (o.lubang ?? []).map((h) => (THREE.ShapeUtils.area(h.map(([x, z]) => ({ x, y: -z }))) > 0 ? [...h].reverse() : h));
    let u0 = 0;
    for (const q of [p, ...lubang]) for (let i = 0; i < q.length; i++) {
      const a = q[i], b = q[(i + 1) % q.length]; this.segi(nama, [[a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]]], { ...o, u0 }); u0 += Math.hypot(b[0] - a[0], b[1] - a[1]);
    }
    if (!o.tanpaAtap) this.alas(o.atas ?? nama, p, y1, { ...o, warna: o.warnaAtas ?? o.warna, lubang });
    if (o.jala) this.jalaPrisma(p, lubang, y0, y1);
    return this;
  }
  /** Poligon mendatar (menghadap atas) dengan uv meter dunia. */
  alas(nama, poli, y, o = {}) {
    let p = poli; if (THREE.ShapeUtils.area(p.map(([x, z]) => ({ x, y: -z }))) < 0) p = [...p].reverse();
    const v = (q) => q.map(([x, z]) => new THREE.Vector2(x, -z)), lubang = (o.lubang ?? []).map(v), luar = v(p);
    const e = this.c.wadah(nama), [mu, mv] = this.c.bahan[nama].meter, c = linear(o.warna ?? '#ffffff'), s = e.p.length / 3;
    for (const q of [luar, ...lubang]) for (const t of q) { const g = this.w(t.x, y, -t.y); e.p.push(...g); e.n.push(0, 1, 0); e.c.push(...c); o.uvLokal ? e.u.push(t.x / mu, t.y / mv) : e.u.push(g[0] / mu, -g[2] / mv); }
    for (const f of THREE.ShapeUtils.triangulateShape(luar, lubang)) e.i.push(s + f[0], s + f[1], s + f[2]);
    return this;
  }
  /** Papan bersudut banyak menghadap +z: titik [[x,y],...] berlawanan jarum jam. */
  papan(nama, titik, z0, z1, o = {}) {
    this.segi(nama, titik.map(([x, y]) => [x, y, z1]), o);
    titik.forEach((a, i) => { const b = titik[(i + 1) % titik.length]; this.segi(nama, [[a[0], a[1], z0], [b[0], b[1], z0], [b[0], b[1], z1], [a[0], a[1], z1]], o); });
    return this;
  }
  // ---------- fisika ----------
  padat(x0, x1, y0, y1, z0, z1) {
    this.c.kotakFisika.push({ p: this.w((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), h: [Math.abs(x1 - x0) / 2, Math.abs(y1 - y0) / 2, Math.abs(z1 - z0) / 2], putar: Math.atan2(-this.rz, this.rx) }); return this;
  }
  cembung(titik) { this.c.cembungFisika.push(titik.flatMap((t) => this.w(...t))); return this; }
  jalaPrisma(p, lubang, y0, y1) {
    const j = this.c.jala, semua = [p, ...lubang];
    for (const q of semua) for (let i = 0; i < q.length; i++) {
      const a = q[i], b = q[(i + 1) % q.length], s = j.p.length / 3; j.p.push(...this.w(a[0], y0, a[1]), ...this.w(b[0], y0, b[1]), ...this.w(b[0], y1, b[1]), ...this.w(a[0], y1, a[1])); j.i.push(s, s + 1, s + 2, s, s + 2, s + 3);
    }
    const s = j.p.length / 3; for (const q of semua) for (const t of q) j.p.push(...this.w(t[0], y1, t[1]));
    const v = (q) => q.map(([x, z]) => new THREE.Vector2(x, -z));
    for (const f of THREE.ShapeUtils.triangulateShape(v(p), lubang.map(v))) j.i.push(s + f[0], s + f[1], s + f[2]);
  }
}
