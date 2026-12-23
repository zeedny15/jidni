// Gedung runtuh: segitiga gedung dipotong menurut kisi lantai dan kolom, lalu tiap potongan jatuh lewat rumus di shader.
// Tekstur fasad asli tetap menempel di tiap potongan, jadi yang runtuh memang gedungnya, bukan model pengganti.
import * as THREE from 'three';
import { Cetak } from '../dunia/cetak.js';
import { GLSL_LUKA } from '../dunia/luka.js';
import { bersama } from '../dunia/bahan.js';

const { floor, ceil, max, min, abs, hypot, PI, cos, sin, round, sqrt } = Math, GR = 9;
export const didalam = (t, x, y) => { let a = false; for (let i = 0, j = t.length - 1; i < t.length; j = i++) { const [xi, yi] = t[i], [xj, yj] = t[j]; if (yi > y !== yj > y && x < (xj - xi) * (y - yi) / (yj - yi) + xi) a = !a; } return a; };
const jarakTepi = (t, x, y) => { let d = 1e9; for (let i = 0; i < t.length; i++) { const [ax, ay] = t[i], [bx, by] = t[(i + 1) % t.length], dx = bx - ax, dy = by - ay, s = max(0, min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))); d = min(d, hypot(x - ax - s * dx, y - ay - s * dy)); } return didalam(t, x, y) ? d : -d; };
const acak = (a, b, c) => { const v = sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return v - floor(v); }, halus = (a, b, x) => { x = max(0, min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const derau = (x, y) => { const i = floor(x), j = floor(y), u = halus(0, 1, x - i), v = halus(0, 1, y - j), h = (a, b) => acak(a, b, 3); return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v; };

/** Tinggi tumpukan puing sebuah gedung pada titik peta. */
export const timbunan = (b, x, y) => { const s = jarakTepi(b.g.titik, x, y), H = min(7.5, max(.8, b.tinggi * .13)); if (s < -4.5) return 0; let h = H * halus(-4.2, min(7, b.ruji), s) * (.45 + .75 * derau(x / 5, y / 5) + .35 * derau(x / 1.7 + 9, y / 1.7)); for (const l of b.g.lubang ?? []) if (didalam(l, x, y)) h *= .5; return h; };

/** Isi gedung: pelat lantai, kolom, dan sekat yang ikut berjatuhan saat gedung roboh. Tidak pernah digambar sebelum itu, dan tingginya dibatasi atap di atas tiap titik supaya tidak menonjol dari bagian gedung yang lebih rendah. */
export function* isiGedung(b, D) {
  const c = new Cetak(D.bahan), [cx, cy, d, U, W] = b.kotak, f = c.bingkai(cx, cy, 90 - d), nx = max(1, ceil((W - 1.4) / 4.4)), nz = max(1, ceil((U - 1.4) / 4.4)), sx = (W - 1.4) / nx, sz = (U - 1.4) / nz, X = (i) => -W / 2 + .7 + i * sx, Z = (j) => -U / 2 + .7 + j * sz, H = b.badan, n = max(1, round(H / 3.6)), hl = H / n, atap = yield* tinggiAtap(b, nx, nz, (i, j) => { const [x, , z] = f.w(X(i), 0, Z(j)); return [x, z]; }), Hs = (i, j) => min(H, atap[i][j] - .3);
  const titik = (i, j) => { const [x, , z] = f.w(X(i), 0, Z(j)); return jarakTepi(b.g.titik, x, -z) > .3 && !(b.g.lubang ?? []).some((l) => didalam(l, x, -z)); }, T = Array.from({ length: nx + 1 }, (_, i) => Array.from({ length: nz + 1 }, (_, j) => titik(i, j))), sel = (i, j) => T[i]?.[j] && T[i + 1]?.[j] && T[i][j + 1] && T[i + 1][j + 1];
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { if (!sel(i, j)) continue; let e = i; while (e + 1 < nx && sel(e + 1, j)) e++; let hi = 1e9; for (let q = i; q <= e + 1; q++) hi = min(hi, Hs(q, j), Hs(q, j + 1)); for (let k = 1; k <= n; k++) if (k * hl <= hi + .1) f.kotak('dalam', X(i), X(e + 1), k * hl - .34, k * hl - .04, Z(j), Z(j + 1), { bawah: true, warna: '#cfc8bc', tanpa: `${sel(i, j + 1) ? 'd' : ''}${sel(i, j - 1) ? 'b' : ''}` }); i = e; yield; }
  for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) { if (!j) yield; if (!T[i][j]) continue; const x = X(i), z = Z(j), h0 = Hs(i, j); if (h0 < 1) continue; f.kotak('dalam', x - .2, x + .2, 0, h0, z - .2, z + .2, { warna: '#b8b1a6', tanpa: 'a' }); if (i % 2 === 1 && j < nz && T[i][j + 1]) f.kotak('dalam', x - .07, x + .07, 0, max(.5, min(h0, Hs(i, j + 1))), z, z + sz * (acak(i, j, 1) < .35 ? .6 : 1), { warna: ['#e4ddcb', '#d5dcd8', '#e6d9c2'][(i + j) % 3], tanpa: 'a' }); if (nz > 2 && j % 2 === 1 && i < nx && T[i + 1]?.[j] && acak(i, j, 2) < .6) f.kotak('dalam', x, x + sx, 0, max(.5, min(h0, Hs(i + 1, j))), z - .07, z + .07, { warna: '#ddd6c6', tanpa: 'a' }); }
  yield; const wadah = new THREE.Group(); c.bangun(wadah, { nama: 'isi' }); return [...wadah.children];
}
/** Tinggi atap di atas tiap titik kisi (nilai terendah di sekitarnya, supaya balkon dan tritisan tidak ikut dihitung). */
function* tinggiAtap(b, nx, nz, titik) {
  const G = Array.from({ length: nx + 1 }, (_, i) => Array.from({ length: nz + 1 }, (_, j) => { const [x, z] = titik(i, j); return [[x, z, 0], [x + 1.3, z, 0], [x - 1.3, z, 0], [x, z + 1.3, 0], [x, z - 1.3, 0]]; })), semua = G.flat(2); let n = 0;
  for (const [m, s, e] of b.mesh ? b.mesh.map((m) => [m, 0, m.geometry.index.count]) : b.rentang) { const I = m.geometry.index.array, A = m.geometry.attributes.position.array, N = m.geometry.attributes.normal.array; for (let i = s; i < e; i += 3) { if (++n % 250 === 0) yield; const a = I[i] * 3, c = I[i + 1] * 3, d = I[i + 2] * 3; if (N[a + 1] < .3) continue; const ax = A[a], az = A[a + 2], bx = A[c] - ax, bz = A[c + 2] - az, cx = A[d] - ax, cz = A[d + 2] - az, q = bx * cz - cx * bz; if (abs(q) < 1e-6) continue; const x0 = min(0, bx, cx) + ax, x1 = max(0, bx, cx) + ax; for (const t of semua) { if (t[0] < x0 || t[0] > x1) continue; const x = t[0] - ax, z = t[1] - az, u = (x * cz - cx * z) / q, v = (bx * z - x * bz) / q; if (u >= -1e-4 && v >= -1e-4 && u + v <= 1.0001) t[2] = max(t[2], A[a + 1] + (A[c + 1] - A[a + 1]) * u + (A[d + 1] - A[a + 1]) * v); } } }
  return G.map((k) => k.map((q) => min(...q.map((t) => t[2]))));
}

/** Larik bertipe yang tumbuh sendiri, supaya hasil potongan langsung siap dikirim ke kartu grafis tanpa disalin ulang. */
class Tumbuh { constructor(Jenis, n) { this.a = new Jenis(n); this.n = 0; } tambah(...v) { if (this.n + v.length > this.a.length) { const b = new this.a.constructor(this.a.length * 2); b.set(this.a); this.a = b; } for (let i = 0; i < v.length; i++) this.a[this.n++] = v[i]; } get isi() { return this.a.subarray(0, this.n); } }
const buang = function () { this.array = null; }, KOLOM = 256; // sesudah terkirim, salinan di memori utama dilepas

/** Menyiapkan keruntuhan: isi gedung, semua segitiga yang dipotong menurut kisi, lalu gundukannya. Generator, jadi bisa dicicil beberapa milidetik per bingkai. */
export function* siapRuntuh(b, asal, D) {
  const isi = yield* isiGedung(b, D), [cx, cy, d, U, W] = b.kotak, a = d * PI / 180, ca = cos(a), sa = sin(a), H = b.puncak, su = U / max(1, round(U / 5.2)), sw = W / max(1, round(W / 5.2)), hl = b.badan / max(1, round(b.badan / 3.6)), keU = (x, z) => (x - cx) * ca + (-z - cy) * sa + U / 2, keW = (x, z) => -(x - cx) * sa + (-z - cy) * ca + W / 2, luar = new Map(), sel = new Map(), data = new Tumbuh(Float32Array, 12 * KOLOM * 4);
  const potong = (p, ax, h) => { const A = [], B = []; for (let i = 0; i < p.length; i++) { const u = p[i], v = p[(i + 1) % p.length], du = u[ax] - h, dv = v[ax] - h; (du <= 0 ? A : B).push(u); if (du * dv < 0) { const t = du / (du - dv), m = u.map((q, k) => q + (v[k] - q) * t); A.push(m); B.push(m); } } return [A, B]; };
  const belah = (p, ax, s, o) => { let lo = 1e9, hi = -1e9; for (const v of p) { lo = min(lo, v[ax]); hi = max(hi, v[ax]); } const i0 = floor((lo - o) / s + 1e-3), i1 = floor((hi - o) / s - 1e-3); if (i1 <= i0) return [[i0, p]]; if (hi - lo < 1.3) return [[floor(((lo + hi) / 2 - o) / s), p]]; const r = []; for (let i = i0; i < i1; i++) { const [A, B] = potong(p, ax, o + (i + 1) * s); if (A.length > 2) r.push([i, A]); p = B; if (p.length < 3) break; } if (p.length > 2) r.push([i1, p]); return r; };
  const hu = keU(asal.x, asal.z), hw = keW(asal.x, asal.z), besar = max(U, W, 12); let hitung = 0;
  // tiap petak bangunan punya titik pusat, saat jatuh, tinggi jatuh, dan geseran; disimpan di tekstur kecil, bukan diulang di tiap titik sudut
  const nomor = (iy, iu, iw) => { const k = `${iy},${iu},${iw}`; let s = sel.get(k); if (s !== undefined) return s; const u = (iu + .5) * su, w = (iw + .5) * sw, y = max(.2, (iy + .5) * hl), r1 = acak(iy, iu, iw), r2 = acak(iu, iw, iy + 7), r3 = acak(iw, iy, iu + 13), lu = u - U / 2, lw = w - W / 2, x = cx + lu * ca - lw * sa, yy = cy + lu * sa + lw * ca, luas = 1 + .10 * r2, ox = (x - cx) * (luas - 1) + (r2 - .5) * 3.4, oy = (yy - cy) * (luas - 1) + (r3 - .5) * 3.4, tim = timbunan(b, x + ox, yy + oy), rest = min(y, tim * (.35 + .75 * r1)), turun = max(0, y - rest), tunda = .95 * min(1.4, hypot(u - hu, w - hw) / besar) + r1 * .16 + (y / max(H, 1)) * .10; s = sel.size; data.tambah(x, y, -yy, 0, tunda, turun, r1 + r2 * .001, r3, ox, -oy, 0, (r2 < .5 ? -1 : 1) * (turun > 1 ? .7 + r3 * 1.0 : .12)); sel.set(k, s); return s; };
  const sumber = b.mesh ? b.mesh.map((m) => [m, 0, m.geometry.index.count]) : [...b.rentang]; for (const m of isi) sumber.push([m, 0, m.geometry.index.count]);
  for (const [m, mulai, akhir] of sumber) {
    if (!luar.has(m.material)) luar.set(m.material, { p: new Tumbuh(Float32Array, 6144), n: new Tumbuh(Int8Array, 8192), u: new Tumbuh(Float32Array, 4096), c: new Tumbuh(Float32Array, 6144), k: new Tumbuh(Float32Array, 2048), t: new Tumbuh(Int8Array, 8192), i: new Tumbuh(Uint32Array, 4096), bayang: false }); const L = luar.get(m.material), g = m.geometry, I = b.asli?.get(m) ?? g.index.array, P = g.attributes.position.array, N = g.attributes.normal.array, V = g.attributes.uv.array, C = g.attributes.color.array; L.bayang ||= m.castShadow; const geser = b.asli?.has(m) ? mulai : 0;
    for (let i = mulai; i < akhir; i += 3) {
      const t = [0, 1, 2].map((k) => { const v = I[i + k - geser], x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2]; return [x, y, z, N[v * 3], N[v * 3 + 1], N[v * 3 + 2], V[v * 2], V[v * 2 + 1], C[v * 3], C[v * 3 + 1], C[v * 3 + 2], keU(x, z), y, keW(x, z)]; }), nn = t[0], nu = abs(nn[3] * ca - nn[5] * sa), ny = abs(nn[4]);
      for (const [iy, p] of belah(t, 12, hl, 0)) for (const [iu, q] of belah(p, 11, su, (acak(iy, 3, 1) - .5) * su * .5)) for (const [iw, k] of belah(q, 13, sw, (acak(iy, iu, 5) - .5) * sw * .5)) {
        const s = nomor(max(0, iy), iu, iw), n0 = L.k.n;
        for (const v of k) { const eu = ((v[11] / su) % 1) * 2 - 1, ey = ((v[12] / hl) % 1) * 2 - 1, ew = ((v[13] / sw) % 1) * 2 - 1, [a1, a2] = ny > .7 ? [eu, ew] : nu > .7 ? [ew, ey] : [eu, ey]; L.p.tambah(v[0], v[1], v[2]); L.n.tambah(v[3] * 127, v[4] * 127, v[5] * 127, 0); L.u.tambah(v[6], v[7]); L.c.tambah(v[8], v[9], v[10]); L.k.tambah(s); L.t.tambah(max(-1, min(1, a1)) * 127, max(-1, min(1, a2)) * 127, 0, 0); }
        for (let j = 1; j < k.length - 1; j++) L.i.tambah(n0, n0 + j, n0 + j + 1);
      }
      if (++hitung % 24 === 0) yield;
    }
  }
  for (const m of isi) m.geometry.dispose(); yield;
  const n = sel.size, baris = max(1, ceil(n / KOLOM)), isiData = new Float32Array(baris * KOLOM * 12); isiData.set(data.isi); const tex = new THREE.DataTexture(isiData, KOLOM * 3, baris, THREE.RGBAFormat, THREE.FloatType); tex.needsUpdate = true;
  const tengah = new THREE.Sphere(new THREE.Vector3(cx, H * .4, -cy), hypot(U, W, H) * .62 + 6), hasil = []; for (const [mat, L] of luar) { const g = new THREE.BufferGeometry(); for (const [k, v, u, norm] of [['position', L.p, 3], ['normal', L.n, 4, true], ['uv', L.u, 2], ['color', L.c, 3], ['aI', L.k, 1], ['aT', L.t, 4, true]]) g.setAttribute(k, new THREE.BufferAttribute(v.isi, u, !!norm).onUpload(buang)); g.setIndex(new THREE.BufferAttribute(L.i.isi, 1).onUpload(buang)); g.boundingSphere = tengah; hasil.push([mat, g, L.bayang]); }
  return { hasil, tex, gunduk: yield* gundukan(b, D.bahan.puing.mat) };
}

const GERAK = `uniform float uRT,uT0; uniform highp sampler2D tSel; attribute float aI; vec3 aC; vec4 aR,aO;
void dataRT(out float j,out float sp,out mat3 M){ int i=int(aI+.5); ivec2 q=ivec2((i%${KOLOM})*3,i/${KOLOM}); aC=texelFetch(tSel,q,0).xyz; aR=texelFetch(tSel,q+ivec2(1,0),0); aO=texelFetch(tSel,q+ivec2(2,0),0); float t=max(0.,uRT-uT0-aR.x),tj=max(.6,sqrt(2.*aR.y/${GR.toFixed(1)})); j=min(${(GR / 2).toFixed(2)}*t*t,aR.y); sp=smoothstep(.55,1.05,t/tj); float r=aO.w*sp+(aR.w-.5)*.10*smoothstep(.0,.5,t)*(1.-sp); vec3 k=normalize(vec3(sin(aR.z*57.),.22*sin(aR.z*91.),cos(aR.z*57.))); float s=sin(r),c=cos(r); M=mat3(c)+(1.-c)*mat3(k*k.x,k*k.y,k*k.z)+s*mat3(0.,k.z,-k.y,-k.z,0.,k.x,k.y,-k.x,0.); }
vec3 gerakRT(vec3 p){ float j,sp; mat3 M; dataRT(j,sp,M); return aC+M*(p-aC)+vec3(aO.x*sp,-j,aO.y*sp); }`;
export class Runtuhan {
  constructor() { this.uRT = { value: 0 }; }
  /** Bahan untuk satu gedung: shader-nya sama untuk semua gedung, hanya tekstur petak dan saat mulainya yang berbeda. */
  bahan(m, u) {
    const c = m.clone(); c.defines = { ...m.defines }; c.side = THREE.DoubleSide;
    c.onBeforeCompile = (s, r) => {
      m.onBeforeCompile(s, r); Object.assign(s.uniforms, u, { uRT: this.uRT }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + GERAK + '\nattribute vec2 aT; varying vec3 vRT;').replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n vec3 on0_=objectNormal; { float j_,s_; mat3 M_; dataRT(j_,s_,M_); objectNormal=M_*objectNormal; }').replace('vec3 dn_=objectNormal', 'vec3 dn_=on0_').replace('#include <project_vertex>', 'transformed=gerakRT(transformed); vRT=vec3(aT,uRT-uT0-aR.x);\n#include <project_vertex>');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRT;').replace('#include <map_fragment>', 'if(vRT.z>0.&&max(abs(vRT.x),abs(vRT.y))+(dB.g-.5)*.9*smoothstep(0.,.5,vRT.z)>1.06) discard;\n#include <map_fragment>').replace('#include <roughnessmap_fragment>', 'diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*.45+vec3(.17,.15,.13),smoothstep(.6,3.5,vRT.z)*.55);\n#include <roughnessmap_fragment>');
    }; c.customProgramCacheKey = () => m.customProgramCacheKey() + '|runtuh'; return c;
  }
  dalam(u) { const c = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide }); c.onBeforeCompile = (s) => { Object.assign(s.uniforms, u, { uRT: this.uRT }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + GERAK).replace('#include <project_vertex>', 'transformed=gerakRT(transformed);\n#include <project_vertex>'); }; c.customProgramCacheKey = () => 'runtuh'; return c; }
  /** Mesh potongan satu gedung. Belum digambar (rentang gambar nol) sampai keruntuhannya dimulai, tetapi sudah bisa dikirim ke kartu grafis. */
  rakit({ hasil, tex }) {
    const u = { tSel: { value: tex }, uT0: { value: 1e9 } }, dalam = this.dalam(u), mesh = hasil.map(([mat, g, bayang]) => { const m = new THREE.Mesh(g, this.bahan(mat, u)); m.frustumCulled = false; m.castShadow = bayang; m.receiveShadow = true; m.customDepthMaterial = dalam; m.name = 'runtuhan'; g.setDrawRange(0, 0); return m; });
    return { mesh, mulai: () => { u.uT0.value = this.uRT.value; for (const m of mesh) m.geometry.setDrawRange(0, Infinity); }, hapus: () => { for (const m of mesh) { m.removeFromParent(); m.geometry.dispose(); m.material.dispose(); } dalam.dispose(); tex.dispose(); } };
  }
}

/** Bayangan dinding yang ikut berlubang. */
export const bayangLubang = () => { const m = new THREE.MeshDepthMaterial(); m.onBeforeCompile = (s) => { Object.assign(s.uniforms, bersama); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vDW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvDW=(modelMatrix*vec4(transformed,1.)).xyz;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vDW; ${GLSL_LUKA}`).replace('void main() {', 'void main() { if(uLubangN>0){ vec4 k=luka(vDW); if(k.x<1.&&k.w<.5) discard; }'); }; m.customProgramCacheKey = () => 'lubang'; return m; };

/** Gundukan puing: kisi tinggi di atas tapak gedung. */
export function* gundukan(b, bahan) {
  const t = b.g.titik, x0 = min(...t.map((q) => q[0])) - 5, x1 = max(...t.map((q) => q[0])) + 5, y0 = min(...t.map((q) => q[1])) - 5, y1 = max(...t.map((q) => q[1])) + 5, s = max(1, hypot(x1 - x0, y1 - y0) / 90), nx = ceil((x1 - x0) / s), ny = ceil((y1 - y0) / s), p = [], u = [], c = [], i = [], W = nx + 1;
  for (let j = 0; j <= ny; j++) for (let k = 0; k <= nx; k++) { if (k % 24 === 0) yield; const x = x0 + k * s + (acak(k, j, 1) - .5) * s * .5, y = y0 + j * s + (acak(k, j, 2) - .5) * s * .5, h = timbunan(b, x, y), g = .62 + .5 * derau(x / 3, y / 3); p.push(x, h > .03 ? h + (acak(k, j, 4) - .5) * .5 * min(1, h) : -.25, -y); u.push(x / 4, y / 4); c.push(g, g * .97, g * .92); if (j && k) { const e = j * W + k; i.push(e - W - 1, e - W, e, e - W - 1, e, e - 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(i); g.computeVertexNormals(); yield; const m = new THREE.Mesh(g, bahan); m.castShadow = m.receiveShadow = true; m.name = 'gundukan'; m.scale.y = .001;
  // jala tabrakan cukup separuh rapatnya
  const T = [], baca = (k, j) => min(ny, j) * W + min(nx, k); for (let j = 0; j < ny; j += 2) for (let k = 0; k < nx; k += 2) { const q = [baca(k, j), baca(k + 2, j), baca(k + 2, j + 2), baca(k, j + 2)]; T.push(q[0], q[1], q[2], q[0], q[2], q[3]); } const baru = new Map(), tp = [], ti = T.map((v) => { let n = baru.get(v); if (n === undefined) { n = baru.size; baru.set(v, n); tp.push(p[v * 3], p[v * 3 + 1], p[v * 3 + 2]); } return n; });
  m.userData.jala = [new Float32Array(tp), new Uint32Array(ti)]; return m;
}
