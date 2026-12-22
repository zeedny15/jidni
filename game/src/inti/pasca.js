// Pascaproses HDR: bekas hangus, bayangan celah (AO), sinar matahari, pendar, pemetaan nada film, dan koreksi warna senja.
import * as THREE from 'three';
import { ARAH } from './cahaya.js';

const VERT = 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }';
const layar = (frag, uniforms, defines = {}) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: 'varying vec2 u;\n' + frag, uniforms, defines, depthTest: false, depthWrite: false, toneMapped: false });
const target = (w, h, o = {}) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, ...o });
const LIN = `uniform float near,far; float lin(float d){ float z=d*2.-1.; return 2.*near*far/(far+near-z*(far-near)); }`;

export class Pasca {
  constructor(renderer, scene, kam, { ringan = false } = {}) {
    Object.assign(this, { r: renderer, scene, kam, ringan }); renderer.toneMapping = THREE.NoToneMapping; this.kuat = { ao: 1, sinar: 1, pendar: 1 }; this.lampu = [];
    this.segi = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.segi.frustumCulled = false; this.k2 = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.s2 = new THREE.Scene(); this.s2.add(this.segi);
    this.bekas = new THREE.Scene(); // kotak proyeksi bekas hangus, diisi oleh modul kerusakan
    this.asap = new THREE.Scene(); // partikel api, asap, dan debu
    const U = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { value: v }])); this.umum = { near: { value: .3 }, far: { value: 2600 }, tD: { value: null }, uP: { value: new THREE.Matrix4() }, uPi: { value: new THREE.Matrix4() }, uPx: { value: new THREE.Vector2() }, uT: { value: 0 } };
    this.mAO = layar(`${LIN} uniform sampler2D tD; uniform mat4 uP,uPi; uniform vec2 uPx; varying vec2 v;
      vec3 P(vec2 q){ float d=texture2D(tD,q).x; vec4 p=uPi*vec4(vec3(q,d)*2.-1.,1.); return p.xyz/p.w; }
      void main(){ float d0=texture2D(tD,u).x; if(d0>=.99999){ gl_FragColor=vec4(1.); return; } vec3 p=P(u); vec2 e=uPx;
        vec3 l=P(u-vec2(e.x,0.)),r=P(u+vec2(e.x,0.)),b=P(u-vec2(0.,e.y)),a=P(u+vec2(0.,e.y)); vec3 dx=abs(l.z-p.z)<abs(r.z-p.z)?p-l:r-p,dy=abs(b.z-p.z)<abs(a.z-p.z)?p-b:a-p; vec3 n=normalize(cross(dx,dy));
        float g=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),o=0.,R=clamp(-p.z*.05,.55,3.2); float sk=R*uP[1][1]/-p.z*.5;
        for(int i=0;i<ARAHN;i++){ float f=(float(i)+g)*3.14159265/float(ARAHN)*2.; vec2 w=vec2(cos(f),sin(f)*1.)*vec2(uP[0][0]/uP[1][1],1.); float puncak=.06; for(int j=1;j<=LANGKAH;j++){ float t=(float(j)-.5+g*.5)/float(LANGKAH); vec3 q=P(u+w*sk*t*t)-p; float L=length(q); float s=dot(q,n)/max(L,1e-4)-.03; puncak=max(puncak,mix(puncak,s,clamp(1.-L*L/(R*R),0.,1.))); } o+=puncak*puncak; }
        o=1.-o/float(ARAHN)*1.5; gl_FragColor=vec4(clamp(o,0.,1.),lin(d0)*.01,0.,1.); }`, { ...this.umum }, { ARAHN: ringan ? 4 : 6, LANGKAH: ringan ? 3 : 4 });
    this.mAOkabur = layar(`uniform sampler2D tA; uniform vec2 uG; void main(){ vec2 c=texture2D(tA,u).rg; float s=c.r,w=1.; for(int i=-3;i<=3;i++){ if(i==0) continue; vec2 q=texture2D(tA,u+uG*float(i)).rg; float k=exp(-float(i*i)*.12)*max(0.,1.-abs(q.g-c.g)/(c.g*.03+.0008)); s+=q.r*k; w+=k; } gl_FragColor=vec4(s/w,c.g,0.,1.); }`, U({ tA: null, uG: new THREE.Vector2() }));
    this.mTurun = layar(`uniform sampler2D tA,tH,tQ; uniform vec2 uH; uniform float uAmbang; vec3 A(float x,float y){ vec2 q=u+uH*vec2(x,y); vec3 c=min(texture2D(tA,q).rgb,vec3(60.)); if(uAmbang>0.){ vec4 h=texture2D(tH,q); c=c*(1.-h.a)+h.rgb; h=texture2D(tQ,q); c=c*(1.-h.a)+min(h.rgb,vec3(40.)); } return c; } void main(){ vec3 c=A(0.,0.)*.125+(A(-1.,-1.)+A(1.,-1.)+A(-1.,1.)+A(1.,1.))*.125+(A(-2.,0.)+A(2.,0.)+A(0.,2.)+A(0.,-2.))*.0625+(A(-2.,-2.)+A(2.,-2.)+A(-2.,2.)+A(2.,2.))*.03125; if(uAmbang>0.){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(uAmbang*.55,uAmbang*2.2,l)*min(1.,14./max(l,1e-3)); } gl_FragColor=vec4(c,1.); }`, U({ tA: null, tH: null, tQ: null, uH: new THREE.Vector2(), uAmbang: 0 }));
    this.mNaik = layar(`uniform sampler2D tA; uniform vec2 uH; void main(){ vec3 c=vec3(0.); for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++){ float w=(i==0?2.:1.)*(j==0?2.:1.); c+=texture2D(tA,u+vec2(float(i),float(j))*uH).rgb*w; } gl_FragColor=vec4(c/16.,1.); }`, U({ tA: null, uH: new THREE.Vector2() })); this.mNaik.blending = THREE.AdditiveBlending; this.mNaik.transparent = true;
    this.mSinar = layar(`uniform sampler2D tD,tA; uniform vec2 uS; uniform float uAda; void main(){ if(uAda<=0.){ gl_FragColor=vec4(0.); return; } vec2 d=(uS-u); float g=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),s=0.; vec2 q=u+d*g/float(N_)*.92; for(int i=0;i<N_;i++){ vec2 w=q; if(w.x>0.&&w.x<1.&&w.y>0.&&w.y<1.){ float t=1.-float(i)/float(N_); s+=(texture2D(tD,w).x>=.99999?1.:0.)*(.35+.65*t); } else s+=.25; q+=d/float(N_)*.92; } gl_FragColor=vec4(s/float(N_)*uAda); }`, { tD: this.umum.tD, ...U({ tA: null, uS: new THREE.Vector2(), uAda: 0 }) }, { N_: ringan ? 18 : 30 });
    this.mAkhir = layar(`uniform sampler2D tA,tAO,tB,tS,tH,tQ,tD; uniform vec2 uPx,uS; uniform float uT,uAO,uPendar,uSinar,uAsp,uKejut; uniform vec4 uLp[4]; uniform vec3 uLw[4]; uniform int uLn; uniform mat4 uPi,uVi; ${LIN}
      vec3 aces(vec3 v){ const mat3 a=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777),b=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602); v=a*v; v=(v*(v+.0245786)-.000090537)/(v*(.983729*v+.4329510)+.238081); return clamp(b*v,0.,1.); }
      void main(){ vec2 q=u; vec3 c=texture2D(tA,q).rgb; float z=lin(texture2D(tD,q).x);
        #ifndef RINGAN
        vec3 r=(texture2D(tA,q+vec2(uPx.x,0.)).rgb+texture2D(tA,q-vec2(uPx.x,0.)).rgb+texture2D(tA,q+vec2(0.,uPx.y)).rgb+texture2D(tA,q-vec2(0.,uPx.y)).rgb)*.25; vec3 aj=c+(c-r)*.38; c=clamp(aj,min(c,r)*.7,max(c,r)*1.3);
        #endif
        float ao=texture2D(tAO,q).r; float L=dot(c,vec3(.3,.59,.11)); ao=mix(1.,ao,uAO*exp(-z*.004)*(1.-smoothstep(1.2,3.,L)*.7)); c*=mix(vec3(ao),vec3(1.),vec3(.10,.03,.0)*(1.-ao));
        vec4 h=texture2D(tH,q); c=c*(1.-h.a)+h.rgb;
        if(uLn>0){ vec4 p=uPi*vec4(vec3(q,texture2D(tD,q).x)*2.-1.,1.); vec3 w3=(uVi*vec4(p.xyz/p.w,1.)).xyz; vec3 n=normalize(cross(dFdx(w3),dFdy(w3))); vec3 al=c/(dot(c,vec3(.33))+.22); if(z<600.) for(int i=0;i<4;i++){ if(i>=uLn) break; vec3 d=uLp[i].xyz-w3; float j=length(d); float a=1.-smoothstep(uLp[i].w*.2,uLp[i].w,j); c+=al*uLw[i]*a*a*(.35+.65*max(dot(n,d/max(j,.01)),0.))/(1.+j*j*.03); } }
        h=texture2D(tQ,q); c=c*(1.-h.a)+h.rgb;
        vec2 e=(q-uS)*vec2(uAsp,1.); float sin_=texture2D(tS,q).r; c+=vec3(1.,.58,.25)*sin_*uSinar*(.10+.55*exp(-dot(e,e)*3.2));
        c+=texture2D(tB,q).rgb*uPendar;
        float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,1.07); c=aces(c*1.02);
        c=pow(c,vec3(1./2.2)); c=mix(c,c*c*(3.-2.*c),.16); float t=dot(c,vec3(.333)); c+=mix(vec3(.002,.0,.006),vec3(.014,.004,-.012),smoothstep(.1,.75,t));
        vec2 w=(u-.5)*vec2(uAsp*.72,1.); c*=1.-dot(w,w)*.36; float gr=fract(sin(dot(gl_FragCoord.xy+uT*61.,vec2(12.9898,78.233)))*43758.5453)-.5; c+=gr*.012; c=mix(c,vec3(1.,.93,.82),uKejut); gl_FragColor=vec4(c,1.); }`, { near: this.umum.near, far: this.umum.far, tD: this.umum.tD, uPx: this.umum.uPx, uT: this.umum.uT, uPi: this.umum.uPi, uVi: { value: new THREE.Matrix4() }, uLp: { value: Array.from({ length: 4 }, () => new THREE.Vector4()) }, uLw: { value: Array.from({ length: 4 }, () => new THREE.Vector3()) }, uLn: { value: 0 }, ...U({ tA: null, tAO: null, tB: null, tS: null, tH: null, tQ: null, uS: new THREE.Vector2(), uAO: 1, uPendar: .085, uSinar: 1, uAsp: 1, uKejut: 0 }) }, ringan ? { RINGAN: 1 } : {});
    this.v = new THREE.Vector4(); this.w = new THREE.Vector3(); this.hitam = new THREE.Color(0, 0, 0);
  }
  ukur(w, h) {
    w = Math.max(2, Math.floor(w)); h = Math.max(2, Math.floor(h)); if (this.W === w && this.H === h) return; this.W = w; this.H = h; for (const t of this.semua ?? []) t.dispose(); const c = (a) => Math.max(1, Math.round(a)), s2 = [c(w / 2), c(h / 2)];
    this.A = target(w, h, { depthBuffer: true, samples: this.ringan ? 0 : 4 }); this.A.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); this.O1 = target(...s2); this.O2 = target(...s2); this.S = target(c(w / 3), c(h / 3)); this.H1 = target(w, h); this.Q1 = target(...s2); this.B = Array.from({ length: 6 }, (_, i) => target(c(w / 2 ** (i + 1)), c(h / 2 ** (i + 1)))); this.semua = [this.A, this.O1, this.O2, this.S, this.H1, this.Q1, ...this.B];
  }
  lukis(m, t, bersih = true) { this.segi.material = m; this.r.setRenderTarget(t); this.r.autoClear = bersih; this.r.render(this.s2, this.k2); }
  gambar(dt = .016, kejut = 0) {
    const { r, kam, umum: g } = this, u = r.getDrawingBufferSize(new THREE.Vector2()); this.ukur(u.x, u.y); g.near.value = kam.near; g.far.value = kam.far; g.tD.value = this.A.depthTexture; g.uP.value.copy(kam.projectionMatrix); g.uPi.value.copy(kam.projectionMatrixInverse); g.uPx.value.set(1 / this.W, 1 / this.H); g.uT.value = (g.uT.value + dt) % 10;
    r.autoClear = true; r.setRenderTarget(this.A); r.render(this.scene, kam); const bay = r.shadowMap.needsUpdate; r.shadowMap.needsUpdate = false;
    r.setClearColor(this.hitam, 0); if (this.bekas.children.some((o) => o.visible && (o.count ?? 1) > 0)) { this.uBekas && (this.uBekas.tD.value = this.A.depthTexture, this.uBekas.uVi.value.copy(kam.matrixWorld), this.uBekas.uPi.value.copy(kam.projectionMatrixInverse), this.uBekas.uRes.value.set(this.W, this.H)); r.setRenderTarget(this.H1); r.render(this.bekas, kam); this.adaBekas = true; } else if (this.adaBekas !== false) { r.setRenderTarget(this.H1); r.clear(); this.adaBekas = false; }
    if (this.uAsap) { const q = this.uAsap; q.tD.value = this.A.depthTexture; q.uRes.value.set(this.Q1.width, this.Q1.height); q.near.value = kam.near; q.far.value = kam.far; } r.setRenderTarget(this.Q1); if (this.asap.children.some((o) => o.visible)) { r.render(this.asap, kam); this.adaAsap = true; } else if (this.adaAsap !== false) { r.clear(); this.adaAsap = false; }
    this.lukis(this.mAO, this.O1); const k = this.mAOkabur.uniforms; k.tA.value = this.O1.texture; k.uG.value.set(1.1 / this.O1.width, 0); this.lukis(this.mAOkabur, this.O2); k.tA.value = this.O2.texture; k.uG.value.set(0, 1.1 / this.O1.height); this.lukis(this.mAOkabur, this.O1);
    const q = this.w.copy(ARAH).multiplyScalar(1000).add(kam.position).project(kam), depan = this.w.z < 1 && ARAH.dot(kam.getWorldDirection(new THREE.Vector3())) > 0, sx = q.x * .5 + .5, sy = q.y * .5 + .5, tepi = Math.max(Math.abs(q.x), Math.abs(q.y)), ada = depan ? Math.max(0, 1 - Math.max(0, tepi - 1) / 1.1) : 0; this.mSinar.uniforms.uS.value.set(sx, sy); this.mSinar.uniforms.uAda.value = ada; this.lukis(this.mSinar, this.S);
    let a = this.A; this.B.forEach((b, i) => { const m = this.mTurun.uniforms; m.tA.value = a.texture; m.uH.value.set(.5 / b.width, .5 / b.height); m.uAmbang.value = i ? 0 : 1.7; m.tH.value = this.H1.texture; m.tQ.value = this.Q1.texture; this.lukis(this.mTurun, b); a = b; }); for (let i = this.B.length - 1; i > 0; i--) { const m = this.mNaik.uniforms; m.tA.value = this.B[i].texture; m.uH.value.set(1 / this.B[i].width, 1 / this.B[i].height); this.lukis(this.mNaik, this.B[i - 1], false); }
    const f = this.mAkhir.uniforms; f.tA.value = this.A.texture; f.tAO.value = this.O1.texture; f.tB.value = this.B[0].texture; f.tS.value = this.S.texture; f.tH.value = this.H1.texture; f.tQ.value = this.Q1.texture; f.uS.value.set(sx, sy); f.uAsp.value = this.W / this.H; f.uAO.value = this.kuat.ao; f.uPendar.value = .085 * this.kuat.pendar; f.uSinar.value = ada > 0 ? this.kuat.sinar : 0; f.uKejut.value = kejut; f.uVi.value.copy(kam.matrixWorld); f.uLn.value = Math.min(4, this.lampu.length); this.lampu.slice(0, 4).forEach((l, i) => { f.uLp.value[i].set(l.x, l.y, l.z, l.r); f.uLw.value[i].set(...l.w); }); this.lukis(this.mAkhir, null); r.autoClear = true;
  }
}
