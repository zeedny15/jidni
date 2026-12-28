// Udara yang hidup: daun kering yang jatuh dan tergeletak, serta debu halus yang menyala melawan matahari.
// Seluruh geraknya dihitung di kartu grafis dan berulang di sekitar kamera, jadi prosesor tidak bekerja apa pun.
import * as THREE from 'three';
import { ARAH } from '../inti/cahaya.js';
import { acak } from './tekstur.js';

const kisi = (n, geo, benih) => { const g = new THREE.InstancedBufferGeometry(), r = acak(benih), o = new Float32Array(n * 4); for (const k of Object.keys(geo.attributes)) g.setAttribute(k, geo.attributes[k]); g.setIndex(geo.index); for (let i = 0; i < o.length; i++) o[i] = r(); g.setAttribute('aO', new THREE.InstancedBufferAttribute(o, 4)); g.instanceCount = n; return g; };

export function hawa(induk) {
  const uK = { value: new THREE.Vector3() }, uW = { value: 0 };
  // satu helai daun: dua sisi yang sedikit terlipat di tulang tengahnya
  const d = new THREE.BufferGeometry(); d.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -1, -.42, .12, -.25, 0, 0, -.1, .42, .12, -.25, -.34, .10, .35, 0, 0, 1, .34, .10, .35], 3)); d.setAttribute('normal', new THREE.Float32BufferAttribute(Array(7).fill([0, 1, 0]).flat(), 3)); d.setIndex([0, 1, 2, 0, 2, 3, 1, 4, 2, 2, 4, 5, 2, 5, 6, 2, 6, 3]);
  const mD = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }); mD.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uK, uW }); s.vertexShader = 'uniform vec3 uK; uniform float uW; attribute vec4 aO; varying vec3 vWr;\n' + s.vertexShader.replace('#include <beginnormal_vertex>', `
      float rebah=step(.30,aO.w),h1=fract(aO.w*57.31),h2=fract(aO.x*91.7+aO.y*13.3); float t_=uW*(.55+h1*.35)+aO.z*37.; vec3 p_=vec3(aO.x*44.,0.,aO.y*44.); float jt=fract(t_*.075);
      if(rebah<.5){ p_.y=9.5*(1.-jt); p_.x+=sin(t_*1.3+h2*6.)*.9+t_*.55; p_.z+=cos(t_*1.1+h1*6.)*.7; } p_.xz=mod(p_.xz-uK.xz,44.)-22.; float dekat=smoothstep(22.,16.,length(p_.xz)); p_.xz+=uK.xz; if(rebah>.5) p_.y=.19;
      float a_=h1*6.283+(1.-rebah)*t_*2.1,b_=(1.-rebah)*sin(t_*2.7+h2*6.)*1.2+rebah*(h2-.5)*.3; mat3 R_=mat3(cos(a_),0.,sin(a_),0.,1.,0.,-sin(a_),0.,cos(a_))*mat3(1.,0.,0.,0.,cos(b_),sin(b_),0.,-sin(b_),cos(b_)); vec3 objectNormal=R_*normal; float uk_=(.028+.030*h2)*dekat;`).replace('#include <begin_vertex>', 'vec3 transformed=p_+R_*position*uk_; vWr=mix(vec3(.20,.105,.030),mix(vec3(.36,.24,.05),vec3(.16,.17,.05),step(.7,h1)),h2);');
    s.fragmentShader = 'varying vec3 vWr;\n' + s.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb=vWr;').replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n{ float balik=max(dot(normalize(vViewPosition),-directLight.direction),0.); reflectedLight.directDiffuse+=directLight.color*diffuseColor.rgb*vec3(1.4,1.1,.4)*(.06+.30*pow(balik,3.)); }'); };
  const daun = new THREE.Mesh(kisi(1100, d, 41), mD); daun.name = 'daunGugur';
  const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); q.setIndex([0, 1, 2, 0, 2, 3]);
  // alfa keluaran nol: penjumlahan cahaya tidak mengganggu tanda genangan di alfa gambar utama
  const mB = new THREE.ShaderMaterial({ uniforms: { uK, uW }, transparent: true, depthWrite: false, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: `uniform vec3 uK; uniform float uW; attribute vec4 aO; varying vec2 u; varying float vT; const vec3 S=vec3(${ARAH.toArray().map((v) => v.toFixed(5)).join(',')});
      void main(){ u=position.xy; vec3 p=aO.xyz*vec3(26.,7.,26.)+vec3(uW*.22+sin(uW*.31+aO.w*40.)*.5,sin(uW*.23+aO.w*70.)*.4,cos(uW*.27+aO.w*55.)*.5); p.xz=mod(p.xz-uK.xz,26.)-13.; p.y=mod(p.y-uK.y,7.)-3.5; vec3 w=p+uK; float l=length(p); vT=pow(max(dot(p/max(l,.01),S),0.),5.)*smoothstep(13.,9.,l)*smoothstep(.6,2.2,l)*(.5+.5*sin(uW*(1.+aO.w)+aO.w*90.))*step(.1,w.y);
        vec4 m=viewMatrix*vec4(w,1.); m.xy+=position.xy*(.007+.009*fract(aO.w*17.)); gl_Position=vT<.01?vec4(2.,2.,2.,1.):projectionMatrix*m; }`,
    fragmentShader: 'varying vec2 u; varying float vT; void main(){ float a=max(0.,1.-length(u)); gl_FragColor=vec4(vec3(1.,.72,.40)*a*a*vT*2.6,0.); }' });
  const debu = new THREE.Mesh(kisi(620, q, 43), mB); debu.name = 'debuCahaya'; debu.renderOrder = 6;
  for (const m of [daun, debu]) { m.frustumCulled = false; induk.add(m); } daun.receiveShadow = true;
  return { perbarui: (dt, kam) => { uW.value += dt; uK.value.copy(kam); } };
}
