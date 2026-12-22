// Kerusakan dunia: ledakan, kawah, lubang dinding, kebakaran, pohon tumbang, dan gedung runtuh.
import * as THREE from 'three';
import { bersama } from '../dunia/bahan.js';
import { kotakPutar } from '../dunia/massa.js';
import { Partikel, API, ASAP, DEBU, PERCIK, KILAT, BARA } from './partikel.js';
import { Bekas } from './bekas.js';
import { Puing } from './puing.js';
import { Runtuhan, bayangLubang, didalam, gundukan, isiGedung, pecah, timbunan } from './runtuh.js';

const { random, hypot, max, min, PI, cos, sin, sqrt, floor, atan2, abs } = Math, ac = (a = 1) => (random() - .5) * 2 * a, pilih = (d) => d[floor(random() * d.length)];
const WARNA_PUING = ['#b9b0a2', '#a59c8f', '#c9c1b3', '#8f867a', '#9c5a42', '#d6cfc2'];

export class Rusak {
  constructor({ scene, D, F, pasca, suara, guncang }) {
    Object.assign(this, { scene, D, F, pasca, suara, guncang }); this.P = new Partikel(scene, pasca); this.bekas = new Bekas(pasca); this.puing = new Puing(scene, D.bahan.puing.mat, F, this.P); this.rt = new Runtuhan(); this.waktu = 0; this.kejut = 0;
    this.lubang = []; this.api = []; this.jatuh = []; this.pohonAktif = new Set(); this.kilat = []; this.roboh = 0; this.v = new THREE.Vector3(); this.dekat = new THREE.Vector3();
    F.tinggiPuing = (x, z) => { let h = F.tinggiTanah(x, z); for (const t of F.timbunan) if (x > t.x0 && x < t.x1 && -z > t.y0 && -z < t.y1) h = max(h, timbunan(t.b, x, -z)); return h; };
    const bl = bayangLubang(); for (const b of D.bangunan) {
      const t = b.g.titik, x = t.map((q) => q[0]), y = t.map((q) => q[1]); b.kotak = kotakPutar(t); b.batas = [min(...x), max(...x), min(...y), max(...y)]; b.ruji = min(b.kotak[3], b.kotak[4]) / 2; b.tinggi = b.g.tinggi; b.badan = b.g.tinggi; b.puncak = b.g.tinggi;
      if (b.mesh) { let atas = 0; for (const m of b.mesh) { m.geometry.computeBoundingBox(); atas = max(atas, m.geometry.boundingBox.max.y); } b.puncak = atas; b.badan = min(b.badan, atas * .92); } else { const m = b.rentang.map(([q]) => q); m.forEach((q) => { q.geometry.computeBoundingBox(); }); b.puncak = b.tinggi + 4; }
      for (const m of b.mesh ?? b.rentang.map(([q]) => q)) if (m.castShadow && !m.material.alphaTest) m.customDepthMaterial = bl;
      b.hpAwal = b.hp = max(55, min(1500, (b.g.luas ?? b.kotak[5]) * b.tinggi / 95)); b.rusak = 0;
    }
    // mangkuk kawah, satu bentuk untuk semua ukuran
    const n = 40, m = 14, p = [], u = [], c = [], id = [], R = 1.7; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const a = i / n * PI * 2, d = j / m * R, g = (k) => { const s = sin((i % n) * 12.9 + j * 78.2 + k * 37.7) * 43758.5; return s - floor(s) - .5; }, h = d < 1 ? -.36 * (1 - d * d) + .10 * d * d : .10 * (R - d) / .7; p.push(cos(a) * d * (1 + g(1) * .05), j === m ? -.03 : h + g(2) * .045 * (d > .1 ? 1 : 0), sin(a) * d * (1 + g(3) * .05)); u.push(p.at(-3) * 1.6, p.at(-1) * 1.6); const w = d < 1 ? .52 + .5 * d : 1.0 + g(4) * .3; c.push(w * 1.02, w * .93, w * .84); if (j && i) { const e = j * (n + 1) + i; id.push(e - n - 2, e, e - 1, e - n - 2, e - n - 1, e); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(id); g.computeVertexNormals(); this.mangkuk = new THREE.InstancedMesh(g, D.bahan.tanahKawah.mat, 60); this.mangkuk.count = 0; this.mangkuk.receiveShadow = this.mangkuk.castShadow = true; this.mangkuk.frustumCulled = false; this.mangkuk.name = 'kawah'; scene.add(this.mangkuk); this.M = new THREE.Matrix4();
  }

  // ---------- ledakan ----------
  ledak(x, y, z, R, { diam = false } = {}) {
    const P = this.P, F = this.F, tanah = F.tinggiTanah(x, z), dekat = y - tanah < R * .55, jarak = hypot(x - this.dekat.x, y - this.dekat.y, z - this.dekat.z), k = R / 7, gedung = this.gedungDekat(x, y, z, R);
    P.lahir(KILAT, x, y + .4, z, 0, 0, 0, .16, R * 1.1, R * 2.4); P.lahir(KILAT, x, y + .4, z, 0, 0, 0, .32, R * .5, R * 1.3);
    for (let i = 0; i < 30 * min(1.6, k); i++) { const a = random() * 6.28, e = random() * 1.4, q = R * (1.3 + random() * 2.4); P.lahir(API, x + ac(.3 * R * .3), y + random() * R * .15, z + ac(.3 * R * .3), cos(a) * cos(e) * q, sin(e) * q * 1.1, sin(a) * cos(e) * q, .55 + random() * .75, R * .10, R * (.34 + random() * .26), random() * .06); }
    for (let i = 0; i < 26 * min(1.6, k); i++) { const a = random() * 6.28, e = random() * 1.45, q = R * (.6 + random() * 1.5); P.lahir(ASAP, x, y + R * .15, z, cos(a) * cos(e) * q, sin(e) * q * 1.2, sin(a) * cos(e) * q, 4 + random() * 5, R * .16, R * (.55 + random() * .55), .10 + random() * .35); }
    for (let i = 0; i < 46 * min(1.5, k); i++) { const a = random() * 6.28, e = random() * 1.5, q = 10 + random() * 26 * sqrt(k); P.lahir(PERCIK, x, y + .2, z, cos(a) * cos(e) * q, sin(e) * q, sin(a) * cos(e) * q, .5 + random() * 1.1, .025, .02); }
    if (dekat) for (let i = 0; i < 30; i++) { const a = i / 30 * 6.28 + ac(.1), q = R * (1.9 + random() * 1.1); P.lahir(DEBU, x + cos(a) * R * .3, tanah + .5, z + sin(a) * R * .3, cos(a) * q, .7 + random() * 1.5, sin(a) * q, 3 + random() * 3.5, R * .12, R * (.38 + random() * .3)); }
    this.kilat.push({ x, y: y + 1, z, r: R * 6.5, t: 0, d: .7, k: 5 }); this.guncang(min(3, 2.4 * k) / (1 + jarak * .022)); if (jarak < R * 5) this.kejut = max(this.kejut, .38 * (1 - jarak / (R * 5))); this.suara?.ledakan(R, jarak);
    // tanah
    if (dekat && !gedung.some((q) => q.d < 1)) this.kawah(x, z, R * (.42 + .1 * random())); if (dekat) { this.bekas.cap(0, x, tanah + .1, z, 0, 1, 0, R * 1.45); this.D.rumput.hapus(x, -z, R * .8); for (let i = 0; i < 5; i++) this.nyala(x + ac(R * .8), tanah + .1, z + ac(R * .8), .35 + random() * .4, 5 + random() * 8); }
    // bongkahan
    const beton = gedung.length > 0; for (let i = 0; i < 26 * min(2, k); i++) { const a = random() * 6.28, e = .3 + random() * 1.15, q = 5 + random() * 13 * sqrt(k); this.puing.tambah(x + ac(.6), y + .4, z + ac(.6), [cos(a) * cos(e) * q, sin(e) * q, sin(a) * cos(e) * q], (.10 + random() ** 3 * .95) * sqrt(k), beton ? pilih(WARNA_PUING) : pilih(['#6d6862', '#7d766d', '#86705a', '#5c5853']), random() < .3); }
    // gedung
    for (const { b, d } of gedung) this.lukai(b, R ** 1.75 * 1.25 * max(.25, 1 - d / R * .8), x, y, z, R, d);
    // pohon
    for (const p of this.D.pohon.daftar) { if (p.hilang) continue; const dx = p.x - x, dz = -p.y - z, d = hypot(dx, dz), dy = max(0, y - p.dasar - p.h); if (d > R * 2.1 || dy > R) continue; if (d < R * .30 && dekat && p.h < 5) { p.hilang = true; F.cabut(p); this.D.pohon.tandai(); continue; } this.bakar(p, d < R * 1.2 ? .10 + random() * .06 : .05); p.hp -= R * 16 * max(0, 1.25 - d / R); if (p.hp < 0 || d < R * .62) this.tumbangkan(p, atan2(dx || ac(), dz || ac()), max(.5, 2.6 - d / R * 1.6)); }
  }
  gedungDekat(x, y, z, R) { const r = []; for (const b of this.D.bangunan) { if (b.roboh) continue; const [a, e, c, f] = b.batas, dx = max(a - x, 0, x - e), dy = max(c + z, 0, -z - f), dh = max(0, y - b.puncak), kasar = hypot(dx, dy, dh); if (kasar > R) continue; let d = kasar; if (!didalam(b.g.titik, x, -z)) { const t = b.g.titik; let m = 1e9; for (let i = 0; i < t.length; i++) { const [ax, ay] = t[i], [bx, by] = t[(i + 1) % t.length], ux = bx - ax, uy = by - ay, s = max(0, min(1, ((x - ax) * ux + (-z - ay) * uy) / (ux * ux + uy * uy || 1))); m = min(m, hypot(x - ax - s * ux, -z - ay - s * uy)); } d = hypot(m, dh); } if (d < R * .85) r.push({ b, d }); } return r; }

  // ---------- tanah ----------
  kawah(x, z, r) {
    const F = this.F, d = F.kawah.find((k) => hypot(k.x - x, k.z - z) < k.r * .6); if (d) { d.r = min(9, sqrt(d.r * d.r + r * r * .45)); d.x += (x - d.x) * .25; d.z += (z - d.z) * .25; } else { F.kawah.push({ x, z, r, a: random() * 6.28 }); if (F.kawah.length > 60) F.kawah.shift(); }
    const q = new THREE.Quaternion(), s = new THREE.Vector3(), t = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0); F.kawah.forEach((k, i) => { this.M.compose(t.set(k.x, .02, k.z), q.setFromAxisAngle(Y, k.a), s.setScalar(k.r)); this.mangkuk.setMatrixAt(i, this.M); }); this.mangkuk.count = F.kawah.length; this.mangkuk.instanceMatrix.needsUpdate = true; this.kotor = true;
    for (let i = 0; i < r * 5; i++) { const a = random() * 6.28, q = r * (.8 + random() ** 2 * 1.5); this.puing.tambah(x + cos(a) * q, F.tinggiTanah(x + cos(a) * q, z + sin(a) * q) + .05, z + sin(a) * q, null, .10 + random() ** 2 * .42, pilih(['#6a655f', '#7c756b', '#88725a', '#8d8573'])); }
  }

  // ---------- gedung ----------
  lukai(b, n, x, y, z, R, d = 0) {
    if (b.roboh) return; b.hp -= n; b.terakhir = this.waktu; this.sasaran = b;
    if (d < R * .5 && y > -.5) { this.lubangi(b, x, max(y, R * .22), z, R * (.40 + .1 * random())); const f = this.v.set((b.batas[0] + b.batas[1]) / 2 - x, 0, -(b.batas[2] + b.batas[3]) / 2 - z).normalize(); for (let i = 0; i < 9 * R / 7; i++) this.P.lahir(DEBU, x + ac(R * .3), y + ac(R * .3), z + ac(R * .3), -f.x * R * (.5 + random()), ac(1), -f.z * R * (.5 + random()), 2.5 + random() * 3, R * .1, R * .42); if (R > 4) this.nyala(x + f.x * .9, max(.3, y - R * .22), z + f.z * .9, .8 + R * .07, 16 + random() * 14); }
    if (b.hp <= 0) this.runtuhkan(b, x, z); else if (b.hp < b.hpAwal * .45 && !b.siap) this.siapkan(b, x, z);
  }
  lubangi(b, x, y, z, r) { isiGedung(b, this.D); const q = this.lubang.find((l) => l.b === b && hypot(l.x - x, l.y - y, l.z - z) < l.r * .55); if (q) { q.r = min(8, sqrt(q.r * q.r + r * r * .5)); q.x += (x - q.x) * .3; q.y += (y - q.y) * .3; q.z += (z - q.z) * .3; } else this.lubang.push({ x, y, z, r, b }); this.kotor = true; }
  siapkan(b, x, z) { b.siap = pecah(b, { x, z }, 0); isiGedung(b, this.D); b.asalX = x; b.asalZ = z; }
  runtuhkan(b, x, z) {
    if (b.roboh) return; b.roboh = true; b.asalX ??= x; b.asalZ ??= z; isiGedung(b, this.D); const gen = b.siap && !b.siap.hasil ? b.siap : null; this.jatuh.push({ b, gen: gen ?? (b.siap ? null : pecah(b, { x, z }, 0)), hasil: b.siap?.hasil ? b.siap : null, tahap: 'retak', t: 0 }); this.roboh++; this.guncang(.8);
  }
  langkahRuntuh(j, dt) {
    const { b } = j, [a, e, c, f] = b.batas, cx = (a + e) / 2, cz = -(c + f) / 2, D = this.D; j.t += dt;
    if (j.tahap === 'retak') {
      if (!j.hasil) { const s = performance.now(); for (;;) { const r = j.gen.next(); if (r.done) { j.hasil = r.value; break; } if (performance.now() - s > (this.cepat ? 1e9 : 9)) break; } }
      for (let i = 0; i < 2; i++) this.tepi(b, (x, z) => this.P.lahir(DEBU, x, random() * b.badan, z, ac(.6), -1.5, ac(.6), 2, .3, 1.6)); if (random() < dt * 12) this.tepi(b, (x, z) => this.puing.tambah(x, b.badan * random(), z, [ac(2), 0, ac(2)], .15 + random() * .5, pilih(WARNA_PUING)));
      if (j.hasil && j.t > .55) { // tukar gedung utuh dengan potongannya
        const T = this.rt.uRT.value; j.mesh = j.hasil.hasil.map(([mat, g, bayang]) => { const r = g.attributes.aR; for (let i = 0; i < r.count; i++) r.array[i * 4] += T; const m = new THREE.Mesh(g, this.rt.bahan(mat)); m.frustumCulled = false; m.castShadow = bayang; m.receiveShadow = true; m.customDepthMaterial = this.rt.dalam; m.name = 'runtuhan'; this.scene.add(m); return m; });
        this.sembunyi(b); this.F.cabut(b); j.gunduk = gundukan(b, D.bahan.puing.mat); j.gunduk.scale.y = .001; this.scene.add(j.gunduk); j.tahap = 'jatuh'; j.t = 0; j.lama = sqrt(2 * b.puncak / 9) + 1.4; this.F.timbunan.push({ b, x0: a - 5, x1: e + 5, y0: c - 5, y1: f + 5 }); b.sisa = j;
        const jarak = hypot(cx - this.dekat.x, cz - this.dekat.z); this.suara?.runtuh(min(1, b.tinggi / 40), jarak); for (const l of this.api) if (l.b === b) l.umur = min(l.umur, 2); this.kotorT = 0;
      }
    } else if (j.tahap === 'jatuh') {
      const u = min(1, j.t / j.lama), luas = (e - a) * (f - c), jarak = hypot(cx - this.dekat.x, cz - this.dekat.z); j.gunduk.scale.y = max(.001, u * u * (3 - 2 * u)); this.guncang(dt * 9 * min(1.6, b.tinggi / 18) / (1 + jarak * .02)); const s = min(9, 2.6 + b.tinggi * .12);
      for (let i = 0; i < 5; i++) this.tepi(b, (x, z, nx, nz) => { const q = (6 + random() * 9) * (.5 + u); this.P.lahir(DEBU, x, .5 + random() * 2.5 * (1 + b.tinggi * .04), z, nx * q, 1 + random() * 3, nz * q, 5 + random() * 6, s * .4, s * (1 + random() * .9)); });
      for (let i = 0; i < 2; i++) this.P.lahir(DEBU, a + random() * (e - a), max(1, b.puncak * (1 - u * u) * random()), -(c + random() * (f - c)), ac(3), 2 + random() * 3, ac(3), 5 + random() * 5, s * .5, s * 1.7);
      if (random() < dt * 34) this.tepi(b, (x, z, nx, nz) => this.puing.tambah(x, b.badan * (1 - u) * random() + 1, z, [nx * (2 + random() * 7), 2 + random() * 5, nz * (2 + random() * 7)], .2 + random() ** 2 * 1.1, pilih(WARNA_PUING)));
      if (u >= 1) { j.tahap = 'diam'; const n = min(120, 20 + luas / 10); for (let i = 0; i < n; i++) { const x = a - 2 + random() * (e - a + 4), y = c - 2 + random() * (f - c + 4), h = timbunan(b, x, y); if (h > .15) this.puing.tambah(x, h + .1, -y, null, .3 + random() ** 2 * 1.5, pilih(WARNA_PUING)); } for (let i = 0; i < min(6, 2 + luas / 300); i++) { const x = a + random() * (e - a), y = c + random() * (f - c); this.nyala(x, timbunan(b, x, y) + .1, -y, .7 + random() * 1.1, 28 + random() * 40, true); }
        const g = j.gunduk.geometry, R = this.F.RAPIER; b.benda = []; this.F.statis(R.ColliderDesc.trimesh(new Float32Array(g.attributes.position.array), new Uint32Array(g.index.array)), b); for (const p of D.pohon.daftar) if (!p.hilang && p.x > a - 4 && p.x < e + 4 && p.y > c - 4 && p.y < f + 4 && !p.tumbang) this.tumbangkan(p, atan2(p.x - cx, -p.y - cz), 1.2); }
    }
  }
  tepi(b, f) { const t = b.g.titik, i = floor(random() * t.length), [ax, ay] = t[i], [bx, by] = t[(i + 1) % t.length], s = random(), l = hypot(bx - ax, by - ay) || 1; let nx = (by - ay) / l, ny = -(bx - ax) / l; const x = ax + (bx - ax) * s, y = ay + (by - ay) * s; if (didalam(t, x + nx * .3, y + ny * .3)) { nx = -nx; ny = -ny; } f(x + nx * .4, -(y + ny * .4), nx, -ny); }
  sembunyi(b) {
    if (b.mesh) b.mesh.forEach((m) => { m.visible = false; }); else for (const [m, s, e] of b.rentang) { const I = m.geometry.index; (b.asli ??= new Map()).set(m, I.array.slice(s, e)); I.array.fill(0, s, e); I.addUpdateRange(s, e - s); I.needsUpdate = true; } b.isi?.forEach((m) => { m.visible = false; });
  }

  // ---------- pohon dan api ----------
  bakar(p, laju) { if (p.hilang || p.bakar >= 1) return; p.laju = max(p.laju, laju); if (p.bakar === 0) p.bakar = .001; this.pohonAktif.add(p); }
  tumbangkan(p, arah, dorong = 1) { if (p.tumbang || p.hilang) return; p.tumbang = true; p.arah = arah; p.vS = .25 * dorong; this.pohonAktif.add(p); this.F.cabut(p); this.puing.P.lahir(DEBU, p.x, p.dasar + .3, -p.y, 0, 1, 0, 2, .4, 1.8); }
  nyala(x, y, z, r, umur, b = null) { if (this.api.length > 70) this.api.shift(); this.api.push({ x, y, z, r, umur, mulai: umur, b, s: random() }); }
  semburApi(x, y, z, r, k, dt) { // nyala satu sumber: api, asap, bara
    const P = this.P; if (random() < dt * 26 * k) P.lahir(API, x + ac(r * .55), y + random() * r * .3, z + ac(r * .55), ac(.5), .8 + random() * 1.4, ac(.5), .55 + random() * .65, r * .40, r * (.62 + random() * .45)); if (random() < dt * 4.2 * k) P.lahir(ASAP, x + ac(r * .3), y + r * 1.3, z + ac(r * .3), ac(.4), 1.6 + random(), ac(.4), 5 + random() * 5, r * .5, r * (1.7 + random() * 1.6)); if (random() < dt * 5 * k) P.lahir(BARA, x + ac(r * .5), y + r * .6, z + ac(r * .5), ac(1), 1.5 + random() * 2, ac(1), 1.6 + random() * 1.6, .035, .02);
  }

  perbarui(dt, pos) {
    this.waktu += dt; this.dekat.copy(pos); this.P.perbarui(dt); this.bekas.perbarui(dt); this.puing.perbarui(dt); this.rt.uRT.value += dt; this.kejut = max(0, this.kejut - dt * 2.6); const lampu = [];
    for (const b of this.D.bangunan) if (b.siap?.next && !b.roboh) { const s = performance.now(); while (performance.now() - s < 2.5) { const r = b.siap.next(); if (r.done) { b.siap = r.value; break; } } }
    for (const j of this.jatuh) if (j.tahap !== 'diam') this.langkahRuntuh(j, dt);
    // pohon terbakar dan tumbang
    let ubah = false; for (const p of this.pohonAktif) {
      const x = p.x, z = -p.y, jarak = hypot(x - pos.x, z - pos.z); if (p.bakar > 0 && p.bakar < 1) { p.bakar = min(1, p.bakar + p.laju * dt); ubah = true; const k = jarak > 170 ? .15 : jarak > 80 ? .5 : 1, kuat = sin(min(1, p.bakar * 1.15) * PI) ** .5, D = p.L * .36, up = cos(p.sudut), lr = sin(p.sudut), n = p.h > 4 ? 5 : 2; for (let i = 0; i < n; i++) { const t = i ? .5 + random() * .42 : .12 + random() * .35, h = p.h * t, s = random() * 6.28, q = i ? D * (.55 + random() * .75) * (1 - abs(t - .68) * 1.4) : .15, px = x + sin(p.arah) * lr * h + cos(s) * q, pz = z + cos(p.arah) * lr * h + sin(s) * q; this.semburApi(px, p.dasar + h * up + .2, pz, i ? .75 + p.L * .16 : .6, k * kuat * 1.1, dt); } if (jarak < 90) lampu.push({ x, y: p.dasar + p.h * .6, z, r: 6 + p.L * 2, w: [1.5 * kuat, .58 * kuat, .14 * kuat], j: jarak }); if (p.bakar > .3 && random() < dt * .16) this.tular(p); if (p.bakar > .72 && !p.tumbang && p.h > 4 && random() < dt * .30) this.tumbangkan(p, random() * 6.28, .5); }
      if (p.tumbang && !p.rebah) { p.vS += 1.9 / sqrt(max(3, p.h) / 8) * sin(max(.06, p.sudut)) * dt * 1.6; p.sudut += p.vS * dt; const akhir = 1.50 + (p.id % 7) * .008; if (p.sudut > akhir) { p.sudut = akhir; p.rebah = true; const l = p.h; for (let i = 0; i < 14; i++) { const t = .2 + random() * .8; this.P.lahir(DEBU, x + sin(p.arah) * l * t + ac(1), .4, z + cos(p.arah) * l * t + ac(1), ac(3), .6 + random(), ac(3), 2.5 + random() * 2, .6, 2.4); } this.guncang(min(.7, p.h * .05) / (1 + jarak * .05)); this.suara?.siap && this.suara.bising(.5, 500, 70, .5 / (1 + jarak * .04)); } ubah = true; }
      if ((p.bakar === 0 || p.bakar >= 1) && (!p.tumbang || p.rebah)) { this.pohonAktif.delete(p); if (p.bakar >= 1) this.nyala(x, p.dasar + .2, z, .5, 9); }
    } if (ubah) this.D.pohon.tandai();
    for (const a of this.api) { a.umur -= dt; const jarak = hypot(a.x - pos.x, a.z - pos.z), k = (jarak > 220 ? .12 : jarak > 110 ? .4 : 1) * min(1, a.umur / 4) * min(1, (a.mulai - a.umur) * 3 + .2); this.semburApi(a.x, a.y, a.z, a.r, k * (a.r < .8 ? .6 : 1), dt); if (a.r > .6 && jarak < 110) lampu.push({ x: a.x, y: a.y + a.r, z: a.z, r: 5 + a.r * 6, w: [2.2 * k, .95 * k, .28 * k], j: jarak }); } this.api = this.api.filter((a) => a.umur > 0);
    for (const l of this.lubang) if (!l.b.roboh && random() < dt * .25 && hypot(l.x - pos.x, l.z - pos.z) < 120) this.puing.tambah(l.x + ac(l.r * .5), l.y + ac(l.r * .4), l.z + ac(l.r * .5), [ac(1), 0, ac(1)], .06 + random() * .16, pilih(WARNA_PUING));
    lampu.sort((a, b) => a.j - b.j); const kedip = .8 + .2 * sin(this.waktu * 23) * sin(this.waktu * 11.3); this.kilat = this.kilat.filter((k) => (k.t += dt) < k.d); this.pasca.lampu = [...this.kilat.map((k) => { const s = (1 - k.t / k.d) ** 2 * k.k; return { x: k.x, y: k.y, z: k.z, r: k.r, w: [s, s * .55, s * .22] }; }), ...(this.lampuLaser ?? []), ...lampu.slice(0, 3).map((l) => ({ ...l, w: l.w.map((v) => v * kedip) }))].slice(0, 4);
    if (this.kotor || (this.tU = (this.tU ?? 0) + dt) > .4) this.unggah(pos);
  }
  tular(p) { for (const q of this.D.pohon.daftar) if (q !== p && !q.hilang && q.bakar === 0 && hypot(q.x - p.x, q.y - p.y) < (q.L + p.L) * .42 && random() < .5) { this.bakar(q, .045); break; } }
  unggah(pos) { // 24 lubang dan kawah terdekat dikirim ke shader
    this.kotor = false; this.tU = 0; const dekat = (l) => l.sort((a, b) => a.j - b.j).slice(0, 24), L = dekat(this.lubang.filter((l) => !l.b.roboh || l.b.sisa?.tahap !== 'diam').map((l) => ({ ...l, j: hypot(l.x - pos.x, l.z - pos.z) - l.r * 4 }))), K = dekat(this.F.kawah.map((k) => ({ ...k, j: hypot(k.x - pos.x, k.z - pos.z) }))); L.forEach((l, i) => bersama.uLubang.value[i].set(l.x, l.y, l.z, l.r)); bersama.uLubangN.value = L.length; K.forEach((k, i) => bersama.uKawah.value[i].set(k.x, k.z, k.r, 0)); bersama.uKawahN.value = K.length;
  }
  /** Mengembalikan kampus seperti semula. */
  pulihkan() {
    for (const b of this.D.bangunan) { if (b.roboh) { this.F.cabut(b); if (b.mesh) b.mesh.forEach((m) => { m.visible = true; }); else for (const [m, s, e] of b.rentang) { const I = m.geometry.index; I.array.set(b.asli.get(m), s); I.addUpdateRange(s, e - s); I.needsUpdate = true; } b.asli = null; this.F.pasangGedung(b); } if (b.isi) { for (const m of b.isi) { m.removeFromParent(); m.geometry.dispose(); } b.isi = null; } b.roboh = false; b.siap = null; b.sisa = null; b.asalX = b.asalZ = undefined; b.hp = b.hpAwal; }
    for (const j of this.jatuh) { for (const m of [...(j.mesh ?? []), j.gunduk]) if (m) { this.scene.remove(m); m.geometry.dispose(); } } this.jatuh = []; this.lubang = []; this.api = []; this.F.kawah.length = this.F.timbunan.length = 0; this.mangkuk.count = 0; this.puing.hapus(); this.bekas.hapus(); this.pohonAktif.clear(); this.roboh = 0; this.sasaran = null; this.kotor = true;
    for (const p of this.D.pohon.daftar) { if (p.tumbang || p.hilang) { this.F.cabut(p); this.F.pasangPohon(p); } Object.assign(p, { bakar: 0, laju: 0, sudut: 0, vS: 0, tumbang: false, rebah: false, hilang: false, hp: p.h < 3 ? 25 : 60 + p.h * 9 }); } this.D.pohon.tandai(); this.D.rumput.pulih();
  }
}
