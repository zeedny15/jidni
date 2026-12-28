// Pohon: cabang bercabang dengan kulit kayu asli dan rumpun daun dari foto daun (lisensi MIT, lihat src/data/tekstur).
// "rimbun": tajuk lebat seperti di jalan utama. "ketapang": ketapang kencana bertingkat di parkiran. Bentuk mengikuti video kampus.
// Pohon dekat memakai model rinci, yang jauh memakai model ringan. Tiap pohon bisa terbakar, hangus, dan tumbang.
import * as THREE from 'three';
import { kirim, kosongkan } from '../inti/hemat.js';
import { acak } from './tekstur.js';
import { bersama } from './bahan.js';
import kulitUrl from '../data/tekstur/kulit.webp'; import kulitNUrl from '../data/tekstur/kulit_n.webp'; import daunAUrl from '../data/tekstur/daun_a.webp'; import daunBUrl from '../data/tekstur/daun_b.webp';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Y = V(0, 1, 0), { sin, cos, PI, min, max, sqrt, abs, floor } = Math;
const wadah = () => ({ p: [], n: [], u: [], c: [], i: [] });
function selesai(e) { const g = new THREE.BufferGeometry(); for (const [k, a, s] of [['position', e.p, 3], ['normal', e.n, 3], ['uv', e.u, 2], ['color', e.c, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); g.setIndex(e.i); return g; }
function dahan(e, titik, r0, r1, n = 5) { // tabung melengkung lewat beberapa titik
  const s = e.p.length / 3, m = titik.length; let l = 0;
  titik.forEach((q, k) => { const d = titik[min(k + 1, m - 1)].clone().sub(titik[max(k - 1, 0)]).normalize(), x = V().crossVectors(abs(d.y) > .9 ? V(1, 0, 0) : Y, d).normalize(), z = V().crossVectors(d, x), r = r0 + (r1 - r0) * k / (m - 1); if (k) l += q.distanceTo(titik[k - 1]); for (let i = 0; i <= n; i++) { const t = i / n * PI * 2, N = x.clone().multiplyScalar(cos(t)).addScaledVector(z, sin(t)); e.p.push(q.x + N.x * r, q.y + N.y * r, q.z + N.z * r); e.n.push(N.x, N.y, N.z); e.u.push(i / n * max(1, Math.round(r0 * 60)), l * 7); const g = .55 + .45 * min(1, q.y * 6 + .4); e.c.push(g, g, g); } });
  for (let k = 0; k < m - 1; k++) for (let i = 0; i < n; i++) { const a = s + k * (n + 1) + i, b = a + n + 1; e.i.push(a, a + 1, b + 1, a, b + 1, b); }
}
function kartu(e, c, A, B, sel, g, inti, lengkung = 0) { // lembar rumpun daun; normal mengarah keluar tajuk supaya cahayanya lembut
  const o = e.p.length / 3, H = V().crossVectors(A, B).normalize(), u0 = sel * .5 + .004, u1 = u0 + .492;
  for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const P = c.clone().addScaledVector(A, x).addScaledVector(B, y).addScaledVector(H, -lengkung * A.length()), m = P.clone().sub(inti); m.y = m.y * .85 + .10; m.normalize().addScaledVector(H, .25 * Math.sign(H.dot(m) || 1)).normalize(); e.p.push(P.x, P.y, P.z); e.n.push(m.x, m.y, m.z); e.u.push(x < 0 ? u0 : u1, y * .496 + .5); e.c.push(g, g, g); }
  e.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
}
const bidang = (h, r, putar = r() * 6.28) => { const A = V().crossVectors(abs(h.y) > .95 ? V(1, 0, 0) : Y, h).normalize().applyAxisAngle(h, putar); return [A, V().crossVectors(h, A)]; };
/** Tajuk lebat. Mengembalikan [kayu, daun]. */
function rimbun(benih, jauh) {
  const k = wadah(), d = wadah(), r = acak(benih), T = .25 + r() * .06, RX = .34 + r() * .04, inti = V(0, .60, 0), bengkok = V((r() - .5) * .05, 0, (r() - .5) * .05), pucuk = V(bengkok.x, T, bengkok.z);
  dahan(k, jauh ? [V(0, -.02, 0), pucuk] : [V(0, -.02, 0), V(bengkok.x * .3, T * .1, bengkok.z * .3), V(bengkok.x * .4, T * .55, bengkok.z * .4), pucuk], jauh ? .018 : .024, .013, jauh ? 4 : 9);
  if (!jauh) for (let i = 0; i < 5; i++) { const a = i * 1.257 + r(); dahan(k, [V(cos(a) * .010, .035, sin(a) * .010), V(cos(a) * .042, -.012, sin(a) * .042)], .010, .004, 4); }
  const ujung = [], N1 = jauh ? 4 : 6; for (let i = 0; i < N1; i++) {
    const a = i * 2 * PI / N1 + r() * .7, naik = .55 + r() * .5, l = .19 + r() * .07, m = pucuk.clone().add(V(cos(a) * l * .45, l * naik * .7, sin(a) * l * .45)), e = m.clone().add(V(cos(a + .2) * l * .75, l * naik * .85, sin(a + .2) * l * .75)); dahan(k, [pucuk.clone().add(V(0, -.02 + r() * .02, 0)), m, e], .0095, .0035, jauh ? 3 : 5);
    if (!jauh) for (let j = 0; j < 4; j++) { const b = a + (j - 1.5) * .75 + (r() - .5) * .5, o = m.clone().lerp(e, .15 + j * .27), q = o.clone().add(V(cos(b) * (.10 + r() * .05), .04 + r() * .10, sin(b) * (.10 + r() * .05))); dahan(k, [o, o.clone().lerp(q, .5).add(V(0, .012, 0)), q], .0038, .0012, 3); ujung.push(q); }
  }
  const N = jauh ? 40 : 210; for (let i = 0; i < N; i++) {
    const t = 1 - 1.72 * (i + .5) / N, a = i * 2.39996 + r() * .4, q = sqrt(max(0, 1 - t * t)), gumpal = .84 + .20 * sin(a * 3 + benih) * cos(t * 5 + benih * 2), dalam = i % 4 === 3 ? .55 + r() * .2 : 1, n = V(cos(a) * q, t, sin(a) * q), R = dalam * gumpal * (.86 + r() * .16), c = V(inti.x + bengkok.x + n.x * RX * R, inti.y + n.y * .36 * R, inti.z + bengkok.z + n.z * RX * R);
    const h = n.clone().multiplyScalar(.75).add(V(r() - .5, r() - .25, r() - .5).multiplyScalar(1.5)).normalize(), [A, B] = bidang(h, r), s = jauh ? .125 + r() * .05 : .060 + r() * .026; kartu(d, c, A.multiplyScalar(s), B.multiplyScalar(s), 0, (.50 + .50 * (n.y * .5 + .5)) * (dalam < 1 ? .55 : 1) * (.85 + r() * .3), inti, .25);
  }
  return [selesai(k), selesai(d)];
}
/** Ketapang kencana: lapisan dahan mendatar. */
function ketapang(benih, jauh) {
  const k = wadah(), d = wadah(), r = acak(benih); dahan(k, [V(0, -.02, 0), V(.006, .3, .004), V(-.004, .65, 0), V(0, .97, 0)], .013, .002, jauh ? 4 : 7);
  [[.30, .30], [.39, .37], [.49, .35], [.59, .30], [.68, .24], [.77, .18], [.86, .12], [.94, .065]].forEach(([y, R], t) => {
    const n = jauh ? 5 : t < 5 ? 7 : 6; for (let i = 0; i < n; i++) {
      const a = (i + (t % 2) * .5 + r() * .4) / n * PI * 2, l = R * (.8 + r() * .35), naik = .10 + r() * .16, o = V(0, y + (r() - .5) * .025, 0), arah = V(cos(a), naik, sin(a)).normalize(), e = o.clone().addScaledVector(arah, l); if (!jauh || t < 3) dahan(k, [o, o.clone().lerp(e, .5).add(V(0, .012, 0)), e], .0052, .0012, 3);
      for (let j = 0; j < (jauh ? 1 : 3); j++) { const b = a + (jauh ? 0 : (j - 1) * .42), dd = V(cos(b), naik * .8 + (r() - .5) * .1, sin(b)).normalize(), L = l * (jauh ? 1.05 : j === 1 ? 1 : .82), sisi = V(-sin(b), (r() - .5) * .35, cos(b)).normalize(); kartu(d, o.clone().addScaledVector(dd, L * .60).add(V(0, (j % 2) * .012, 0)), sisi.multiplyScalar(L * (jauh ? .66 : .50)), dd.clone().multiplyScalar(L * .5), 1, (.80 + t * .05) * (.88 + r() * .26), V(0, y - .16, 0), .12); }
    }
  });
  return [selesai(k), selesai(d)];
}
/** Atlas daun: kiri rumpun bulat, kanan dahan mendatar; disusun dari foto daun. */
async function atlasDaun() {
  const muat = (u) => new Promise((ok, gagal) => { const i = new Image(); i.onload = () => ok(i); i.onerror = gagal; i.src = u; }), [A, B] = await Promise.all([muat(daunAUrl), muat(daunBUrl)]), r = acak(5), W = 2048, H = 1024, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  const tempel = (im, x, y, s, a, gl, hijau) => { g.save(); g.translate(x, y); g.rotate(a); g.filter = `brightness(${gl})${hijau ? ' hue-rotate(48deg) saturate(.72)' : ' saturate(.82)'}`; g.drawImage(im, -s / 2, -s * .92, s, s); g.restore(); };
  for (let i = 0; i < 46; i++) { const a = r() * 6.28, q = sqrt(r()) * 215 * (.8 + .2 * sin(a * 5)); tempel(i % 3 ? A : B, 512 + cos(a) * q, 512 + sin(a) * q, 330 + r() * 110, a + PI / 2 + (r() - .5) * 1.5, .42 + .75 * i / 46 + r() * .12, i % 3 === 0); }
  g.save(); g.beginPath(); g.rect(1026, 0, 1022, 1024); g.clip(); g.strokeStyle = '#4b3d2c'; g.lineWidth = 9; g.beginPath(); g.moveTo(1536, 1024); g.lineTo(1536, 60); g.stroke();
  for (let k = 0; k < 13; k++) { const y = 980 - k * 74; for (const s of [-1, 1]) tempel(k % 2 ? B : A, 1536 + s * (20 + r() * 20), y, (400 - abs(k - 5) * 16) * (.9 + r() * .2), s * (1.02 + (r() - .5) * .3), .55 + r() * .5, k % 2 === 1); } tempel(A, 1536, 330, 400, 0, .95); g.restore();
  const w = document.createElement('canvas'); w.width = W; w.height = H; const gw = w.getContext('2d'); gw.fillStyle = '#4d6a28'; gw.fillRect(0, 0, W, H); gw.drawImage(c, 0, 0); const t = document.createElement('canvas'); t.width = W; t.height = H; const gt = t.getContext('2d'); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); gt.fillStyle = '#000'; gt.fillRect(0, 0, W, H); gt.drawImage(c, 0, 0);
  const a = new THREE.CanvasTexture(w); a.colorSpace = THREE.SRGBColorSpace; a.anisotropy = 4; const b = new THREE.CanvasTexture(t); b.anisotropy = 4; kosongkan(c); return [kirim(a), kirim(b)];
}
const GLSL_ANGIN = (daun) => `vec3 transformed=vec3(position);
#ifdef USE_INSTANCING
  { float f=instanceMatrix[3][0]*.21+instanceMatrix[3][2]*.17; float g=max(0.,position.y-.22); transformed.x+=sin(uW*1.1+f+position.y*3.)*.014*g; transformed.z+=cos(uW*.9+f*1.7)*.012*g; ${daun ? 'transformed+=vec3(sin(uW*3.1+position.x*41.+f),cos(uW*2.7+position.z*37.),sin(uW*2.3+position.y*43.))*.0022;' : ''} vBakar=aBakar; vPL=position; }
#endif`;

export async function pohon(induk, data) {
  const waktu = { value: 0 }, [warna, tembus] = await atlasDaun(), tl = new THREE.TextureLoader(), muat = (u, w) => { const t = tl.load(u); if (w) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; };
  const mDaun = new THREE.MeshLambertMaterial({ map: warna, alphaMap: tembus, vertexColors: true, alphaTest: .45, alphaToCoverage: true, side: THREE.DoubleSide }), mKayu = new THREE.MeshStandardMaterial({ map: muat(kulitUrl, true), normalMap: muat(kulitNUrl), vertexColors: true, roughness: .92 }); mDaun.name = 'daun'; mKayu.name = 'kayu';
  const H = 'float hP(vec3 p){ return fract(sin(dot(floor(p),vec3(12.9898,78.233,37.719)))*43758.5453); }';
  const pasang = (m, daun) => { m.onBeforeCompile = (s) => { s.uniforms.uW = waktu; s.uniforms.tN = bersama.tN; s.vertexShader = 'uniform float uW; attribute float aBakar; varying float vBakar; varying vec3 vPL;\n' + s.vertexShader.replace('#include <begin_vertex>', GLSL_ANGIN(daun)); let f = 'uniform sampler2D tN; uniform float uW; varying float vBakar; varying vec3 vPL;\n' + s.fragmentShader.replace('#include <common>', '#include <common>\n' + H);
    f = f.replace('#include <color_fragment>', `#include <color_fragment>
      float bk_=0.; if(vBakar>0.){ float n=${daun ? 'smoothstep(.22,.78,texture2D(tN,vPL.xy*2.3+vPL.zx*1.7).g*.6+texture2D(tN,vPL.zy*7.1+vPL.x*3.).a*.4)' : 'smoothstep(.2,.8,texture2D(tN,vec2(atan(vPL.z,vPL.x)*.35,vPL.y*2.6)).g)'}; ${daun ? 'if(n<vBakar*1.12-.16) discard; bk_=smoothstep(.09,0.,n-(vBakar*1.12-.16))*step(vBakar,.99);' : 'bk_=smoothstep(.55,1.,n)*smoothstep(.10,.015,dot(diffuseColor.rgb,vec3(.33)))*smoothstep(.0,.3,vBakar)*smoothstep(1.6,.9,vBakar);'} diffuseColor.rgb*=mix(vec3(1.),${daun ? 'vec3(.20,.12,.07)' : 'vec3(.075,.065,.06)'},smoothstep(0.,.55,vBakar)); }`);
    if (daun) f = f.replace('float bk_=0.;', 'diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.3,.6,.1))),diffuseColor.rgb,.70)*vec3(1.10,.98,.84); float bk_=0.;');
    f = f.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n totalEmissiveRadiance+=vec3(1.,.30,.05)*bk_*${daun ? '1.15' : '(1.1+sin(uW*5.+vPL.y*60.)*.6)'};`);
    if (daun) { f = f.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', '').replace('normal = normal * faceDirection;', '')); f = f.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      { vec3 Vd=normalize(vViewPosition); float balik=max(dot(Vd,-directLight.direction),0.); float sisi=max(dot(normal,directLight.direction),0.); reflectedLight.directDiffuse+=directionalLights[0].color*mix(matahari_,1.,.10)*diffuseColor.rgb*vec3(1.30,1.22,.34)*(.050+.40*pow(balik,2.5))*(1.-sisi*.5)*(1.-min(vBakar*1.6,1.)); }`); } s.fragmentShader = f; }; m.customProgramCacheKey = () => 'pohon' + daun; return m; };
  pasang(mDaun, true); pasang(mKayu, false);
  const JENIS = [['rimbun', 11], ['rimbun', 23], ['rimbun', 37], ['ketapang', 7], ['ketapang', 19]], F = { rimbun, ketapang }, model = JENIS.map(([j, b]) => [F[j](b, false), F[j](b, true)]);
  const r = acak(99), P = data.map(([x, y, h, jenis = 'rimbun', lebar = 1, dasar = 0], id) => { const L = h * lebar * (.90 + r() * .28), g = .80 + r() * .3, w = new THREE.Color(); jenis === 'ketapang' ? w.setRGB(g * 1.35, g * 1.25, g * 1.0) : w.setRGB(g * (1.05 + r() * .35), g * (1.02 + r() * .14), g * (.78 + r() * .2)); return { id, x, y, h, dasar, L, yaw: r() * 6.28, w, var: jenis === 'ketapang' ? 3 + floor(r() * 2) : floor(r() * 3), bakar: 0, laju: 0, hp: h < 3 ? 25 : 60 + h * 9, sudut: 0, vS: 0, arah: 0, tumbang: false }; });
  const jml = JENIS.map((_, i) => P.filter((p) => p.var === i).length), mesh = model.map((lod, i) => lod.map((g, l) => g.map((geo, d) => { const q = geo.clone(), n = max(1, jml[i]); const m = new THREE.InstancedMesh(q, d ? mDaun : mKayu, n); q.setAttribute('aBakar', new THREE.InstancedBufferAttribute(new Float32Array(n), 1).setUsage(THREE.DynamicDrawUsage)); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.setColorAt(0, new THREE.Color(1, 1, 1)); m.instanceColor.setUsage(THREE.DynamicDrawUsage); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.count = 0; m.name = 'pohon'; induk.add(m); return m; })));
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), S = V(), p3 = V(), sumbu = V(), putih = new THREE.Color(1, 1, 1), akhir = V(1e9, 0, 0); let kotor = true, detail = 78;
  const susun = (kam) => {
    const n = mesh.map(() => [[0, 0], [0, 0]]); for (const p of P) {
      if (p.hilang) continue; const dx = p.x - kam.x, dz = -p.y - kam.z, l = dx * dx + dz * dz < detail * detail ? 0 : 1; Q.setFromAxisAngle(Y, p.yaw); if (p.sudut) { sumbu.set(cos(p.arah), 0, -sin(p.arah)); Q.premultiply(Q2.setFromAxisAngle(sumbu, p.sudut)); } M.compose(p3.set(p.x, p.dasar + (p.angkat ?? 0), -p.y), Q, S.set(p.L, p.h, p.L));
      for (const d of [0, 1]) { if (d && p.bakar >= 1) continue; const m = mesh[p.var][l][d], k = n[p.var][l][d]++; m.setMatrixAt(k, M); m.setColorAt(k, d ? p.w : putih); m.geometry.attributes.aBakar.array[k] = d ? p.bakar : p.bakar; }
    }
    mesh.forEach((a, i) => a.forEach((b, l) => b.forEach((m, d) => { m.count = n[i][l][d]; m.visible = m.count > 0; m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = m.geometry.attributes.aBakar.needsUpdate = true; }))); akhir.copy(kam); kotor = false;
  };
  return { waktu, daftar: P, mesh, tandai: () => { kotor = true; }, perbarui: (kam) => { if (kotor || akhir.distanceTo(kam) > 7) susun(kam); }, setDetail: (d) => { detail = d; kotor = true; } };
}
