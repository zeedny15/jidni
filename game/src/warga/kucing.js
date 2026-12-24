// Kucing kampus: lima ekor yang duduk, menjilat kaki, dan berjalan-jalan. Bisa dielus lalu ikut ke mana-mana, dan lari kalau ada ledakan.
import * as THREE from 'three';
import { GAYA } from '../inti/gaya.js';

const { abs, acos, atan2, cos, exp, floor, hypot, max, min, PI, random, round, sin, sqrt } = Math, lur = (a) => atan2(sin(a), cos(a)), jepit = (v, a, b) => max(a, min(b, v)), halus = (a, b, x) => { x = jepit((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }, lerp = (a, b, t) => a + (b - a) * t;
const LAPIS = 16, KUNCI = 'geng-wimaya-kucing', _v = new THREE.Vector3(), _m = new THREE.Matrix4(), _n = new THREE.Matrix4(), _q = new THREE.Quaternion(), SATU = new THREE.Vector3(1, 1, 1);

/** pola: 0 loreng, 1 belang tiga, 2 hitam putih, 3 polos. a: warna dasar, b: corak, c: perut dan kaki, mata: selaput pelangi. */
export const KUCING = [
  { nama: 'Oyen', pola: 0, a: '#c9762f', b: '#8f4413', c: '#f1dfc8', mata: '#c98a1c', hidung: '#c9786c', bk: 1.06 },
  { nama: 'Belang', pola: 0, a: '#8b7961', b: '#2b2420', c: '#e9e2d6', mata: '#8fa03a', hidung: '#a8645a', bk: 1 },
  { nama: 'Cemong', pola: 1, a: '#efe8dc', b: '#1d1a19', c: '#c4732f', mata: '#b99a2c', hidung: '#d08c82', bk: .97 },
  { nama: 'Moci', pola: 2, a: '#171616', b: '#171616', c: '#f2eee6', mata: '#a9b13c', hidung: '#2a2222', bk: 1.03 },
  { nama: 'Abu', pola: 3, a: '#6d7078', b: '#555860', c: '#7c8088', mata: '#c79a2e', hidung: '#4d4448', bk: 1.0 },
];

// ---------- sikap ----------
// py, pz geser pinggul; pr, b1, b2, n, h tekuk pinggul sampai kepala (positif = menunduk); e0..e4 ekor (positif = naik); gl ekor melingkar; tl telinga rebah;
// kaki f depan, b belakang: y angkat, z geser, p tekuk telapak; mr mata terpejam
const KP = ['py', 'pz', 'pr', 'b1', 'b2', 'n', 'h', 'hy', 'hz', 'sy', 'e0', 'e1', 'e2', 'e3', 'e4', 'gl', 'tl', 'fLy', 'fLz', 'fLp', 'fRy', 'fRz', 'fRp', 'bLy', 'bLz', 'bLp', 'bRy', 'bRz', 'bRp', 'rz', 'mr', 'gb'], KI = Object.fromEntries(KP.map((k, i) => [k, i])), S_ = (o) => { const a = new Float32Array(KP.length); for (const k in o) a[KI[k]] = o[k]; return a; };
const kakiDuduk = { bLz: .118, bLp: -1.06, bRz: .118, bRp: -1.06 };
const SIKAP = {
  berdiri: S_({ e0: .15, e1: .12, e2: .1 }), jalan: S_({ e0: .62, e1: .30, e2: .16, e3: .1 }), lari: S_({ py: -.018, n: .16, h: -.16, e0: .30, e1: .05, tl: .35 }),
  duduk: S_({ py: -.137, pz: -.012, pr: -.56, b1: -.06, b2: .02, n: .12, h: .44, e0: .52, e1: .12, gl: .42, fLz: -.012, fRz: -.010, ...kakiDuduk }),
  rebah: S_({ py: -.139, pr: .02, b1: -.05, b2: .02, n: -.12, h: .18, e0: -.03, e1: .10, gl: .46, fLz: .085, fLp: -.95, fRz: .078, fRp: -.95, ...kakiDuduk, mr: .45 }),
  tidur: S_({ py: -.143, pr: .04, b1: .02, b2: .10, n: .52, h: .30, hy: .25, hz: .22, e0: -.03, e1: .10, gl: .62, fLz: .080, fLp: -.95, fRz: .050, fRp: -.95, ...kakiDuduk, mr: 1, tl: .1 }),
  jilat: S_({ py: -.137, pz: -.012, pr: -.52, b1: -.02, b2: .12, n: .42, h: .62, hy: -.18, e0: .52, e1: .12, gl: .42, fLz: -.010, fRy: .112, fRz: .028, fRp: .55, ...kakiDuduk, mr: .7 }),
  regang: S_({ py: .006, pz: -.028, pr: .30, b1: .10, b2: .05, n: -.55, h: -.25, e0: .9, e1: .35, e2: .2, fLz: .112, fLp: -.6, fRz: .104, fRp: -.6, mr: .9 }),
  elus: S_({ py: .010, pr: -.03, b1: .10, b2: -.07, n: -.20, h: -.22, hz: .16, e0: 1.05, e1: .42, e2: .16, e3: -.20, e4: -.35, mr: 1 }),
  kaget: S_({ py: .026, pr: .12, b1: .34, b2: .06, n: -.10, h: .10, e0: 1.15, e1: .30, e2: .1, tl: 1, bLz: .035, bRz: .03, fLz: -.022, fRz: -.018, gb: 1 }),
  rendah: S_({ py: -.082, pr: .05, n: .22, h: -.18, e0: -.12, gl: .25, tl: .85, fLz: .02, fRz: .035, bLz: .035, bRz: .02, gb: .35 }),
};

// ---------- bulu ----------
const BULU_V = 'attribute vec3 aArah; attribute vec4 aBulu; attribute float aS; uniform float uGembung; varying vec3 vR; varying vec4 vB; varying float vS;';
const BULU_F = `varying vec3 vR; varying vec4 vB; varying float vS; uniform vec3 uA,uB,uC,uHidung; uniform float uPola,uLapis;
float h31(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yzx+33.33); return fract((p.x+p.y)*p.z); }
float ns(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }
float gg(float x,float t,float l){ return smoothstep(t-l,t+l,x); }
vec3 warnaBulu(vec3 p,out float putih){
  float n1=ns(p*46.),n2=ns(p*vec3(120.,120.,70.)),ax=abs(p.x); vec3 k=p-vec3(0.,.302,.286); float moncong=1.-gg(length(k*vec3(1.,1.1,.8)),.0235,.004), dagu=1.-gg(length(p-vec3(0.,.290,.262)),.024,.006);
  float kepala=gg(p.z,.180,.010)*gg(p.y,.268,.010),ekor=1.-gg(p.z,-.205,.010),kaki=1.-gg(p.y,.150,.020),perut=(1.-gg(p.y,.176+n1*.018,.012))*(1.-kaki*.6)*gg(p.z,-.150,.03)*(1.-gg(ax,.036,.008)), dada=gg(p.z,.128,.014)*(1.-gg(p.y,.262+n1*.02,.014))*gg(p.y,.13,.02)*(1.-gg(ax,.026+n1*.01,.007)), sepatu=1.-gg(p.y,.030+n1*.022,.006);
  if(uPola<.5){
    float s=sin(p.z*92.+n1*4.2+p.y*11.)*.5+.5; s=gg(s,.56+n2*.12,.13)*gg(p.y,.158,.03)*(1.-kepala); float t=gg(sin(p.y*150.+n1*3.)*.5+.5,.60,.14)*kaki*(1.-perut); float c=gg(sin(p.z*104.+n1)*.5+.5,.46,.14)*ekor; float punggung=(1.-gg(ax,.0075+n1*.004,.003))*gg(p.y,.245,.01)*(1.-kepala)*(1.-ekor);
    float dahi=gg(cos(p.x*470.+n1*.7)*.5+.5,.55,.16)*gg(p.y,.336,.006)*(1.-gg(ax,.021,.004))*gg(p.z,.196,.01), pipi=gg(sin(p.y*330.-ax*150.+1.2)*.5+.5,.62,.13)*gg(ax,.0225,.004)*(1.-gg(p.y,.330,.004))*(1.-gg(p.z,.262,.006))*kepala, ujung=1.-gg(p.z,-.462,.008);
    float m=clamp(max(max(max(s,t),max(c,punggung)),max(max(dahi,pipi),ujung)),0.,1.); vec3 w=mix(uA*(.88+n1*.24),uB*(.9+n2*.2),m*.86); putih=clamp(max(max(moncong,dagu),max(perut*.85,max(dada*.8,sepatu*.9))),0.,1.); return mix(w,uC*(.93+n2*.1),putih); }
  if(uPola<1.5){ float a=ns(p*vec3(21.,17.,13.)+7.3),b=ns(p*vec3(17.,19.,14.)+31.7); float hit=gg(a,.545,.012)*gg(p.y,.120,.02),oren=gg(b,.560,.012)*gg(p.y,.105,.02); hit=max(hit,gg(p.x,.004,.002)*kepala*gg(p.y,.324,.004)); oren=max(oren,gg(-p.x,.006,.002)*kepala*gg(p.y,.322,.004)); hit=max(hit,(1.-gg(p.z,-.30,.012))); putih=1.-max(hit,oren); vec3 w=mix(uA*(.94+n2*.1),uC*(.85+n1*.3),oren); return mix(mix(w,uB*(.8+n2*.5),hit),uA,max(moncong,dagu)); }
  if(uPola<2.5){ putih=max(max(moncong,dagu),max(max(perut,dada),max(sepatu,1.-gg(p.z,-.470,.004)))); putih=max(putih,(1.-gg(ax,.0035,.0015))*gg(p.z,.262,.006)*kepala*(1.-gg(p.y,.336,.004))); return mix(uA*(.8+n2*.6),uC*(.94+n2*.08),clamp(putih,0.,1.)); }
  putih=0.; return mix(uA*(.88+n1*.22),uC,clamp((1.-gg(p.y,.17,.05))*.6+moncong*.4,0.,1.));
}`;
const bahanBulu = (d) => {
  const w = (c) => new THREE.Color(c), u = { uA: { value: w(d.a) }, uB: { value: w(d.b) }, uC: { value: w(d.c) }, uHidung: { value: w(d.hidung) }, uPola: { value: d.pola }, uGembung: { value: 0 }, uLapis: { value: 1 } }, m = new THREE.MeshStandardMaterial({ roughness: .86, metalness: 0 }); m.userData.u = u; m.customProgramCacheKey = () => 'bulu-kucing';
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + BULU_V).replace('#include <begin_vertex>', 'vec3 transformed=position; vR=position; vB=aBulu; vS=aS; { float pj=aBulu.x*(.0088+uGembung*.0085); transformed+=normal*pj*aS+aArah*pj*aS*aS*(.95-uGembung*.8); }');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + BULU_F).replace('#include <map_fragment>', `
      { float putih; vec3 w=warnaBulu(vR,putih); float px=length(fwidth(vR)); float sel=1150.; vec3 sq=vR*sel; float hr=h31(floor(sq)+3.1),halusnya=clamp(1.3-px*sel*.9,0.,1.);
        if(vS>.001){ vec3 f=fract(sq)-.5; float r=length(f)*1.25,tebal=(1.-vS*.92)*(.55+hr*.75); if(hr*.9+.12<vS||r>mix(.9,tebal,halusnya)||vB.x<.03) discard; }
        float serat=ns(vR*vec3(520.,520.,210.))*.5+hr*.5*halusnya+.25*(1.-halusnya); w*=(.66+.44*serat)*mix(uLapis>1.5?.50:.90,1.10,uLapis>1.5?vS:.5);
        w=mix(w,vec3(.60,.30,.26)*(.7+.4*vR.y/.38),vB.y*.75); w=mix(w,uHidung,smoothstep(.35,.7,vB.z)); w=mix(w,vec3(.42,.22,.20),vB.w*.8);
        float mx=abs(vR.x),mulut=(1.-smoothstep(.0006,.0014,mx))*step(.2795,vR.z)*step(.3035,vR.y)*step(vR.y,.3125); float lk=abs(vR.y-(.3030-(mx-.0072)*(mx-.0072)*38.+.0018)); mulut=max(mulut,(1.-smoothstep(.0003,.0016,lk))*step(mx,.0135)*step(.268,vR.z)); w=mix(w,vec3(.10,.055,.05),mulut*.62);
        float tepi=length((vec2(mx,vR.y)-vec2(.0180,.3270))*vec2(1.,1.18)); w=mix(w,vec3(.035,.026,.022),(1.-smoothstep(.0098,.0122,tepi))*step(.246,vR.z)*.85); diffuseColor.rgb=w; }`)
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n { float rm=pow(clamp(1.-dot(geometryNormal,geometryViewDir),0.,1.),2.6); reflectedLight.indirectDiffuse+=diffuseColor.rgb*rm*.55; }');
  }; return m;
};
// mata (bola dengan selaput pelangi, pupil tegak, dan kelopak) serta kumis
const bahanMata = (d) => { const u = { uMata: { value: new THREE.Color(d.mata) }, uKelopak: { value: new THREE.Color(d.pola === 1 ? '#5a4a3e' : d.pola === 0 ? d.b : d.a) }, uPejam: { value: 0 }, uPupil: { value: .4 } }, m = new THREE.MeshStandardMaterial({ roughness: .08, metalness: 0, side: THREE.DoubleSide }); m.userData.u = u; m.customProgramCacheKey = () => 'mata-kucing';
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aM; varying vec3 vM;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvM=aM;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vM; uniform vec3 uMata,uKelopak; uniform float uPejam,uPupil;').replace('#include <map_fragment>', `if(vM.z>4.) diffuseColor.rgb=vec3(.86,.84,.80); else { vec2 q=vM.xy; float r=length(q),pu=length(q*vec2(1./max(uPupil,.08),1.05)); vec3 w=mix(uMata*(.65+.5*smoothstep(-.6,.6,-q.y)),uMata*.35,smoothstep(.62,.86,r)); w*=.82+.3*fract(sin(floor(atan(q.y,q.x+1e-4)*18.))*43.7); w=mix(vec3(.006),w,smoothstep(.44,.54,pu)); w=mix(w,vec3(.02,.014,.012),smoothstep(.84,.95,r)); float buka=mix(.80,-.05,uPejam); float tutup=smoothstep(buka-.05,buka+.03,abs(q.y+.05*(1.-uPejam))+q.x*q.x*.18); w=mix(w,uKelopak*.55,tutup); diffuseColor.rgb=w; }`).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nif(vM.z>4.||abs(vM.y)>mix(.80,-.05,uPejam)) roughnessFactor=.8;'); }; return m; };
function bentukMata() {
  const P = [], N = [], M = [], I = []; for (const s of [1, -1]) { const b = P.length / 3, cx = s * .0178, cy = .3268, cz = .2560, R = .0106, ny = 12, nx = 16, yaw = s * .34; for (let i = 0; i <= ny; i++) for (let j = 0; j <= nx; j++) { const r = i / ny * 1.25, a = j / nx * 2 * PI, u = sin(r) * cos(a), v = sin(r) * sin(a), w = cos(r), x = u * cos(yaw) + w * sin(yaw), z = -u * sin(yaw) + w * cos(yaw); P.push(cx + x * R, cy + v * R * .96, cz + z * R); N.push(x, v, z); M.push(u * 1.08, v * 1.08, w); } for (let i = 0; i < ny; i++) for (let j = 0; j < nx; j++) { const a = b + i * (nx + 1) + j; I.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2); } }
  for (const s of [1, -1]) for (let i = 0; i < 7; i++) { const b = P.length / 3, y0 = .3065 - (i % 3) * .0026, z0 = .2795 - floor(i / 3) * .0035, x0 = s * .0125, L = .040 + (i % 4) * .004, ay = (i % 3 - 1) * .13 + .02, az = -.35 - floor(i / 3) * .16; for (let k = 0; k <= 4; k++) { const t = k / 4, l = .00042 * (1 - t) + .00008, x = x0 + s * L * t * cos(az), y = y0 + L * t * ay - t * t * .008, z = z0 + L * t * sin(az) * .8; for (const q of [-1, 1]) { P.push(x, y + q * l, z); N.push(0, .5, .8); M.push(0, 0, 9); } } for (let k = 0; k < 4; k++) { const a = b + k * 2; I.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); } }
  const g = new THREE.BufferGeometry(), H = [0, .306, .205]; for (let i = 0; i < P.length; i++) P[i] -= H[i % 3]; g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aM', new THREE.Float32BufferAttribute(M, 3)); g.setIndex(I); return g;
}

// ---------- satu ekor ----------
class Ekor {
  constructor(d, geo, gm, tulang) {
    this.d = d; this.akar = new THREE.Group(); this.T = {}; const L = tulang.map(([n, i, p]) => { const b = new THREE.Bone(); b.name = n; b.userData.p = p; const q = i < 0 ? [0, 0, 0] : tulang[i][2]; b.position.set(p[0] - q[0], p[1] - q[1], p[2] - q[2]); b.rotation.order = 'YXZ'; this.T[n] = b; return b; }); tulang.forEach(([, i], k) => (i < 0 ? this.akar : L[i]).add(L[k])); this.p0 = L[0].position.clone(); 
    const balik = tulang.map(([, , p]) => new THREE.Matrix4().makeTranslation(-p[0], -p[1], -p[2])); this.bulu = bahanBulu(d); this.mesh = new THREE.SkinnedMesh(geo, this.bulu); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .2, 0), .75); this.akar.add(this.mesh); this.akar.updateMatrixWorld(true); this.mesh.bind(new THREE.Skeleton(L, balik), new THREE.Matrix4()); this.T.kepala.scale.setScalar(1.13); this.T.kepala.position.multiplyScalar(.84);
    this.lapis = 1; this.mesh.onBeforeRender = () => { geo.instanceCount = this.lapis; this.bulu.userData.u.uLapis.value = this.lapis; }; this.mesh.onBeforeShadow = () => { geo.instanceCount = 1; }; this.mata = new THREE.Mesh(gm, bahanMata(d)); this.mata.receiveShadow = true; this.T.kepala.add(this.mata); this.akar.scale.setScalar(d.bk);
    this.s = SIKAP.duduk.slice(); this.tuju = SIKAP.duduk; this.laju = 7; this.g = 0; this.fase = random(); this.waktu = random() * 50; this.kedip = 2; this.pejam = 0; this.tengok = { x: 0, y: 0 }; this.adaTengok = { x: 0, y: 0 }; this.ayun = 0; this.kaki = {}; for (const n of ['L', 'R']) for (const [k, a, b, c] of [['f', 'lengan', 'hasta', 'tapakD'], ['b', 'paha', 'betis', 'tapakB']]) { const A = this.T[a + n].userData.p, B = this.T[b + n].userData.p, C = this.T[c + n].userData.p, U = k === 'f' ? [0, .012, .108] : [0, .012, -.160], sg = (p, q) => [hypot(q[1] - p[1], q[2] - p[2]), atan2(q[2] - p[2], -(q[1] - p[1]))]; this.kaki[k + n] = { a: this.T[a + n], b: this.T[b + n], c: this.T[c + n], A, U, s1: sg(A, B), s2: sg(B, C), s3: [U[1] - C[1], U[2] - C[2]], lutut: k === 'f' ? -1 : 1, i: KI[k + n + 'y'] }; }
  }
  /** Langkah kaki: v m/s, dt detik. Fase tiap kaki bergeser dari jalan, derap, sampai lari melompat. */
  gerak(dt, v) {
    const s = this.s, tj = this.tuju, k = 1 - exp(-dt * this.laju), W = this.waktu += dt; for (let i = 0; i < s.length; i++) s[i] += (tj[i] - s[i]) * k; this.g += ((v > .06 ? 1 : 0) - this.g) * min(1, dt * 9); const g = this.g, T = this.T, tr = halus(1.0, 1.9, v), gl = halus(2.8, 4.4, v), amp = min(.052 + v * .058, .15 + gl * .045), dty = lerp(lerp(.64, .5, tr), .33, gl), f = v * dty / (2 * amp); this.fase = (this.fase + f * dt) % 1; const F = this.fase * 2 * PI;
    const lompat = gl * g, ay = sin(F + .4) * lompat, K = KI, nafas = sin(W * 2.6) * .004 * (1 - g), lu = this.laju; void lu;
    // badan
    const P = T.pinggul; P.position.set(this.p0.x, this.p0.y + s[K.py] + nafas * .6 + g * (abs(sin(F * 2)) * .006 * (1 - gl) + max(0, sin(F - .9)) * .042 * gl), this.p0.z + s[K.pz]); const pr = s[K.pr] + ay * .15, b1 = s[K.b1] + ay * .26, b2 = s[K.b2] + ay * .10 + nafas, gy = sin(F) * .07 * g * (1 - gl); P.rotation.set(pr, gy, s[K.rz]); T.perut.rotation.set(b1, -gy * 1.1 + s[K.sy] * .5, 0); T.dada.rotation.set(b2, -gy * .7 + s[K.sy] * .5, 0);
    // kepala melihat sasaran, tetap tenang saat badan bergoyang
    const A = this.adaTengok; A.x += (this.tengok.x - A.x) * min(1, dt * 6); A.y += (this.tengok.y - A.y) * min(1, dt * 6); T.leher.rotation.set(s[K.n] - ay * .24 + A.x * .4, s[K.hy] * .5 + A.y * .45 + gy * .4, 0); T.kepala.rotation.set(s[K.h] - ay * .20 + A.x * .6 + this.angguk, s[K.hy] * .5 + A.y * .55, s[K.hz] * (this.d.pola % 2 ? -1 : 1));
    // ekor bergelombang
    const eg = s[K.gl], ek = [s[K.e0], s[K.e1], s[K.e2], s[K.e3], s[K.e4]], ay2 = .10 + .16 * g + this.ayun; for (let i = 0; i < 5; i++) T['ekor' + i].rotation.set(ek[i] - ay * .1 + sin(W * 1.3 - i * .9) * .05, eg * (i ? 1 : .6) + sin(W * (1.1 + this.ayun * 3) - i * .8) * ay2 * (.4 + i * .28) * (1 - eg * .6) + (i === 4 ? sin(W * 2.3) * .22 * (1 - g) : 0), 0);
    const te = s[K.tl], ge = this.gelitik > 0 ? sin(W * 46) * .16 : 0; this.gelitik -= dt; if (this.gelitik < -5 - this.d.bk * 2) this.gelitik = random() < .5 ? .22 : -1; T.telingaL.rotation.set(-te * .55 + ge, te * .35, -te * .55); T.telingaR.rotation.set(-te * .55, -te * .35, te * .55);
    // kaki: letakkan telapak di tanah lalu cari tekukan sendinya
    _m.compose(P.position, P.quaternion, SATU); _n.compose(T.perut.position, T.perut.quaternion, SATU); const Mb = this.mb ??= new THREE.Matrix4(), Md = this.md ??= new THREE.Matrix4(), iv = this.iv ??= [new THREE.Matrix4(), new THREE.Matrix4()]; Mb.copy(_m); Md.copy(_m).multiply(_n).multiply(_n.compose(T.dada.position, T.dada.quaternion, SATU)); iv[0].copy(Md).invert(); iv[1].copy(Mb).invert();
    const kd = pr + b1 + b2, FZ = { bL: 0, fL: lerp(lerp(.25, .5, tr), .52, gl), bR: lerp(.5, .12, gl), fR: lerp(lerp(.75, 1, tr), .64, gl) }, ang = min(.022 + v * .016, .07); for (const n in this.kaki) { const q = this.kaki[n], dp = n[0] === 'f', ph = (this.fase + FZ[n]) % 1; let z, y, tk; if (ph < dty) { z = amp * (1 - 2 * ph / dty); y = 0; tk = ph > dty * .8 ? (ph / dty - .8) * 5 * .5 : 0; } else { const t = (ph - dty) / (1 - dty), e = t * t * (3 - 2 * t); z = amp * (2 * e - 1); y = sin(PI * t) * ang * (dp ? 1 : .85); tk = (dp ? .95 : .7) * sin(PI * min(1, t * 1.15)) + .5 * (1 - t) ** 3; }
      const tz = q.U[2] + s[q.i + 1] * (1 - g * .6) + z * g + (dp ? .02 : -.03) * gl * g, ty = q.U[1] + max(0, s[q.i]) * (1 - g) + y * g, tp = s[q.i + 2] * (1 - g) + tk * g, bd = dp ? kd : pr; _v.set(q.A[0], ty, tz).applyMatrix4(iv[dp ? 0 : 1]); const o = T[dp ? 'dada' : 'pinggul'].userData.p, Sy = q.A[1] - o[1], Sz = q.A[2] - o[2], th = tp - bd, c = cos(th), si = sin(th), wy = _v.y - (q.s3[0] * c - q.s3[1] * si), wz = _v.z - (q.s3[0] * si + q.s3[1] * c); let dy = wy - Sy, dz = wz - Sz; const l1 = q.s1[0], l2 = q.s2[0], l = jepit(hypot(dy, dz), abs(l1 - l2) + .004, (l1 + l2) * .998), bt = atan2(dz, -dy), a1 = acos(jepit((l1 * l1 + l * l - l2 * l2) / (2 * l1 * l), -1, 1)), g1 = bt + q.lutut * a1, ey = -cos(g1) * l1, ez = sin(g1) * l1; dy = -cos(bt) * l; dz = sin(bt) * l; const g2 = atan2(dz - ez, -(dy - ey)), r1 = q.s1[1] - g1, r2 = q.s2[1] - g2 - r1; q.a.rotation.set(r1, 0, 0); q.b.rotation.set(r2, 0, 0); q.c.rotation.set(th - r1 - r2, 0, 0); }
    // mata berkedip
    if ((this.kedip -= dt) < -.16) this.kedip = 1.5 + random() * 5; const kd2 = this.kedip < 0 ? 1 : 0, pj = max(s[K.mr], kd2); this.pejam += (pj - this.pejam) * min(1, dt * (kd2 ? 34 : 12)); const u = this.mata.material.userData.u; u.uPejam.value = this.pejam; u.uPupil.value += ((s[K.gb] > .3 ? .95 : .36) - u.uPupil.value) * min(1, dt * 4); this.bulu.userData.u.uGembung.value = s[K.gb];
  }
  angguk = 0; gelitik = 0;
}

// ---------- kawanan kucing ----------
export class Kucing {
  /** alat: { scene, warga, p, m, k, geng, kemudi, suara, efek, pesan, dariKam, samping } */
  constructor(alat) { Object.assign(this, alat); this.G = this.warga.G; this.semua = []; this.elus = null; this.tangan = { p: new THREE.Vector3(), J: [-.85, -.25, -.35], F: [.12, -.42, .90], N: [.10, -.93, -.35], j: [6, 12, 13, 15, 18] }; this.sikap = { g: GAYA.elus, w: 0, t: 0, W: { R: this.tangan } }; this.siap = false; this.grup = new THREE.Group(); this.grup.name = 'kucing'; this.scene.add(this.grup); this.diamT = 0; }
  async muat(url) {
    const b = await (await fetch(url)).arrayBuffer(), n = new DataView(b).getUint32(0, true), J = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), o = 4 + n, B = b.slice(o), N = J.n, q = new Uint16Array(B, J.o.position, N * 3), P = new Float32Array(N * 3); for (let i = 0; i < N * 3; i++) P[i] = J.lo[i % 3] + q[i] / 65535 * (J.hi[i % 3] - J.lo[i % 3]);
    const g = this.geo = new THREE.InstancedBufferGeometry(), A = THREE.BufferAttribute; g.setAttribute('position', new A(P, 3)); g.setAttribute('normal', new A(new Int8Array(B, J.o.normal, N * 4), 4, true)); g.setAttribute('aArah', new A(new Int8Array(B, J.o.aArah, N * 4), 4, true)); g.setAttribute('aBulu', new A(new Uint8Array(B, J.o.aBulu, N * 4), 4, true)); g.setAttribute('skinIndex', new A(new Uint8Array(B, J.o.skinIndex, N * 4), 4)); g.setAttribute('skinWeight', new A(new Uint8Array(B, J.o.skinWeight, N * 4), 4, true)); g.setIndex(new A(new Uint16Array(B, J.o.index, J.f * 3), 1)); g.setAttribute('aS', new THREE.InstancedBufferAttribute(new Float32Array(LAPIS).map((_, i) => i / (LAPIS - 1)), 1)); g.instanceCount = 1;
    const gm = bentukMata(); let ingat = []; try { ingat = JSON.parse(localStorage.getItem(KUNCI) ?? '[]'); } catch { /* tanpa penyimpanan */ } this.tulang = J.tulang; KUCING.forEach((d, i) => { const e = new Ekor(d, g, gm, J.tulang); Object.assign(e, { i, id: 'kucing' + i, x: 0, y: 0, z: 0, hadap: random() * 6.28, v: 0, st: 'santai', t: 1 + random() * 4, takut: 0, ikut: ingat.includes(d.nama), rumah: [0, 0], macet: 0 }); this.grup.add(e.akar); this.semua.push(e); }); this.siap = true;
  }
  /** Tempat mangkal tiap kucing, dalam koordinat peta. */
  taruh(L) { this.semua.forEach((e, i) => { const [x, y] = L[i % L.length], k = this.G.dekat(x, -y), [a, b] = k < 0 ? [x, -y] : this.G.titik(k); e.x = a; e.z = b; e.rumah = [a, b]; e.y = this.G.tinggi(a, b); e.st = 'santai'; e.t = 2 + random() * 5; e.pilih = ['duduk', 'rebah', 'jilat', 'duduk', 'tidur'][i]; }); }
  simpan() { try { localStorage.setItem(KUNCI, JSON.stringify(this.semua.filter((e) => e.ikut).map((e) => e.d.nama))); } catch { /* tanpa penyimpanan */ } }

  /** Contoh untuk pemanasan shader: satu ekor di depan kamera dengan semua lapisan bulunya. */
  contoh() { const e = new Ekor(KUCING[0], this.geo, this.semua[0].mata.geometry, this.tulang); e.lapis = LAPIS; e.gerak(.01, 0); return [e.akar]; }

  // ---------- elus dan panggil ----------
  /** Kucing yang bisa dielus sekarang. */
  get dekat() { const { p } = this; if (!this.siap || this.elus || p.naik || p.terbang || !p.tanah || p.pingsan || this.diamT < .25) return null; let b = null, j = 1.75; for (const e of this.semua) { if (e.st === 'kabur' || e.st === 'kaget' || e.st === 'naik') continue; const d = hypot(e.x - p.pos.x, e.z - p.pos.z); if (d < j && abs(e.y - (p.pos.y - p.T)) < 1) { j = d; b = e; } } return b; }
  mulaiElus(e = this.dekat) {
    if (!e || this.elus) return; const { p } = this, d = hypot(e.x - p.pos.x, e.z - p.pos.z) || 1, h = d > .1 ? atan2(e.x - p.pos.x, e.z - p.pos.z) : p.hadap; this.elus = { e, t: 0, h, x: p.pos.x + sin(h) * .60 - cos(h) * -.10, z: p.pos.z + cos(h) * .60 + sin(h) * -.10 }; e.st = 'dielus'; e.t = 0; e.v = 0; e.macet = 0; this.suara.meong?.(0, 0, 1);
  }
  selesaiElus(batal = false) { const L = this.elus; if (!L) return; this.elus = null; const e = L.e; if (e.st === 'dielus') { e.st = 'santai'; e.t = 1.2; e.pilih = 'berdiri'; } e.angguk = 0; if (!batal && !e.ikut) { e.ikut = true; this.simpan(); this.pesan(this.m.sentuh ? `${e.d.nama} sekarang ikut kamu.` : `${e.d.nama} sekarang ikut kamu. Tekan K untuk memanggilnya.`, 4); this.suara.meong?.(0, 0, 1.15); } }
  panggil() {
    if (!this.siap) return; const { p } = this; this.suara.siul?.(3, 0); let L = this.semua.filter((e) => e.ikut && e.st !== 'naik'); if (!L.length) { const b = this.semua.filter((e) => hypot(e.x - p.pos.x, e.z - p.pos.z) < 45).sort((a, c) => hypot(a.x - p.pos.x, a.z - p.pos.z) - hypot(c.x - p.pos.x, c.z - p.pos.z))[0]; if (!b) { this.pesan('Tidak ada kucing di dekat sini.', 2.2); return; } L = [b]; }
    for (const e of L) { if (e.st === 'kabur' && e.takut > 0) continue; e.datang = 9; if (e.st === 'santai') e.t = min(e.t, .25 + random() * .4); if (hypot(e.x - p.pos.x, e.z - p.pos.z) > 45) this.pindahDekat(e); setTimeout(() => this.suara.meong?.(this.dariKam(e), this.samping(e.x, e.z), .9 + random() * .3), 350 + random() * 500); } this.pesan(L.map((e) => e.d.nama).join(', ') + (L.length > 1 ? ' datang.' : ' datang ke kamu.'), 2.2);
  }
  /** Ledakan atau tembakan di dekatnya: kaget, lalu lari menjauh. */
  bahaya(x, z, r) { for (const e of this.semua) { const d = hypot(e.x - x, e.z - z); if (d > min(r, 60) || e.st === 'naik') continue; e.bx = x; e.bz = z; e.takut = 4 + random() * 4; if (this.elus?.e === e) this.selesaiElus(true); if (e.st !== 'kabur' && e.st !== 'kaget') { e.st = 'kaget'; e.t = d < 14 ? .10 : .22 + random() * .3; e.v = 0; if (d < 40) this.suara.desis?.(this.dariKam(e), this.samping(e.x, e.z)); } } }
  /** Bergiliran memeriksa kendaraan yang melaju ke arahnya dan musuh yang mendekat. */
  waspada() {
    const e = this.semua[this.giliran = ((this.giliran ?? 0) + 1) % this.semua.length]; if (e.st === 'naik' || e.st === 'kabur' || e.st === 'kaget') return; const s = this.kemudi?.s, lari = (x, z, t) => { e.bx = x; e.bz = z; e.takut = t; if (this.elus?.e === e) this.selesaiElus(true); e.st = 'kabur'; e.t = 0; };
    for (const u of this.kendaraan?.unit ?? []) { const dx = e.x - u.x, dz = e.z - u.z; if (abs(dx) > 9 || abs(dz) > 9) continue; const v = s?.u === u ? s.v : u.st === 'jalan' ? u.v ?? 0 : 0; if (abs(v) < 2) continue; const fx = sin(u.hadap), fz = cos(u.hadap), d = (dx * fx + dz * fz) * Math.sign(v), q = dx * fz - dz * fx; if (d > -1 && d < 3 + abs(v) * .5 && abs(q) < 1.7) { const a = Math.sign(q || 1); lari(e.x - fz * a * 3 - fx * .5, e.z + fx * a * 3 - fz * .5, 2.4); return; } }
    for (const q of this.T?.musuh ?? []) if (!q.mati && q.jenis !== 'pemain' && hypot(q.x - e.x, q.z - e.z) < 11) { lari(q.x, q.z, 3.5); return; }
  }
  pindahDekat(e) { const { p, k } = this, h = k.yaw ?? p.hadap; for (let i = 0; i < 14; i++) { const a = h + (random() - .5) * 1.6, r = 6 + random() * 5, x = p.pos.x + sin(a) * r, z = p.pos.z + cos(a) * r; if (this.G.bebas(x, z)) { e.x = x; e.z = z; e.y = this.G.tinggi(x, z); e.macet = 0; e.sela = null; return true; } } return false; }

  // ---------- gerak ----------
  /** Melangkah ke (x,z); menyusuri tepi rintangan kalau jalannya tertutup. */
  ke(e, x, z, laju, dt) {
    const G = this.G, d = hypot(x - e.x, z - e.z); let h = atan2(x - e.x, z - e.z); if (e.sela && (e.sela.t -= dt) > 0) h = e.sela.h; else { e.sela = null; const la = min(d, 1.6 + e.v * .35); if (G.bebas(e.x, e.z) && G.lapang(e.x, e.z, sin(h), cos(h), la) < la - .8) { for (let i = 1; i < 7; i++) { let ok = false; for (const s of e.sisi ? [e.sisi, -e.sisi] : [1, -1]) { const q = h + s * i * .42; if (G.lapang(e.x, e.z, sin(q), cos(q), 3) > 2) { h = q; e.sisi = s; e.sela = { h: q, t: .28 }; ok = true; break; } } if (ok) break; } } else if (random() < dt * .5) e.sisi = 0; }
    const s = lur(h - e.hadap); e.hadap += s * min(1, dt * (5 + e.v)); const vt = laju * (1 - .55 * min(1, abs(s) / 1.6)); e.v += jepit(vt - e.v, -14 * dt, 9 * dt); this.maju(e, dt); return d;
  }
  maju(e, dt) { const G = this.G, nx = e.x + sin(e.hadap) * e.v * dt, nz = e.z + cos(e.hadap) * e.v * dt; if (G.bebas(nx, nz) || !G.bebas(e.x, e.z)) { e.x = nx; e.z = nz; e.macet = max(0, e.macet - dt); } else if (G.bebas(nx, e.z)) { e.x = nx; e.macet += dt * .3; } else if (G.bebas(e.x, nz)) { e.z = nz; e.macet += dt * .3; } else { e.v *= .3; e.macet += dt; } }
  sikapkan(e, n, laju = 7) { e.tuju = SIKAP[n]; e.laju = laju; }
  /** Menoleh ke titik dunia. */
  lihat(e, x, y, z) { const dx = x - e.x, dz = z - e.z, d = hypot(dx, dz), a = lur(atan2(dx, dz) - e.hadap); if (abs(a) > 1.9) { e.tengok.y = 0; e.tengok.x = 0; return; } e.tengok.y = jepit(a, -1.1, 1.1); e.tengok.x = jepit(-atan2(y - e.y - .3, d), -.8, .5); }
  satu(e, dt, dekat) {
    const { p, kemudi } = this, G = this.G, px = p.pos.x, pz = p.pos.z, jp = hypot(px - e.x, pz - e.z); e.takut = max(0, e.takut - dt); e.datang = max(0, (e.datang ?? 0) - dt); e.t -= dt; e.angguk = 0; e.ayun = 0; const ikut = (e.ikut || e.datang > 0) && !this.libur, s = kemudi?.s;
    if (e.st === 'dielus') return this.gerakElus(e, dt);
    if (e.st === 'naik') { if (!s || s !== e.wahana || !ikut) { e.st = 'santai'; e.t = .6; e.pilih = 'berdiri'; const S = e.wahana; if (S) { const a = S.hadap + (e.i % 2 ? 1.57 : -1.57); e.x = S.x + sin(a) * 1.6; e.z = S.z + cos(a) * 1.6; e.hadap = S.hadap; } e.wahana = null; e.y = G.tinggi(e.x, e.z); } else { e.x = s.x; e.z = s.z; e.y = s.y; e.v = 0; this.sikapkan(e, 'duduk', 6); e.tengok.y = sin(e.waktu * .5) * .5; e.tengok.x = -.05; return; } }
    if (e.st === 'kaget') { e.v = 0; this.sikapkan(e, 'kaget', 22); if (e.t <= 0) { e.st = 'kabur'; e.t = 0; e.hadap = atan2(e.x - e.bx, e.z - e.bz) + (random() - .5) * .9; } return; }
    if (e.st === 'kabur') { if (e.takut > 1.6) { this.sikapkan(e, 'lari', 12); e.tengok.x = e.tengok.y = 0; if (e.t <= 0) { e.t = .5 + random() * .5; const a = atan2(e.x - e.bx, e.z - e.bz) + (random() - .5) * 1.1; e.tj = [e.x + sin(a) * 9, e.z + cos(a) * 9]; } this.ke(e, e.tj[0], e.tj[1], 7.6, dt); } else { e.v = max(0, e.v - dt * 12); this.sikapkan(e, 'rendah', 9); this.lihat(e, e.bx, .5, e.bz); if (e.takut <= 0) { e.st = 'santai'; e.t = 1 + random() * 2; e.pilih = 'berdiri'; } } return; }
    // ikut pemain: naik kendaraan, menyusul, atau menunggu di dekatnya
    if (ikut) {
      if (s && !kemudi.tetap && s.henti > .5 && jp < 5 && !this.semua.some((q) => q !== e && q.st === 'naik') && e.ikut) { e.st = 'naik'; e.wahana = s; this.suara.meong?.(this.dariKam(e), 0, 1.2); return; }
      if (jp > 55 && !p.terbang && (e.tPindah = (e.tPindah ?? 0) + dt) > 1.2 && !s) { e.tPindah = 0; this.pindahDekat(e); } else if (jp < 55) e.tPindah = 0; if (jp > 6 && e.st === 'susul' && jp > (e.jpL ?? 99) - .8 * dt) e.buntu = (e.buntu ?? 0) + dt; else e.buntu = max(0, (e.buntu ?? 0) - dt * .5); e.jpL = jp; if (e.buntu > 2.4 && !p.terbang && vpL(p) < 6) { e.buntu = 0; this.pindahDekat(e); }
      const sd = p.hadap + PI + (e.i - 2) * .55, tx = px + sin(sd) * 1.25, tz = pz + cos(sd) * 1.25, dt2 = hypot(tx - e.x, tz - e.z), vp = hypot(p.v.x, p.v.z), jauh = dt2 > (e.st === 'susul' ? .55 : 2.1); if (jauh && !(p.terbang && p.pos.y > 6 && jp < 9)) { e.st = 'susul'; const L = dt2 > 9 ? max(8.5, min(13, vp * 1.12)) : dt2 > 3.5 ? max(3.2, vp * 1.12) : max(.75, min(vp + .25, dt2 * 1.3)); this.ke(e, tx, tz, L, dt); this.sikapkan(e, e.v > 2.6 ? 'lari' : 'jalan', 8); e.tengok.x = -.06; e.tengok.y = 0; e.t = 1.4 + random(); e.pilih = 'berdiri'; return; }
      if (e.st === 'susul') { e.st = 'santai'; e.t = 1 + random() * 1.5; e.pilih = 'berdiri'; }
    }
    // santai di tempat atau berjalan sebentar
    if (e.st === 'jalan') { const d = this.ke(e, e.tj[0], e.tj[1], .85, dt); this.sikapkan(e, 'jalan', 6); e.tengok.y = sin(e.waktu * .7) * .35; e.tengok.x = .05; if (d < .5 || e.t <= 0 || e.macet > 1.4) { e.st = 'santai'; e.t = 1.2; e.pilih = 'berdiri'; e.macet = 0; } return; }
    e.v = max(0, e.v - dt * 7); if (e.v > .02) this.maju(e, dt); if (e.t <= 0) { const r = random(); if (e.pilih === 'berdiri') { e.pilih = r < .62 ? 'duduk' : r < .8 ? 'rebah' : 'regang'; e.t = e.pilih === 'regang' ? 2 : 5 + random() * 8; } else if (e.pilih === 'regang') { e.pilih = 'berdiri'; e.t = .8; } else if (e.pilih === 'duduk' && r < .55) { e.pilih = r < .34 ? 'jilat' : 'rebah'; e.t = 5 + random() * 7; } else if (e.pilih === 'jilat') { e.pilih = 'duduk'; e.t = 4 + random() * 5; } else if (e.pilih === 'rebah' && r < .35) { e.pilih = 'tidur'; e.t = 12 + random() * 16; } else if (ikut) { e.pilih = 'duduk'; e.t = 4 + random() * 6; } else { for (let i = 0; i < 10; i++) { const a = random() * 6.28, q = 2.5 + random() * 6, x = e.rumah[0] + sin(a) * q, z = e.rumah[1] + cos(a) * q; if (G.bebas(x, z) && G.nilai(x, z) < 6) { e.tj = [x, z]; e.st = 'jalan'; e.t = 14; break; } } if (e.st !== 'jalan') { e.pilih = 'duduk'; e.t = 5; } } }
    this.sikapkan(e, e.pilih, e.pilih === 'berdiri' ? 7 : 4.2); if (e.pilih === 'jilat') { e.angguk = sin(e.waktu * 9.5) * .10; e.tengok.x = e.tengok.y = 0; } else if (e.pilih === 'tidur' || e.pilih === 'regang') e.tengok.x = e.tengok.y = 0; else if (jp < 7 && (p.v.length() > .4 || jp < 2.6 || sin(e.waktu * .4 + e.i) > .1)) this.lihat(e, px, p.pos.y + .6, pz); else if ((e.tT = (e.tT ?? 0) - dt) <= 0) { e.tT = 1.2 + random() * 3; e.tengok.y = (random() - .5) * 1.5; e.tengok.x = (random() - .5) * .3; }
    if (dekat && !e.ikut && jp < 5 && (e.tMeong = (e.tMeong ?? 3) - dt) <= 0) { e.tMeong = 9 + random() * 14; this.suara.meong?.(this.dariKam(e), this.samping(e.x, e.z), .95 + e.i * .07); }
  }
  gerakElus(e, dt) {
    const L = this.elus, { p } = this; if (!L) { e.st = 'santai'; return; } L.t += dt; const t = L.t, d = hypot(L.x - e.x, L.z - e.z), hs = L.h + 1.35, gerak = hypot(this.m.ix ?? 0, this.m.iz ?? 0) > .3 || p.v.length() > 1.4 && t > .5; if (d > .04) { const k = min(1, dt * 5); e.x += (L.x - e.x) * k; e.z += (L.z - e.z) * k; e.v = min(1.1, d * 5); } else e.v = 0; e.hadap += lur(hs - e.hadap) * min(1, dt * 5); this.sikapkan(e, 'elus', 5); e.tengok.y = -.35 + sin(t * 2.6) * .25; e.tengok.x = -.12 + sin(t * 5.2) * .08; e.angguk = sin(t * 5.2) * .05;
    // pemain berjongkok, tangan kanan mengusap dari kepala ke punggung
    const S = this.sikap, naik = halus(0, .45, t) * (1 - halus(3.7, 4.15, t)), us = (t * .62) % 1, ang = us < .72 ? us / .72 : 1 - (us - .72) / .28; S.w = naik; S.t = t; this.tangan.p.set(-.02 - ang * .15, .385 + (us >= .72 ? sin((us - .72) / .28 * PI) * .06 : 0) + sin(ang * PI) * .012, .50); p.sikap = S; p.rendah = naik * .62; p.hadap += lur(L.h - p.hadap) * min(1, dt * 9); p.v.x = p.v.z = 0; if (t > .6 && !L.dengkur) { L.dengkur = true; this.suara.dengkur?.(3.4); } if (t > 4.2 || t > .5 && gerak || p.terbang || p.pingsan) { p.sikap = null; p.rendah = 0; this.selesaiElus(t < 2); }
  }
  /** Tempat duduk kucing di tiap kendaraan: di depan pengendara, atau di pangkuan penumpang depan. */
  dudukDi(u) { return u.rupa === 0 ? [0, .800, .115, 0] : u.rupa === 3 ? [0, .395, .245, 0] : [.33, .735, KABINZ[u.rupa] ?? .2, -.25]; }
  perbarui(dt, kam, jeda = false) {
    if (!this.siap) return; const { p } = this; this.diamT = hypot(p.v.x, p.v.z) < .5 ? this.diamT + dt : 0; if (p.naik && this.elus) this.selesaiElus(true);
    if (!jeda) this.waspada(); for (const e of this.semua) {
      const dk = hypot(e.x - kam.position.x, e.y - kam.position.y, e.z - kam.position.z); if (!jeda) { if (dk < 160 || e.ikut || e.st === 'kabur') this.satu(e, dt, dk < 12); } e.akar.visible = dk < 95; if (!e.akar.visible) continue; e.lapis = dk < 2.6 ? LAPIS : dk < 5 ? 10 : dk < 9 ? 5 : 1; e.gerak(dt, e.v); e.mata.visible = dk < 26;
      if (e.st === 'naik' && e.wahana?.u) { const [x, y, z, h] = this.dudukDi(e.wahana.u); e.akar.matrixAutoUpdate = false; _q.setFromAxisAngle(_v.set(0, 1, 0), h); e.akar.matrix.copy(e.wahana.u.M).multiply(_m.compose(_v.set(x, y, z), _q, _s.setScalar(e.d.bk * .96))); e.akar.matrixWorldNeedsUpdate = true; }
      else { const y = this.G.tinggi(e.x, e.z); e.y += (y - e.y) * min(1, dt * 14); e.akar.matrixAutoUpdate = true; e.akar.position.set(e.x, e.y, e.z); e.akar.rotation.y = e.hadap; e.akar.scale.setScalar(e.d.bk); }
    }
  }
}
const vpL = (p) => hypot(p.v.x, p.v.z), _s = new THREE.Vector3(), KABINZ = { 1: .62, 2: .52, 4: .52, 5: .62 };
void round; void sqrt;
