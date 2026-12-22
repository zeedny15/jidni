// Pohon instan. "rimbun": pohon tepi jalan bertajuk lebat. "ketapang": ketapang kencana bertingkat di parkiran.
// Keduanya mengikuti bentuk pohon di video IMG_4538, IMG_4539, dan IMG_4541. Dipecah per petak agar bisa disisihkan kamera.
import * as THREE from 'three';
import { daun, acak } from './tekstur.js';

const wadah = () => ({ p: [], n: [], u: [], c: [], i: [] }), Y = new THREE.Vector3(0, 1, 0), V = (x, y, z) => new THREE.Vector3(x, y, z);
function selesai(e) { const g = new THREE.BufferGeometry(); for (const [k, a, s] of [['position', e.p, 3], ['normal', e.n, 3], ['uv', e.u, 2], ['color', e.c, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); g.setIndex(e.i); return g; }
/** Dahan: tabung segi-n dari a ke b. */
function dahan(e, a, b, r0, r1, n = 5) {
  const d = b.clone().sub(a).normalize(), x = V().crossVectors(Math.abs(d.y) > .95 ? V(1, 0, 0) : Y, d).normalize(), z = V().crossVectors(d, x), s = e.p.length / 3, l = a.distanceTo(b);
  for (let i = 0; i <= n; i++) { const t = i / n * Math.PI * 2, N = x.clone().multiplyScalar(Math.cos(t)).addScaledVector(z, Math.sin(t)); for (const [o, r, w] of [[a, r0, 0], [b, r1, l * 2.4]]) { const q = o.clone().addScaledVector(N, r); e.p.push(q.x, q.y, q.z); e.n.push(N.x, N.y, N.z); e.u.push(.8 + .19 * i / n, w); e.c.push(.62, .57, .5); } if (i < n) { const k = s + i * 2; e.i.push(k, k + 1, k + 3, k, k + 3, k + 2); } }
}
/** Kartu daun: pusat c, sumbu A (lebar) dan B (tinggi), normal diambil dari arah keluar tajuk. */
function kartu(e, c, A, B, u0, u1, g, inti) {
  const o = e.p.length / 3;
  for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const P = c.clone().addScaledVector(A, x).addScaledVector(B, y), m = P.clone().sub(inti); m.y = m.y * .9 + .12; m.normalize(); e.p.push(P.x, P.y, P.z); e.n.push(m.x, m.y, m.z); e.u.push(x < 0 ? u0 : u1, y * .5 + .5); e.c.push(g, g, g); }
  e.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
}
function rimbun() {
  const e = wadah(), r = acak(11), pangkal = V(0, .3, 0); dahan(e, V(0, 0, 0), pangkal, .02, .015, 6);
  for (let k = 0; k < 6; k++) { const a = k * 1.047 + r() * .5, b = V(Math.cos(a) * .2, .55 + r() * .16, Math.sin(a) * .2); dahan(e, V(0, .2 + k * .018, 0), b, .011, .004, 4); }
  const N = 62; for (let i = 0; i < N; i++) {
    const t = 1 - 1.86 * (i + .5) / N, a = i * 2.39996, q = Math.sqrt(1 - t * t), luar = i % 5 ? .86 + r() * .22 : .5, n = V(Math.cos(a) * q, t, Math.sin(a) * q), c = V(n.x * .31 * luar, .64 + n.y * .29 * luar, n.z * .31 * luar);
    const h = n.clone().add(V(r() - .5, r() - .1, r() - .5).multiplyScalar(1.1)).normalize(), A = V().crossVectors(Math.abs(h.y) > .95 ? V(1, 0, 0) : Y, h).normalize(), B = V().crossVectors(h, A), s = .098 + r() * .04;
    kartu(e, c, A.multiplyScalar(s), B.multiplyScalar(s), 0, .375, (.56 + .44 * (n.y * .5 + .5)) * (i % 5 ? 1 : .7) * (.88 + r() * .24), V(0, .55, 0));
  }
  return selesai(e);
}
function ketapang() {
  const e = wadah(), r = acak(7); dahan(e, V(0, 0, 0), V(.008, .55, .004), .012, .008, 6); dahan(e, V(.008, .55, .004), V(0, .97, 0), .008, .002, 5);
  [[.33, .33], [.44, .37], [.55, .32], [.66, .25], [.76, .185], [.86, .12], [.94, .06]].forEach(([y, R], k) => {
    const n = k < 4 ? 6 : 5; for (let i = 0; i < n; i++) {
      const a = (i + (k % 2) * .5 + r() * .35) / n * Math.PI * 2, l = R * (.78 + r() * .4), naik = .16 + r() * .2, d = V(Math.cos(a), naik, Math.sin(a)).normalize(), o = V(0, y + (r() - .5) * .03, 0), sisi = V(-Math.sin(a), 0, Math.cos(a)), g = (.72 + k * .045) * (.9 + r() * .2);
      if (k < 5) dahan(e, o, o.clone().addScaledVector(d, l * .8), .0042, .0012, 3);
      const put = (r() - .5) * .5, w = sisi.clone().applyAxisAngle(d, put); kartu(e, o.clone().addScaledVector(d, l * .56), w.multiplyScalar(l * .42), d.clone().multiplyScalar(l * .5), .375, .75, g, V(0, y - .22, 0));
      const d2 = V(Math.cos(a + .42), naik + .22, Math.sin(a + .42)).normalize(), l2 = l * .72; kartu(e, o.clone().addScaledVector(d2, l2 * .58).add(V(0, .018, 0)), V(-Math.sin(a + .42), .25, Math.cos(a + .42)).normalize().multiplyScalar(l2 * .4), d2.multiplyScalar(l2 * .5), .375, .75, g * 1.1, V(0, y - .22, 0));
    }
  });
  return selesai(e);
}
export function pohon(induk, data) {
  const waktu = { value: 0 }, [warna, tembus] = daun(), mat = new THREE.MeshLambertMaterial({ map: warna, alphaMap: tembus, vertexColors: true, alphaTest: .42, side: THREE.DoubleSide });
  const angin = `vec3 transformed=vec3(position);
    #ifdef USE_INSTANCING
    { float f=instanceMatrix[3][0]*.21+instanceMatrix[3][2]*.17; float g=max(0.,position.y-.3); transformed.x+=sin(uW*1.3+f+position.y*5.)*.012*g*2.; transformed.z+=cos(uW*1.1+f*1.7+position.x*7.)*.010*g*2.; }
    #endif`;
  mat.onBeforeCompile = (s) => { s.uniforms.uW = waktu; s.vertexShader = 'uniform float uW;\n' + s.vertexShader.replace('#include <begin_vertex>', angin); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', '')); };
  const G = { rimbun: rimbun(), ketapang: ketapang() }, sel = new Map(), r = acak(99), m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = V(), p = V(), w = new THREE.Color();
  for (const [x, y, h, jenis = 'rimbun', lebar = 1, dasar = 0] of data) { const k = `${jenis}|${Math.floor(x / 140)}|${Math.floor(y / 140)}`; if (!sel.has(k)) sel.set(k, []); sel.get(k).push([x, y, h, lebar, dasar]); }
  for (const [k, l] of sel) {
    const jenis = k.split('|')[0], i = new THREE.InstancedMesh(G[jenis], mat, l.length); i.castShadow = true; i.receiveShadow = true; i.name = 'pohon';
    l.forEach(([x, y, h, lebar, dasar], n) => {
      const L = h * lebar * (.88 + r() * .3), g = .84 + r() * .26; m.compose(p.set(x, dasar, -y), q.setFromAxisAngle(Y, r() * 6.283), s.set(L, h, L)); i.setMatrixAt(n, m);
      i.setColorAt(n, jenis === 'ketapang' ? w.setRGB(g * .84, g * .76, g * .58) : w.setRGB(g * (.60 + r() * .16), g * .60, g * (.46 + r() * .12)));
    }); i.computeBoundingSphere(); induk.add(i);
  }
  return { waktu };
}
