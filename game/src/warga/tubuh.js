// Tubuh warga kampus: ratusan orang digambar lewat beberapa panggilan saja. Pose dipanggang ke tekstur sekali saat memuat,
// lalu tiap orang hanya menyimpan posisi, dua baris pose, dan warna bajunya. Bentuk dasarnya orang umum (MakeHuman, CC0), bukan wajah siapa pun.
import * as THREE from 'three';
import { Orang } from '../inti/orang.js';

const { sin, PI, max, min } = Math, D = PI / 180, L = (a, b, t) => a + (b - a) * t, halus = (x) => { x = min(1, max(0, x)); return x * x * (3 - 2 * x); };
const V = (x, y, z) => new THREE.Vector3(x, y, z), a1 = V(), a2 = V(), a3 = V(), M = new THREE.Matrix4(), q0 = new THREE.Quaternion(), q9 = new THREE.Quaternion();

/** [nama, jumlah bingkai, lama satu putaran (detik), berulang] */
const KLIP = [
  ['diam', 32, 4.2, 1], ['ngobrol', 48, 5.5, 1], ['ponsel', 24, 4, 1], ['jalan', 32, 1.06, 1], ['lari', 24, .62, 1], ['panik', 24, .60, 1],
  ['tepi', 32, 4.5, 1], ['tepiNgobrol', 48, 6, 1], ['tepiPonsel', 24, 4, 1], ['sila', 32, 4.5, 1], ['silaNgobrol', 48, 6, 1], ['silaPonsel', 24, 4, 1], ['simpuh', 48, 6, 1], ['meringkuk', 24, .7, 1],
  ['bangunTepi', 20, .75, 0], ['bangunSila', 26, 1.05, 0], ['bangunSimpuh', 24, .95, 0], ['turunRingkuk', 14, .45, 0], ['jatuh', 18, .55, 0], ['bangkit', 34, 1.5, 0], ['toleh', 40, 2.6, 1], ['kendara', 2, 1, 1], ['bonceng', 2, 1, 1],
];
export const GERAK = {}; { let n = 0; for (const [k, b, s, u] of KLIP) { GERAK[k] = { mulai: n, n: b, lama: s, ulang: !!u }; n += b; } GERAK.jumlah = n; }

const rangka = (H, o) => {
  const g = new THREE.Group(), t = H.tulang.map((n, i) => { const b = new THREE.Bone(), p = H.induk[i], s = o.sendi[i], q = p < 0 ? [0, 0, 0] : o.sendi[p]; b.name = n; b.position.set(s[0] - q[0], s[1] - q[1], s[2] - q[2]); return b; });
  t.forEach((b, i) => (H.induk[i] < 0 ? g : t[H.induk[i]]).add(b));
  for (const S of 'LR') { const sg = S === 'L' ? 1 : -1, h = t[H.tulang.indexOf('hand' + S)], f = V(...o.sendi[H.tulang.indexOf('hand' + S)]).sub(V(...o.sendi[H.tulang.indexOf('fore' + S)])).normalize(); for (let i = 1; i < 6; i++) { const a = new THREE.Bone(), b = new THREE.Bone(); a.name = `f${i}a${S}`; b.name = `f${i}b${S}`; a.position.copy(f).multiplyScalar(i === 1 ? .03 : .085).add(V(sg * .002, 0, (i === 1 ? .035 : .03 - (i - 2) * .02))); b.position.copy(f).multiplyScalar(.032); a.add(b); h.add(a); } }
  return g;
};

/** Kaki lewat arah paha dan betis, engselnya mengikuti lutut manusia. */
function kaki(o, S, dp, db, telapak = 0) {
  const p = a1.copy(dp).normalize().clone(), b = a2.copy(db).normalize().clone(), x = V().crossVectors(p, b); if (x.lengthSq() < 1e-4) x.set(1, 0, 0); x.normalize(); const y = p.clone().negate(), z = V().crossVectors(x, y).normalize(); o.t['thigh' + S].quaternion.setFromRotationMatrix(M.makeBasis(x, y, z)); o.t['shin' + S].quaternion.setFromAxisAngle(a3.set(1, 0, 0), p.angleTo(b)); o.t['foot' + S].quaternion.setFromAxisAngle(a3.set(1, 0, 0), telapak * D);
}
/** Telapak rata menghadap depan badan, apa pun sudut betisnya. */
const rata = (o, S, putar = 0) => { const f = o.t['foot' + S]; o.badan.updateMatrixWorld(true); f.parent.getWorldQuaternion(q0).invert(); f.quaternion.copy(q0.multiply(q9.setFromAxisAngle(a3.set(0, 1, 0), putar * D))); };
/** Geser pinggul supaya sendi kaki setinggi berdiri biasa. */
const menapak = (o, tinggi0) => { o.badan.updateMatrixWorld(true); const y = min(...['L', 'R'].map((S) => o.t['foot' + S].getWorldPosition(a1).y)); o.t.hips.position.y += tinggi0 - y; };

function pose(o, nama, u, ctx) {
  const t = o.t, w = u * 2 * PI, nafas = sin(w), P = (n, x, y = 0, z = 0) => o.putar(n, x, y, z), A = (S, au, al) => o.lengan(S, a1.set(...au), a2.set(...al)); t.hips.position.copy(o.pinggul0);
  const bicara = (dasar) => { const s = max(0, sin(w * 2)) * .7 + max(0, sin(w * 3 + 1)) * .3, k = halus(sin(w) * 1.4 + .4); A('R', [-.24 - .10 * k, L(-.92, -.70, k), L(.12, .40, k) + dasar * .2], [L(-.10, .12, k), L(-.70, .30 + .35 * s, k), L(.70, .90, k)]); P('head', 3 - 5 * s * k + 2 * sin(w * 3), 10 * sin(w) + 4 * sin(w * 2 + 1), 3 * sin(w * 2)); };
  const lihatPonsel = (p) => { A('R', [-.18, -.92, .34], [.30, .50 + .02 * nafas, .80]); t.handR.quaternion.setFromAxisAngle(o.arah.foreR, 82 * D); P('neck', 14 + p); P('head', 20 + p + 1.5 * nafas, 2 * nafas); };
  const duduk = (condong, putar = 0) => { P('hips', -8 + condong * .3, putar, 0); P('spine', 10 + condong * .5, 0, 0); P('chest', 8 + condong * .4 + nafas * 1.1, 0, 0); P('neck', -5); P('head', -3 + nafas, 12 * sin(w), 0); };
  if (['diam', 'ngobrol', 'ponsel', 'toleh'].includes(nama)) {
    const g = nama === 'toleh' ? 0 : sin(w); t.hips.position.x += g * .018; P('hips', 0, 4 * g, 1.6 * g); P('spine', 1, 0, -1.2 * g); P('chest', 1 + nafas * .8, 0, 0); P('neck', 0); P('head', 2, 9 * sin(w), 0);
    for (const S of 'LR') { const s = S === 'L' ? 1 : -1; P('thigh' + S, -1.5 - (s > 0 ? 5 : 0), s * 6, -s * 4.4 - 1.6 * g); P('shin' + S, 3 + (s > 0 ? 8 : 0)); P('foot' + S, -1.5 - (s > 0 ? 3 : 0), s * 5, s * 4.4); A(S, [s * .20, -.97, .06], [s * .10, -.95, .30]); }
    if (nama === 'ngobrol') { bicara(0); A('L', [.34, -.88, .22], [-.62, -.18, .74]); } if (nama === 'ponsel') lihatPonsel(0);
    if (nama === 'toleh') { P('chest', 3, 22 * sin(w), 0); P('neck', 0, 18 * sin(w)); P('head', -4, 34 * sin(w)); A('L', [.36, -.84, .30], [.02, -.10, .95]); A('R', [-.36, -.84, .30], [-.02, -.18, .95]); } menapak(o, ctx.kaki0); return;
  }
  if (['jalan', 'lari', 'panik'].includes(nama)) {
    const v = nama === 'jalan' ? 1.35 : 5.6; o.b.gerak = 1; o.b.lari = nama === 'jalan' ? 0 : .9; o.b.laju = v; o.b.udara = o.b.terbang = o.b.jatuh = o.b.pingsan = o.b.genggam = 0; o.fase = u; o.perbarui(0, { laju: v, udara: false, terbang: false, vy: 0, kepala: { x: 0, y: 0 } });
    if (nama === 'panik') { const g = sin(w * 2) * .12; for (const S of 'LR') { const s = S === 'L' ? 1 : -1; A(S, [s * .62, .42 + g * s, .62], [-s * .50, .82, .06]); } P('neck', 12); P('head', 14, 14 * sin(w), 0); } return;
  }
  if (nama.startsWith('tepi')) {
    duduk(nama === 'tepiPonsel' ? 14 : 3); for (const S of 'LR') { const s = S === 'L' ? 1 : -1; kaki(o, S, V(s * .16, -.06, .98), V(s * .02, -.99, s > 0 ? .10 : -.10)); rata(o, S, s * 8); A(S, [s * .20, -.86, .42], [-s * .10, -.52, .85]); } menapak(o, ctx.kaki0); if (nama === 'tepiNgobrol') bicara(.6); if (nama === 'tepiPonsel') lihatPonsel(-4); t.hips.position.z -= .10; return;
  }
  if (nama.startsWith('sila')) {
    duduk(nama === 'silaPonsel' ? 14 : 6); t.hips.position.y = .135; kaki(o, 'L', V(.72, -.10, .66), V(-.86, -.11, .30), 26); kaki(o, 'R', V(-.74, -.07, .64), V(.84, -.06, .10), 26); for (const S of 'LR') { const s = S === 'L' ? 1 : -1; A(S, [s * .34, -.84, .36], [s * .12, -.46, .86]); } if (nama === 'silaNgobrol') bicara(.7); if (nama === 'silaPonsel') lihatPonsel(-2); return;
  }
  if (nama === 'simpuh') { duduk(4, -14); t.hips.position.y = .20; t.hips.position.x += .02; kaki(o, 'L', V(.26, -.27, .92), V(.42, -.10, -.90), 48); kaki(o, 'R', V(-.12, -.24, .96), V(.52, -.13, -.84), 48); A('L', [.24, -.88, .38], [-.26, -.42, .84]); bicara(.5); return; }
  if (nama === 'meringkuk') { const g = sin(w * 2) * .008; t.hips.position.y = .30 + g; P('hips', 22); P('spine', 26); P('chest', 22 + sin(w * 2)); P('neck', 14); P('head', 18, 5 * sin(w)); for (const S of 'LR') { const s = S === 'L' ? 1 : -1; kaki(o, S, V(s * .26, .10, .95), V(s * .02, -.96, -.36)); rata(o, S, s * 8); A(S, [s * .52, .02, .86], [-s * .62, .70, -.30]); } menapak(o, ctx.kaki0 + .012); return; }
  if (nama === 'tiarap') { t.hips.position.y = .145; P('hips', 84); P('spine', -3); P('chest', -4); P('neck', -12); P('head', -14, 34); for (const S of 'LR') { const s = S === 'L' ? 1 : -1; P('thigh' + S, s > 0 ? -16 : 2, 0, s * 8); P('shin' + S, s > 0 ? 34 : 8); P('foot' + S, 58); A(S, [s * .72, .62, .10], [-s * .30, .92, .02]); } return; }
  if (nama === 'kendara' || nama === 'bonceng') { const b = nama === 'bonceng'; t.hips.position.y = b ? .90 : .845; P('hips', 2); P('spine', 7); P('chest', 6); P('neck', -5); P('head', -5); for (const S of 'LR') { const s = S === 'L' ? 1 : -1; kaki(o, S, V(s * (b ? .42 : .24), b ? -.34 : -.28, .90), V(-s * .05, -.93, b ? -.20 : .30)); rata(o, S, s * 6); if (b) A(S, [s * .26, -.76, .58], [-s * .30, -.36, .88]); else A(S, [s * .30, -.60, .74], [s * .06, .02, .99]); } }
}
const simpan = (o) => ({ y: o.t.hips.position.clone(), q: Object.fromEntries(Object.entries(o.t).map(([k, b]) => [k, b.quaternion.clone()])) });
const campur = (o, A, B, k) => { o.t.hips.position.lerpVectors(A.y, B.y, k); for (const n in o.t) o.t[n].quaternion.slerpQuaternions(A.q[n], B.q[n], k); };

/** Rekam semua klip pada satu bentuk acuan: putaran lokal tiap tulang, letak pinggul, dan celah telapak ke lantai. */
function rekam(H, bentuk) {
  const g = rangka(H, bentuk), o = new Orang({ id: 'warga', adegan: g }), kaki0 = bentuk.sendi[H.tulang.indexOf('footL')][1], ctx = { kaki0 }, nt = H.tulang.length, ambil = (n, u) => { pose(o, n, u, ctx); return simpan(o); };
  const berdiri = ambil('diam', 0), ringkuk = ambil('meringkuk', 0), tiarap = ambil('tiarap', 0), dari = { bangunTepi: ambil('tepi', 0), bangunSila: ambil('sila', 0), bangunSimpuh: ambil('simpuh', 0) }, lari0 = ambil('lari', .3);
  const tulang = H.tulang.map((n) => o.t[n]), J = GERAK.jumlah, Q = new Float32Array(J * nt * 4), P = new Float32Array(J * 4), rendah = () => { o.badan.updateMatrixWorld(true); return min(o.t.footL.matrixWorld.elements[13], o.t.footR.matrixWorld.elements[13]); };
  for (const [nama, n, , ulang] of KLIP) { const K = GERAK[nama]; for (let f = 0; f < n; f++) {
    const u = ulang ? f / n : f / (n - 1), rebah = nama.startsWith('sila') || nama === 'simpuh' || nama === 'kendara' || nama === 'bonceng'; let tumpu = !rebah; if (ulang) pose(o, nama, u, ctx);
    else if (dari[nama]) { const lantai = nama !== 'bangunTepi'; if (lantai) u < .5 ? campur(o, dari[nama], ringkuk, halus(u * 2)) : campur(o, ringkuk, berdiri, halus(u * 2 - 1)); else campur(o, dari[nama], berdiri, halus(u)); tumpu = !lantai || u >= .25; if (tumpu) { const y = rendah(); if (y < kaki0) o.t.hips.position.y += kaki0 - y; } }
    else if (nama === 'turunRingkuk') { campur(o, berdiri, ringkuk, halus(u)); menapak(o, kaki0); }
    else if (nama === 'jatuh') { campur(o, lari0, tiarap, u * u * (1.7 - .7 * u)); o.t.hips.position.y = max(o.t.hips.position.y, .14); tumpu = u < .4; }
    else if (nama === 'bangkit') { u < .55 ? campur(o, tiarap, ringkuk, halus(u / .55)) : campur(o, ringkuk, berdiri, halus((u - .55) / .45)); tumpu = u > .4; if (tumpu) menapak(o, kaki0); }
    const i = K.mulai + f, h = o.t.hips.position; P[i * 4] = h.x; P[i * 4 + 1] = h.y; P[i * 4 + 2] = h.z; P[i * 4 + 3] = tumpu ? rendah() - kaki0 : -9; tulang.forEach((b, k) => b.quaternion.toArray(Q, (i * nt + k) * 4));
  } }
  return { Q, P, tinggi: bentuk.sendi[0][1] };
}
/** Pasang rekaman ke satu bentuk tubuh, ditulis sebagai matriks kulit 3 baris per tulang. Hitungan datar supaya cepat di HP. */
function pasang(H, bentuk, R, data, baris0) {
  const nt = H.tulang.length, J = GERAK.jumlah, W = new Float32Array(nt * 12), S = bentuk.sendi, pr = H.induk, kL = H.tulang.indexOf('footL'), kR = H.tulang.indexOf('footR'), k0 = S[kL][1], sk = S[0][1] / R.tinggi, off = S.map((s, i) => pr[i] < 0 ? [0, 0, 0] : s.map((v, a) => v - S[pr[i]][a]));
  for (let f = 0; f < J; f++) {
    for (let k = 0; k < nt; k++) {
      const i = (f * nt + k) * 4, x = R.Q[i], y = R.Q[i + 1], z = R.Q[i + 2], w = R.Q[i + 3], a = 1 - 2 * (y * y + z * z), b = 2 * (x * y - z * w), c = 2 * (x * z + y * w), d = 2 * (x * y + z * w), e = 1 - 2 * (x * x + z * z), g = 2 * (y * z - x * w), h = 2 * (x * z - y * w), l = 2 * (y * z + x * w), m = 1 - 2 * (x * x + y * y), t = k * 12, p = pr[k];
      if (p < 0) { W[t] = a; W[t + 1] = b; W[t + 2] = c; W[t + 3] = R.P[f * 4] * sk; W[t + 4] = d; W[t + 5] = e; W[t + 6] = g; W[t + 7] = R.P[f * 4 + 1] * sk; W[t + 8] = h; W[t + 9] = l; W[t + 10] = m; W[t + 11] = R.P[f * 4 + 2] * sk; continue; }
      const u = p * 12, o = off[k]; for (let r = 0; r < 12; r += 4) { const A = W[u + r], B = W[u + r + 1], C = W[u + r + 2]; W[t + r] = A * a + B * d + C * h; W[t + r + 1] = A * b + B * e + C * l; W[t + r + 2] = A * c + B * g + C * m; W[t + r + 3] = A * o[0] + B * o[1] + C * o[2] + W[u + r + 3]; }
    }
    const celah = R.P[f * 4 + 3], dy = celah > -8 ? k0 + celah * sk - min(W[kL * 12 + 7], W[kR * 12 + 7]) : 0; let n = (baris0 + f) * nt * 12;
    for (let k = 0; k < nt; k++) { const s = S[k], t = k * 12; for (let r = 0; r < 12; r += 4) { const A = W[t + r], B = W[t + r + 1], C = W[t + r + 2]; data[n++] = A; data[n++] = B; data[n++] = C; data[n++] = W[t + r + 3] - A * s[0] - B * s[1] - C * s[2] + (r === 4 ? dy : 0); } }
  }
}

const GLSL_KULIT = `
  attribute vec4 aTulang, aBobot, iP, iF, iW0, iW1, iW2, iW3; attribute float aBagian; uniform highp sampler2D tGerak;
  mat3x4 baca_(int b,int r){ return mat3x4(texelFetch(tGerak,ivec2(b,r),0),texelFetch(tGerak,ivec2(b+1,r),0),texelFetch(tGerak,ivec2(b+2,r),0)); }
  mat3x4 kulit_(){ int ra=int(iF.x+.5),rb=int(iF.y+.5); mat3x4 m=mat3x4(0.); for(int k=0;k<3;k++){ float w=aBobot[k]; if(w<.004) continue; int b=int(aTulang[k]+.5)*3; mat3x4 q=baca_(b,ra); if(iF.z>.001) q=q*(1.-iF.z)+baca_(b,rb)*iF.z; m+=q*w; } return m; }
  vec3 tempat_(vec3 p,mat3x4 m){ if((aBagian>5.5&&aBagian<6.5&&iW1.w<.5)||(aBagian>6.5&&aBagian<7.5&&iW2.w<.5)) p=vec3(0.,1.,0.); vec3 q=vec4(p,1.)*m; q*=iF.w; float c=cos(iP.w),s=sin(iP.w); return vec3(c*q.x+s*q.z,q.y,-s*q.x+c*q.z)+iP.xyz; }`;

export async function muatWarga(dasar = './warga/') {
  const [buf, tex] = await Promise.all([fetch(dasar + 'warga.bin').then((r) => { if (!r.ok) throw new Error('warga'); return r.arrayBuffer(); }), new THREE.TextureLoader().loadAsync(dasar + 'warga.webp')]);
  const n = new DataView(buf).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), o = 4 + n; tex.flipY = false; tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const lebar = H.tulang.length * 3, J = GERAK.jumlah, data = new Float32Array(lebar * J * H.orang.length * 4); const acuan = {}; H.orang.forEach((b, i) => pasang(H, b, acuan[b.jk] ??= rekam(H, b), data, i * J)); const tG = new THREE.DataTexture(data, lebar, J * H.orang.length, THREE.RGBAFormat, THREE.FloatType); tG.needsUpdate = true;
  const geo = H.orang.map((b) => b.lod.map((l) => { const g = new THREE.InstancedBufferGeometry(), A = (T, off, k, s, norm) => new THREE.BufferAttribute(new T(buf, o + off, l.nv * k), s, norm), pos = new Int16Array(buf, o + l.p, l.nv * 4), p = new Float32Array(l.nv * 3), r = new Float32Array(l.nv); for (let i = 0; i < l.nv; i++) { p[i * 3] = pos[i * 4] * H.skala; p[i * 3 + 1] = pos[i * 4 + 1] * H.skala; p[i * 3 + 2] = pos[i * 4 + 2] * H.skala; r[i] = pos[i * 4 + 3]; }
    const nm = new Int8Array(buf, o + l.n, l.nv * 4), nf = new Float32Array(l.nv * 3); for (let i = 0; i < l.nv; i++) for (let k = 0; k < 3; k++) nf[i * 3 + k] = nm[i * 4 + k] / 127;
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nf, 3)); g.setAttribute('uv', A(Uint16Array, l.u, 2, 2, true)); g.setAttribute('aTulang', A(Uint8Array, l.si, 4, 4, false)); g.setAttribute('aBobot', A(Uint8Array, l.sw, 4, 4, true)); g.setAttribute('aBagian', new THREE.BufferAttribute(r, 1)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(buf, o + l.i, l.ni), 1)); return g; }));
  const seragam = { tGerak: { value: tG } }, mat = new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide, roughness: .85 });
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, seragam); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${GLSL_KULIT}\n varying vec3 vWarna,vRehat; varying vec4 vPola;`).replace('#include <beginnormal_vertex>', 'mat3x4 mk_=kulit_(); vec3 objectNormal=vec4(normal,0.)*mk_; { float c=cos(iP.w),s=sin(iP.w); objectNormal=vec3(c*objectNormal.x+s*objectNormal.z,objectNormal.y,-s*objectNormal.x+c*objectNormal.z); }')
      .replace('#include <begin_vertex>', `vec3 transformed=tempat_(position,mk_); vRehat=position; { int b=int(aBagian+.5); vec3 sp=fract(iW2.b*37.)<.5?vec3(.80,.78,.74):vec3(.07,.07,.08); vWarna=b==0?iW2.rgb:b==1?iW0.rgb:b==2?iW1.rgb:b==3?vec3(.050,.040,.036):b==4?sp:b==5?iW3.rgb:b==6?mix(vec3(.04,.045,.055),iW3.bgr*.45,step(.5,fract(iW0.r*91.))):b==7?vec3(.02,.02,.025):b==8?vec3(.62,.58,.56):vec3(.74,.73,.70); vPola=vec4(float(b),b==1?iW0.w:0.,iW3.w,b==0?.52:b==3?.66:b==7?.12:b==8?.25:b==4?.6:.88); }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n varying vec3 vWarna,vRehat; varying vec4 vPola;').replace('#include <map_fragment>', `#include <map_fragment>
      if(vPola.x>2.5&&vPola.x<3.5&&diffuseColor.a<.42) discard; diffuseColor.a=1.; { vec3 w=vWarna; float p=vPola.y; if(p>.5){ vec2 q=vec2(abs(vRehat.x)>.19?vRehat.x*.8+vRehat.y*.6:vRehat.x,vRehat.y); if(p<1.5){ w*=mix(1.,.32,smoothstep(.46,.52,abs(fract(q.y/.075)-.5)*2.)); } else if(p<2.5){ float a=smoothstep(.5,.6,abs(fract(q.x/.085)-.5)*2.),b=smoothstep(.5,.6,abs(fract(q.y/.085)-.5)*2.); w*=mix(1.,.42,a)*mix(1.,.42,b); w=mix(w,vec3(.7,.66,.58),.5*smoothstep(.93,.97,max(abs(fract(q.x/.085+.25)-.5),abs(fract(q.y/.085+.25)-.5))*2.)); } else if(p<3.5){ vec2 k=fract(q/.055)-.5; float d=length(k),r=smoothstep(.06,.0,abs(d-.30)-.03)+smoothstep(.10,.05,d)+smoothstep(.05,.0,abs(abs(k.x)-abs(k.y)))*step(.36,d); w=mix(w,vec3(.62,.42,.20),min(r,1.)*.75); } else { w=mix(w,vec3(.78,.76,.72),step(1.18,vRehat.y)); } } diffuseColor.rgb*=w; }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor=vPola.w;');
  };
  const dalam = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }); dalam.onBeforeCompile = (s) => { Object.assign(s.uniforms, seragam); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${GLSL_KULIT}`).replace('#include <begin_vertex>', 'vec3 transformed=tempat_(position,kulit_());'); };
  return { H, geo, mat, dalam, bentuk: H.orang.map((b, i) => { const k = H.tulang.indexOf('head'), s = b.sendi[k], a = ((i * J + GERAK.kendara.mulai) * H.tulang.length + k) * 12; return { nama: b.n, jk: b.jk, rok: b.rok, t: b.t, baris: i * J, kepala: [0, 4, 8].map((r) => data[a + r] * s[0] + data[a + r + 1] * s[1] + data[a + r + 2] * s[2] + data[a + r + 3]) }; }) };
}

/** Penampung gambar: satu Mesh berinstans per bentuk dan tingkat rincian. */
/** Peta bayangan jauh jarang digambar ulang, jadi yang bergerak tidak ikut di sana (supaya tidak meninggalkan bayangan tanpa pemilik). */
export function tanpaBayanganJauh(m) { const g = m.geometry; let n = 0; m.onBeforeShadow = (r, o, c, s) => { if (s.right - s.left < 300) return; n = m.isInstancedMesh ? m.count : g.instanceCount; if (m.isInstancedMesh) m.count = 0; else g.instanceCount = 0; }; m.onAfterShadow = (r, o, c, s) => { if (s.right - s.left < 300) return; if (m.isInstancedMesh) m.count = n; else g.instanceCount = n; }; }

export class Rombongan {
  constructor(scene, data, kapasitas = [40, 90, 140]) {
    this.data = data; this.kap = kapasitas; this.mesh = data.geo.map((G) => G.map((g, l) => { const n = kapasitas[l], a = ['iP', 'iF', 'iW0', 'iW1', 'iW2', 'iW3'].map((k) => { const b = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, b); return b; }), m = new THREE.Mesh(g, data.mat); m.customDepthMaterial = data.dalam; m.frustumCulled = false; m.castShadow = l < 2; m.receiveShadow = true; g.instanceCount = 0; m.visible = false; m.name = 'warga'; tanpaBayanganJauh(m); m.userData.a = a; scene.add(m); return m; })); this.buatNoda(scene);
  }
  /** Bercak gelap lembut di bawah kaki, supaya orang tampak menapak walau di tempat teduh. */
  buatNoda(scene, n = 1000) { const g = new THREE.PlaneGeometry(1, 1); g.rotateX(-PI / 2); const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, vertexShader: 'varying vec2 u; void main(){ u=uv*2.-1.; gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 u; void main(){ float d=1.-min(1.,dot(u,u)); gl_FragColor=vec4(.012,.011,.016,d*sqrt(d)*.90); }' }); this.noda = new THREE.InstancedMesh(g, m, n); this.noda.frustumCulled = false; this.noda.count = 0; this.noda.renderOrder = 1; scene.add(this.noda); }
  bercak(x, y, z, a, b, h = 0) { const N = this.noda, i = N.count; if (i >= N.instanceMatrix.count) return; N.count = i + 1; const A = N.instanceMatrix.array, k = i * 16, c = Math.cos(h), s = sin(h); A[k] = c * a; A[k + 1] = 0; A[k + 2] = -s * a; A[k + 3] = 0; A[k + 4] = 0; A[k + 5] = 1; A[k + 6] = 0; A[k + 7] = 0; A[k + 8] = s * b; A[k + 9] = 0; A[k + 10] = c * b; A[k + 11] = 0; A[k + 12] = x; A[k + 13] = y + .012; A[k + 14] = z; A[k + 15] = 1; }
  mulai() { this.noda.count = 0; for (const G of this.mesh) for (const m of G) m.geometry.instanceCount = 0; }
  /** w: { bentuk, x, y, z, hadap, ra, rb, mix, skala, w: Float32Array(16) } */
  taruh(w, l) { const m = this.mesh[w.bentuk][l], g = m.geometry, i = g.instanceCount; if (i >= this.kap[l]) return l < 2 && this.taruh(w, l + 1); g.instanceCount = i + 1; const [p, f, ...c] = m.userData.a, k = i * 4, b = this.data.bentuk[w.bentuk].baris; const P = p.array, F = f.array; P[k] = w.x; P[k + 1] = w.y; P[k + 2] = w.z; P[k + 3] = w.hadap; F[k] = b + w.ra; F[k + 1] = b + w.rb; F[k + 2] = w.mix; F[k + 3] = w.skala; for (let j = 0; j < 4; j++) { const A = c[j].array; for (let q = 0; q < 4; q++) A[k + q] = w.w[j * 4 + q]; } return true; }
  selesai() { const N = this.noda.instanceMatrix; N.clearUpdateRanges(); N.addUpdateRange(0, this.noda.count * 16); N.needsUpdate = true; for (const G of this.mesh) for (const m of G) { const n = m.geometry.instanceCount; m.visible = n > 0; if (n) for (const a of m.userData.a) { a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; } } }
}
