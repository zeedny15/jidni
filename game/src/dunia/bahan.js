// Daftar bahan bersama. meter = ukuran nyata satu petak tekstur [lebar, tinggi].
// Semua bahan memakai tambalan shader yang sama: noda hujan, debu di kaki dinding, variasi warna, dan jendela menyala.
import * as THREE from 'three';
import * as T from './tekstur.js';
import { GLSL_LUKA, seragamLuka } from './luka.js';
import aspalUrl from '../data/foto/aspal.webp'; import aspalRUrl from '../data/foto/aspal_r.webp'; import pavingAbuUrl from '../data/foto/paving_abu.webp'; import pavingMerahUrl from '../data/foto/paving_merah.webp'; import pavingGelapUrl from '../data/foto/paving_gelap.webp'; import pavingRUrl from '../data/foto/paving_r.webp';
import plesterUrl from '../data/foto/plester.webp'; import plesterNUrl from '../data/foto/plester_n.webp'; import bataUrl from '../data/foto/bata.webp'; import bataNUrl from '../data/foto/bata_n.webp';
import emblemUrl from '../data/emblem.webp';
import rumputUrl from '../data/tekstur/rumput.webp'; import tanahUrl from '../data/tekstur/tanah.webp'; import tanahNUrl from '../data/tekstur/tanah_n.webp';

export const bersama = { tN: { value: null }, tTanah: { value: null }, uKawah: { value: Array.from({ length: 24 }, () => new THREE.Vector4(0, 0, 0, 0)) }, uKawahN: { value: 0 }, ...seragamLuka(), uW: { value: 0 } };
const muat = (url, warna) => { const t = new THREE.TextureLoader().load(url); if (warna) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; };
export const FOTO = [[aspalUrl, aspalRUrl, 1.5], [pavingAbuUrl, pavingRUrl, 1.7], [pavingMerahUrl, pavingRUrl, 1.7], [pavingGelapUrl, pavingRUrl, 1.7], [plesterUrl, plesterNUrl, 1.7], [bataUrl, bataNUrl, 1.5]];
/** Seberapa basah tanah di titik (x, z): 0 kering, 1 genangan. Rumusnya sama dengan yang di shader jalan. */
export function basah(x, z) { const d = bersama.tN.value?.userData.data; if (!d) return 0; const a = (u, v, k) => d[(((Math.floor(v * 256) % 256) + 256) % 256 * 256 + ((Math.floor(u * 256) % 256) + 256) % 256) * 4 + k] / 255, s = a(x / 23, z / 23, 0) * .80 + a(x / 5.3 + .37, z / 5.3 + .37, 0) * .20; return Math.max(0, Math.min(1, (s - .715) / .02)); }
export const GLSL_KAWAH = 'uniform vec4 uKawah[24]; uniform int uKawahN; float diKawah(vec3 w,float n){ float m=1e3; for(int i=0;i<24;i++){ if(i>=uKawahN) break; m=min(m,length(w.xz-uKawah[i].xy)/max(uKawah[i].z,.01)+n*.16); } return m; }';
// Kulit gedung di sekitar lubang: plester keropos sampai bata atau betonnya terlihat, berlubang kecil kena serpihan, retak menjalar, dan berjelaga ke atas.
const KEROPOS = (atap) => `if(uLubangN>0){ vec2 qb=dTegak>.5?vec2(vDW.x*vDN.z-vDW.z*vDN.x,vDW.y):vDW.xz,fw_=fwidth(qb); float hal_=1.-smoothstep(.03,.13,max(fw_.x,fw_.y)); if(luka_<4.6||lk_.y>.0){ vec4 n1=texture2D(tN,qb/1.9+.2),n2=texture2D(tN,qb/.62); float kb=luka_+(dB.r-.5)*1.05+(n1.g-.5)*.85+(n2.r-.5)*.24;
  utuh_=smoothstep(1.36,1.42,kb); float pinggir=smoothstep(1.28,1.38,kb)*(1.-smoothstep(1.42,1.50,kb));
  vec2 bt=${atap ? 'qb*vec2(1.6,3.2)' : 'qb*vec2(4.4,12.)'}; bt.x+=mod(floor(bt.y),2.)*.5; vec2 fb_=fract(bt); float nat=smoothstep(.02,.10,fb_.x)*smoothstep(.98,.92,fb_.x)*smoothstep(.04,.18,fb_.y)*smoothstep(.98,.88,fb_.y),ac=dH(floor(bt)+.37); nat=mix(.85,nat,hal_);
  vec3 dasar_=${atap ? 'mix(vec3(.05,.04,.035),vec3(.20,.13,.085)*(.6+.7*ac),nat)' : 'mix(vec3(.36,.325,.28),vec3(.40,.155,.085)*(.62+.72*ac),nat); float bt_=smoothstep(.50,.58,dA.b*.6+dB.b*.4); dasar_=mix(dasar_,vec3(.40,.375,.34)*(.60+n1.r*.55+(n2.g-.5)*.5),bt_); nat=mix(nat,.6+n2.g*.4,bt_)'};
  vec2 pc=qb/.36,pi_=floor(pc),po=fract(pc)-.5-(vec2(dH(pi_+1.3),dH(pi_+8.1))-.5)*.5; float pr=.09+.22*dH(pi_+5.9),pit=(1.-smoothstep(pr*.55,pr,length(po)+(n2.g-.5)*.14))*step(dH(pi_+3.7),.60*(1.-smoothstep(1.2,3.3,luka_)))*utuh_*hal_;
  float rt=abs(textureLod(tN,vec2(atan(lkP.y,lkP.x+1e-5)*.31831+lkS*.13,luka_*.05+lkS*.3),0.).g-.5),retak=(1.-smoothstep(.004,.030/max(luka_,1.),rt))*(1.-smoothstep(1.5,3.2,luka_+(dA.r-.5)*1.4))*utuh_*hal_;
  diffuseColor.rgb=mix(dasar_,diffuseColor.rgb,utuh_); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.60,.56,.50),pinggir*.55); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.34,.315,.285),pit*.85); diffuseColor.rgb*=1.-retak*.72; diffuseColor.rgb*=mix(.42,1.,smoothstep(lk_.w>.5?.1:.98,lk_.w>.5?1.2:1.30,luka_));
  jelaga_=clamp(smoothstep(.10,.80,lk_.y+(dA.r-.5)*.55+(n1.r-.5)*.30+(dC.b-.5)*.25*step(0.,lkP.y))*.96,0.,.94)*step(.001,lk_.y); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.018,.0155,.0135)*(.7+n2.g*.7),jelaga_);
  tinggi_=utuh_*.045+(1.-utuh_)*nat*.018+(1.-utuh_)*(n2.g-.5)*.03-pit*.035-retak*.02; } }`;
// Kaca di dekat ledakan pecah: tinggal bukaan gelap dan beberapa beling.
const KACA_PECAH = `if(luka_<4.6){ float kc_=texelMetalness.b; if(kc_>.42){ vec2 qk=dTegak>.5?vec2(vDW.x*vDN.z-vDW.z*vDN.x,vDW.y):vDW.xz; vec2 kk=mat2(.8,-.6,.6,.8)*qk*2.1; kk.x+=dB.g*1.4; vec2 fk=fract(kk); float bl=dH(floor(kk)+(fk.x>fk.y?.5:0.)); pecah_=(1.-smoothstep(1.5,3.3,luka_+(dB.r-.5)*1.5)); pecah_=step(bl,pecah_*1.25); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.010,.009,.008),pecah_); metalnessFactor*=1.-pecah_; roughnessFactor=mix(roughnessFactor,1.,pecah_); } }`;
// Rongga: penampang dinding (vJenis 1) berpola bata, ruang dalam (0) hangus makin ke atas; bagian yang masuk ke rongga lubang lain dibuang.
const RONGGA = `{ for(int i=0;i<24;i++){ if(i>=uLubangN) break; if(distance(uLubang[i].xyz,vPusat.xyz)<.05||uLubangB[i].w<0.) continue; vec3 d=vDW-uLubang[i].xyz,n=uLubangB[i].xyz; float dn=dot(d,n); if(dn<-2.9||dn>.3) continue; vec3 t=abs(n.y)>.7?normalize(vec3(1.,0.,0.)-n*n.x):normalize(vec3(n.z,0.,-n.x)); vec2 p=vec2(dot(d,t),dot(d,cross(n,t)))/uLubang[i].w; if(length(p)/bentukLuka(atan(p.y,p.x+1e-5),(floor(abs(uLubangB[i].w))-1.)*.1)<1.02) discard; }
  vec4 n1=texture2D(tN,(vDW.xz+vDW.y*.7)/1.3),n2=texture2D(tN,(vDW.xy+vDW.z*.6)/.5); if(vPusat.w>.5&&vPusat.w<1.5){ float yb=vDW.y*12.; vec2 bt=vec2((vDW.x+vDW.z)*4.4+mod(floor(yb),2.)*.5,yb),fb_=fract(bt); float nat=smoothstep(.03,.12,fb_.x)*smoothstep(.04,.2,fb_.y); diffuseColor.rgb*=mix(vec3(.40,.36,.31),vec3(.46,.17,.09)*(.6+.75*dH(floor(bt)+.37)),nat*step(.42,dA.b*.6+dB.b*.4+.06)); }
  jelaga_=vPusat.w>1.5?.25:clamp(smoothstep(.10,.95,lk_.y*.80+(n1.r-.5)*.8+.22),0.,.93); diffuseColor.rgb*=.65+n2.g*.6; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.016,.014,.012),jelaga_); if(!gl_FrontFacing) diffuseColor.rgb*=.9; }`;
/** jenis: dinding | atap | dalam | rongga | tanah | jalan | polos */
export function lapuk(mat, jenis = 'dinding', tambahan) {
  mat.userData.jenis = jenis; const lama = mat.onBeforeCompile, rusakan = ['dinding', 'atap', 'dalam', 'rongga'].includes(jenis), kulit = jenis === 'dinding' || jenis === 'atap';
  mat.onBeforeCompile = (s, r) => {
    lama?.call(mat, s, r); Object.assign(s.uniforms, bersama);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vDW; varying vec3 vDN;').replace('#include <begin_vertex>', `#include <begin_vertex>
      { vec4 dw_=vec4(transformed,1.); vec3 dn_=objectNormal;
      #ifdef USE_INSTANCING
        dw_=instanceMatrix*dw_; dn_=mat3(instanceMatrix)*dn_;
      #endif
        vDW=(modelMatrix*dw_).xyz; vDN=normalize(mat3(modelMatrix)*dn_); }`);
    let f = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vDW; varying vec3 vDN; uniform sampler2D tN; uniform sampler2D tTanah; ${GLSL_KAWAH} ${rusakan ? GLSL_LUKA : ''}
      vec4 dA,dB,dC; float dTegak; float dH(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }`);
    f = f.replace('#include <map_fragment>', `{ vec3 n_=abs(vDN); dTegak=1.-smoothstep(.35,.75,n_.y); vec2 q=dTegak>.5?vec2(vDW.x*vDN.z-vDW.z*vDN.x,vDW.y):vDW.xz; dA=texture2D(tN,q/23.); dB=texture2D(tN,q/5.3+.37); dC=texture2D(tN,vec2(q.x/9.,q.y/31.)+.11); }
      ${jenis === 'tanah' || jenis === 'jalan' ? 'if(uKawahN>0&&diKawah(vDW,texture2D(tN,vDW.xz/2.3).g-.5)<1.) discard;' : ''}
      float genang_=0.,lembap_=0.; ${jenis === 'jalan' ? 'if(vDN.y>.9){ float s_=dA.r*.80+dB.r*.20; genang_=smoothstep(.715,.735,s_); lembap_=smoothstep(.56,.71,s_); }' : ''}
      ${rusakan ? `vec4 lk_=vec4(9.,0.,0.,0.); float luka_=9.,utuh_=1.,jelaga_=0.,tinggi_=.045,pecah_=0.; if(uLubangN>0){ lk_=luka(vDW); luka_=lk_.x+(dB.g-.5)*.07; ${jenis === 'rongga' ? '' : 'if(luka_<1.&&lk_.w<.5) discard;'} }` : ''}
      #include <map_fragment>`);
    if (jenis === 'dinding') f = f.replace('#include <color_fragment>', `#include <color_fragment>
      { float leleh=smoothstep(.56,.95,dC.b*.7+dA.g*.3)*dTegak, kaki=smoothstep(1.7,.0,vDW.y+dB.g*1.1)*dTegak, noda=smoothstep(.42,.80,dA.r*.6+dB.g*.4); diffuseColor.rgb*=mix(vec3(1.),vec3(.62,.57,.50),leleh*.30); diffuseColor.rgb*=mix(vec3(1.),vec3(.52,.44,.34),kaki*.55); diffuseColor.rgb*=1.-noda*.13+(dA.g-.5)*.09; if(vDN.y>.75) diffuseColor.rgb*=mix(vec3(.94),vec3(.55,.53,.49),smoothstep(.35,.75,dA.r)*.7); }`);
    if (jenis === 'atap') f = f.replace('#include <color_fragment>', `#include <color_fragment>
      { diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.35,.5,.15))),diffuseColor.rgb,.74)*mix(vec3(1.04,1.,.97),vec3(.60,.58,.56),smoothstep(.36,.74,dA.r)); diffuseColor.rgb*=.90+dB.g*.24; diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.55,.66,.42),smoothstep(.62,.86,dB.r)*.5); }`);
    if (jenis === 'jalan') f = f.replace('#include <color_fragment>', `#include <color_fragment>
      { diffuseColor.rgb*=.80+dA.r*.42; diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.22,1.08,.88),smoothstep(.55,.85,dB.r)*.55); diffuseColor.rgb*=1.-smoothstep(.70,.92,dA.g)*.38; diffuseColor.rgb*=mix(1.,.58,lembap_)*mix(1.,.62,genang_); }`).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      if(genang_>0.) normal=normalize(mix(normal,(viewMatrix*vec4(normalize(vDN),0.)).xyz,genang_*.97));`).replace('#include <opaque_fragment>', '#include <opaque_fragment>\n gl_FragColor.a=1.-genang_*.9-lembap_*.06;'); // alfa di bawah 1 menandai genangan untuk pantulan layar
    if (jenis === 'tanah') f = f.replace('#include <color_fragment>', `#include <color_fragment>
      { vec4 r2=texture2D(map,vMapUv*.31+.3); diffuseColor.rgb=mix(diffuseColor.rgb,r2.rgb*1.05,.45); vec3 tn=texture2D(tTanah,vDW.xz/3.1).rgb*vec3(1.35,1.18,1.02); float k=smoothstep(.54,.74,dA.r*.62+dB.g*.42); diffuseColor.rgb=mix(diffuseColor.rgb*(.78+dA.g*.6)*vec3(1.16,1.12,.82),tn,k*.8); }`);
    if (jenis === 'dalam') f = f.replace('#include <color_fragment>', `#include <color_fragment>
      { diffuseColor.rgb*=(.55+dB.g*.5)*mix(vec3(1.),vec3(.62,.58,.54),smoothstep(.4,.8,dA.r)); if(!gl_FrontFacing) diffuseColor.rgb*=.8; }`);
    if (rusakan) f = f.replace('#include <roughnessmap_fragment>', `${jenis === 'rongga' ? RONGGA : KEROPOS(jenis === 'atap')}
      #include <roughnessmap_fragment>\n roughnessFactor=mix(1.,roughnessFactor,utuh_*(1.-jelaga_));`);
    if (kulit) f = f.replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
      ${mat.metalnessMap ? KACA_PECAH : ''} metalnessFactor*=utuh_*(1.-jelaga_*.9);`).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      if(uLubangN>0){ vec3 px_=dFdx(-vViewPosition),py_=dFdy(-vViewPosition),r1_=cross(py_,normal),r2_=cross(normal,px_); float dt_=dot(px_,r1_),hx_=dFdx(tinggi_),hy_=dFdy(tinggi_); if(luka_<4.5) normal=normalize(abs(dt_)*normal-sign(dt_)*(hx_*r1_+hy_*r2_)*(1.-smoothstep(25.,70.,length(vViewPosition)))+normal*1e-9); }`);
    if (kulit || jenis === 'rongga') f = f.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      if(lk_.z>.01){ float jb_=length(vViewPosition),br_=(1.-smoothstep(.01,.07,abs(texture2D(tN,(vDW.xy+vDW.z)*.27).g-.5)))*(1.-smoothstep(1.,1.20,luka_+(dB.r-.5)*.45))*(1.-smoothstep(18.,60.,jb_)); totalEmissiveRadiance+=vec3(1.,.23,.035)*br_*lk_.z*lk_.z*${jenis === 'rongga' ? '1.3' : '1.9'}; }`);
    // butiran acian untuk semua dinding dari dekat, tanpa tekstur tambahan: relief dihitung dari derau yang sudah ada
    if (jenis === 'dinding') f = f.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { float jr_=length(vViewPosition); if(jr_<26.${mat.metalnessMap ? '&&texture2D(metalnessMap,vMetalnessMapUv).b<.4' : ''}){ vec2 qd=dTegak>.5?vec2(vDW.x*vDN.z-vDW.z*vDN.x,vDW.y):vDW.xz; float hb=(texture2D(tN,qd/1.7).g*.6+texture2D(tN,qd/.43+.3).g*.4)*.011*(1.-smoothstep(10.,26.,jr_)); vec3 px=dFdx(-vViewPosition),py=dFdy(-vViewPosition),r1=cross(py,normal),r2=cross(normal,px); float dt=dot(px,r1); normal=normalize(abs(dt)*normal-sign(dt)*(dFdx(hb)*r1+dFdy(hb)*r2)+normal*1e-9); } }`);
    // kekasaran dan jendela menyala
    f = f.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${jenis === 'jalan' ? 'roughnessFactor*=mix(1.,.62,lembap_); roughnessFactor=mix(roughnessFactor,.045,genang_);' : jenis === 'dinding' ? 'roughnessFactor=min(1.,roughnessFactor*(.86+dB.g*.3));' : ''}`);
    if (jenis === 'dinding' && mat.metalnessMap) f = f.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { float kc=texture2D(metalnessMap,vMetalnessMapUv).b; if(kc>.42&&luka_>2.2&&pecah_<.5){ vec2 sel=floor(vMapUv+.001); vec3 w_=floor(vDW/vec3(9.,3.6,9.)); float id=dH(sel*.137+w_.xz*.071+w_.y*.193); float ny=smoothstep(.88,.885,id)*(.35+.65*dH(sel+3.1+w_.xz)); vec2 fu=fract(vMapUv*vec2(1.,1.)); totalEmissiveRadiance+=vec3(1.,.50,.17)*ny*smoothstep(.42,.6,kc)*(.25+.75*fu.y*fu.y)*(.7+.6*dH(floor(fu*vec2(9.,5.))+sel))*.95; } }`);
    s.fragmentShader = f; tambahan?.(s);
  };
  mat.customProgramCacheKey = () => jenis + (mat.metalnessMap ? 'k' : '') + (mat.userData.kunci ?? ''); return mat;
}

export function buatBahan() {
  bersama.tN.value = T.derau(); bersama.tTanah.value = muat(tanahUrl, true);
  const b = {}, tambah = (nama, meter, o = {}, { jenis = 'dinding', ...sifat } = {}) => { const { pola, ...x } = o, m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: pola ? 1 : .9, metalness: pola ? 1 : 0, ...pola, ...x }); m.name = nama; lapuk(m, jenis); b[nama] = { mat: m, meter, ...sifat }; };
  const tanah = (n) => ({ polygonOffset: true, polygonOffsetFactor: -n, polygonOffsetUnits: -n * 2 }), N = (k) => new THREE.Vector2(k, k);

  // dinding & atap
  tambah('polos', [2.4, 2.4], { pola: T.foto(plesterUrl) });
  tambah('licin', [1, 1], { roughness: .42 });
  tambah('logam', [1, 1], { roughness: .3, metalness: .75 });
  tambah('genteng', [4, 4], { pola: T.genteng(), normalScale: N(1.1) }, { jenis: 'atap' });
  tambah('seng', [.5, 2], { pola: T.seng(), metalness: .25 }, { jenis: 'atap' });
  tambah('kaca', [1.4, 1.4], { pola: T.jendela({ w: 1.4, h: 1.4, ppm: 180, tebal: .025, kusen: '#8a9298', kaca: ['#ffffff', '#dfe8ee'], petak: [{ x: 0, y: 0, w: 1.4, h: 1.4 }] }) });
  tambah('maket', [3, 3], { pola: T.plester() });
  tambah('ukiran', [.7, 1.4], { pola: T.ukiran() });
  tambah('dalam', [3, 3], { pola: T.plester(), side: THREE.DoubleSide, color: '#b9b2a6', envMapIntensity: .35 }, { jenis: 'dalam' });
  { const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .96, side: THREE.DoubleSide, envMapIntensity: .30 }); m.name = 'rongga'; m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aPusat; varying vec4 vPusat;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPusat=aPusat;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vPusat;'); }; lapuk(m, 'rongga'); b.rongga = { mat: m, meter: [1, 1] }; }
  tambah('tanahKawah', [1, 1], { map: muat(tanahUrl, true), normalMap: muat(tanahNUrl), color: '#a89684' }, { jenis: 'polos' });
  tambah('puing', [4, 4], { pola: T.puing(), envMapIntensity: .6 }, { jenis: 'polos' });
  tambah('roster', [.5, .5], { pola: T.roster() });

  // Menara Wimaya
  tambah('louver', [1.38, 4.8], { pola: T.louver() });
  tambah('balustrade', [3.2, 1.1], { pola: T.balustrade() });
  tambah('jendelaMenara', [3.2, 2.2], { pola: T.jendela({ w: 3.2, h: 2.2, ppm: 120, dinding: '#efd9a8', kusen: '#e9eef0', kaca: ['#7d99a6', '#2f444f'], tebal: .05, petak: [{ x: 0, y: .5, w: 3.2, h: 1.7, kol: 3, bar: 1 }] }) });
tambah('jendelaPodium', [3.3, 4.3], { pola: T.jendela({ w: 3.3, h: 4.3, ppm: 100, dinding: '#4b3d35', kusen: '#5b4c42', kaca: ['#66747a', '#1b2124'], tebal: .06, petak: [{ x: .02, y: .05, w: 3.26, h: 4.25, kol: 3, bar: 1 }] }) });
  tambah('jendelaTirai', [3.3, 3.9], { pola: T.jendela({ w: 3.3, h: 3.9, ppm: 100, dinding: '#8f8a80', kusen: '#a9a69c', kaca: ['#b8bdb8', '#8f9693'], tebal: .06, petak: [{ x: .02, y: .05, w: 3.26, h: 3.8, kol: 4, bar: 1 }] }) });
  const emb = new THREE.TextureLoader().load(emblemUrl); emb.colorSpace = THREE.SRGBColorSpace; emb.anisotropy = 8;
  tambah('emblem', [1, 1], { map: emb, transparent: true, alphaTest: .4, roughness: .5, metalness: .1 }, { tanpaBayang: true });
  tambah('papanMenara', [1, 1], { map: T.tulisan('MENARA WIMAYA', { warna: '#e8c46a', latar: '#5d3527', font: '700 165px Georgia, serif', jarak: '10px' }), roughness: .5 }, { tanpaBayang: true });

  // Rektorat
  tambah('jendelaRektorat', [4, 3.6], { pola: T.jendela({ w: 4, h: 3.6, dinding: '#efece4', kusen: '#f8f6ef', kaca: ['#b9c4c4', '#4b5a5c'], petak: [{ x: .2, y: .35, w: 3.6, h: 1.75, kol: 4, bar: 1 }, { x: .2, y: .35, w: 3.6, h: .5, kol: 4, bar: 1 }], tambahan: (g, s) => { g.fillStyle = '#d9d7cf'; g.fillRect(2.5 * s, 2.55 * s, .85 * s, .6 * s); g.fillStyle = '#8d8f8c'; g.beginPath(); g.arc(2.8 * s, 2.85 * s, .22 * s, 0, 7); g.fill(); g.fillStyle = '#7c2f22'; g.fillRect(0, 3.45 * s, 4 * s, .15 * s); } }) });
  tambah('lantaiRektorat', [4, 3.4], { pola: T.jendela({ w: 4, h: 3.4, dinding: '#d9d2c4', kusen: '#5e2a20', kaca: ['#5e6a6c', '#23292b'], petak: [{ x: .35, y: .6, w: 3.3, h: 2.1, kol: 3, bar: 1 }], tambahan: (g, s) => { g.fillStyle = '#7c2f22'; g.fillRect(0, 0, .22 * s, 3.4 * s); } }) });
  tambah('tulisUPN', [1, 1], { map: T.tulisan('UPN', { warna: '#f3eee6', font: '900 250px "Arial Black", Arial, sans-serif', jarak: '40px' }), transparent: true, alphaTest: .35, ...tanah(3) }, { tanpaBayang: true });

  // GKB
  tambah('louverKrem', [1.4, 2.1], { pola: T.louverKrem() });
  tambah('jendelaGkb', [5.2, 4.2], { pola: T.jendela({ w: 5.2, h: 4.2, dinding: '#f4f4f1', kusen: '#dfe4e4', kaca: ['#4d5f63', '#26322f'], petak: [{ x: .5, y: .7, w: 1.05, h: 2.9, kaca: ['#b9dcea', '#7fb2cb'] }, { x: 2.3, y: .7, w: 2.2, h: 2.9, kol: 2, bar: 4 }], tambahan: (g, s, W) => { g.fillStyle = 'rgba(90,95,95,.35)'; g.fillRect(0, 0, W, .05 * s); } }) });
  tambah('panelGkb', [4, 4.2], { pola: T.jendela({ w: 4, h: 4.2, dinding: '#f6f6f3', kusen: '#8d8f8c', kaca: ['#3c4446', '#23282a'], petak: [{ x: 1.65, y: 1, w: .7, h: .42, kol: 2 }], tambahan: (g, s, W) => { g.fillStyle = 'rgba(80,85,85,.5)'; g.fillRect(0, 0, W, .06 * s); } }) });
  tambah('jendelaGkbBarat', [3.4, 4.2], { pola: T.jendela({ w: 3.4, h: 4.2, dinding: '#f2f4f5', kusen: '#e7edf0', kaca: ['#5f95c4', '#23507e'], petak: [{ x: .3, y: .8, w: 1.2, h: 2.7, bar: 2 }, { x: 1.95, y: .8, w: 1.2, h: 2.7, bar: 2 }] }) });
  tambah('hurufGkb', [1, 1], { map: T.tulisan('JAWA TIMUR', { warna: '#c9ccd0', garis: '#6e7276', font: '800 210px "Barlow Condensed", Arial', jarak: '6px' }), transparent: true, alphaTest: .3, side: THREE.DoubleSide, roughness: .4, metalness: .4 });

  // Research Center
  tambah('jendelaRiset', [5.4, 4.4], { pola: T.jendela({ w: 5.4, h: 4.4, dinding: '#8f9195', kusen: '#f5f6f7', kaca: ['#e3d6b8', '#6d7076'], tebal: .08, petak: [{ x: .25, y: .55, w: 4.9, h: 1.7, kol: 6, bar: 2 }], tambahan: (g, s) => { g.fillStyle = '#74767a'; g.fillRect(0, 0, 5.4 * s, .3 * s); const x0 = .15 * s, y0 = 2.3 * s, W = 5.1 * s, H = 1.45 * s; g.fillStyle = '#9b9da1'; g.fillRect(x0, y0, W, H); g.save(); g.beginPath(); g.rect(x0, y0, W, H); g.clip(); g.strokeStyle = '#f7f8f9'; g.lineWidth = .07 * s; const k = .36 * s; for (let i = -6; i < 24; i++) { g.beginPath(); g.moveTo(x0 + i * k, y0); g.lineTo(x0 + i * k + H, y0 + H); g.moveTo(x0 + i * k + H, y0); g.lineTo(x0 + i * k, y0 + H); g.stroke(); } g.restore(); g.strokeStyle = '#f7f8f9'; g.lineWidth = .08 * s; g.strokeRect(x0, y0, W, H); } }) });

  // FEB, gedung putih, Giri Yasa, Giri Reka, Giri Loka, Techno Park
  tambah('jendelaFeb', [4.6, 4], { pola: T.jendela({ w: 4.6, h: 4, dinding: '#dfe0de', kusen: '#f2f2ef', kaca: ['#c5cdd0', '#6d787c'], petak: [{ x: .25, y: .35, w: 4.1, h: 2.05, kol: 5, bar: 1 }, { x: .25, y: .35, w: 4.1, h: .6, kol: 5, bar: 1 }], tambahan: (g, s) => { g.fillStyle = '#eceae4'; g.fillRect(1.9 * s, 2.75 * s, .8 * s, .6 * s); g.fillStyle = '#80837f'; g.beginPath(); g.arc(2.2 * s, 3.05 * s, .22 * s, 0, 7); g.fill(); } }) });
  tambah('jendelaPutih', [2.6, 4], { pola: T.jendela({ w: 2.6, h: 4, dinding: '#eceded', kusen: '#2a2c2e', kaca: ['#4a5054', '#17191b'], petak: [{ x: .75, y: 1.1, w: 1.05, h: 1.25 }] }) });
  tambah('kacaPutih', [6, 4], { pola: T.jendela({ w: 6, h: 4, dinding: '#eef0f0', kusen: '#17191b', kaca: ['#59626a', '#15181b'], petak: [{ x: .4, y: .5, w: 5.2, h: 2.7, kol: 4, bar: 1 }] }) });
  tambah('jendelaYasa', [4.2, 3.9], { pola: T.jendela({ w: 4.2, h: 3.9, dinding: '#efeeea', kusen: '#d6d3cc', kaca: ['#8fa3a3', '#2f3a3c'], petak: [{ x: .3, y: .25, w: 3.6, h: 1.8, kol: 4, bar: 2 }], tambahan: (g, s) => { g.fillStyle = '#e6e4dd'; g.fillRect(1.5 * s, 2.3 * s, .85 * s, .62 * s); g.fillStyle = '#6f726f'; g.beginPath(); g.arc(1.8 * s, 2.6 * s, .23 * s, 0, 7); g.fill(); g.fillStyle = '#87317f'; g.fillRect(0, 3.1 * s, 4.2 * s, .8 * s); } }) });
  tambah('pintuYasa', [5.6, 3.4], { pola: T.jendela({ w: 5.6, h: 3.4, dinding: '#efeeea', kusen: '#dfe3e3', kaca: ['#93a4a6', '#222a2c'], tebal: .07, petak: [{ x: 1.0, y: .2, w: 3.6, h: 3.2, kol: 4, bar: 2 }] }) });
  tambah('papanYasa', [1, 1], { map: T.tulisan('GIRI YASA', { warna: '#e2c07a', latar: '#87317f', font: '700 170px Georgia, serif', jarak: '18px' }) }, { tanpaBayang: true });
  tambah('jendelaReka', [4.4, 3.7], { pola: T.jendela({ w: 4.4, h: 3.7, dinding: '#eef0f1', kusen: '#dfe3e6', kaca: ['#7f95a3', '#26323b'], petak: [{ x: .35, y: .35, w: 3.7, h: 1.9, kol: 4, bar: 2 }], tambahan: (g, s) => { g.fillStyle = '#4d7fc4'; g.fillRect(0, 2.75 * s, 4.4 * s, .95 * s); g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(0, 2.75 * s, 4.4 * s, .05 * s); } }) });
  tambah('dindingLoka', [6, 3.8], { pola: T.jendela({ w: 6, h: 3.8, dinding: '#e2d3ba', kusen: '#4a3a30', kaca: ['#5d5a52', '#211d1a'], petak: [{ x: 1.2, y: .9, w: 2.2, h: 1.7, kol: 3 }, { x: 4.3, y: .9, w: .95, h: 2.9 }] }) });
  tambah('jendelaLoka', [6, 3.8], { pola: T.jendela({ w: 6, h: 3.8, dinding: '#d9cbb4', kusen: '#6a5a4c', kaca: ['#8c8a80', '#2f2b27'], petak: [{ x: .4, y: .4, w: 5.2, h: 2.1, kol: 5 }], tambahan: (g, s) => { for (const x of [1, 3.2]) { g.fillStyle = '#e9e6df'; g.fillRect(x * s, 2.65 * s, .8 * s, .58 * s); g.fillStyle = '#777a76'; g.beginPath(); g.arc((x + .28) * s, 2.94 * s, .21 * s, 0, 7); g.fill(); } } }) });
  tambah('kacaTechno', [4.2, 4], { pola: T.jendela({ w: 4.2, h: 4, dinding: '#3f7fb5', kusen: '#8fb9d8', kaca: ['#6fb0dc', '#1f5d8f'], tebal: .05, petak: [{ x: 0, y: .75, w: 4.2, h: 3.25, kol: 3, bar: 2 }] }) });
  tambah('hurufFTS', [1, 1], { map: T.tulisan('FAKULTAS TEKNIK & SAINS', { warna: '#f4f5f6', garis: '#8e9296', w: 2048, h: 220, font: '800 200px "Barlow Condensed", Arial', jarak: '4px' }), transparent: true, alphaTest: .35, side: THREE.DoubleSide, roughness: .45 });

  // gedung dari foto internet
  const huruf = (nama, teks, o = {}) => tambah(nama, [1, 1], { map: T.tulisan(teks, { warna: '#f7f7f4', garis: '#9da1a5', w: 2048, h: 256, font: '800 215px "Barlow Condensed", Arial', jarak: '8px', ...o }), transparent: true, alphaTest: .4, side: THREE.DoubleSide, roughness: .4 }, { tanpaBayang: true });
  huruf('hurufVeteran', 'UPN VETERAN JATIM'); huruf('hurufBela', 'KAMPUS BELA NEGARA'); huruf('hurufTechno', 'TECHNO PARK', { w: 1024, garis: null }); huruf('hurufHukum', 'FAKULTAS HUKUM', { garis: null, h: 200, font: '700 170px "Barlow Condensed", Arial' });
  tambah('batu', [2.4, 2.4], { pola: T.batuPoles() }); tambah('atapGerbang', [1.2, 1.2], { pola: T.genteng(), normalScale: N(1.4) }); tambah('bata', [1.1, 1.1], { pola: T.foto(bataUrl), color: '#e2b8a4' });
  tambah('acp', [1.2, 1.2], { pola: T.acp() }); tambah('merahLis', [1, 1], { roughness: .4 }); tambah('kain', [1, 1], { roughness: .95, side: THREE.DoubleSide });
  tambah('pagarBesi', [1, 2.3], { map: T.pagarBesi(), alphaTest: .4, color: '#15151a', roughness: .45, metalness: .6 });
  const jend = (nama, m, o) => tambah(nama, m, { pola: T.jendela({ w: m[0], h: m[1], ...o }) });
  jend('kacaGerbang', [1.96, 1.6], { ppm: 130, kusen: '#d7dde0', kaca: ['#8fb2c4', '#4d6f84'], tebal: .035, petak: [{ x: 0, y: 0, w: 1.96, h: 1.6, kol: 3 }] });
  jend('jendelaPita', [4.4, 2.15], { dinding: '#7d8387', kusen: '#d5d8d8', kaca: ['#5d717c', '#1f2a31'], petak: [{ x: .1, y: .1, w: 4.2, h: 1.75, kol: 4, bar: 2 }] });
  jend('jendelaSelasar', [4.5, 3.5], { dinding: '#e4ddd0', kusen: '#8b6f5a', kaca: ['#7d8a8c', '#2b3335'], petak: [{ x: .5, y: .7, w: 2.1, h: 1.25, kol: 3 }, { x: 3.2, y: .75, w: .9, h: 2.4 }] });
  jend('jendelaKimia', [4, 3.4], { dinding: '#f1f0eb', kusen: '#dfe5ea', kaca: ['#86a0b0', '#26343e'], petak: [{ x: .5, y: .75, w: 3, h: 1.55, kol: 4, bar: 2 }] });
  jend('jendelaHukum', [4.2, 3.87], { dinding: '#f0efea', kusen: '#d9dfe2', kaca: ['#7f98a6', '#25323a'], petak: [{ x: .6, y: .7, w: 3, h: 1.9, kol: 3, bar: 2 }] });
  jend('jendelaBlok', [5.2, 3.55], { dinding: '#9faab1', kusen: '#e9edef', kaca: ['#6d8493', '#1f2b34'], petak: [{ x: .8, y: .6, w: 3.6, h: 1.8, kol: 4, bar: 2 }] });
  jend('kacaTP', [1, 1.7], { ppm: 150, dinding: '#2c4f6b', kusen: '#a9c4d6', kaca: ['#4f8db8', '#123a5c'], tebal: .04, petak: [{ x: 0, y: 0, w: 1, h: 1.7 }] });
  jend('jendelaAsrama', [4.4, 3], { dinding: '#ebe2c9', kusen: '#f4efe0', kaca: ['#7e8488', '#2a2d30'], petak: [{ x: .5, y: .55, w: .95, h: 1.35, kol: 2 }, { x: 2.95, y: .55, w: .95, h: 1.35, kol: 2 }], tambahan: (g, s, W, H) => { g.fillStyle = '#66788a'; g.fillRect(0, H - .42 * s, W, .42 * s); g.fillRect(0, 0, .3 * s, H); } });
  tambah('balkonWajik', [3.1, 1.25], { map: T.balkonWajik(), roughness: .85 });
  jend('jendelaRumah', [3.2, 3.2], { dinding: '#f4f3f0', kusen: '#6b5444', kaca: ['#69757a', '#23292c'], petak: [{ x: .8, y: .8, w: 1.5, h: 1.2, kol: 2 }] });
  jend('garisLantai', [3, 3.6], { petak: [], tambahan: (g, s, W, H, r, t) => { g.fillStyle = 'rgba(0,0,0,.10)'; g.fillRect(0, H - .22 * s, W, .05 * s); t.fillStyle = '#eee'; t.fillRect(0, H - .17 * s, W, .17 * s); } });

  // tanah
  tambah('aspal', [4, 4], { pola: T.foto(aspalUrl), color: '#dedad4', ...tanah(2) }, { tanpaBayang: true, jenis: 'jalan' });
  tambah('rumput', [2.6, 2.6], { map: muat(rumputUrl, true), normalMap: muat(tanahNUrl), normalScale: N(.9), roughness: .96, ...tanah(1) }, { tanpaBayang: true, jenis: 'tanah' });
  tambah('beton', [6, 6], { pola: T.beton(), ...tanah(0) }, { tanpaBayang: true, jenis: 'jalan' });
  tambah('pavingAbu', [1.68, 1.68], { pola: T.foto(pavingAbuUrl), ...tanah(3) }, { tanpaBayang: true, jenis: 'jalan' });
  tambah('pavingMerah', [1.68, 1.68], { pola: T.foto(pavingMerahUrl), ...tanah(3) }, { tanpaBayang: true, jenis: 'jalan' });
  tambah('pavingGelap', [1.68, 1.68], { pola: T.foto(pavingGelapUrl), ...tanah(3) }, { tanpaBayang: true, jenis: 'jalan' });
  tambah('marka', [1, 1], { roughness: .7, ...tanah(4) }, { tanpaBayang: true, jenis: 'jalan' });
  tambah('kerb', [1, 1], { map: T.kerb() }, { jenis: 'jalan' }); tambah('polisiTidur', [1, 1], { map: T.pitaKuning(), ...tanah(5) }, { tanpaBayang: true, jenis: 'jalan' });
  for (const [n, warna, kasar] of [['air', '#2c3a33', .09], ['airKolam', '#2f9bb4', .05]]) { tambah(n, [1, 1], { color: warna, roughness: kasar, metalness: .1 }, { tanpaBayang: true, jenis: 'polos' }); const m = b[n].mat, l = m.onBeforeCompile; m.userData.kunci = 'air'; m.onBeforeCompile = (s, r) => { l(s, r); s.fragmentShader = s.fragmentShader.replace('uniform sampler2D tTanah;', 'uniform sampler2D tTanah; uniform float uW;').replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { vec2 q=vDW.xz; vec3 a=texture2D(tN,q/7.+uW*vec2(.010,.006)).rga+texture2D(tN,q/2.7-uW*vec2(.013,-.017)).gra,b=texture2D(tN,q/7.+vec2(.004,0.)+uW*vec2(.010,.006)).rga+texture2D(tN,q/2.7+vec2(.010,0.)-uW*vec2(.013,-.017)).gra,c=texture2D(tN,q/7.+vec2(0.,.004)+uW*vec2(.010,.006)).rga+texture2D(tN,q/2.7+vec2(0.,.010)-uW*vec2(.013,-.017)).gra; vec3 nw=normalize(vec3((a.x-b.x)*1.3,1.,(a.x-c.x)*1.3)); normal=normalize((viewMatrix*vec4(nw,0.)).xyz); }`); }; }
  return b;
}
