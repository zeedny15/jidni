// Efek tempur: garis cahaya, petir, cincin kejut, kristal es, perisai, jejak tebasan, dan pusaran.
// Garis dan pijar ditulis ulang tiap bingkai, jadi pemakainya cukup memanggil garis() atau pijar() selama efeknya hidup.
import * as THREE from 'three';
import { API, ASAP, BARA, DEBU, KILAT, PERCIK } from './partikel.js';

const { random, sin, cos, PI, min, max, hypot } = Math, ac = (a = 1) => (random() - .5) * 2 * a;
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), D = new THREE.Vector3();
const tambah = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide };
export const WARNA = { P1: [1, .42, .10], P2: [.45, .62, 1], P3: [.75, 1, .92], P4: [.72, .30, 1], P5: [.55, .18, 1], P6: [.30, .80, 1], P7: [1, .80, .35], P8: [.10, 1, .32] };
/** Warna sinar mata: inti, pijar, cahaya di titik kena, dan garisnya. Merah untuk semua, hijau hanya untuk King Romy.
 * Merah bertanda minus pada garis berarti intinya ikut berwarna, tidak memutih, supaya hijaunya jelas di langit senja. */
const MERAH = { inti: [1, .55, .42], pijar: [1, .035, .012], lampu: [4.6, .75, .25], garis: [1, .10, .04], sorot: [1, .16, .06] }, HIJAU = { inti: [.20, 1, .34], pijar: [.012, 1, .10], lampu: [.35, 4.4, .95], garis: [-.03, 1, .14], sorot: [.06, 1, .22] };
export const sinarMata = (id) => (id === 'P8' ? HIJAU : MERAH);

export class Efek {
  constructor(scene, rusak, n = 900) {
    this.scene = scene; this.R = rusak; this.P = rusak.P; this.n = n; this.i = 0; this.w = 0; this.lampu = [];
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = 0;
    const A = (nama, k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * k), k).setUsage(THREE.DynamicDrawUsage); g.setAttribute(nama, a); return a; }; this.a = A('aA', 4); this.b = A('aB', 4); this.c = A('aC', 3); this.g = g;
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...tambah,
      vertexShader: 'attribute vec4 aA,aB; attribute vec3 aC; varying vec3 q,c; varying float k,u; void main(){ vec3 d=aB.xyz-aA.xyz; float L=length(d),w=aA.w+length(cameraPosition-aA.xyz)*.0007; c=aC; k=abs(aB.w); u=aB.w<0.?1.:0.; vec3 mu=normalize(cameraPosition-(aA.xyz+aB.xyz)*.5); if(L<.002) d=normalize(cross(mu,vec3(.03,1.,.02))); else d/=L; vec3 s=cross(d,mu); float ls=length(s); s=ls<.02?normalize(cross(d,vec3(.3,.8,.52))):s/ls; float x=mix(-w,L+w,position.x); q=vec3(x/w,position.y,L/w); vec3 p=aA.xyz+d*x+s*position.y*w; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }',
      fragmentShader: 'varying vec3 q,c; varying float k,u; void main(){ float x=q.x<0.?q.x:q.x>q.z?q.x-q.z:0.; float r=length(vec2(x,q.y))/mix(1.,mix(.20,1.,smoothstep(0.,55.,q.x)),u); if(r>1.) discard; float inti=exp(-r*r*26.),pijar=exp(-r*r*5.)*(1.-r); vec3 w=abs(c); gl_FragColor=vec4((mix(w,vec3(1.),c.r<0.?.24:.72)*inti*5.+w*pijar*2.6)*k,1.); }' })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 8; scene.add(this.mesh);
    // cincin kejut di tanah
    this.gC = new THREE.PlaneGeometry(2, 2).rotateX(-PI / 2); this.cincinK = []; this.bebasC = [];
    // kristal es
    // kristal es: prisma segi enam berujung miring, tepinya lebih terang daripada tengahnya
    const cincin6 = (r, y, dx = 0, p = 0) => Array.from({ length: 6 }, (_, i) => [cos(i / 6 * 6.2832 + p) * r + dx, y, sin(i / 6 * 6.2832 + p) * r]), lapis = [cincin6(.13, -.12), cincin6(.19, .22), cincin6(.165, .70, .02), cincin6(.006, 1, .075)], pk = []; for (let l = 0; l < 3; l++) for (let i = 0; i < 6; i++) { const n = (i + 1) % 6, [a, b] = [lapis[l], lapis[l + 1]]; pk.push(...a[i], ...b[i], ...b[n], ...a[i], ...b[n], ...a[n]); }
    const k = new THREE.BufferGeometry(); k.setAttribute('position', new THREE.Float32BufferAttribute(pk, 3)); k.computeVertexNormals(); const me = new THREE.MeshStandardMaterial({ color: '#4b93bf', roughness: .13, metalness: 0, transparent: true, opacity: .8, envMapIntensity: 1.1 }); me.onBeforeCompile = (h) => { h.vertexShader = h.vertexShader.replace('void main() {', 'varying float vTe; void main() { vTe = position.y;'); h.fragmentShader = h.fragmentShader.replace('void main() {', 'varying float vTe; void main() {').replace('#include <emissivemap_fragment>', 'float tepiE = pow(max(1. - abs(dot(normalize(vNormal), normalize(vViewPosition))), 0.), 2.2); totalEmissiveRadiance += vec3(.20, .55, .85) * (tepiE * .55 + smoothstep(.5, 1., vTe) * .10); diffuseColor.a = clamp(.50 + tepiE * .5 + (1. - smoothstep(0., .5, vTe)) * .2, 0., 1.);'); };
    this.es = new THREE.InstancedMesh(k, me, 260); this.es.count = 0; this.es.frustumCulled = false; this.es.castShadow = true; scene.add(this.es); this.kristal = [];
    this.petirK = []; this.jejak = []; this.tunda = [];
  }
  /** Dipanggil sekali di awal tiap langkah simulasi. */
  mulai() { this.i = 0; this.lampu.length = 0; }
  garis(a, b, l, w, k = 1) { if (this.i >= this.n) return; const i = this.i++; this.a.setXYZW(i, a.x, a.y, a.z, l); this.b.setXYZW(i, b.x, b.y, b.z, k); this.c.setXYZ(i, w[0], w[1], w[2]); }
  /** Sinar dari mata: ramping di pangkal, lalu melebar ke depan. */
  sinar(a, b, l, w, k = 1) { this.garis(a, b, l, w, -k); }
  pijar(p, r, w, k = 1) { this.garis(p, p, r, w, k); }
  /** Pedang cahaya di titik p yang menunjuk ke arah d. */
  pedang(p, d, w, k = 1) { const a = new THREE.Vector3().copy(p).addScaledVector(d, -.35), b = new THREE.Vector3().copy(p).addScaledVector(d, .95), c = new THREE.Vector3().copy(p).addScaledVector(d, -.62), s = D.crossVectors(d, Y); if (s.lengthSq() < .01) s.set(1, 0, 0); s.normalize().multiplyScalar(.21); this.garis(a, b, .055, w, 1.3 * k); this.garis(c, a, .030, w, .7 * k); this.garis(new THREE.Vector3().copy(a).add(s), new THREE.Vector3().copy(a).sub(s), .032, w, .9 * k); }
  cahaya(p, r, w, k = 1) { if (this.lampu.length < 3) this.lampu.push({ x: p.x, y: p.y, z: p.z, r, w: [w[0] * k, w[1] * k, w[2] * k] }); }
  /** Petir sekali gambar: garis patah-patah dari a ke b. */
  petir(a, b, l, w, k = 1, kacau = .12, cabang = true) {
    const d = D.subVectors(b, a), L = d.length(), n = max(3, min(16, Math.round(L / 1.1))), A = a.clone(), B = new THREE.Vector3(); for (let i = 1; i <= n; i++) { B.lerpVectors(a, b, i / n); if (i < n) { const s = L * kacau * sin(i / n * PI) * .9 + .08; B.x += ac(s); B.y += ac(s); B.z += ac(s); } this.garis(A, B, l * (.7 + random() * .6), w, k); if (cabang && random() < .22 && L > 3) { const c = B.clone(); c.x += ac(L * .16); c.y -= random() * L * .14; c.z += ac(L * .16); this.garis(B, c, l * .45, w, k * .7); } A.copy(B); }
  }
  /** Petir yang bertahan sebentar dan berkedip. */
  sambar(a, b, w, l = .16, umur = .26, k = 1.4) { this.petirK.push({ a: a.clone(), b: b.clone(), w, l, t: 0, umur, k }); }
  cincin(x, y, z, R, umur, w, k = 1, isi = 0) {
    const o = this.bebasC.pop() ?? new THREE.Mesh(this.gC, new THREE.ShaderMaterial({ ...tambah, uniforms: { uC: { value: new THREE.Color() }, uT: { value: 0 }, uK: { value: 1 }, uIsi: { value: 0 } }, vertexShader: 'varying vec2 u; void main(){ u=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 u; uniform vec3 uC; uniform float uT,uK,uIsi; void main(){ float r=length(u); if(r>1.) discard; float a=atan(u.y,u.x); float g=.75+.25*sin(a*17.+uT*9.)*sin(a*7.-uT*5.); float c=uIsi>.5?(smoothstep(.90,.97,r)*(1.-smoothstep(.985,1.,r))*2.4+.16+.22*smoothstep(uT-.05,uT,r)*(1.-smoothstep(uT,uT+.02,r))*3.+.10*step(r,uT)):exp(-(r-.90)*(r-.90)*196.)*g*2.6+smoothstep(.2,.9,r)*(1.-smoothstep(.9,1.,r))*.25; float pudar=uIsi>.5?1.:pow(max(1.-uT,0.),1.4); gl_FragColor=vec4(uC*c*pudar*uK,1.); }' }));
    o.renderOrder = 7; o.position.set(x, y + .09, z); const q = { o, R, umur, t: 0, isi }; const u = o.material.uniforms; u.uC.value.setRGB(...w); u.uK.value = k; u.uIsi.value = isi; u.uT.value = 0; o.scale.setScalar(isi ? R : .01); this.scene.add(o); this.cincinK.push(q); return q;
  }
  /** Satu kristal es tumbuh dari tanah lalu mencair. */
  tumbuhEs(x, y, z, s, umur = 5, tunda = 0, miring = .5) { if (this.kristal.length >= 260) this.kristal.shift(); const a = random() * 6.28; this.kristal.push({ x, y, z, s, t: -tunda, umur, q: new THREE.Quaternion().setFromAxisAngle(D.set(cos(a), 0, sin(a)).clone(), random() * miring), l: .7 + random() * .7 }); }
  /** Ledakan kecil tanpa merusak tanah atau gedung. */
  letus(x, y, z, r, { puing = 6, warna = ['#3a3d42', '#565a60', '#7b4a2e'], suara = true } = {}) {
    const p = this.P; p.lahir(KILAT, x, y, z, 0, 0, 0, .14, r * .9, r * 2); for (let i = 0; i < 9 * r; i++) { const a = random() * 6.28, e = ac(1.4), q = r * (1.2 + random() * 2.6); p.lahir(API, x, y, z, cos(a) * cos(e) * q, sin(e) * q, sin(a) * cos(e) * q, .4 + random() * .5, r * .18, r * (.45 + random() * .3)); }
    for (let i = 0; i < 6 * r; i++) p.lahir(ASAP, x + ac(r * .3), y + ac(r * .3), z + ac(r * .3), ac(r), r * (.4 + random()), ac(r), 2 + random() * 2.4, r * .3, r * (.9 + random() * .7), random() * .2); for (let i = 0; i < 16; i++) { const a = random() * 6.28, e = random() * 1.4, q = 5 + random() * 14; p.lahir(PERCIK, x, y, z, cos(a) * cos(e) * q, sin(e) * q, sin(a) * cos(e) * q, .4 + random() * .7, .02, .015); }
    for (let i = 0; i < puing; i++) this.R.puing.tambah(x + ac(.3), y + ac(.3), z + ac(.3), [ac(6), 3 + random() * 6, ac(6)], .10 + random() * .22 * r * .6, warna[Math.floor(random() * warna.length)], random() < .5);
    this.R.kilat.push({ x, y, z, r: r * 6, t: 0, d: .4, k: 2.6 }); if (suara) this.R.suara?.ledakan(r * 1.3, hypot(x - this.R.dekat.x, z - this.R.dekat.z));
  }
  debu(x, y, z, r, n = 10) { for (let i = 0; i < n; i++) { const a = i / n * 6.28 + ac(.3), q = r * (1.4 + random()); this.P.lahir(DEBU, x + cos(a) * r * .3, y + .2, z + sin(a) * r * .3, cos(a) * q, .6 + random(), sin(a) * q, 1.4 + random() * 1.6, r * .18, r * (.45 + random() * .3)); } }
  bara(x, y, z, r, n = 14) { for (let i = 0; i < n; i++) this.P.lahir(BARA, x + ac(r), y + ac(r), z + ac(r), ac(1.6), 1 + random() * 2, ac(1.6), .8 + random() * 1.2, .05, .02); }
  nanti(t, f) { this.tunda.push({ t, f }); }

  /** Dipanggil di akhir langkah: memajukan efek berumur dan mengirim garis ke GPU. */
  perbarui(dt) {
    this.w += dt; for (const q of this.tunda) q.t -= dt; const siap = this.tunda.filter((q) => q.t <= 0); if (siap.length) { this.tunda = this.tunda.filter((q) => q.t > 0); siap.forEach((q) => q.f()); }
    for (const q of this.petirK) { q.t += dt; const k = 1 - q.t / q.umur; if (k > 0) this.petir(q.a, q.b, q.l * (.5 + k * .5), q.w, q.k * k * (.6 + random() * .8)); } this.petirK = this.petirK.filter((q) => q.t < q.umur);
    this.cincinK = this.cincinK.filter((q) => { q.t += dt; const u = min(1, q.t / q.umur); q.o.material.uniforms.uT.value = u; if (!q.isi) q.o.scale.setScalar(q.R * (1 - (1 - u) ** 2.2) + .01); if (u >= 1 || q.batal) { this.scene.remove(q.o); this.bebasC.push(q.o); return false; } return true; });
    this.kristal = this.kristal.filter((q) => (q.t += dt) < q.umur); this.kristal.forEach((q, i) => { const a = q.t < 0 ? 0 : min(1, q.t / .16), z = max(0, (q.t - q.umur + .8) / .8), s = max(.0001, q.s * (a * (2 - a)) * (1 - z)); this.es.setMatrixAt(i, M.compose(P.set(q.x, q.y - .05, q.z), q.q, S.set(s * .8, s * 1.9 * q.l, s * .8))); }); this.es.count = this.kristal.length; if (this.es.count) this.es.instanceMatrix.needsUpdate = true;
    for (const j of this.jejak) j.perbarui(dt);
    this.g.instanceCount = this.i; this.mesh.visible = this.i > 0; if (this.i) for (const a of [this.a, this.b, this.c]) { a.clearUpdateRanges(); a.addUpdateRange(0, this.i * a.itemSize); a.needsUpdate = true; }
  }
  bersih() { this.kristal = []; this.petirK = []; this.tunda = []; this.cincinK.forEach((q) => { q.batal = true; }); }
}

/** Pita cahaya di belakang bilah pedang atau kaki pelari. */
export class Jejak {
  constructor(efek, w, { n = 18, umur = .2, k = 1 } = {}) {
    this.n = n; this.umur = umur; this.t = []; const g = new THREE.BufferGeometry(); this.p = new THREE.BufferAttribute(new Float32Array(n * 6), 3).setUsage(THREE.DynamicDrawUsage); this.u = new THREE.BufferAttribute(new Float32Array(n * 4), 2).setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', this.p); g.setAttribute('uv', this.u); const id = []; for (let i = 0; i < n - 1; i++) id.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setIndex(id);
    this.warna = new THREE.Color(...w); this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...tambah, uniforms: { uC: { value: this.warna }, uK: { value: k } }, vertexShader: 'varying vec2 u; varying float vJ; void main(){ u=uv; vec4 p=viewMatrix*vec4(position,1.); vJ=-p.z; gl_Position=projectionMatrix*p; }', fragmentShader: 'varying vec2 u; varying float vJ; uniform vec3 uC; uniform float uK; void main(){ float a=u.x*u.x*smoothstep(1.2,4.5,vJ); gl_FragColor=vec4((uC*2.6+vec3(1.)*pow(max(u.y,0.),6.)*1.6)*a*(.15+.85*u.y)*uK,1.); }' })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 8; this.mesh.visible = false; efek.scene.add(this.mesh); efek.jejak.push(this);
  }
  titik(a, b) { this.t.unshift({ a: a.clone(), b: b.clone(), t: 0 }); if (this.t.length > this.n) this.t.pop(); }
  perbarui(dt) { for (const q of this.t) q.t += dt; while (this.t.length && this.t.at(-1).t > this.umur) this.t.pop(); this.mesh.visible = this.t.length > 1; if (!this.mesh.visible) return; for (let i = 0; i < this.n; i++) { const q = this.t[min(i, this.t.length - 1)], k = i < this.t.length ? max(0, 1 - q.t / this.umur) : 0; this.p.setXYZ(i * 2, q.a.x, q.a.y, q.a.z); this.p.setXYZ(i * 2 + 1, q.b.x, q.b.y, q.b.z); this.u.setXY(i * 2, k, 0); this.u.setXY(i * 2 + 1, k, 1); } this.p.needsUpdate = this.u.needsUpdate = true; }
}

/** Gelembung perisai bermotif segi enam. */
export function gelembung(w) {
  const o = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.ShaderMaterial({ ...tambah, uniforms: { uC: { value: new THREE.Color(...w) }, uT: { value: 0 }, uK: { value: 0 }, uKena: { value: 0 } },
    vertexShader: 'varying vec3 n,l,m; void main(){ l=position; vec4 w=modelMatrix*vec4(position,1.); n=normalize(mat3(modelMatrix)*position); m=normalize(cameraPosition-w.xyz); gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: 'varying vec3 n,l,m; uniform vec3 uC; uniform float uT,uK,uKena; float hx(vec2 p){ p=abs(p); return max(dot(p,normalize(vec2(1.,1.732))),p.x); } void main(){ float f=pow(max(1.-abs(dot(n,m)),0.),2.4); vec2 q=vec2(atan(l.z,l.x)*3.8,l.y*4.6); vec2 r=vec2(1.,1.732),h=r*.5; vec2 a=mod(q,r)-h,b=mod(q-h,r)-h; vec2 g=dot(a,a)<dot(b,b)?a:b; float e=smoothstep(.40,.5,hx(g)); float gel=.5+.5*sin(l.y*9.-uT*4.); gl_FragColor=vec4(uC*(f*1.5+e*(.10+.35*f+.30*gel*f)+uKena*(e*.9+.25))*uK,1.); }' })); o.renderOrder = 9; o.visible = false; return o;
}

/** Cakram berpusar menghadap kamera: gerbang musuh dan lubang hitam. */
export function pusaran(w, hitam = false) {
  const o = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uC: { value: new THREE.Color(...w) }, uT: { value: 0 }, uK: { value: 1 }, uH: { value: hitam ? 1 : 0 } },
    vertexShader: 'varying vec2 u; void main(){ u=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'varying vec2 u; uniform vec3 uC; uniform float uT,uK,uH; float h2(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); } float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); } void main(){ float r=length(u); if(r>1.) discard; float s=log(r+.02)*3.2+uT*2.6; float c_=cos(s),s_=sin(s); vec2 q=mat2(c_,-s_,s_,c_)*u; float n=n2(q*5.+3.)*.6+n2(q*11.)*.4; float tepi=1.-smoothstep(.55,1.,r); float inti=uH>.5?1.-smoothstep(.26,.31,r):1.-smoothstep(.0,.55,r); float cincin=exp(-(r-.34)*(r-.34)*(uH>.5?256.:49.)); vec3 c=uC*(pow(n,2.2)*3.4*tepi+cincin*(uH>.5?3.4:1.1)); c*=1.-inti*(uH>.5?1.:.82); float a=clamp(max(inti*.96,tepi*n*.35),0.,1.); gl_FragColor=vec4(c*uK,a*min(1.,uK)); }' })); o.renderOrder = 6; return o;
}

/** Kepalan tangan dari cahaya (jurus King Romy), menghadap +z, lebarnya sekitar satu meter. Lapis pertama hanya mengisi kedalaman supaya balok di dalamnya tidak tembus pandang. */
let bentukTinju = null;
function rakitTinju() {
  const P = [], N = [], I = [], v = new THREE.Vector3(), e = new THREE.Vector3(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), satu = new THREE.Vector3(1, 1, 1);
  const balok = (w, h, d, r, x, y, z, rx = 0, ry = 0, rz = 0) => { const g = new THREE.BoxGeometry(w, h, d, 6, 6, 6), a = g.attributes.position, b = P.length / 3; m.compose(new THREE.Vector3(x, y, z), q.setFromEuler(new THREE.Euler(rx, ry, rz)), satu); for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i); e.set(max(-w / 2 + r, min(w / 2 - r, v.x)), max(-h / 2 + r, min(h / 2 - r, v.y)), max(-d / 2 + r, min(d / 2 - r, v.z))); v.sub(e); if (v.lengthSq() < 1e-9) v.copy(e); v.normalize(); e.addScaledVector(v, r).applyMatrix4(m); v.applyQuaternion(q); P.push(e.x, e.y, e.z); N.push(v.x, v.y, v.z); } for (const i of g.index.array) I.push(b + i); g.dispose(); };
  balok(.90, .60, .66, .17, 0, .02, -.10); balok(.60, .46, .50, .20, 0, 0, -.52); // punggung tangan dan pergelangan
  [[.225, .60, 0], [.235, .64, .025], [.228, .61, .012], [.205, .54, -.02]].forEach(([w, h, maju], i) => { const x = (1.5 - i) * .232; balok(w, .25, .46, .105, x, .195 - i * .008, .22 + maju, .10); balok(w, h * .82, .27, .108, x, .02, .42 + maju); balok(w, .22, .34, .10, x, -.21, .28 + maju, -.10); });
  balok(.24, .26, .46, .11, .44, -.16, .14, 0, -.30, 0); balok(.50, .21, .23, .10, .20, -.19, .565, 0, .10, -.16); // ibu jari melintang di depan
  for (const [z, r] of [[-.72, .40], [-.86, .43]]) { const g = new THREE.CylinderGeometry(r, r * 1.04, .11, 40, 1).rotateX(PI / 2), b = P.length / 3, a = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < a.count; i++) { P.push(a.getX(i), a.getY(i) * .86, a.getZ(i) + z); N.push(n.getX(i), n.getY(i), n.getZ(i)); } for (const i of g.index.array) I.push(b + i); g.dispose(); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I); return g;
}
export function kepalan(w) {
  const g = bentukTinju ??= rakitTinju(), o = new THREE.Group(), u = o.userData.u = { uC: { value: new THREE.Color(...w) }, uT: { value: 0 }, uK: { value: 0 } };
  const vertexShader = 'varying vec3 n,l,m; void main(){ l=position; vec4 w=modelMatrix*vec4(position,1.); n=mat3(modelMatrix)*normal; m=cameraPosition-w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }'; // sama untuk kedua lapis supaya kedalamannya persis sama
  const dalam = new THREE.Mesh(g, new THREE.ShaderMaterial({ colorWrite: false, transparent: true, vertexShader, fragmentShader: 'void main(){ gl_FragColor=vec4(0.); }' })), kulit = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, uniforms: u, vertexShader, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    fragmentShader: 'varying vec3 n,l,m; uniform vec3 uC; uniform float uT,uK; void main(){ vec3 N=normalize(n),M=normalize(m); float d=max(dot(N,M),0.); float f=pow(1.-d,2.2); float s=smoothstep(.86,1.,.5+.5*sin(l.z*46.-uT*16.)); float a=.5+.5*N.y; vec3 t=uC*uC; vec3 c=t*(.03+.30*a*a+s*.16)+uC*f*.95+vec3(.5,1.,.6)*pow(f,4.)*.7; gl_FragColor=vec4(c*uK,min(1.,uK)*(.80+.18*f)); }' }));
  dalam.renderOrder = 8; kulit.renderOrder = 9; for (const x of [dalam, kulit]) { x.frustumCulled = false; o.add(x); } o.visible = false; return o;
}
